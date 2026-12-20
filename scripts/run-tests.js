'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const assert = require('assert');
const Module = require('module');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SYNTAX_ONLY = process.argv.includes('--syntax-only');

// ── Utility helpers ──────────────────────────────────────────────────────────

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results.sort();
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

function stripJsComments(code) {
  let out = '';
  let i = 0;
  const len = code.length;
  let state = 'code'; // code | single | double | template | linecomment | blockcomment
  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];
    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'linecomment';
        i += 2;
      } else if (ch === '/' && next === '*') {
        state = 'blockcomment';
        i += 2;
      } else if (ch === "'") {
        state = 'single';
        out += ch;
        i++;
      } else if (ch === '"') {
        state = 'double';
        out += ch;
        i++;
      } else if (ch === '`') {
        state = 'template';
        out += ch;
        i++;
      } else {
        out += ch;
        i++;
      }
    } else if (state === 'linecomment') {
      if (ch === '\n') {
        state = 'code';
        out += '\n';
      }
      i++;
    } else if (state === 'blockcomment') {
      if (ch === '*' && next === '/') {
        state = 'code';
        out += ' ';
        i += 2;
      } else {
        if (ch === '\n') out += '\n';
        i++;
      }
    } else if (state === 'single') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += code[i + 1];
        i += 2;
      } else {
        if (ch === "'") state = 'code';
        i++;
      }
    } else if (state === 'double') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += code[i + 1];
        i += 2;
      } else {
        if (ch === '"') state = 'code';
        i++;
      }
    } else if (state === 'template') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += code[i + 1];
        i += 2;
      } else {
        if (ch === '`') state = 'code';
        i++;
      }
    }
  }
  return out;
}

// ── Suite runner infrastructure ──────────────────────────────────────────────

const results = [];

/**
 * Run a single suite (supports synchronous and async suite functions).
 */
async function runSuite(id, name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    results.push({ id, name, passed: true, ms: Date.now() - start, detail: detail || '' });
  } catch (err) {
    results.push({
      id,
      name,
      passed: false,
      ms: Date.now() - start,
      detail: err && err.message ? err.message : String(err)
    });
  }
}

async function main() {
// ── Suite 1: node --check on ALL .js files in electron/, renderer/, scripts/ ─

await runSuite(1, 'JS Syntax (node --check)', () => {
  const dirs = ['electron', 'renderer', 'scripts'].map((d) => path.join(ROOT, d));
  const files = dirs.flatMap((d) => collectJsFiles(d));
  assert(files.length > 0, 'No .js files found in electron/, renderer/, or scripts/');

  const failures = [];
  for (const file of files) {
    try {
      execFileSync(process.execPath, ['--check', file], {
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 15000
      });
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString().trim().split(/\r?\n/)[0] : err.message;
      failures.push(`${rel(file)}: ${stderr}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`${failures.length} syntax error(s):\n    ${failures.join('\n    ')}`);
  }
  return `${files.length} files OK`;
});

// ── Suite 2: Local asset references in HTML files ────────────────────────────

if (!SYNTAX_ONLY) {
  await runSuite(2, 'HTML Local Asset Refs', () => {
    const htmlFiles = [
      path.join(ROOT, 'renderer', 'index.html'),
      path.join(ROOT, 'renderer', 'customizer.html'),
      path.join(ROOT, 'renderer', 'context-menu.html')
    ];
    const ignoredPrefixes = ['http://', 'https://', 'data:', 'blob:', 'vinyl-media:', 'file://', 'mailto:', '#'];
    const checked = [];
    const missing = [];

    for (const htmlPath of htmlFiles) {
      assert(fs.existsSync(htmlPath), `Missing HTML file: ${rel(htmlPath)}`);
      const raw = fs.readFileSync(htmlPath, 'utf8');
      const noComments = raw.replace(/<!--[\s\S]*?-->/g, '');
      const baseDir = path.dirname(htmlPath);

      const tagRegex = /<(script|link|img|video|audio|source)\b[^>]*>/gi;
      let match;
      while ((match = tagRegex.exec(noComments)) !== null) {
        const tag = match[0];
        const tagName = match[1].toLowerCase();
        const attrName = tagName === 'link' ? 'href' : 'src';
        const attrRegex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
        const attrMatch = attrRegex.exec(tag);
        if (!attrMatch) continue;
        const rawRef = (attrMatch[1] ?? attrMatch[2] ?? attrMatch[3] ?? '').trim();
        if (!rawRef) continue;
        if (ignoredPrefixes.some((p) => rawRef.toLowerCase().startsWith(p))) continue;

        const cleanRef = rawRef.split(/[?#]/)[0];
        if (!cleanRef) continue;

        const resolved = path.resolve(baseDir, cleanRef);
        checked.push(`${rel(htmlPath)} -> ${rawRef}`);
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          missing.push(`${rel(htmlPath)} -> ${rawRef} (not found at ${rel(resolved)})`);
        }
      }
    }

    assert(checked.length > 0, 'Expected at least one local asset reference in HTML files');
    if (missing.length > 0) {
      throw new Error(`${missing.length} broken asset ref(s):\n    ${missing.join('\n    ')}`);
    }
    return `${checked.length} refs verified`;
  });

  // ── Suite 3: Theme parity (delegated to scripts/sync-themes.js --check) ────

  await runSuite(3, 'Theme Parity & Resolution', () => {
    const syncScript = path.join(ROOT, 'scripts', 'sync-themes.js');
    assert(fs.existsSync(syncScript), `Missing sync script: ${rel(syncScript)}`);
    let stdout = '';
    try {
      stdout = execFileSync(process.execPath, [syncScript, '--check'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30000
      });
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString().trim() : '';
      const out = err.stdout ? err.stdout.toString().trim() : '';
      throw new Error(stderr || out || err.message);
    }
    const summaryLine = stdout
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .pop() || 'sync-themes --check OK';
    return summaryLine.replace(/^\[sync-themes\]\s*OK:\s*/i, '');
  });

  // ── Suite 4: i18n check (en and pt-BR theme_* and studio* keys) ───────────

  await runSuite(4, 'i18n (en & pt-BR keys)', () => {
    const { TRANSLATIONS, getTranslations } = require(path.join(ROOT, 'electron', 'i18n.js'));
    const { THEME_IDS } = require(path.join(ROOT, 'electron', 'themes.js'));

    const en = TRANSLATIONS.en;
    const ptBR = TRANSLATIONS['pt-BR'];
    assert(en && typeof en === 'object', 'Missing TRANSLATIONS.en');
    assert(ptBR && typeof ptBR === 'object', 'Missing TRANSLATIONS["pt-BR"]');

    const missing = [];
    for (const id of THEME_IDS) {
      const key = `theme_${id}`;
      if (typeof en[key] !== 'string' || !en[key].trim()) missing.push(`en.${key}`);
      if (typeof ptBR[key] !== 'string' || !ptBR[key].trim()) missing.push(`pt-BR.${key}`);
    }

    const studioKeys = new Set([
      ...Object.keys(en).filter((k) => k.startsWith('studio')),
      ...Object.keys(ptBR).filter((k) => k.startsWith('studio'))
    ]);
    assert(studioKeys.size > 0, 'Expected studio* keys in TRANSLATIONS');

    for (const key of studioKeys) {
      if (typeof en[key] !== 'string' || !en[key].trim()) missing.push(`en.${key}`);
      if (typeof ptBR[key] !== 'string' || !ptBR[key].trim()) missing.push(`pt-BR.${key}`);
    }

    if (missing.length > 0) {
      throw new Error(`Missing/empty i18n key(s): ${missing.join(', ')}`);
    }

    const resolvedEn = getTranslations('en');
    const resolvedPt = getTranslations('pt-BR');
    assert.strictEqual(resolvedEn._lang, 'en');
    assert.strictEqual(resolvedPt._lang, 'pt-BR');

    return `${THEME_IDS.length} theme_* + ${studioKeys.size} studio* keys OK`;
  });

  // ── Suite 5: IPC Contract Check ────────────────────────────────────────────

  await runSuite(5, 'IPC Contract Check', () => {
    const electronFiles = collectJsFiles(path.join(ROOT, 'electron'));
    const mainHandlers = new Set();
    const mainListeners = new Set();
    const sentEvents = new Set();
    const dynamicSends = [];

    const handleRe = /ipcMain\.handle\(\s*(['"`])([^'"`]+)\1/g;
    const onRe = /ipcMain\.on\(\s*(['"`])([^'"`]+)\1/g;
    const safeSendCallRe = /\bsafeSend\s*\(\s*([^,\n]+)\s*,\s*([^,\n\)]+)/g;
    const webContentsSendRe = /\.webContents\.send\s*\(\s*([^,\n\)]+)/g;
    const literalChannelRe = /^(['"`])([^'"`]+)\1$/;

    for (const file of electronFiles) {
      const src = stripJsComments(fs.readFileSync(file, 'utf8'));
      let m;
      while ((m = handleRe.exec(src)) !== null) mainHandlers.add(m[2]);
      while ((m = onRe.exec(src)) !== null) mainListeners.add(m[2]);

      while ((m = safeSendCallRe.exec(src)) !== null) {
        const beforeMatch = src.slice(Math.max(0, m.index - 16), m.index);
        if (/\bfunction\s+$/.test(beforeMatch)) continue;
        const chExpr = m[2].trim();
        const lit = literalChannelRe.exec(chExpr);
        if (lit) {
          sentEvents.add(lit[2]);
        } else {
          dynamicSends.push(`${rel(file)}: safeSend(..., ${chExpr})`);
        }
      }

      while ((m = webContentsSendRe.exec(src)) !== null) {
        const chExpr = m[1].trim();
        const lit = literalChannelRe.exec(chExpr);
        if (lit) {
          sentEvents.add(lit[2]);
        } else {
          dynamicSends.push(`${rel(file)}: webContents.send(${chExpr})`);
        }
      }
    }

    const preloadFiles = [
      path.join(ROOT, 'electron', 'preload.js'),
      path.join(ROOT, 'electron', 'customizer-preload.js'),
      path.join(ROOT, 'electron', 'context-menu-preload.js')
    ];
    const invokeRe = /ipcRenderer\.invoke\(\s*(['"`])([^'"`]+)\1/g;
    const sendRe = /ipcRenderer\.send\(\s*(['"`])([^'"`]+)\1/g;
    const subscribeLiteralRe = /\bsubscribe\(\s*(['"`])([^'"`]+)\1/g;
    const rendererOnLiteralRe = /ipcRenderer\.on\(\s*(['"`])([^'"`]+)\1/g;

    const missingHandlers = [];
    const preloadSubscribedChannels = new Set();
    let invokeCount = 0;
    let sendCount = 0;

    for (const file of preloadFiles) {
      const src = stripJsComments(fs.readFileSync(file, 'utf8'));
      let m;
      while ((m = invokeRe.exec(src)) !== null) {
        invokeCount++;
        const ch = m[2];
        if (!mainHandlers.has(ch)) {
          missingHandlers.push(`${rel(file)} invoke('${ch}') has no ipcMain.handle`);
        }
      }
      while ((m = sendRe.exec(src)) !== null) {
        sendCount++;
        const ch = m[2];
        if (!mainListeners.has(ch)) {
          missingHandlers.push(`${rel(file)} send('${ch}') has no ipcMain.on`);
        }
      }
      while ((m = subscribeLiteralRe.exec(src)) !== null) preloadSubscribedChannels.add(m[2]);
      while ((m = rendererOnLiteralRe.exec(src)) !== null) preloadSubscribedChannels.add(m[2]);
    }

    function loadExposedPreload(preloadPath) {
      const exposed = {};
      const listeners = new Set();
      const code = fs.readFileSync(preloadPath, 'utf8');
      vm.runInNewContext(
        code,
        {
          require: (id) => {
            if (id === 'electron') {
              return {
                contextBridge: {
                  exposeInMainWorld: (name, obj) => {
                    exposed[name] = obj;
                  }
                },
                ipcRenderer: {
                  invoke: () => Promise.resolve(),
                  send: () => {},
                  on: (ch) => {
                    if (typeof ch === 'string') listeners.add(ch);
                  },
                  removeListener: () => {}
                }
              };
            }
            throw new Error(`Unexpected require in ${rel(preloadPath)}: ${id}`);
          }
        },
        { filename: rel(preloadPath) }
      );
      return { exposed, listeners };
    }

    // Load both preload surfaces & register their event channels
    const customizerPreload = loadExposedPreload(path.join(ROOT, 'electron', 'customizer-preload.js'));
    assert(
      customizerPreload.exposed.customizerAPI && typeof customizerPreload.exposed.customizerAPI === 'object',
      'customizerAPI not exposed'
    );
    const customizerApiMethods = new Set(Object.keys(customizerPreload.exposed.customizerAPI));
    for (const [key, val] of Object.entries(customizerPreload.exposed.customizerAPI)) {
      if (key.startsWith('on') && typeof val === 'function') val(() => {});
    }
    for (const ch of customizerPreload.listeners) preloadSubscribedChannels.add(ch);

    const mainPreload = loadExposedPreload(path.join(ROOT, 'electron', 'preload.js'));
    assert(
      mainPreload.exposed.vinylAPI && typeof mainPreload.exposed.vinylAPI === 'object',
      'vinylAPI not exposed'
    );
    const vinylApiMethods = new Set(Object.keys(mainPreload.exposed.vinylAPI));
    for (const [key, val] of Object.entries(mainPreload.exposed.vinylAPI)) {
      if (key.startsWith('on') && typeof val === 'function') val(() => {});
    }
    for (const ch of mainPreload.listeners) preloadSubscribedChannels.add(ch);

    // Verify all window.customizerAPI.* and api.* usages in renderer/customizer.js
    const customizerSrc = stripJsComments(fs.readFileSync(path.join(ROOT, 'renderer', 'customizer.js'), 'utf8'));
    const customizerPropRe = /\b(?:window\.customizerAPI|api)\.([A-Za-z_$][A-Za-z0-9_$]*)/g;
    const customizerProps = new Set();
    let pm;
    while ((pm = customizerPropRe.exec(customizerSrc)) !== null) {
      customizerProps.add(pm[1]);
    }
    assert(customizerProps.size > 0, 'No customizerAPI calls found in renderer/customizer.js');

    const missingApiProps = [];
    for (const prop of customizerProps) {
      if (!customizerApiMethods.has(prop)) {
        missingApiProps.push(`customizer.js references '${prop}' not in customizer-preload.js`);
      }
    }

    // Verify all window.vinylAPI.* usages in renderer/app.js
    const appSrc = stripJsComments(fs.readFileSync(path.join(ROOT, 'renderer', 'app.js'), 'utf8'));
    const vinylPropRe = /\bwindow\.vinylAPI\.([A-Za-z_$][A-Za-z0-9_$]*)/g;
    const vinylProps = new Set();
    while ((pm = vinylPropRe.exec(appSrc)) !== null) {
      vinylProps.add(pm[1]);
    }
    assert(vinylProps.size > 0, 'No vinylAPI calls found in renderer/app.js');

    for (const prop of vinylProps) {
      if (!vinylApiMethods.has(prop)) {
        missingApiProps.push(`app.js references 'window.vinylAPI.${prop}' not in preload.js`);
      }
    }

    // Verify reverse events sent via safeSend / webContents.send have matching preload listeners
    const missingReverseListeners = [];
    for (const ch of sentEvents) {
      if (!preloadSubscribedChannels.has(ch)) {
        missingReverseListeners.push(`electron sends '${ch}' but no preload listener subscribes to it`);
      }
    }

    const errors = [...missingHandlers, ...missingApiProps, ...missingReverseListeners];
    if (errors.length > 0) {
      throw new Error(errors.join('\n    '));
    }

    const dynNote = dynamicSends.length > 0 ? `, ${dynamicSends.length} dynamic send(s) skipped` : '';
    return `${mainHandlers.size} handle + ${mainListeners.size} on (${invokeCount} invoke, ${sendCount} send), ${vinylProps.size}+${customizerProps.size} API methods, ${sentEvents.size} rev events OK${dynNote}`;
  });

  // ── Suite 6: settings.js sanitization tests (temp userData path) ───────────

  await runSuite(6, 'settings.js Sanitization', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'music-vinyl-test-'));
    const settingsPath = path.join(ROOT, 'electron', 'settings.js');
    const origLoad = Module._load;

    try {
      // Mock electron app.getPath('userData') -> tmpDir
      Module._load = function (request, parent, isMain) {
        if (request === 'electron') {
          return {
            app: {
              getPath: (name) => {
                if (name === 'userData') return tmpDir;
                return tmpDir;
              },
              getLocale: () => 'en-US'
            }
          };
        }
        return origLoad.apply(this, arguments);
      };

      delete require.cache[require.resolve(settingsPath)];
      const {
        SettingsStore,
        DEFAULT_SETTINGS,
        MAX_USER_PRESETS,
        sanitizePartial
      } = require(settingsPath);

      const store = new SettingsStore();
      assert.strictEqual(store.filePath, path.join(tmpDir, 'settings.json'));
      assert.strictEqual(store.getAll().size, DEFAULT_SETTINGS.size);
      assert.strictEqual(store.getAll().language, 'en');

      // Invalid types & values rejected by sanitizePartial
      const dirty = {
        size: 'huge',
        opacity: 'opaque',
        showTonearm: 'yes',
        glowIntensity: NaN,
        trackTilt: Infinity,
        platterScale: null,
        layerMode: 'floating-mars',
        artMode: 'hologram-disco',
        themeId: 'nonexistent-theme-xyz',
        customAccent: 'red',
        customSecondary: '#zzzzzz',
        vinylMaterial: 'cardboard',
        tonearmFinish: 'bamboo',
        visualizerMode: 'lasers',
        spindleStyle: 'hexagon',
        badgeStyle: 'papyrus',
        language: 'xx-XX',
        userPresets: 'not-an-array',
        videoPath: 12345,
        preferredAppId: { bad: true },
        unknownExtraField: 'evil'
      };
      const cleaned = sanitizePartial(dirty);
      assert.strictEqual(Object.keys(cleaned).length, 0, `Expected empty sanitized object, got: ${JSON.stringify(cleaned)}`);

      // Prototype pollution keys rejected
      const protoPayload = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"prototype":{"y":2}}');
      const protoClean = sanitizePartial(protoPayload);
      assert.strictEqual(Object.keys(protoClean).length, 0);
      assert.strictEqual(({}).polluted, undefined);

      // Clamping & hex normalization
      const clamped = store.update({
        size: 9999,
        opacity: 0.01,
        platterScale: 5.0,
        trackTilt: -99,
        glowIntensity: 2.5,
        crackleLevel: -1,
        scratchSensitivity: 100,
        customAccent: '#F0A',
        customSecondary: '#123ABC'
      });
      assert.strictEqual(clamped.size, 680);
      assert.strictEqual(clamped.opacity, 0.25);
      assert.strictEqual(clamped.platterScale, 1.35);
      assert.strictEqual(clamped.trackTilt, -15);
      assert.strictEqual(clamped.glowIntensity, 1);
      assert.strictEqual(clamped.crackleLevel, 0);
      assert.strictEqual(clamped.scratchSensitivity, 45);
      assert.strictEqual(clamped.customAccent, '#ff00aa');
      assert.strictEqual(clamped.customSecondary, '#123abc');

      const lowClamp = store.update({ size: 10, opacity: 99, platterScale: 0.1, trackTilt: 50, glowIntensity: -5, crackleLevel: 99, scratchSensitivity: 0.1 });
      assert.strictEqual(lowClamp.size, 180);
      assert.strictEqual(lowClamp.opacity, 1);
      assert.strictEqual(lowClamp.platterScale, 0.65);
      assert.strictEqual(lowClamp.trackTilt, 15);
      assert.strictEqual(lowClamp.glowIntensity, 0);
      assert.strictEqual(lowClamp.crackleLevel, 0.6);
      assert.strictEqual(lowClamp.scratchSensitivity, 2);

      // Multi-monitor negative x/y preservation across save + reload
      store.update({ x: -1920, y: -1080, layerMode: 'wallpaper' });
      const reloaded = new SettingsStore();
      assert.strictEqual(reloaded.getAll().x, -1920, 'Negative x must be preserved');
      assert.strictEqual(reloaded.getAll().y, -1080, 'Negative y must be preserved');
      assert.strictEqual(reloaded.getAll().alwaysOnTop, false, 'alwaysOnTop should follow layerMode');

      // Preset cap & sanitization (30 submitted -> capped at MAX_USER_PRESETS)
      const manyPresets = [];
      for (let i = 0; i < MAX_USER_PRESETS + 10; i++) {
        manyPresets.push({
          id: i < 2 ? 'dup-id' : `id-${i}`,
          name: `Preset\u0000 ${i}`,
          updatedAt: 1700000000000 + i,
          config: {
            opacity: 0.8,
            glowIntensity: 2, // should clamp to 1
            x: 100, // non-visual: must be stripped
            videoPath: 'C:/bad.mp4' // non-visual: must be stripped
          }
        });
      }
      // Prepend invalid preset (blank name)
      manyPresets.unshift({ id: 'blank', name: '   ', config: {} });
      const withPresets = store.update({ userPresets: manyPresets });
      assert.strictEqual(withPresets.userPresets.length, MAX_USER_PRESETS, `Expected cap of ${MAX_USER_PRESETS}`);
      assert.strictEqual(withPresets.userPresets[0].name, 'Preset 0', 'Control chars should be stripped');
      assert.notStrictEqual(withPresets.userPresets[0].id, withPresets.userPresets[1].id, 'Duplicate IDs must be deduped');
      assert.strictEqual(withPresets.userPresets[0].config.glowIntensity, 1, 'Preset config must clamp values');
      assert.strictEqual(withPresets.userPresets[0].config.x, undefined, 'Non-visual keys must be stripped from preset config');
      assert.strictEqual(withPresets.userPresets[0].config.videoPath, undefined, 'videoPath must be stripped from preset config');

      // Legacy scratchSensitivity: 3.5 migration on load
      fs.writeFileSync(
        path.join(tmpDir, 'settings.json'),
        JSON.stringify({ x: -300, y: -200, scratchSensitivity: 3.5 }),
        'utf8'
      );
      const migrated = new SettingsStore();
      assert.strictEqual(migrated.getAll().scratchSensitivity, DEFAULT_SETTINGS.scratchSensitivity);
      assert.strictEqual(migrated.getAll().x, -300);
      assert.strictEqual(migrated.getAll().y, -200);

      return `invalid/clamp/neg-xy/preset-cap(${MAX_USER_PRESETS})/migrate OK`;
    } finally {
      Module._load = origLoad;
      delete require.cache[require.resolve(settingsPath)];
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // ── Suite 7: Audio DSP & FFT Node VM Smoke Test ────────────────────────────

  await runSuite(7, 'Audio DSP & FFT Smoke', () => {
    const sampleRates = [44100, 48000, 96000];
    const processorCode = fs.readFileSync(path.join(ROOT, 'renderer', 'scratch-processor.js'), 'utf8');
    const engineCode = fs.readFileSync(path.join(ROOT, 'renderer', 'scratch-engine.js'), 'utf8');

    function makeStereoSinePcm(sr, freqHz, frames, amplitude = 0.5) {
      const buf = new ArrayBuffer(frames * 4);
      const i16 = new Int16Array(buf);
      for (let i = 0; i < frames; i++) {
        const s = Math.sin((2 * Math.PI * freqHz * i) / sr) * amplitude;
        const v = Math.max(-32767, Math.min(32767, Math.round(s * 32767)));
        i16[i * 2] = v;
        i16[i * 2 + 1] = v;
      }
      return buf;
    }

    for (const sr of sampleRates) {
      // 7a. VinylScratchProcessor test
      let ProcessorClass = null;
      const levels = [];
      class MockAudioWorkletProcessor {
        constructor() {
          this.port = {
            onmessage: null,
            postMessage: (msg) => {
              if (msg && msg.type === 'level') levels.push(msg);
            }
          };
        }
      }
      const procSandbox = {
        AudioWorkletProcessor: MockAudioWorkletProcessor,
        sampleRate: sr,
        registerProcessor: (_name, cls) => {
          ProcessorClass = cls;
        }
      };
      vm.runInNewContext(processorCode, procSandbox, { filename: 'renderer/scratch-processor.js' });
      assert(typeof ProcessorClass === 'function', 'VinylScratchProcessor not registered');

      const proc = new ProcessorClass();
      proc.port.onmessage({ data: { type: 'format', sampleRate: sr } });

      assert.strictEqual(proc.sourceSampleRate, sr);
      assert.strictEqual(proc.bufferFrames, Math.floor(sr * proc.bufferSeconds));
      const expectedBassAlpha = 1 - Math.exp((-2 * Math.PI * 165) / sr);
      assert(Math.abs(proc.bassAlpha - expectedBassAlpha) < 1e-12, `bassAlpha mismatch at ${sr} Hz`);
      assert.strictEqual(proc.rmsTargetFrames, Math.max(256, Math.round(sr * 0.033)));

      // Feed 0.1s of 440 Hz stereo PCM
      const pcmBuf = makeStereoSinePcm(sr, 440, Math.round(sr * 0.1), 0.5);
      proc.port.onmessage({ data: { type: 'pcm', buffer: pcmBuf } });
      assert(levels.length > 0, `Expected level messages at ${sr} Hz`);
      for (const lv of levels) {
        assert(Number.isFinite(lv.rms) && lv.rms >= 0, `Invalid rms at ${sr} Hz: ${lv.rms}`);
        assert(Number.isFinite(lv.bass) && lv.bass >= 0, `Invalid bass at ${sr} Hz: ${lv.bass}`);
      }

      // Run process() blocks through playing+crackle, reverse scratch, forward micro-grain scratch, release
      const blockSize = 128;
      const outL = new Float32Array(blockSize);
      const outR = new Float32Array(blockSize);
      const checkOutputs = (phase) => {
        for (let i = 0; i < blockSize; i++) {
          assert(Number.isFinite(outL[i]) && Math.abs(outL[i]) <= 1.0, `Bad outL (${phase}, ${sr}Hz): ${outL[i]}`);
          assert(Number.isFinite(outR[i]) && Math.abs(outR[i]) <= 1.0, `Bad outR (${phase}, ${sr}Hz): ${outR[i]}`);
        }
      };

      proc.port.onmessage({ data: { type: 'playing', isPlaying: true } });
      proc.port.onmessage({ data: { type: 'crackle', level: 0.38 } });
      for (let b = 0; b < 4; b++) {
        assert.strictEqual(proc.process([], [[outL, outR]]), true);
        checkOutputs('crackle');
      }

      proc.port.onmessage({ data: { type: 'start_scratch' } });
      for (const rate of [-2.5, -0.5, 0, 0.25, 1.5, 6.0]) {
        proc.port.onmessage({ data: { type: 'velocity', rate } });
        for (let b = 0; b < 4; b++) {
          assert.strictEqual(proc.process([], [[outL, outR]]), true);
          checkOutputs(`scratch@${rate}`);
        }
      }
      proc.port.onmessage({ data: { type: 'end_scratch' } });
      for (let b = 0; b < 4; b++) {
        assert.strictEqual(proc.process([], [[outL, outR]]), true);
        checkOutputs('release');
      }

      // 7b. ScratchEngine FFT visualizer smoke test
      let fakeNow = 1000;
      const engSandbox = {
        window: {},
        performance: { now: () => fakeNow },
        console
      };
      vm.runInNewContext(engineCode, engSandbox, { filename: 'renderer/scratch-engine.js' });
      assert(typeof engSandbox.window.ScratchEngine === 'function', 'ScratchEngine not attached to window');

      const eng = new engSandbox.window.ScratchEngine();
      eng.setSourceSampleRate(sr);
      eng.setVisualizerEnabled(true);

      const fftBuf = makeStereoSinePcm(sr, 1000, 4096, 0.7);
      eng.pushPcm(new Uint8Array(fftBuf));

      const bands = new Float32Array(64);
      const hasEnergy = eng.sampleSpectrum(bands, 1 / 60);
      assert.strictEqual(hasEnergy, true, `Expected FFT energy at ${sr} Hz`);
      let maxBand = 0;
      for (let i = 0; i < bands.length; i++) {
        assert(Number.isFinite(bands[i]) && bands[i] >= 0 && bands[i] <= 1, `Bad FFT band[${i}] at ${sr} Hz: ${bands[i]}`);
        if (bands[i] > maxBand) maxBand = bands[i];
      }
      assert(maxBand > 0.2, `Expected clear FFT peak for 1 kHz sine at ${sr} Hz, got ${maxBand}`);

      eng.setVisualizerEnabled(false);
      const zeroBands = new Float32Array(64);
      assert.strictEqual(eng.sampleSpectrum(zeroBands, 1 / 60), false);
      assert.strictEqual(zeroBands.reduce((a, b) => a + b, 0), 0);
    }

    return `${sampleRates.map((r) => `${r / 1000}kHz`).join('/')} DSP+FFT OK`;
  });

  // ── Suite 8: Electron Helper Unit Tests ────────────────────────────────────

  await runSuite(8, 'Electron Helper Unit Tests', async () => {
    const {
      parseByteRange,
      getMimeType,
      createMediaProtocolHandler
    } = require(path.join(ROOT, 'electron', 'media-protocol.js'));
    const {
      MIN_WIDGET_SIZE,
      MAX_WIDGET_SIZE,
      getWindowDimensions,
      clampWidgetSize,
      ensureOnScreen,
      isPointInsideWidget,
      sanitizeCustomHudBounds,
      getAppIcon
    } = require(path.join(ROOT, 'electron', 'window-helpers.js'));
    const {
      escapeMenuLabel,
      buildContextMenuTemplate,
      buildTrayMenuTemplate
    } = require(path.join(ROOT, 'electron', 'menu-builder.js'));
    const { TRANSLATIONS, LANGUAGES } = require(path.join(ROOT, 'electron', 'i18n.js'));

    // 8a. media-protocol.js
    assert.strictEqual(parseByteRange(null, 100), null);
    assert.strictEqual(parseByteRange('', 100), null);
    assert.deepStrictEqual(parseByteRange('bytes=0-9', 100), { start: 0, end: 9 });
    assert.deepStrictEqual(parseByteRange('bytes=10-', 100), { start: 10, end: 99 });
    assert.deepStrictEqual(parseByteRange('bytes=-10', 100), { start: 90, end: 99 });
    assert.deepStrictEqual(parseByteRange('bytes=-500', 100), { start: 0, end: 99 });
    assert.deepStrictEqual(parseByteRange('bytes=90-500', 100), { start: 90, end: 99 });
    assert.deepStrictEqual(parseByteRange('items=0-5', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=-', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=abc-def', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=20-10', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=100-', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=-0', 100), { invalid: true });
    assert.deepStrictEqual(parseByteRange('bytes=0-1', 0), { invalid: true });

    assert.strictEqual(getMimeType('clip.mp4'), 'video/mp4');
    assert.strictEqual(getMimeType('clip.M4V'), 'video/mp4');
    assert.strictEqual(getMimeType('clip.webm'), 'video/webm');
    assert.strictEqual(getMimeType('clip.mov'), 'video/quicktime');
    assert.strictEqual(getMimeType('clip.mkv'), 'video/x-matroska');
    assert.strictEqual(getMimeType('clip.avi'), 'video/x-msvideo');
    assert.strictEqual(getMimeType('notes.txt'), 'application/octet-stream');

    const tmpMediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'music-vinyl-media-'));
    const sampleFile = path.join(tmpMediaDir, 'sample.mp4');
    const missingFile = path.join(tmpMediaDir, 'missing.mp4');
    const samplePayload = Buffer.from('0123456789ABCDEF'); // 16 bytes
    let headStatusLabel = 'HEAD:skip';

    try {
      fs.writeFileSync(sampleFile, samplePayload);
      let activePath = sampleFile;
      const handler = createMediaProtocolHandler({ getActiveVideoPath: () => activePath });
      const makeUrl = (p) => `vinyl-media://video?path=${encodeURIComponent(p)}`;

      // 405 POST
      const postRes = await handler(new Request(makeUrl(sampleFile), { method: 'POST' }));
      assert.strictEqual(postRes.status, 405, `Expected 405 for POST, got ${postRes.status}`);
      assert.strictEqual(postRes.headers.get('x-content-type-options'), 'nosniff');

      // 403 wrong path & missing path
      const wrongRes = await handler(new Request(makeUrl(missingFile)));
      assert.strictEqual(wrongRes.status, 403, `Expected 403 for wrong path, got ${wrongRes.status}`);
      assert.strictEqual(wrongRes.headers.get('x-content-type-options'), 'nosniff');

      const noParamRes = await handler(new Request('vinyl-media://video'));
      assert.strictEqual(noParamRes.status, 403, `Expected 403 for missing ?path, got ${noParamRes.status}`);
      assert.strictEqual(noParamRes.headers.get('x-content-type-options'), 'nosniff');

      // 404 missing file
      activePath = missingFile;
      const notFoundRes = await handler(new Request(makeUrl(missingFile)));
      assert.strictEqual(notFoundRes.status, 404, `Expected 404 for missing file, got ${notFoundRes.status}`);
      assert.strictEqual(notFoundRes.headers.get('x-content-type-options'), 'nosniff');

      // Restore active file
      activePath = sampleFile;

      // 416 bad range
      const badRangeRes = await handler(
        new Request(makeUrl(sampleFile), { headers: { Range: 'bytes=999-1000' } })
      );
      assert.strictEqual(badRangeRes.status, 416, `Expected 416 for bad range, got ${badRangeRes.status}`);
      assert.strictEqual(badRangeRes.headers.get('content-range'), `bytes */${samplePayload.length}`);
      assert.strictEqual(badRangeRes.headers.get('x-content-type-options'), 'nosniff');

      // 206 partial
      const partialRes = await handler(
        new Request(makeUrl(sampleFile), { headers: { Range: 'bytes=2-5' } })
      );
      assert.strictEqual(partialRes.status, 206, `Expected 206 for valid range, got ${partialRes.status}`);
      assert.strictEqual(partialRes.headers.get('content-range'), `bytes 2-5/${samplePayload.length}`);
      assert.strictEqual(partialRes.headers.get('content-length'), '4');
      assert.strictEqual(partialRes.headers.get('accept-ranges'), 'bytes');
      assert.strictEqual(partialRes.headers.get('content-type'), 'video/mp4');
      assert.strictEqual(partialRes.headers.get('x-content-type-options'), 'nosniff');
      const partialBody = Buffer.from(await partialRes.arrayBuffer());
      assert.strictEqual(partialBody.toString('utf8'), '2345');

      // 200 full
      const fullRes = await handler(new Request(makeUrl(sampleFile)));
      assert.strictEqual(fullRes.status, 200, `Expected 200 for full GET, got ${fullRes.status}`);
      assert.strictEqual(fullRes.headers.get('content-length'), String(samplePayload.length));
      assert.strictEqual(fullRes.headers.get('accept-ranges'), 'bytes');
      assert.strictEqual(fullRes.headers.get('content-type'), 'video/mp4');
      assert.strictEqual(fullRes.headers.get('x-content-type-options'), 'nosniff');
      const fullBody = Buffer.from(await fullRes.arrayBuffer());
      assert(fullBody.equals(samplePayload), 'Full GET body mismatch');

      // HEAD: empty body if supported (200), otherwise 405
      const headRes = await handler(new Request(makeUrl(sampleFile), { method: 'HEAD' }));
      assert.strictEqual(headRes.headers.get('x-content-type-options'), 'nosniff');
      if (headRes.status === 200) {
        const headBody = await headRes.arrayBuffer();
        assert.strictEqual(headBody.byteLength, 0, 'HEAD 200 response must have empty body');
        assert.strictEqual(headRes.headers.get('content-length'), String(samplePayload.length));
        assert.strictEqual(headRes.headers.get('content-type'), 'video/mp4');
        headStatusLabel = 'HEAD:200';
      } else {
        assert.strictEqual(headRes.status, 405, `Expected HEAD to be 200 or 405, got ${headRes.status}`);
        headStatusLabel = 'HEAD:405';
      }
    } finally {
      fs.rmSync(tmpMediaDir, { recursive: true, force: true });
    }

    // 8b. window-helpers.js
    const dims = getWindowDimensions(340);
    assert.deepStrictEqual(dims, { width: Math.round(340 * 1.34), height: Math.round(340 * 1.18) });
    assert.strictEqual(clampWidgetSize(10), MIN_WIDGET_SIZE);
    assert.strictEqual(clampWidgetSize(9999), MAX_WIDGET_SIZE);
    assert.strictEqual(clampWidgetSize(300.6), 301);
    assert.strictEqual(clampWidgetSize(120, 200, 400), 200);

    const mockScreen = {
      getAllDisplays: () => [
        { workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
        { workArea: { x: -1920, y: 0, width: 1920, height: 1040 } }
      ],
      getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } })
    };
    assert.deepStrictEqual(ensureOnScreen(100, 120, 400, 350, mockScreen), { x: 100, y: 120 });
    assert.deepStrictEqual(ensureOnScreen(-800, 200, 400, 350, mockScreen), { x: -800, y: 200 });
    const recoveredLeft = ensureOnScreen(-5000, 4000, 400, 350, mockScreen);
    assert.deepStrictEqual(recoveredLeft, { x: -1920, y: 1040 - 350 }, 'Should clamp to nearest left monitor');
    const recoveredRight = ensureOnScreen(5000, -400, 400, 350, mockScreen);
    assert.deepStrictEqual(recoveredRight, { x: 1920 - 400, y: 0 }, 'Should clamp to nearest primary monitor');
    const recoveredEmpty = ensureOnScreen(5000, 4000, 400, 350, {
      getAllDisplays: () => [],
      getPrimaryDisplay: mockScreen.getPrimaryDisplay
    });
    assert.deepStrictEqual(recoveredEmpty, { x: 1920 - 400, y: 1040 - 350 }, 'Empty displays falls back to primary');

    assert.deepStrictEqual(sanitizeCustomHudBounds({ x: 10, y: 20, width: 180, height: 42 }), {
      x: 10,
      y: 20,
      width: 180,
      height: 42
    });
    assert.strictEqual(sanitizeCustomHudBounds(null), null);
    assert.strictEqual(sanitizeCustomHudBounds({ x: NaN, y: 0, width: 10, height: 10 }), null);
    assert.strictEqual(sanitizeCustomHudBounds({ x: 0, y: 0, width: 0, height: 10 }), null);
    assert.strictEqual(sanitizeCustomHudBounds({ x: 0, y: 0, width: 10, height: -2 }), null);
    assert.strictEqual(sanitizeCustomHudBounds({ x: '0', y: 0, width: 10, height: 10 }), null);

    const wSize = 340;
    const { width: ww, height: wh } = getWindowDimensions(wSize);
    const widgetSettings = { size: wSize, platterScale: 1, showTonearm: true, showMiniControls: true };
    assert.strictEqual(
      isPointInsideWidget({ lx: -5, ly: 10, width: ww, height: wh, settings: widgetSettings }),
      false
    );
    assert.strictEqual(
      isPointInsideWidget({ lx: ww * 0.415, ly: wh * 0.48, width: ww, height: wh, settings: widgetSettings }),
      true
    );
    assert.strictEqual(
      isPointInsideWidget({
        lx: 10,
        ly: 10,
        width: ww,
        height: wh,
        settings: { ...widgetSettings, showTonearm: false, showMiniControls: false }
      }),
      false
    );
    const hudBox = { x: 20, y: 20, width: 80, height: 30 };
    assert.strictEqual(
      isPointInsideWidget({
        lx: 40,
        ly: 35,
        width: ww,
        height: wh,
        settings: { ...widgetSettings, showTonearm: false, showMiniControls: true },
        customHudBounds: hudBox
      }),
      true
    );
    assert.strictEqual(
      isPointInsideWidget({
        lx: 40,
        ly: 35,
        width: ww,
        height: wh,
        settings: { ...widgetSettings, showTonearm: false, showMiniControls: false },
        customHudBounds: hudBox
      }),
      false
    );

    // getAppIcon: ico on win32, png on non-win32, fallback procedural PNG when missing/empty
    const makeFakeNativeImage = (empty = false) => ({
      calls: [],
      createFromPath(p) {
        this.calls.push({ type: 'path', value: p });
        return { kind: 'path', value: p, isEmpty: () => empty };
      },
      createFromBuffer(buf) {
        this.calls.push({ type: 'buffer', value: buf });
        return { kind: 'buffer', value: buf, isEmpty: () => false };
      }
    });
    const fakeBase = path.join('C:', 'fake-app');
    const winFs = {
      existsSync: (p) => p.endsWith('icon.ico') || p.endsWith('icon.png')
    };
    const niWin = makeFakeNativeImage(false);
    const winIcon = getAppIcon({ nativeImage: niWin, baseDir: fakeBase, platform: 'win32', fsModule: winFs });
    assert.strictEqual(winIcon.kind, 'path');
    assert(winIcon.value.endsWith('icon.ico'), 'win32 should prefer icon.ico');

    const niLinux = makeFakeNativeImage(false);
    const linuxIcon = getAppIcon({ nativeImage: niLinux, baseDir: fakeBase, platform: 'linux', fsModule: winFs });
    assert.strictEqual(linuxIcon.kind, 'path');
    assert(linuxIcon.value.endsWith('icon.png'), 'linux should use icon.png');

    const niFallback = makeFakeNativeImage(false);
    const fallbackIcon = getAppIcon({
      nativeImage: niFallback,
      baseDir: fakeBase,
      platform: 'win32',
      fsModule: { existsSync: () => false }
    });
    assert.strictEqual(fallbackIcon.kind, 'buffer', 'Should fall back to procedural tray icon buffer');
    assert.deepStrictEqual([...fallbackIcon.value.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

    const niEmptyFallback = makeFakeNativeImage(true);
    const emptyFallbackIcon = getAppIcon({
      nativeImage: niEmptyFallback,
      baseDir: fakeBase,
      platform: 'win32',
      fsModule: winFs
    });
    assert.strictEqual(emptyFallbackIcon.kind, 'buffer', 'Empty image should fall back to procedural icon');

    // 8c. menu-builder.js
    assert.strictEqual(escapeMenuLabel('Rock & Roll', true), 'Rock && Roll');
    assert.strictEqual(escapeMenuLabel('Rock & Roll', false), 'Rock & Roll');
    assert.strictEqual(escapeMenuLabel(null, true), '');
    assert.strictEqual(escapeMenuLabel(undefined, true), '');

    const noop = () => {};
    const sampleCatalog = [{ id: 'gta6-vice-sunset', name: 'Vice Sunset', category: 'gta6' }];
    const baseMenuOpts = {
      settings: {
        themeId: 'gta6-vice-sunset',
        userPresets: [],
        showProgressRing: true,
        showMiniControls: true,
        showVinylParticles: true,
        layerMode: 'top',
        lockPageTitle: false,
        artMode: 'picture',
        showTonearm: true,
        showTrackToast: true,
        crackleLevel: 0,
        scratchSensitivity: 12,
        videoRotate: true,
        videoPath: null,
        preferredAppId: null,
        size: 340,
        language: 'en',
        pinned: false,
        clickThroughLock: false
      },
      t: TRANSLATIONS.en,
      isWin: true,
      languages: LANGUAGES,
      catalog: sampleCatalog,
      getThemeDisplayName: (theme) => theme.name,
      sanitizePresetConfig: (cfg) => cfg,
      latestLayerState: { windows: [] },
      activeTargetHwnd: null,
      onSendCommand: noop,
      onOpenCustomizer: noop,
      onApplyTheme: noop,
      onApplyPreset: noop,
      onUpdateSettings: noop,
      onResetVisuals: noop,
      onSetLayerMode: noop,
      onLockBehindLayer: noop,
      onToggleLockPageTitle: noop,
      onSetPreferredSession: noop,
      onPickVideoFile: noop,
      onResizeWidget: noop,
      onChangeLanguage: noop,
      onCenterWidget: noop,
      onToggleVisibility: noop,
      onQuit: noop
    };

    const populatedMeta = {
      title: 'Rock & Roll',
      artist: 'DJ Test',
      status: 'Playing',
      sessions: [{ appId: 'spotify.exe', title: 'Rock & Roll' }]
    };
    const ctxPop = buildContextMenuTemplate({
      ...baseMenuOpts,
      mediaMeta: populatedMeta,
      latestMediaState: null
    });
    assert(Array.isArray(ctxPop) && ctxPop.length > 5);
    assert.strictEqual(ctxPop[0].label, 'Rock && Roll — DJ Test');
    assert.strictEqual(ctxPop[2].label, TRANSLATIONS.en.pause);

    // Critical: empty {} mediaMeta must NOT crash OR shadow latestMediaState
    const ctxEmptyObj = buildContextMenuTemplate({
      ...baseMenuOpts,
      mediaMeta: {},
      latestMediaState: { title: 'Fallback Song', artist: 'Fallback Artist', status: 'Playing', sessions: [] }
    });
    assert.strictEqual(
      ctxEmptyObj[0].label,
      'Fallback Song — Fallback Artist',
      'Empty {} mediaMeta must not shadow latestMediaState'
    );
    assert.strictEqual(ctxEmptyObj[2].label, TRANSLATIONS.en.pause);

    const ctxNull = buildContextMenuTemplate({
      ...baseMenuOpts,
      mediaMeta: null,
      latestMediaState: null
    });
    assert.strictEqual(ctxNull[0].label, TRANSLATIONS.en.noMedia);

    const trayWin = buildTrayMenuTemplate({ ...baseMenuOpts, isVisible: true });
    assert.strictEqual(trayWin[0].label, TRANSLATIONS.en.hideVinyl);
    const trayMac = buildTrayMenuTemplate({ ...baseMenuOpts, isVisible: false, isWin: false });
    assert.strictEqual(trayMac[0].label, TRANSLATIONS.en.showVinyl);

    // 8d. platform-bridge.js
    const bridgePath = path.join(ROOT, 'electron', 'platform-bridge.js');
    const origLoad = Module._load;
    let activeExecs = 0;
    let maxActiveExecs = 0;
    let totalExecs = 0;

    try {
      Module._load = function (request) {
        if (request === 'child_process') {
          return {
            execFile: (_cmd, _args, _opts, cb) => {
              activeExecs++;
              totalExecs++;
              if (activeExecs > maxActiveExecs) maxActiveExecs = activeExecs;
              setTimeout(() => {
                activeExecs--;
                cb(null, '');
              }, 30);
            }
          };
        }
        return origLoad.apply(this, arguments);
      };

      delete require.cache[require.resolve(bridgePath)];
      const { PlatformBridge } = require(bridgePath);

      const events = [];
      const bridge = new PlatformBridge((evt) => events.push(evt));
      bridge.platform = 'linux';

      // Overlap guard: 5 concurrent polls -> maxActiveExecs === 1
      await Promise.all([bridge.poll(), bridge.poll(), bridge.poll(), bridge.poll(), bridge.poll()]);
      assert.strictEqual(maxActiveExecs, 1, `Expected maxActive === 1, got ${maxActiveExecs}`);
      assert.strictEqual(activeExecs, 0);
      assert.strictEqual(bridge.polling, false);

      // Error recovery resets polling
      const origPollLinux = bridge.pollLinux.bind(bridge);
      const origConsoleError = console.error;
      console.error = () => {};
      try {
        bridge.pollLinux = async () => {
          throw new Error('simulated poll failure');
        };
        await bridge.poll();
        assert.strictEqual(bridge.polling, false, 'polling flag must reset after error');
      } finally {
        console.error = origConsoleError;
        bridge.pollLinux = origPollLinux;
      }

      // Subsequent poll still runs cleanly after recovery
      const execsBeforeRecovery = totalExecs;
      await bridge.poll();
      assert(totalExecs > execsBeforeRecovery, 'poll() should work again after error recovery');

      // stop() clears timers and prevents follow-up executions
      bridge.start();
      bridge.scheduleFollowUpPoll(200);
      assert(bridge.timer !== null, 'timer should be set after start()');
      assert(bridge.followUpTimer !== null, 'followUpTimer should be set after scheduleFollowUpPoll()');

      const execsAtStop = totalExecs;
      bridge.stop();
      assert.strictEqual(bridge.stopped, true);
      assert.strictEqual(bridge.polling, false);
      assert.strictEqual(bridge.timer, null, 'stop() must clear interval timer');
      assert.strictEqual(bridge.followUpTimer, null, 'stop() must clear followUpTimer');
      assert.strictEqual(totalExecs, execsAtStop);
    } finally {
      Module._load = origLoad;
      delete require.cache[require.resolve(bridgePath)];
    }

    return `media(${headStatusLabel}) + window + menu + bridge OK`;
  });

  // ── Suite 9: Cycle 2 Viral & Security Regression ───────────────────────────

  await runSuite(9, 'Cycle 2 Viral & Security Regression', () => {
    const errors = [];
    const check = (label, fn) => {
      try {
        fn();
      } catch (err) {
        errors.push(`[${label}] ${err && err.message ? err.message : String(err)}`);
      }
    };

    const toB64Url = (input) => {
      const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
      return buf
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    };

    // 9a. electron/theme-codec.js
    const codecPath = path.join(ROOT, 'electron', 'theme-codec.js');
    const settingsPath = path.join(ROOT, 'electron', 'settings.js');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'music-vinyl-codec-'));
    const origLoad = Module._load;
    let codecPassedCount = 0;

    try {
      Module._load = function (request) {
        if (request === 'electron') {
          return {
            app: {
              getPath: () => tmpDir,
              getLocale: () => 'en-US'
            }
          };
        }
        return origLoad.apply(this, arguments);
      };

      delete require.cache[require.resolve(settingsPath)];
      delete require.cache[require.resolve(codecPath)];
      const { ALLOWED_VISUAL_KEYS } = require(settingsPath);
      const codec = require(codecPath);
      const { CODE_PREFIX, MAX_CODE_LENGTH, encodeThemeCode, decodeThemeCode } = codec;

      const NON_VISUAL_KEYS = ['obsCleanMode', 'videoPath', 'userPresets', 'x', 'y'];
      const baseVisual = {
        themeId: 'gta6-vice-sunset',
        customAccent: '#FF00AA',
        customSecondary: '#50B9DE',
        glowIntensity: 0.85,
        opacity: 0.9,
        artMode: 'picture',
        showTonearm: true
      };

      // Valid round-trip (ASCII + Unicode + emoji name) + strips non-visual keys
      let validCode = '';
      check('theme-codec:roundtrip', () => {
        const unicodeName = 'Vice Nights — Café 🎧🔥';
        const dirtyInput = {
          ...baseVisual,
          obsCleanMode: true,
          videoPath: 'C:/secret/clip.mp4',
          userPresets: [{ id: 'p1', name: 'Leak', config: {} }],
          x: -120,
          y: 340
        };

        const enc = encodeThemeCode(unicodeName, dirtyInput);
        assert.strictEqual(enc.ok, true, `encodeThemeCode failed: ${enc.error}`);
        assert(enc.code.startsWith(CODE_PREFIX), 'Encoded code must start with CODE_PREFIX');
        assert.strictEqual(enc.name, unicodeName);
        for (const k of NON_VISUAL_KEYS) {
          assert.strictEqual(
            Object.prototype.hasOwnProperty.call(enc.settings, k),
            false,
            `encodeThemeCode must strip non-visual key '${k}'`
          );
        }

        const dec = decodeThemeCode(enc.code);
        assert.strictEqual(dec.ok, true, `decodeThemeCode failed: ${dec.error}`);
        assert.strictEqual(dec.name, unicodeName);
        assert.strictEqual(dec.settings.themeId, 'gta6-vice-sunset');
        assert.strictEqual(dec.settings.customAccent, '#ff00aa');
        assert.strictEqual(dec.settings.customSecondary, '#50b9de');
        assert.strictEqual(dec.settings.glowIntensity, 0.85);
        assert.strictEqual(dec.settings.opacity, 0.9);
        assert.strictEqual(dec.settings.artMode, 'picture');
        assert.strictEqual(dec.settings.showTonearm, true);
        for (const k of NON_VISUAL_KEYS) {
          assert.strictEqual(
            Object.prototype.hasOwnProperty.call(dec.settings, k),
            false,
            `decodeThemeCode must strip non-visual key '${k}'`
          );
        }

        validCode = enc.code;
        codecPassedCount++;
      });

      // Rejection cases
      check('theme-codec:rejections', () => {
        // Bad prefix
        assert.deepStrictEqual(decodeThemeCode('BAD:abc'), { ok: false, error: 'invalid_prefix' });
        assert.deepStrictEqual(decodeThemeCode('vinyl1:abc'), { ok: false, error: 'invalid_prefix' });

        // Empty
        assert.deepStrictEqual(decodeThemeCode(''), { ok: false, error: 'empty' });
        assert.deepStrictEqual(decodeThemeCode('   \t\r\n  '), { ok: false, error: 'empty' });
        assert.deepStrictEqual(decodeThemeCode(null), { ok: false, error: 'empty' });

        // Raw oversized input before trim
        const rawOversized = ' '.repeat(MAX_CODE_LENGTH * 2 + 1);
        assert.deepStrictEqual(decodeThemeCode(rawOversized), { ok: false, error: 'too_long' });
        assert.deepStrictEqual(
          decodeThemeCode(CODE_PREFIX + 'A'.repeat(MAX_CODE_LENGTH)),
          { ok: false, error: 'too_long' }
        );

        // Invalid base64url chars & bad length
        assert.deepStrictEqual(decodeThemeCode(CODE_PREFIX + 'abc$def'), { ok: false, error: 'invalid_base64' });
        assert.deepStrictEqual(decodeThemeCode(CODE_PREFIX + 'ab=='), { ok: false, error: 'invalid_base64' });
        assert.deepStrictEqual(decodeThemeCode(CODE_PREFIX + 'a'), { ok: false, error: 'invalid_base64' });

        // Non-canonical trailing bits: 'YQ' decodes to 'a' with 0 trailing bits; 'YR' sets trailing bit
        assert.deepStrictEqual(decodeThemeCode(CODE_PREFIX + 'YR'), { ok: false, error: 'invalid_base64' });

        // Invalid UTF-8 bytes
        const badUtf8B64 = toB64Url(Buffer.from([0xff, 0xfe, 0x80]));
        assert.deepStrictEqual(decodeThemeCode(CODE_PREFIX + badUtf8B64), { ok: false, error: 'invalid_base64' });

        // Wrong version
        const wrongVersion = CODE_PREFIX + toB64Url(JSON.stringify({ v: 2, n: 'Future', s: { themeId: 'obsidian-studio' } }));
        assert.deepStrictEqual(decodeThemeCode(wrongVersion), { ok: false, error: 'invalid_version' });

        // Prototype pollution keys (__proto__, constructor, prototype)
        const protoRoot = CODE_PREFIX + toB64Url('{"__proto__":{"polluted":true},"v":1,"n":"X","s":{"themeId":"obsidian-studio"}}');
        const protoNested = CODE_PREFIX + toB64Url('{"v":1,"n":"X","s":{"__proto__":{"polluted":true},"themeId":"obsidian-studio"}}');
        const ctorNested = CODE_PREFIX + toB64Url('{"v":1,"n":"X","s":{"constructor":{"polluted":true},"themeId":"obsidian-studio"}}');
        const protoPropNested = CODE_PREFIX + toB64Url('{"v":1,"n":"X","s":{"prototype":{"polluted":true},"themeId":"obsidian-studio"}}');
        assert.deepStrictEqual(decodeThemeCode(protoRoot), { ok: false, error: 'invalid_payload' });
        assert.deepStrictEqual(decodeThemeCode(protoNested), { ok: false, error: 'invalid_payload' });
        assert.deepStrictEqual(decodeThemeCode(ctorNested), { ok: false, error: 'invalid_payload' });
        assert.deepStrictEqual(decodeThemeCode(protoPropNested), { ok: false, error: 'invalid_payload' });
        assert.strictEqual(({}).polluted, undefined, 'Object.prototype must not be polluted');

        const encProto = JSON.parse('{"__proto__":{"polluted":true},"themeId":"obsidian-studio"}');
        assert.deepStrictEqual(encodeThemeCode('Bad', encProto), { ok: false, error: 'invalid_payload' });
        assert.deepStrictEqual(encodeThemeCode('Bad', { constructor: {}, themeId: 'obsidian-studio' }), { ok: false, error: 'invalid_payload' });
        assert.deepStrictEqual(encodeThemeCode('Bad', { prototype: {}, themeId: 'obsidian-studio' }), { ok: false, error: 'invalid_payload' });

        // Non-visual-only keys
        const nonVisualOnly = { obsCleanMode: true, videoPath: 'C:/x.mp4', userPresets: [], x: 10, y: 20 };
        assert.deepStrictEqual(encodeThemeCode('NV', nonVisualOnly), { ok: false, error: 'no_valid_keys' });
        const nonVisualCode = CODE_PREFIX + toB64Url(JSON.stringify({ v: 1, n: 'NV', s: nonVisualOnly }));
        assert.deepStrictEqual(decodeThemeCode(nonVisualCode), { ok: false, error: 'no_valid_keys' });

        codecPassedCount++;
      });

      // Name sanitization: bidi overrides, C0/C1 controls, zero-width chars, lone surrogates, 45 -> 40 emoji slice
      check('theme-codec:name-sanitization', () => {
        const loneSurrogateRe = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
        // Keep high/low lone surrogates separated so they don't form a valid UTF-16 surrogate pair
        const dirtyName = 'A\u202a\u202e\u2066\u2069\u200e\u200fB\u0000\u001f\u007f\u0080\u009fC\u200b\u200c\u200d\ufeffD\ud800E\udc00F\ud83dG';
        const encDirty = encodeThemeCode(dirtyName, { themeId: 'obsidian-studio' });
        assert.strictEqual(encDirty.ok, true);
        assert.strictEqual(encDirty.name, 'ABCDEFG', `Expected control/bidi/ZW/surrogates stripped, got ${JSON.stringify(encDirty.name)}`);
        const decDirty = decodeThemeCode(encDirty.code);
        assert.strictEqual(decDirty.ok, true);
        assert.strictEqual(decDirty.name, 'ABCDEFG');

        const fortyFiveEmojis = '🎧'.repeat(45);
        const encEmoji = encodeThemeCode(fortyFiveEmojis, { themeId: 'obsidian-studio' });
        assert.strictEqual(encEmoji.ok, true);
        assert.strictEqual(Array.from(encEmoji.name).length, 40, 'Must slice 45 emojis to 40 codepoints');
        assert.strictEqual(encEmoji.name, '🎧'.repeat(40), 'Sliced emojis must remain intact');
        assert.strictEqual(loneSurrogateRe.test(encEmoji.name), false, 'Sliced emoji name must contain no lone surrogates');

        const decEmoji = decodeThemeCode(encEmoji.code);
        assert.strictEqual(decEmoji.ok, true);
        assert.strictEqual(Array.from(decEmoji.name).length, 40);
        assert.strictEqual(decEmoji.name, '🎧'.repeat(40));
        assert.strictEqual(loneSurrogateRe.test(decEmoji.name), false);

        codecPassedCount++;
      });

      // Fail-closed when settings.js cannot load
      check('theme-codec:sanitizer-unavailable', () => {
        const prevLoad = Module._load;
        try {
          Module._load = function (request) {
            if (request === './settings' || request === settingsPath) {
              throw new Error('simulated settings.js load failure');
            }
            return prevLoad.apply(this, arguments);
          };
          delete require.cache[require.resolve(codecPath)];
          const isolatedCodec = require(codecPath);
          const payloadCode = validCode || (CODE_PREFIX + toB64Url(JSON.stringify({ v: 1, n: 'Test', s: { themeId: 'obsidian-studio' } })));
          const res = isolatedCodec.decodeThemeCode(payloadCode, undefined, ALLOWED_VISUAL_KEYS);
          assert.deepStrictEqual(res, { ok: false, error: 'sanitizer_unavailable' });
          codecPassedCount++;
        } finally {
          Module._load = prevLoad;
          delete require.cache[require.resolve(codecPath)];
        }
      });
    } finally {
      Module._load = origLoad;
      delete require.cache[require.resolve(codecPath)];
      delete require.cache[require.resolve(settingsPath)];
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // 9b. electron/i18n.js coverage vs customizer.html & customizer.js
    const customizerHtmlPath = path.join(ROOT, 'renderer', 'customizer.html');
    const customizerJsPath = path.join(ROOT, 'renderer', 'customizer.js');
    const appJsPath = path.join(ROOT, 'renderer', 'app.js');

    const customizerHtmlRaw = fs.readFileSync(customizerHtmlPath, 'utf8');
    const customizerHtmlNoComments = customizerHtmlRaw.replace(/<!--[\s\S]*?-->/g, '');
    const customizerJsRaw = fs.readFileSync(customizerJsPath, 'utf8');
    const customizerJsNoComments = stripJsComments(customizerJsRaw);
    const appJsRaw = fs.readFileSync(appJsPath, 'utf8');
    const appJsNoComments = stripJsComments(appJsRaw);

    let i18nSummary = '';
    check('i18n:customizer-and-locales', () => {
      const { TRANSLATIONS, LANGUAGES, getTranslations } = require(path.join(ROOT, 'electron', 'i18n.js'));
      const en = TRANSLATIONS.en;
      const ptBR = TRANSLATIONS['pt-BR'];
      assert(en && typeof en === 'object', 'Missing TRANSLATIONS.en');
      assert(ptBR && typeof ptBR === 'object', 'Missing TRANSLATIONS["pt-BR"]');
      assert.strictEqual(LANGUAGES.length, 10, `Expected 10 locales, got ${LANGUAGES.length}`);

      const htmlKeys = [...new Set([...customizerHtmlNoComments.matchAll(/\bdata-i18n="([^"]+)"/g)].map((m) => m[1]))];
      const themeCodeKeys = [...new Set([...customizerJsNoComments.matchAll(/\bstudioThemeCode[A-Za-z0-9_]*/g)].map((m) => m[0]))];
      assert(htmlKeys.length > 0, 'Expected data-i18n keys in renderer/customizer.html');
      assert(themeCodeKeys.length > 0, 'Expected studioThemeCode* keys in renderer/customizer.js');

      const requiredKeys = [...new Set([...htmlKeys, ...themeCodeKeys])];
      const missingEn = [];
      const missingPt = [];
      for (const key of requiredKeys) {
        if (typeof en[key] !== 'string' || !en[key].trim()) missingEn.push(key);
        if (typeof ptBR[key] !== 'string' || !ptBR[key].trim()) missingPt.push(key);
      }

      const localeGaps = [];
      const enKeys = Object.keys(en);
      for (const lang of LANGUAGES) {
        const resolved = getTranslations(lang.code);
        assert.strictEqual(resolved._lang, lang.code, `getTranslations(${lang.code}) returned wrong _lang: ${resolved._lang}`);
        for (const key of enKeys) {
          if (typeof resolved[key] !== 'string' || !resolved[key].trim()) {
            localeGaps.push(`${lang.code}.${key}`);
          }
        }
      }

      const parts = [];
      if (missingEn.length > 0) parts.push(`missing in en (${missingEn.length}): ${missingEn.join(', ')}`);
      if (missingPt.length > 0) parts.push(`missing in pt-BR (${missingPt.length}): ${missingPt.join(', ')}`);
      if (localeGaps.length > 0) parts.push(`locale inheritance gaps (${localeGaps.length}): ${localeGaps.join(', ')}`);
      if (parts.length > 0) {
        throw new Error(parts.join('; '));
      }
      i18nSummary = `${requiredKeys.length} keys + ${LANGUAGES.length} locales`;
    });

    // 9c. renderer/customizer.js & renderer/customizer.html hygiene & security
    check('customizer:hygiene-and-security', () => {
      assert.strictEqual(
        /\b(?:showHoverControls|showParticles)\b/.test(customizerJsNoComments),
        false,
        'Stale showHoverControls/showParticles reference found in renderer/customizer.js'
      );
      assert.strictEqual(
        /\b(?:showHoverControls|showParticles)\b/.test(customizerHtmlNoComments),
        false,
        'Stale showHoverControls/showParticles reference found in renderer/customizer.html'
      );

      // Zero inline event handlers in HTML tags
      const inlineHandlers = [];
      const tagRe = /<[a-zA-Z][^>]*>/g;
      let tm;
      while ((tm = tagRe.exec(customizerHtmlNoComments)) !== null) {
        const handlerMatches = tm[0].match(/\s(on[a-z]+)\s*=/gi);
        if (handlerMatches) inlineHandlers.push(...handlerMatches.map((s) => s.trim()));
      }
      assert.strictEqual(inlineHandlers.length, 0, `Inline event handler(s) in customizer.html: ${inlineHandlers.join(', ')}`);

      // Zero external CDN URLs (allow W3C SVG XML namespace only)
      const ALLOWED_NS_URLS = new Set(['http://www.w3.org/2000/svg']);
      const htmlUrls = [...customizerHtmlNoComments.matchAll(/https?:\/\/[^\s"'<>)]+/gi)]
        .map((m) => m[0])
        .filter((u) => !ALLOWED_NS_URLS.has(u));
      const jsUrls = [...customizerJsNoComments.matchAll(/https?:\/\/[^\s"'<>)]+/gi)]
        .map((m) => m[0])
        .filter((u) => !ALLOWED_NS_URLS.has(u));
      assert.strictEqual(htmlUrls.length, 0, `External URL(s) in customizer.html: ${htmlUrls.join(', ')}`);
      assert.strictEqual(jsUrls.length, 0, `External URL(s) in customizer.js: ${jsUrls.join(', ')}`);
    });

    // 9d. renderer/app.js share disc, emoji-safe ellipsizeText, and obsCleanMode guards
    check('app:share-disc-emoji-obs', () => {
      assert(
        /\bfunction\s+drawProceduralShareDisc\b/.test(appJsNoComments),
        'drawProceduralShareDisc function missing from renderer/app.js'
      );
      assert.strictEqual(
        /geom\.R\s*\*\s*1\.24/.test(appJsNoComments),
        false,
        'Legacy geom.R * 1.24 crop still present in renderer/app.js'
      );

      const ellipsizeMatch = /function\s+ellipsizeText\s*\([^)]*\)\s*\{([\s\S]*?)^\s{2}\}/m.exec(appJsNoComments);
      assert(ellipsizeMatch, 'ellipsizeText function not found in renderer/app.js');
      assert(
        /\bArray\.from\s*\(/.test(ellipsizeMatch[1]),
        'ellipsizeText must use Array.from for emoji-safe truncation'
      );

      const showToastMatch = /function\s+showToast\s*\([^)]*\)\s*\{([\s\S]{0,240})/.exec(appJsNoComments);
      assert(showToastMatch, 'showToast function not found in renderer/app.js');
      assert(
        /\bobsCleanMode\b/.test(showToastMatch[1]),
        'showToast must guard against settings.obsCleanMode'
      );

      const lShortcutMatch = /e\.key\s*===\s*'l'\s*\|\|\s*e\.key\s*===\s*'L'\)\s*\{([\s\S]{0,160})/.exec(appJsNoComments);
      assert(lShortcutMatch, 'L keyboard shortcut handler not found in renderer/app.js');
      assert(
        /\bobsCleanMode\b/.test(lShortcutMatch[1]),
        'L keyboard shortcut must guard against settings.obsCleanMode'
      );
    });

    if (errors.length > 0) {
      throw new Error(`${errors.length} regression check(s) failed:\n    ${errors.join('\n    ')}`);
    }
    return `codec(${codecPassedCount}/4) + i18n(${i18nSummary}) + customizer + app OK`;
  });
}

// ── Summary Table ────────────────────────────────────────────────────────────

const colId = 3;
const colName = 28;
const colStatus = 6;
const colTime = 7;

const line = '-'.repeat(colId + colName + colStatus + colTime + 46);
console.log('');
console.log('Music Vinyl — Test Suite');
console.log(line);
console.log(
  `${'#'.padEnd(colId)} ${'Suite'.padEnd(colName)} ${'Status'.padEnd(colStatus)} ${'Time'.padStart(colTime)}  Details`
);
console.log(line);

let failCount = 0;
for (const r of results) {
  if (!r.passed) failCount++;
  const status = r.passed ? 'PASS' : 'FAIL';
  const timeStr = `${r.ms}ms`;
  const firstLine = r.detail.split('\n')[0];
  console.log(
    `${String(r.id).padEnd(colId)} ${r.name.padEnd(colName)} ${status.padEnd(colStatus)} ${timeStr.padStart(colTime)}  ${firstLine}`
  );
  if (!r.passed && r.detail.includes('\n')) {
    for (const extra of r.detail.split('\n').slice(1)) {
      console.log(`  ${extra}`);
    }
  }
}

console.log(line);
console.log(`Total: ${results.length - failCount}/${results.length} passed, ${failCount} failed`);
console.log('');

process.exit(failCount > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});

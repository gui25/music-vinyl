'use strict';

const CODE_PREFIX = 'VINYL1:';
const MAX_CODE_LENGTH = 4096;
const MAX_NAME_LENGTH = 40;
const DEFAULT_THEME_NAME = 'Shared Theme';
const PROTOCOL_VERSION = 1;

const BASE64URL_RE = /^[A-Za-z0-9\-_]+$/;
const UNSAFE_NAME_CHARS_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const LONE_SURROGATE_RE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true });

let cachedSettingsMod = null;
let triedSettingsMod = false;

function loadSettingsSafe() {
  if (triedSettingsMod) return cachedSettingsMod;
  triedSettingsMod = true;
  try {
    const mod = require('./settings');
    if (mod && typeof mod === 'object') {
      cachedSettingsMod = mod;
    }
  } catch {
    // Allow standalone usage outside Electron (e.g. unit tests passing allowlist/sanitizer explicitly)
    cachedSettingsMod = null;
  }
  return cachedSettingsMod;
}

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasForbiddenOwnKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    if (FORBIDDEN_KEYS.has(keys[i])) return true;
  }
  return false;
}

function sanitizeThemeName(name) {
  if (typeof name !== 'string') return DEFAULT_THEME_NAME;
  const clean = name
    .replace(LONE_SURROGATE_RE, '')
    .replace(UNSAFE_NAME_CHARS_RE, '')
    .trim();
  const sliced = Array.from(clean).slice(0, MAX_NAME_LENGTH).join('').trim();
  return sliced || DEFAULT_THEME_NAME;
}

function resolveAllowedKeys(allowedVisualKeys) {
  const source = allowedVisualKeys !== undefined && allowedVisualKeys !== null
    ? allowedVisualKeys
    : (loadSettingsSafe() ? loadSettingsSafe().ALLOWED_VISUAL_KEYS : null);

  const out = new Set();
  if (source instanceof Set) {
    for (const key of source) {
      if (typeof key === 'string' && key && !FORBIDDEN_KEYS.has(key)) {
        out.add(key);
      }
    }
  } else if (Array.isArray(source)) {
    for (const key of source) {
      if (typeof key === 'string' && key && !FORBIDDEN_KEYS.has(key)) {
        out.add(key);
      }
    }
  }
  return out;
}

function pickAllowedKeys(source, allowedSet) {
  const out = {};
  const keys = Object.keys(source);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (!allowedSet.has(key)) continue;
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    out[key] = source[key];
  }
  return out;
}

function toBase64Url(utf8String) {
  return Buffer.from(utf8String, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(b64url) {
  if (typeof b64url !== 'string' || b64url.length === 0) return null;
  if (!BASE64URL_RE.test(b64url)) return null;
  const rem = b64url.length % 4;
  if (rem === 1) return null;
  const padded = rem === 0 ? b64url : b64url + '='.repeat(4 - rem);
  const b64 = padded.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const buf = Buffer.from(b64, 'base64');
    const canonical = buf
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    if (canonical !== b64url) return null;
    return UTF8_DECODER.decode(buf);
  } catch {
    return null;
  }
}

function encodeThemeCode(name, settingsInput, allowedVisualKeys) {
  if (!isPlainObject(settingsInput)) {
    return { ok: false, error: 'invalid_payload' };
  }
  if (hasForbiddenOwnKey(settingsInput)) {
    return { ok: false, error: 'invalid_payload' };
  }

  const allowedSet = resolveAllowedKeys(allowedVisualKeys);
  if (allowedSet.size === 0) {
    return { ok: false, error: 'no_valid_keys' };
  }

  const settingsMod = loadSettingsSafe();
  const rawPicked = pickAllowedKeys(settingsInput, allowedSet);
  const visualOnly = settingsMod && typeof settingsMod.sanitizePartial === 'function'
    ? pickAllowedKeys(settingsMod.sanitizePartial(rawPicked, { allowlist: allowedSet }), allowedSet)
    : rawPicked;

  if (Object.keys(visualOnly).length === 0) {
    return { ok: false, error: 'no_valid_keys' };
  }

  const cleanName = sanitizeThemeName(name);
  let json;
  try {
    json = JSON.stringify({ v: PROTOCOL_VERSION, n: cleanName, s: visualOnly });
  } catch {
    return { ok: false, error: 'invalid_payload' };
  }

  const code = CODE_PREFIX + toBase64Url(json);
  if (code.length > MAX_CODE_LENGTH) {
    return { ok: false, error: 'too_long' };
  }

  return {
    ok: true,
    code,
    name: cleanName,
    settings: visualOnly
  };
}

function decodeThemeCode(rawCode, sanitizeFn, allowedVisualKeys) {
  if (typeof rawCode !== 'string') {
    return { ok: false, error: 'empty' };
  }

  if (rawCode.length > MAX_CODE_LENGTH * 2) {
    return { ok: false, error: 'too_long' };
  }

  const trimmed = rawCode.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  if (trimmed.length > MAX_CODE_LENGTH) {
    return { ok: false, error: 'too_long' };
  }

  if (!trimmed.startsWith(CODE_PREFIX)) {
    return { ok: false, error: 'invalid_prefix' };
  }

  const body = trimmed.slice(CODE_PREFIX.length);
  const jsonStr = fromBase64Url(body);
  if (jsonStr === null) {
    return { ok: false, error: 'invalid_base64' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  if (!isPlainObject(parsed) || hasForbiddenOwnKey(parsed)) {
    return { ok: false, error: 'invalid_payload' };
  }

  if (parsed.v !== PROTOCOL_VERSION) {
    return { ok: false, error: 'invalid_version' };
  }

  if (!isPlainObject(parsed.s) || hasForbiddenOwnKey(parsed.s)) {
    return { ok: false, error: 'invalid_payload' };
  }

  const settingsMod = loadSettingsSafe();
  const effectiveSanitize = typeof sanitizeFn === 'function'
    ? sanitizeFn
    : (settingsMod && typeof settingsMod.sanitizePartial === 'function' ? settingsMod.sanitizePartial : null);

  if (!effectiveSanitize) {
    return { ok: false, error: 'sanitizer_unavailable' };
  }

  const allowedSet = resolveAllowedKeys(allowedVisualKeys);
  if (allowedSet.size === 0) {
    return { ok: false, error: 'no_valid_keys' };
  }

  const filtered = pickAllowedKeys(parsed.s, allowedSet);
  if (Object.keys(filtered).length === 0) {
    return { ok: false, error: 'no_valid_keys' };
  }

  const res = effectiveSanitize(filtered, { allowlist: allowedSet });
  if (!isPlainObject(res) || hasForbiddenOwnKey(res)) {
    return { ok: false, error: 'invalid_payload' };
  }
  const sanitized = pickAllowedKeys(res, allowedSet);

  if (Object.keys(sanitized).length === 0) {
    return { ok: false, error: 'no_valid_keys' };
  }

  const cleanName = sanitizeThemeName(parsed.n);

  return {
    ok: true,
    name: cleanName,
    settings: sanitized
  };
}

module.exports = {
  CODE_PREFIX,
  MAX_CODE_LENGTH,
  encodeThemeCode,
  decodeThemeCode
};

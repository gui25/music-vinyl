const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const rootDir = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

function resolveTargetPlatform() {
  if (args.includes('--win')) return 'win';
  if (args.includes('--mac')) return 'mac';
  if (args.includes('--linux')) return 'linux';
  if (process.platform === 'win32') return 'win';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
}

function runStep(cmd, cmdArgs, label) {
  console.log(`\n==> ${label}`);
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;

  const isWinBatch = process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd);
  const res = spawnSync(cmd, cmdArgs, {
    cwd: rootDir,
    stdio: 'inherit',
    env,
    shell: isWinBatch
  });

  if (res.error) {
    console.error(`Failed (${label}):`, res.error.message);
    process.exit(1);
  }
  if (res.status !== 0) {
    console.error(`Step "${label}" exited with code ${res.status}`);
    process.exit(res.status || 1);
  }
}

const target = resolveTargetPlatform();
const dirOnly = args.includes('--dir');

console.log(`Music Vinyl Multi-OS Builder | Host: ${process.platform} | Target: ${target}`);

// 1. Generate app icons
runStep(process.execPath, [path.join(__dirname, 'generate-icons.js')], 'Generating vinyl app icons');

// 2. Publish standalone MediaBridge.exe when targeting Windows
if (target === 'win') {
  const bridgeProj = path.join(rootDir, 'native', 'MediaBridge', 'MediaBridge.csproj');
  const bridgeOut = path.join(rootDir, 'build', 'bridge-win');
  fs.rmSync(bridgeOut, { recursive: true, force: true });

  runStep(
    'dotnet',
    [
      'publish',
      bridgeProj,
      '-c',
      'Release',
      '-r',
      'win-x64',
      '--self-contained',
      'true',
      '-p:PublishSingleFile=true',
      '-p:IncludeNativeLibrariesForSelfExtract=true',
      '-o',
      bridgeOut
    ],
    'Publishing standalone MediaBridge.exe (win-x64)'
  );
}

// 3. Run electron-builder for the target OS
const builderBin = path.join(
  rootDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
);

const builderArgs = [`--${target}`];
if (dirOnly) {
  builderArgs.push('--dir');
}

runStep(builderBin, builderArgs, `Building ${target} installer/executable via electron-builder`);

const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  const artifacts = fs.readdirSync(distDir).filter((f) => /\.(exe|dmg|zip|AppImage|deb|rpm)$/i.test(f));
  console.log('\n==> Build artifacts in dist/:');
  for (const file of artifacts) {
    const sizeMb = (fs.statSync(path.join(distDir, file)).size / (1024 * 1024)).toFixed(1);
    console.log(`  - ${file} (${sizeMb} MB)`);
  }
}

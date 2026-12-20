# Changelog

All notable changes to **Music Vinyl** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), mapped to the repository's version tags and development cycles.

## [1.0.4] — 2026-12-20

### Fixed
- **Upstream Electron Frameless White-Bar Fix (PR #47386)**: upgraded `electron` from `35.7.5` to `38.8.6` to permanently resolve Windows 11 transparent/frameless windows showing a white/gray titlebar on focus loss (`#46882`, `#47440`, `#47946`).
- **DWM Non-Client Rendering Disabled (`native/MediaBridge/WindowLayerService.cs`)**: set `DWMWA_NCRENDERING_POLICY = DWMNCRP_DISABLED` on the widget HWND while keeping full click/drag/scratch interactivity.

---

## [1.0.3] — 2026-12-20

### Fixed
- **Restored Full Disc Interactivity (`electron/main.js`, `native/MediaBridge/WindowLayerService.cs`)**: removed `focusable: false` and kept `WS_EX_NOACTIVATE` scoped to `wallpaper` mode only while preserving `WS_EX_TOOLWINDOW` (and clearing `WS_EX_APPWINDOW`) across all modes, keeping clicks, drags, scratching, shortcuts, and our custom non-activating glass context menu fully responsive.
- **Stopped White-Bar DWM Redraws on Pass-Through / Option Toggles (`electron/main.js`)**: removed `sendEnsureFrameless()` from `applyIgnoreMouse()` and scoped `syncLayerWithBridge()` inside `applySettingSideEffects()` to layer changes only.
- **Live Size Slider in Vinyl Studio (`electron/main.js`)**: handled `size` directly inside `customizer:preview` (with `allowSizeWhenPinned: true` on commit) so dragging `#slider-size` resizes the disc in real time.

---

## [1.0.2] — 2026-12-20

### Fixed
- **True Non-Activating Desktop Widget (`native/MediaBridge/WindowLayerService.cs`, `electron/main.js`)**: permanently applied `WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE` and cleared `WS_EX_APPWINDOW` across all layer modes (`top`, `window`, `wallpaper`), set `focusable: false` on the floating widget window, and switched `alwaysOnTop` level from `screen-saver` to `floating` so clicks, drags, and tab switches never steal focus or trigger Windows 11 DWM white bars or taskbar overlays.
- **Custom Glassmorphic Context Menu (`electron/context-menu-preload.js`, `renderer/context-menu.*`, `electron/main.js`)**: replaced native Win32 `Menu.popup({ window: mainWindow })` (`TrackPopupMenuEx`, which called `SetForegroundWindow` on right-click) with a theme-reactive, non-activating `showInactive()` popup menu rendered entirely with `textContent` and strict CSP.
- **Release CI (`release.yml`, `package.json`, `scripts/build-installer.js`)**: fixed `GH_REPO` on `publish-release`, stripped empty signing env vars for macOS, added `author.email` / `linux.maintainer` for `.deb`, and passed `--publish never` to `electron-builder`.

---

## [1.0.1] — 2026-12-20

### Fixed
- **120 Hz Locked Dragging & Mixed-DPI Stability (`electron/main.js`)**: fixed missing `getWindowDimensions`/`ensureOnScreen` imports, replaced `setPosition` with fixed-size `setBounds` to prevent `+1px`/move width growth on 150% DPI Windows monitors, and added an 8 ms main-process cursor-polling loop for 1:1 cursor-locked dragging.
- **Instant Live Studio Preview (`renderer/app.js`, `renderer/vinyl-renderer.js`)**: wired all flat visual settings (`vinylMaterial`, `tonearmFinish`, `visualizerMode`, `glowIntensity`, `customAccent`, `customSecondary`, `spindleStyle`, `badgeStyle`, `showProgressRing`, `showVinylParticles`) into `resolveVinylTheme` with immediate redraw on preview.
- **Unclipped Glow & Disc-Anchored Controls (`renderer/vinyl-renderer.js`, `renderer/styles.css`, `renderer/app.js`)**: clamped backdrop glow radius strictly inside canvas bounds to eliminate top/left clipping, and anchored `#mini-hud` and `#seek-badge` directly to the vinyl disc rim across all sizes and `platterScale` values.
- **Windows 11 DWM Blur Hardening (`electron/main.js`, `renderer/app.js`)**: added explicit `backgroundColor: '#00000000'`, removed redundant `SetWindowPos`/DWM redraws on `blur`/`focus`, and suppressed accidental `Alt` menu activation during `Alt+Drag`.

### Changed
- **English Defaults (`renderer/*`, `native/MediaBridge/WindowLayerService.cs`)**: switched remaining HTML/fallback/window labels to English defaults (`pt-BR` remains intact in `electron/i18n.js`).

### Removed
- **Legacy `.bat` launchers**: removed `Iniciar Vinyl.bat` and `Gerar Instalador.bat` in favor of standard `npm` scripts and GitHub Releases.

---

## [Unreleased] — Cycle 3

### Added
- **Update Checker (`electron/updater.js`)**: added optional `electron-updater` wrapper (safely disabled unless `publish` is configured, the app is packaged, and `electron-updater` is installed).
- **CI & Release Workflows (`.github/workflows/ci.yml`, `.github/workflows/release.yml`)**: added cross-OS GitHub Actions pipelines with least-privilege permissions (`contents: read` at top level, `contents: write` scoped strictly to `publish-release`), OS-aware `CSC_IDENTITY_AUTO_DISCOVERY`, and regular-file-guarded `gh release` asset uploads.
- **Test Suite 9 (`scripts/run-tests.js`)**: added **Cycle 2 Viral & Security Regression** covering `theme-codec.js`, Studio i18n coverage, `customizer.*` security hygiene, and `app.js` share disc / emoji-safe `ellipsizeText` / `obsCleanMode` guards (bringing the harness to 9 suites).

### Changed
- **English defaults (`native/MediaBridge/WindowLayerService.cs`)**: replaced remaining default Portuguese window labels with English (`Always on Top`, `Window`).

### Removed
- **Legacy `.bat` launchers**: removed Windows-only batch launcher scripts in favor of standard `npm` scripts (`npm start`, `npm run build:installer`).

### Fixed
- **CI Lockfile Alignment (`package.json`)**: aligned `devDependencies["electron-builder"]` with `package-lock.json` (`^26.8.1` → `^26.18.0`) so `npm ci` succeeds cleanly in CI.

### Documentation
- Replaced legacy Portuguese-only `README.md` with a showcase-grade, cross-OS README featuring hero header, status badges, feature highlights, 12-theme reference table, verified keyboard shortcut & mouse tables, Mermaid architecture diagram, scripts/test breakdown (9 suites), and security summary.
- Added [`CONTRIBUTING.md`](CONTRIBUTING.md) covering local setup (`Node.js v20+`), architecture map (including `electron/updater.js` and `.github/workflows/{ci,release}.yml`), single-source theme generation (`electron/themes.js` → `npm run sync:themes:write`), 9-suite testing rules, and PR checklist.
- Added [`SECURITY.md`](SECURITY.md) documenting Electron zero-trust hardening, `vinyl-media://` guardrails, `VINYL1:` sanitization, atomic Share Card PNG export, and disclosure guidance.
- Added [`CHANGELOG.md`](CHANGELOG.md) tracking history from `v1.0-baseline` through Cycle 3.

---

## [cycle-2-viral-features] — 2026-12-19

*Tag: `cycle-2-viral-features` · Commit: `fbdb0c1`*

### Added
- **`VINYL1:` Shareable Theme Codes** (`electron/theme-codec.js`, `electron/customizer-preload.js`, `renderer/customizer.*`): export and import visual customizations via compact, canonical base64url codes with strict protocol version (`v1`), length (`4096`), prototype-pollution, name-hygiene, and `ALLOWED_VISUAL_KEYS` allowlist validation.
- **`1080×1080` Procedural Share Card PNG** (`renderer/app.js`, `electron/main.js`, `electron/preload.js`, `electron/menu-builder.js`): trigger via `Ctrl+Shift+S` / `Cmd+Shift+S` or context menu to render a square turntable showcase card and save it atomically with strict base64, PNG signature, `nativeImage`, and filename sanitization checks.
- **OBS / Streamer Clean Mode** (`obsCleanMode` in `electron/settings.js`, `renderer/app.js`, `renderer/vinyl-renderer.js`, `renderer/customizer.*`, `renderer/styles.css`): hides interactive hover controls, badges, and layer-switch triggers for clean broadcast overlays.
- **Spring-Physics Tonearm** (`renderer/vinyl-renderer.js`): replaced linear tonearm lift transitions with damped spring dynamics (`stiffness` / `damping`) for tactile play/pause movement.
- **Updated Translations** (`electron/i18n.js`): added localization keys for theme code sharing, Share Card export, and OBS Clean Mode.

---

## [cycle-1-foundation] — 2026-12-19

*Tag: `cycle-1-foundation` · Commit: `3279141`*

### Added
- **Modular Electron Main Architecture**: extracted `electron/media-protocol.js` (`vinyl-media://` with strict active-path checking, byte ranges, and abort-safe streams), `electron/menu-builder.js`, and `electron/window-helpers.js` out of `electron/main.js`.
- **Single-Source Theme Sync Tooling** (`scripts/sync-themes.js`): added `npm run sync:themes` (`--check`) and `npm run sync:themes:write` (`--write`) to deterministically generate and deep-verify `renderer/themes.js` from `electron/themes.js`.
- **8-Suite Test Harness** (`scripts/run-tests.js`): added `npm test` and `npm run check` covering JS syntax, HTML asset refs, theme parity, `en`/`pt-BR` i18n keys, IPC contracts, `settings.js` sanitization, Audio DSP/FFT VM smoke tests, and Electron helper unit tests.

### Changed
- **Hardened Native Audio Capture** (`native/MediaBridge/LoopbackAudio.cs`): upgraded WASAPI loopback streaming with a bounded `Channel` write queue, improved multi-channel audio handling, and automatic default render-device switching.
- **Cross-OS Platform Bridge** (`electron/platform-bridge.js`): tightened `execFile` timeout handling, polling lifecycle epochs, local artwork caching, and MPRIS/Apple Music/Spotify control support.
- **AudioWorklet & Scratch Engine** (`renderer/scratch-engine.js`, `renderer/scratch-processor.js`, `renderer/app.js`): refined buffering, resampling stability, and FFT visualizer gating.

---

## [v1.0-baseline] — 2026-12-19

*Tag: `v1.0-baseline` · Commit: `56362fb`*

### Added
- Initial floating transparent Electron 35 turntable widget with frameless rendering and smart click-through hit testing.
- Native Windows **MediaBridge** (.NET 9 + NAudio `2.2.1`) for SMTC track/artwork sync, WASAPI loopback audio streaming, and Win32 window/tab/wallpaper pinning (`WindowLayerService`).
- Real-time `AudioWorklet` scratching with variable crackle texture and sensitivity tuning.
- Video-in-vinyl background playback with optional rotation.
- **12 curated themes** across **GTA VI — Vice**, **Studio Reference**, and **Aesthetic**, plus the frameless **Vinyl Studio** live customizer (`Ctrl+,`) and up to 20 saved user presets.
- **10 languages** (`en`, `pt-BR`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `ru`), custom Vice app icon (`build/icon.png`, `build/icon.ico`), and cross-OS installer scripts (`scripts/build-installer.js`, `build-installer.sh`).

<div align="center">

<img src="build/icon.png" width="128" alt="Music Vinyl" />

# Music Vinyl

**A frameless, transparent floating turntable widget with live OS media sync, real-time audio scratching, and a customizable neon-glossy Vinyl Studio.**

[![CI](https://img.shields.io/github/actions/workflow/status/gui25/music-vinyl/ci.yml?style=flat-square&label=CI)](https://github.com/gui25/music-vinyl/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/gui25/music-vinyl?style=flat-square&color=ea027b)](https://github.com/gui25/music-vinyl/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-10e88a?style=flat-square)](LICENSE)
![Electron](https://img.shields.io/badge/Electron-35-47848F?style=flat-square&logo=electron&logoColor=white)
![.NET 9](https://img.shields.io/badge/.NET-9.0-512BD4?style=flat-square&logo=dotnet&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-9%20Suites-10e88a?style=flat-square)
![Cross-OS](https://img.shields.io/badge/OS-Windows%20%7C%20macOS%20%7C%20Linux-50b9de?style=flat-square)

[Download](https://github.com/gui25/music-vinyl/releases/latest) · [Quick Start](#quick-start) · [Gallery](#theme-gallery) · [Vinyl Studio](#vinyl-studio) · [Shortcuts](#keyboard-shortcuts) · [Architecture](#architecture) · [Security](SECURITY.md)

<br />

<img src="docs/assets/hero-showcase.png" width="100%" alt="Music Vinyl floating transparent turntable screenshot" />

</div>

---

## Theme Gallery

Real captures rendered directly from the app across 8 of the 12 built-in themes (plus `Custom` and shareable `VINYL1:` codes):

<p align="center">
  <img src="docs/assets/themes-gallery.png" width="100%" alt="Music Vinyl theme gallery showing 8 real renderer captures" />
</p>

## Vinyl Studio

Press **`Ctrl+,`** (or right-click → **Customize / Themes…**) to tweak colors, vinyl materials, tonearm finishes, LED visualizers, glow intensity, OBS Clean Mode, saved presets, and `VINYL1:` share codes in real time without touching disk until you commit.

<p align="center">
  <img src="docs/assets/studio-showcase.png" width="100%" alt="Music Vinyl floating widget alongside the live Vinyl Studio customizer window" />
</p>

---

## Highlights

- **Live Cross-OS Media Sync** — Automatically captures track metadata, artwork, and playback controls via Windows **SMTC** (native .NET 9 `MediaBridge`), Linux **MPRIS** (`playerctl`), and macOS **Spotify / Apple Music** (`osascript`).
- **Real-Time `AudioWorklet` Scratching** — Captures live desktop audio on Windows via WASAPI Loopback (`127.0.0.1` TCP stream) so you can drag the record to scratch backward and forward with velocity-reactive needle crackle and accurate seek-on-release.
- **32-Band FFT LED Visualizer** — Lazy-gated main-thread Radix-2 Cooley-Tukey FFT (`2048`-sample window) drives 5 audio-reactive visualizer modes (`ring-bars`, `waveform`, `pulse-halo`, `radial-dots`, `vu-arc`) with zero overhead when turned off.
- **Video-in-Vinyl** — Loop local MP4, WebM, MOV, MKV, or AVI backgrounds directly inside the disc via the guarded `vinyl-media://` custom protocol, with optional rotation synced to playback.
- **Vinyl Studio (`Ctrl+,`)** — Frameless live customizer window with zero-disk-write real-time previews, 4 tabs (Themes, Visual, Effects & Audio, Presets), custom colors, 8 vinyl materials, 8 tonearm finishes, 6 spindle styles, 5 badge styles, and up to 20 saved user presets.
- **12 Curated Themes** — Grouped across **GTA VI — Vice** (4 variants), **Studio Reference** (4 variants), and **Aesthetic** (4 variants), generated from a single source of truth (`electron/themes.js`).
- **`VINYL1:` Shareable Theme Codes** — Encode your active look into a compact, sanitized `VINYL1:` base64url string and import community looks directly in Vinyl Studio.
- **`1080×1080` Procedural Share Card PNG (`Ctrl+Shift+S`)** — Renders a crisp square vinyl showcase card with artwork, active hardware finishes, and track metadata, saved atomically to disk.
- **OBS / Streamer Clean Mode** — Hides hover controls, toasts, and interactive chrome for spotless stream overlays and desktop captures.
- **Spring-Physics Tonearm & Smart Pinning** — Damped spring tonearm lifts/drops on play/pause, while the rotary layer switch pins the widget *Always on Top*, behind a specific *Window / Browser Tab*, or onto the *Desktop Wallpaper*.
- **10 Languages** — Auto-detects system locale and switches live from the tray or context menu: English, Português (Brasil), Español, Français, Deutsch, Italiano, 日本語, 한국어, 简体中文, and Русский.

---

## 12 Curated Themes

All 12 built-in themes live in [`electron/themes.js`](electron/themes.js) and stay synced with [`renderer/themes.js`](renderer/themes.js) via `npm run sync:themes`.

### GTA VI — Vice

| ID | Theme Name | Vinyl Material | Tonearm Finish | Visualizer | Accent / Secondary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `gta6-vice-sunset` *(default)* | **GTA VI: Vice City Sunset** | `translucent-smoke` | `anodized-pink` | `ring-bars` | `#ea027b` / `#ffa121` |
| `gta6-leonida-ocean` | **GTA VI: Leonida Ocean** | `neon-splatter` | `anodized-cyan` | `waveform` | `#50b9de` / `#e1417e` |
| `gta6-vice-gold` | **GTA VI: Vice Gold** | `gold-foil` | `brushed-gold` | `vu-arc` | `#ffc521` / `#a678c4` |
| `gta6-midnight-flamingo` | **GTA VI: Midnight Flamingo** | `marble-swirl` | `matte-black` | `radial-dots` | `#ff568f` / `#79b7cc` |

### Studio Reference

| ID | Theme Name | Vinyl Material | Tonearm Finish | Visualizer | Accent / Secondary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `obsidian-studio` | **Obsidian Studio** | `classic-black` | `chrome` | `pulse-halo` | `#f2ead6` / `#8c9099` |
| `champagne-gold` | **Champagne Gold** | `gold-foil` | `brushed-gold` | `pulse-halo` | `#e4c07a` / `#faeccc` |
| `arctic-glass` | **Arctic Glass** | `clear-crystal` | `titanium` | `waveform` | `#a4e0f8` / `#e8f7ff` |
| `cyber-emerald` | **Cyber Emerald** | `neon-splatter` | `matte-black` | `ring-bars` | `#10e88a` / `#149466` |

### Aesthetic

| ID | Theme Name | Vinyl Material | Tonearm Finish | Visualizer | Accent / Secondary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `sakura-lofi` | **Sakura Lo-Fi** | `marble-swirl` | `rose-gold` | `radial-dots` | `#f4a8c0` / `#e8c4b2` |
| `retro-amber` | **Retro Amber** | `translucent-smoke` | `brushed-gold` | `vu-arc` | `#e09438` / `#f2daa8` |
| `crimson-vinyl` | **Crimson Vinyl** | `marble-swirl` | `matte-black` | `ring-bars` | `#e02848` / `#ff808e` |
| `ocean-breeze` | **Ocean Breeze** | `translucent-smoke` | `titanium` | `waveform` | `#60c8d0` / `#a4e4e0` |

> Selecting or importing a `VINYL1:` theme code switches the active profile to `custom` while preserving all individual Studio controls.

---

## Quick Start

### Run Prebuilt / Installer

- **Windows:** Download the **Setup** or **Portable** executable from [GitHub Releases](https://github.com/gui25/music-vinyl/releases/latest), or run `npm start` from source. To build the Windows installers locally into `dist/`, run `npm run build:installer`.
- **macOS / Linux:** Download a release build from [GitHub Releases](https://github.com/gui25/music-vinyl/releases/latest), or build locally with `npm run build:installer` (or `./build-installer.sh`) to output `.dmg`/`.zip` (macOS) or `.AppImage`/`.deb` (Linux).

### Run from Source (Dev Mode)

```bash
# Install dependencies
npm install

# Compile native Windows MediaBridge (.NET 9, Windows only)
npm run build:bridge

# Launch the floating widget
npm start

# Or build MediaBridge and launch in one step
npm run dev
```

### Essential First Actions

- Press **`Ctrl+,`** (or `Cmd+,` on macOS) with the widget focused to open **Vinyl Studio**.
- Press **`Ctrl+Shift+S`** (or `Cmd+Shift+S` on macOS) to export a **`1080×1080` Share Card PNG**.
- Right-click the disc (or tray icon) for themes, video-in-vinyl, crackle level, scratch sensitivity, media source selection, language, OBS Clean Mode, and click-through lock.

---

## Keyboard Shortcuts

Shortcuts apply while the widget is focused (ignored during click-through lock or when typing in an input field).

| Shortcut | Action | Notes |
| :--- | :--- | :--- |
| `Ctrl+,` / `Cmd+,` | Open **Vinyl Studio** | Local `before-input-event` shortcut (never hijacks global keys) |
| `Ctrl+Shift+S` / `Cmd+Shift+S` | Export **Share Card PNG** (`1080×1080`) | Opens save dialog and writes atomically |
| `Space` | Play / Pause | Animates the spring-physics tonearm |
| `←` / `→` | Seek `-5s` / `+5s` | Relative seek on the active media session |
| `Shift+←` / `Shift+→` | Previous / Next track | Sends `prev` / `next` to the active player |
| `S` | Cycle vinyl art style | *Picture Disc* → *Translucent Cover* → *Classic Black* |
| `T` | Cycle curated theme | Steps through the 12 built-in themes |
| `L` | Cycle layer pinning mode | Disabled while **OBS Clean Mode** is active |
| `+` / `=` · `-` / `_` | Resize widget `±18px` | Clamped between `180px` and `680px` (when unlocked) |
| `Esc` | Cancel active interaction & dismiss toast | Also clears active Studio input/closes Studio when focused there |

### Mouse Interactions

- **Drag the vinyl** — Scratch backward or forward in real time; releases seek the player accurately.
- **Click the tonearm** — Toggle Play / Pause with damped spring lift/drop animation.
- **Click the bottom-left rotary switch** — Toggle between *Free (Always on Top)* and *Locked (behind active window/tab or wallpaper)*.
- **Drag the center spindle** (or `Alt + Drag`) — Reposition the widget on screen.
- **Double-click the center spindle** — Cycle art mode (*Picture Disc*, *Translucent Cover*, *Classic Black*).
- **`Ctrl + Mouse Wheel`** — Resize smoothly between `180px` and `680px`.

---

## Architecture

```mermaid
flowchart LR
    subgraph Main["Electron Main Process (electron/)"]
        M["main.js"]
        S["settings.js & theme-codec.js"]
        MP["media-protocol.js (vinyl-media://)"]
        MB["menu-builder.js & window-helpers.js"]
        I["i18n.js (10 locales)"]
        PB["platform-bridge.js (macOS / Linux)"]
        M --> S
        M --> MP
        M --> MB
        M --> I
        M --> PB
    end

    subgraph Native["Native MediaBridge (.NET 9 / Windows)"]
        NB["Program.cs"]
        SMTC["SmtcService.cs"]
        WA["LoopbackAudio.cs (WASAPI + Channel Queue)"]
        WL["WindowLayerService.cs (Win32 Pinning)"]
        NB --> SMTC
        NB --> WA
        NB --> WL
    end

    subgraph Renderer["Main Widget Renderer (renderer/)"]
        UI["app.js & vinyl-renderer.js (Canvas)"]
        SE["scratch-engine.js (Radix-2 2048 FFT)"]
        AW["scratch-processor.js (AudioWorklet DSP)"]
        UI --> SE
        SE --> AW
    end

    subgraph Studio["Vinyl Studio Window"]
        CZ["customizer.html & customizer.js"]
    end

    M -- "stdin/stdout JSON" --> NB
    WA -- "PCM TCP (127.0.0.1:0)" --> M
    M -- "contextBridge IPC (preload.js)" --> UI
    M -- "contextBridge IPC (customizer-preload.js)" --> CZ
    CZ -- "Zero-disk preview IPC" --> UI
```

### Repository Map

- `electron/` — Main process (`main.js`), preloads, single-source `themes.js`, `theme-codec.js` (`VINYL1:`), `settings.js`, `media-protocol.js`, `menu-builder.js`, `window-helpers.js`, `platform-bridge.js`, `updater.js`, and `i18n.js`.
- `native/MediaBridge/` — .NET 9 (`net9.0-windows10.0.19041.0`) Windows companion built with NAudio `2.2.1` (`AllowUnsafeBlocks: false`) for SMTC control, WASAPI loopback capture (bounded `Channel` queue, multi-channel downmix, automatic default-device switch), and Win32 window pinning.
- `renderer/` — Widget UI (`index.html`, `app.js`, `styles.css`), procedural canvas renderer (`vinyl-renderer.js`), `AudioWorklet` scratch engine (`scratch-engine.js`, `scratch-processor.js`), generated `themes.js`, and Vinyl Studio (`customizer.html`, `customizer.js`, `customizer.css`).
- `scripts/` — Verification & tooling: `run-tests.js` (9 suites), `sync-themes.js` (generator + parity checker), `build-installer.js`, and `generate-icons.js`.
- `.github/workflows/` — GitHub Actions CI & release pipelines (`ci.yml`, `release.yml`).

---

## Scripts & Tests

| Command | Purpose |
| :--- | :--- |
| `npm test` | Run all **9 verification suites** (`node scripts/run-tests.js`) |
| `npm run check` | Syntax-only check (`node --check`) across `electron/`, `renderer/`, and `scripts/` |
| `npm run sync:themes` | Verify `renderer/themes.js` matches `electron/themes.js` (exit `0`/`1`) |
| `npm run sync:themes:write` | Regenerate `renderer/themes.js` deterministically from `electron/themes.js` |
| `npm run build:bridge` | Build `native/MediaBridge/MediaBridge.csproj` in `Release` mode |
| `npm run build:icons` | Regenerate app icons (`build/icon.png`, `build/icon.ico`) |
| `npm run build:installer` | Auto-detect OS and build distributable installers into `dist/` |
| `npm run build:win` / `:mac` / `:linux` | Target a specific OS installer build |

The **9 test suites** in [`scripts/run-tests.js`](scripts/run-tests.js) cover:
1. JS syntax (`node --check`)
2. HTML local asset references
3. Theme parity & resolution (`sync-themes.js --check`)
4. i18n coverage (`en` & `pt-BR` theme and Studio keys)
5. IPC contract integrity across main, preloads, and renderers
6. `settings.js` schema & prototype-pollution sanitization
7. Audio DSP & 2048-point FFT Node VM smoke tests
8. Electron helper unit tests (`media-protocol`, `theme-codec`, `window-helpers`, `menu-builder`, etc.)
9. **Cycle 2 Viral & Security Regression** (`theme-codec.js`, `i18n` coverage vs Studio UI, `customizer.*` hygiene/security, and `app.js` share disc / emoji-safe `ellipsizeText` / `obsCleanMode` guards)

---

## Security Baseline

Music Vinyl follows a strict Electron zero-trust architecture:

- Both windows run with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, and `allowRunningInsecureContent: false`, backed by strict Content Security Policies and sender/frame IPC validation.
- Local video playback uses the allowlisted `vinyl-media://` protocol (exact active-path match, `GET`/`HEAD` only, `nosniff`, strict byte ranges).
- Imported `VINYL1:` codes are strictly length-, base64url-, version-, and allowlist-validated with prototype-pollution protection.
- Share Card PNG exports validate PNG headers, decode via `nativeImage`, sanitize filenames, and write atomically via exclusive temp files.

Read the full policy and disclosure guidelines in [`SECURITY.md`](SECURITY.md).

---

## Documentation

- [`CONTRIBUTING.md`](CONTRIBUTING.md) — Development setup, single-source theme workflow, testing rules, and PR checklist.
- [`SECURITY.md`](SECURITY.md) — Security baseline, codec/protocol guardrails, supported versions, and reporting.
- [`CHANGELOG.md`](CHANGELOG.md) — Release history from `v1.0-baseline` through Cycle 3.

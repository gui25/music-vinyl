# Security Policy

Music Vinyl runs on your desktop with access to media session APIs, desktop audio loopback, and user-selected local video files. This document outlines the security baseline enforced in the codebase and how to report vulnerabilities responsibly.

## Supported Versions

| Version / Tag | Supported |
| :--- | :--- |
| `main` (current development) | ✅ Yes |
| `cycle-2-viral-features` | ✅ Yes |
| `cycle-1-foundation` | ⚠️ Security fixes backported on `main` |
| `v1.0-baseline` | ❌ No (superseded) |

## Electron Zero-Trust Baseline

Both `BrowserWindow` instances (Main Widget and Vinyl Studio) are hardened at creation in [`electron/main.js`](electron/main.js):

- **Process isolation:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, and `allowRunningInsecureContent: false`.
- **Navigation & popups:** `will-navigate` is unconditionally prevented and `setWindowOpenHandler` always returns `{ action: 'deny' }`.
- **Minimal preload bridges:** [`electron/preload.js`](electron/preload.js) and [`electron/customizer-preload.js`](electron/customizer-preload.js) expose only explicit, validated `contextBridge` APIs — raw `ipcRenderer` is never exposed.
- **IPC sender & frame checks:** Every `ipcMain` listener checks sender identity and confirms `event.senderFrame === win.webContents.mainFrame` via `isMainSender`, `isCustomizerSender`, or `isTrustedSender`.
- **Command allowlisting:** Media commands are checked against `ALLOWED_MEDIA_COMMANDS` in both preload and main processes, with numeric finiteness checks on seek positions.
- **Strict Content Security Policies:**
  - `renderer/index.html`: `default-src 'self' vinyl-media:; img-src 'self' data: blob:; media-src 'self' vinyl-media: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';`
  - `renderer/customizer.html`: `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self';`
- **Local-only shortcuts:** `Ctrl+,` is handled through `before-input-event` on the focused window and never registers global OS key hooks.

## Custom Protocol Guardrails (`vinyl-media://`)

Implemented in [`electron/media-protocol.js`](electron/media-protocol.js):

- Only `GET` and `HEAD` methods are permitted (others return `405`).
- Requests must supply a `path` query parameter that resolves to the **exact** currently active `videoPath` selected by the user via the native file dialog (normalized case-insensitively on Windows); all other paths return `403`.
- Target paths are verified with `stat.isFile()` (`404` otherwise).
- HTTP `Range` headers are strictly parsed and validated (`416` on invalid/unsatisfiable ranges).
- Responses include `X-Content-Type-Options: nosniff` and abort-safe file streams to avoid descriptor leaks.

## `VINYL1:` Theme Code Sanitization

Implemented in [`electron/theme-codec.js`](electron/theme-codec.js):

- **Prefix & length cap:** Codes must start with `VINYL1:` and fit within `4096` characters.
- **Canonical decoding:** Strictly validates URL-safe base64 (`^[A-Za-z0-9\-_]+$`), rejects non-canonical padding/encoding, and decodes UTF-8 with `{ fatal: true }`.
- **Schema & version check:** Requires plain JSON object with exact protocol version `v === 1` and plain object `s`.
- **Prototype-pollution defense:** Explicitly rejects own keys `__proto__`, `constructor`, and `prototype` before and after sanitization.
- **Visual-key allowlist:** Only keys present in `ALLOWED_VISUAL_KEYS` survive encode and decode, and decoded values pass through `settings.sanitizePartial(...)` so theme codes can never alter window position, executable/video paths, or system locks.
- **Display-name hygiene:** Theme names strip control characters, bidi overrides, zero-width characters, and lone surrogates, and are clamped to `40` characters (fallback: `Shared Theme`).

## Atomic Share Card PNG Export

Implemented in `saveShareCardPng` in [`electron/main.js`](electron/main.js):

- Accepts IPC requests exclusively from the main widget window (`isMainSender`).
- Requires exact `data:image/png;base64,` prefix and strict base64 payload matching `STRICT_BASE64_RE`.
- Enforces decoded byte bounds (`> 64` bytes and `≤ 10 MiB`).
- Verifies the 8-byte PNG file signature (`89 50 4E 47 0D 0A 1A 0A`) and confirms `nativeImage.createFromBuffer(...)` decodes a non-empty image.
- Sanitizes suggested filenames by stripping control chars, path separators, repeated dots, and length over `120` chars, rejecting Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM0–9`, `LPT0–9`, etc.).
- Prompts the user via native `dialog.showSaveDialog` (defaulting to the user's Pictures folder).
- Writes exclusively to a randomized sibling temp file (`flag: 'wx'`), atomically renames into place, and unlinks the temp file on failure.

## Additional Safeguards

- **Local PCM audio bridge:** The Electron TCP server binds strictly to `127.0.0.1` on an ephemeral port (`0`).
- **Atomic settings persistence:** `settings.json` writes to a temp file and renames atomically in Electron's `userData` directory.
- **Shell-free cross-OS commands:** [`electron/platform-bridge.js`](electron/platform-bridge.js) uses `execFile` with explicit argument arrays and timeouts (no shell interpolation), capping local album-art reads at `5 MiB`.
- **Safe native code:** [`native/MediaBridge/MediaBridge.csproj`](native/MediaBridge/MediaBridge.csproj) enforces `<AllowUnsafeBlocks>false</AllowUnsafeBlocks>` and `<Nullable>enable</Nullable>`.

## Reporting a Vulnerability

If you discover a security issue (for example, path traversal in `vinyl-media://`, IPC authorization bypass, prototype pollution in `VINYL1:` or `settings.json`, or unsafe PNG export):

1. **Do not** open a public issue with exploit details or proof-of-concept payloads.
2. Contact the repository maintainers privately (e.g., via the repository's private security advisory channel on GitHub or direct maintainer contact).
3. Include:
   - Affected component/file and version tag or commit hash.
   - Minimal reproduction steps and expected vs. actual behavior.
   - Impact assessment and any suggested fix.
4. Maintainers will acknowledge reports promptly, validate the issue, and coordinate disclosure after a fix is merged and verified with `npm test`.

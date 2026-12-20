const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MIN_WIDGET_SIZE = 180;
const MAX_WIDGET_SIZE = 680;
const DISC_CENTER_X_RATIO = 0.415;
const DISC_CENTER_Y_RATIO = 0.48;

function getWindowDimensions(discSize) {
  const width = Math.round(discSize * 1.34);
  const height = Math.round(discSize * 1.18);
  return { width, height };
}

function clampWidgetSize(targetSize, minSize = MIN_WIDGET_SIZE, maxSize = MAX_WIDGET_SIZE) {
  return Math.max(minSize, Math.min(maxSize, Math.round(targetSize)));
}

function getWindowHwndString(win, isWin = process.platform === 'win32') {
  if (!isWin || !win || win.isDestroyed()) return null;
  try {
    const buf = win.getNativeWindowHandle();
    if (buf.length >= 8) {
      return buf.readBigUInt64LE(0).toString();
    }
    return buf.readUInt32LE(0).toString();
  } catch {
    return null;
  }
}

function ensureOnScreen(x, y, width, height, screenApi) {
  const displays = screenApi.getAllDisplays();
  const visibleOnAny = displays.some((d) => {
    const wa = d.workArea;
    return (
      x + width > wa.x + 40 &&
      x < wa.x + wa.width - 40 &&
      y + height > wa.y + 40 &&
      y < wa.y + wa.height - 40
    );
  });

  if (visibleOnAny) return { x: Math.round(x), y: Math.round(y) };

  const cx = x + width / 2;
  const cy = y + height / 2;
  let nearestWa = null;
  let bestDistSq = Infinity;

  if (Array.isArray(displays) && displays.length > 0) {
    for (const d of displays) {
      const wa = d && d.workArea;
      if (!wa) continue;
      const clampedX = Math.max(wa.x, Math.min(wa.x + wa.width, cx));
      const clampedY = Math.max(wa.y, Math.min(wa.y + wa.height, cy));
      const dx = cx - clampedX;
      const dy = cy - clampedY;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearestWa = wa;
      }
    }
  }

  if (!nearestWa) {
    nearestWa = screenApi.getPrimaryDisplay().workArea;
  }

  const minX = nearestWa.x;
  const maxX = Math.max(nearestWa.x, nearestWa.x + nearestWa.width - width);
  const minY = nearestWa.y;
  const maxY = Math.max(nearestWa.y, nearestWa.y + nearestWa.height - height);
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y)))
  };
}

function computeDefaultMainBounds(settings, screenApi) {
  const { width, height } = getWindowDimensions(settings.size);
  const primary = screenApi.getPrimaryDisplay().workArea;

  let initX = settings.x;
  let initY = settings.y;
  if (typeof initX !== 'number' || typeof initY !== 'number') {
    initX = primary.x + primary.width - width - 56;
    initY = primary.y + Math.round((primary.height - height) / 2);
  }
  const safePos = ensureOnScreen(initX, initY, width, height, screenApi);
  return { x: safePos.x, y: safePos.y, width, height };
}

function computeCenteredBounds(discSize, primaryWorkArea) {
  const { width, height } = getWindowDimensions(discSize);
  return {
    x: Math.round(primaryWorkArea.x + (primaryWorkArea.width - width) / 2),
    y: Math.round(primaryWorkArea.y + (primaryWorkArea.height - height) / 2),
    width,
    height
  };
}

function computeResizedBoundsKeepCenter(oldBounds, targetSize, screenApi) {
  const newSize = clampWidgetSize(targetSize);
  const oldCenterX = oldBounds.x + oldBounds.width * DISC_CENTER_X_RATIO;
  const oldCenterY = oldBounds.y + oldBounds.height * DISC_CENTER_Y_RATIO;

  const { width: newW, height: newH } = getWindowDimensions(newSize);
  const rawX = Math.round(oldCenterX - newW * DISC_CENTER_X_RATIO);
  const rawY = Math.round(oldCenterY - newH * DISC_CENTER_Y_RATIO);
  const safePos = ensureOnScreen(rawX, rawY, newW, newH, screenApi);

  return { size: newSize, x: safePos.x, y: safePos.y, width: newW, height: newH };
}

function computeCustomizerBounds({
  mainBounds,
  workArea,
  winWidth = 440,
  winHeight = 700,
  gap = 16,
  margin = 8
}) {
  let x = Math.round(workArea.x + (workArea.width - winWidth) / 2);
  let y = Math.round(workArea.y + (workArea.height - winHeight) / 2);

  if (mainBounds) {
    const leftCandidate = mainBounds.x - winWidth - gap;
    const rightCandidate = mainBounds.x + mainBounds.width + gap;

    if (leftCandidate >= workArea.x + margin) {
      x = leftCandidate;
    } else if (rightCandidate + winWidth <= workArea.x + workArea.width - margin) {
      x = rightCandidate;
    } else {
      x = Math.max(
        workArea.x + margin,
        Math.min(workArea.x + workArea.width - winWidth - margin, leftCandidate)
      );
    }

    const centerY = mainBounds.y + Math.round((mainBounds.height - winHeight) / 2);
    y = Math.max(
      workArea.y + margin,
      Math.min(workArea.y + workArea.height - winHeight - margin, centerY)
    );
  }

  return { x, y, width: winWidth, height: winHeight };
}

function sanitizeCustomHudBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return null;
  const { x, y, width, height } = bounds;
  if (
    typeof x === 'number' && Number.isFinite(x) &&
    typeof y === 'number' && Number.isFinite(y) &&
    typeof width === 'number' && Number.isFinite(width) && width > 0 &&
    typeof height === 'number' && Number.isFinite(height) && height > 0
  ) {
    return { x, y, width, height };
  }
  return null;
}

function isPointInsideWidget({ lx, ly, width, height, settings, customHudBounds = null }) {
  if (lx < 0 || lx > width || ly < 0 || ly > height) {
    return false;
  }

  const discSize = settings.size;
  const platterScale =
    typeof settings.platterScale === 'number' && Number.isFinite(settings.platterScale)
      ? settings.platterScale
      : 1.0;
  const R = discSize * 0.5 * platterScale;
  const cx = width * DISC_CENTER_X_RATIO;
  const cy = height * DISC_CENTER_Y_RATIO;

  const overDisc = Math.hypot(lx - cx, ly - cy) <= R + 6;
  const overTonearm =
    Boolean(settings.showTonearm) &&
    lx >= cx + R * 0.22 &&
    lx <= width - 2 &&
    ly >= 2 &&
    ly <= cy + R * 0.62;

  const kx = cx - R * 0.82;
  const ky = cy + R * 0.82;
  const kr = Math.max(12, R * 0.135);
  const overSwitch = Math.hypot(lx - kx, ly - ky) <= kr * 1.45;

  let overMiniControls = false;
  if (settings.showMiniControls) {
    if (customHudBounds) {
      const pad = 6;
      overMiniControls =
        lx >= customHudBounds.x - pad &&
        lx <= customHudBounds.x + customHudBounds.width + pad &&
        ly >= customHudBounds.y - pad &&
        ly <= customHudBounds.y + customHudBounds.height + pad;
    } else {
      const pillHalfW = Math.min(width * 0.48, Math.max(76, discSize * 0.34));
      const pillCenterY = Math.min(height - 22, cy + R + 18);
      const pillTop = Math.min(height - 44, pillCenterY - 22);
      const pillBottom = height;
      overMiniControls =
        lx >= cx - pillHalfW &&
        lx <= cx + pillHalfW &&
        ly >= pillTop &&
        ly <= pillBottom;
    }
  }

  return overDisc || overTonearm || overSwitch || overMiniControls;
}

function createTrayVinylIcon(nativeImage) {
  const size = 32;
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = rowStart + 1 + x * 4;

      let r = 0, g = 0, b = 0, a = 0;
      if (dist <= 15.0) {
        const edgeAlpha = Math.max(0, Math.min(1, 15.0 - dist + 0.5));
        if (dist <= 1.6) {
          r = 210; g = 210; b = 215; a = 255;
        } else if (dist <= 5.4) {
          r = 218; g = 214; b = 205; a = 255;
        } else {
          const angle = Math.atan2(dy, dx);
          const sheen = Math.pow(Math.max(0, Math.cos(angle * 2 + 1.2)), 6) * 48;
          const groove = Math.sin(dist * 2.5) * 6;
          const base = Math.max(12, Math.min(255, Math.round(22 + sheen + groove)));
          r = base; g = base; b = base + 3;
          a = Math.round(255 * edgeAlpha);
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function pngChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const compressed = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ]);

  return nativeImage.createFromBuffer(png);
}

const appIconCache = new WeakMap();

function getAppIcon({
  nativeImage,
  baseDir = path.join(__dirname, '..'),
  platform = process.platform,
  fsModule = fs
}) {
  const canCache = nativeImage && typeof nativeImage === 'object' && fsModule === fs;
  const cacheKey = `${platform}|${baseDir}`;
  if (canCache) {
    const byKey = appIconCache.get(nativeImage);
    if (byKey && byKey.has(cacheKey)) {
      return byKey.get(cacheKey);
    }
  }

  const icoPath = path.join(baseDir, 'build', 'icon.ico');
  const pngPath = path.join(baseDir, 'build', 'icon.png');
  const candidate =
    platform === 'win32' && fsModule.existsSync(icoPath)
      ? icoPath
      : fsModule.existsSync(pngPath)
        ? pngPath
        : null;

  let result = null;
  if (candidate) {
    const img = nativeImage.createFromPath(candidate);
    if (img && !img.isEmpty()) result = img;
  }
  if (!result) {
    result = createTrayVinylIcon(nativeImage);
  }

  if (canCache) {
    let byKey = appIconCache.get(nativeImage);
    if (!byKey) {
      byKey = new Map();
      appIconCache.set(nativeImage, byKey);
    }
    byKey.set(cacheKey, result);
  }
  return result;
}

module.exports = {
  MIN_WIDGET_SIZE,
  MAX_WIDGET_SIZE,
  DISC_CENTER_X_RATIO,
  DISC_CENTER_Y_RATIO,
  getWindowDimensions,
  clampWidgetSize,
  getWindowHwndString,
  ensureOnScreen,
  computeDefaultMainBounds,
  computeCenteredBounds,
  computeResizedBoundsKeepCenter,
  computeCustomizerBounds,
  sanitizeCustomHudBounds,
  isPointInsideWidget,
  createTrayVinylIcon,
  getAppIcon
};

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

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

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  const k = clamp01(t);
  return [
    lerp(c1[0], c2[0], k),
    lerp(c1[1], c2[1], k),
    lerp(c1[2], c2[2], k)
  ];
}

function blendOver(dst, srcRgb, srcA) {
  const a = clamp01(srcA);
  const outA = a + dst[3] * (1 - a);
  if (outA <= 0.0001) return [0, 0, 0, 0];
  return [
    (srcRgb[0] * a + dst[0] * dst[3] * (1 - a)) / outA,
    (srcRgb[1] * a + dst[1] * dst[3] * (1 - a)) / outA,
    (srcRgb[2] * a + dst[2] * dst[3] * (1 - a)) / outA,
    outA
  ];
}

function sampleSunsetGradient(t) {
  const k = clamp01(t);
  // Official Vice City Sunset palette: deep plum -> magenta -> neon pink -> sunset orange -> gold
  const stops = [
    [0.0, [42, 6, 62]],
    [0.28, [234, 2, 123]],
    [0.58, [255, 86, 143]],
    [0.82, [253, 150, 72]],
    [1.0, [255, 206, 86]]
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (k >= t0 && k <= t1) {
      return lerpRgb(c0, c1, (k - t0) / (t1 - t0));
    }
  }
  return stops[stops.length - 1][1];
}

function renderSample(x, y, size) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.425;
  const runoutR = R * 0.425;
  const labelR = R * 0.375;
  const innerRingR = R * 0.255;
  const spindleOuterR = Math.max(1.2, R * 0.088);
  const spindleHoleR = Math.max(0.7, R * 0.048);

  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  let col = [0, 0, 0, 0];

  // Subtle ambient drop shadow
  const shDx = dx - size * 0.01;
  const shDy = dy - size * 0.024;
  const shDist = Math.hypot(shDx, shDy);
  if (shDist <= R * 1.11) {
    const shAlpha = Math.pow(clamp01(1 - (shDist - R * 0.88) / (R * 0.23)), 1.6) * 0.46;
    if (shAlpha > 0) col = blendOver(col, [10, 2, 18], shAlpha);
  }

  // Soft neon halo hugging the vinyl edge (scaled delicately so edges stay crisp)
  if (dist > R * 0.96 && dist < R * 1.12) {
    const glowFalloff = Math.pow(clamp01(1 - (dist - R) / (R * 0.12)), 2.2) * 0.34;
    const glowMix = 0.5 + 0.5 * Math.cos(angle - 0.65);
    const glowCol = lerpRgb([234, 2, 123], [80, 185, 222], glowMix);
    col = blendOver(col, glowCol, glowFalloff);
  }

  // Vinyl disc body
  if (dist <= R + 0.8) {
    const edgeAA = clamp01((R - dist) / 1.0 + 0.5);

    if (dist <= spindleHoleR) {
      // Crisp dark inner spindle cutout with slight rim depth
      const innerRim = Math.pow(dist / spindleHoleR, 2);
      const holeCol = lerpRgb([14, 6, 24], [38, 18, 52], innerRim);
      col = blendOver(col, holeCol, edgeAA);
    } else if (dist <= spindleOuterR) {
      // Brushed chrome spindle collar
      const spNorm = (dist - spindleHoleR) / Math.max(0.001, spindleOuterR - spindleHoleR);
      const shine = 0.5 + 0.5 * Math.cos(angle * 2 - 1.2);
      const shade = lerp(175, 248, shine * 0.65 + (1 - Math.abs(spNorm - 0.45) * 1.6) * 0.35);
      col = blendOver(col, [shade, shade * 0.98, Math.min(255, shade + 8)], edgeAA);
    } else if (dist <= labelR) {
      // Vice City Sunset vibrant center label
      const gradT = clamp01((dx + dy) / (labelR * 2.15) + 0.5);
      let labelCol = sampleSunsetGradient(gradT);

      // Stylized minimal horizon stripes across the bottom half of the label (iconic synthwave touch)
      if (dy > labelR * 0.08 && size >= 32) {
        const stripeY = (dy - labelR * 0.08) / (labelR * 0.88);
        const freq = stripeY < 0.2 ? 0 : Math.sin(stripeY * 26);
        if (stripeY > 0.14 && freq > 0.58 - stripeY * 0.28) {
          labelCol = lerpRgb(labelCol, [30, 0, 46], 0.45 * (1 - stripeY * 0.35));
        }
      }

      // Glossy radial dome highlight on upper-left
      const domeDist = Math.hypot(dx + labelR * 0.28, dy + labelR * 0.34) / labelR;
      const dome = Math.pow(clamp01(1 - domeDist * 0.95), 2.1) * 0.28;
      labelCol = lerpRgb(labelCol, [255, 250, 252], dome);

      // Delicate inner cream/gold accent ring
      if (size >= 32) {
        const ringDelta = Math.abs(dist - innerRingR);
        const ringW = Math.max(0.65, R * 0.011);
        if (ringDelta < ringW) {
          const ringA = Math.pow(1 - ringDelta / ringW, 0.7) * 0.68;
          labelCol = lerpRgb(labelCol, [255, 246, 228], ringA);
        }
      }

      // Crisp bevel border between label and runout groove
      const borderDelta = labelR - dist;
      if (borderDelta < R * 0.025) {
        const bT = clamp01(1 - borderDelta / (R * 0.025));
        labelCol = lerpRgb(labelCol, [255, 200, 120], bT * 0.55);
      }

      col = blendOver(col, labelCol, edgeAA);
    } else {
      // Glossy midnight-obsidian vinyl with iridescent Vice anisotropic reflection
      const radialT = (dist - labelR) / (R - labelR);
      const isRunout = dist < runoutR;

      // Deep indigo-black base (richer than flat grey!)
      let discCol = isRunout ? [16, 10, 26] : [13, 10, 22];

      // Fine concentric micro-grooves
      if (!isRunout) {
        const grooveFreq = size <= 24 ? 75 : 155;
        const gWave = Math.sin(radialT * grooveFreq);
        const gTrack = Math.pow(Math.abs(Math.sin(radialT * 10.5)), 24);
        const grooveBoost = gWave * 5.5 + (1 - gTrack) * 4.5 - 3.0;
        discCol = [
          Math.max(6, discCol[0] + grooveBoost),
          Math.max(5, discCol[1] + grooveBoost * 0.9),
          Math.max(10, discCol[2] + grooveBoost * 1.15)
        ];
      }

      // Dual-lobe anisotropic specular wedges tinted magenta (left/top) & cyan (right/bottom)
      const sheenA = Math.pow(Math.max(0, Math.cos(angle * 2 + 1.05)), 6);
      const sheenSoft = Math.pow(Math.max(0, Math.cos(angle * 2 + 1.05)), 2.2) * 0.25;
      const sideSelect = 0.5 + 0.5 * Math.cos(angle + 0.55);
      const sheenTint = lerpRgb([255, 86, 165], [88, 205, 245], sideSelect);
      const sheenBand = isRunout ? 0.35 : 0.72 + 0.28 * Math.sin(radialT * Math.PI);
      const totalSheen = clamp01((sheenA * 0.62 + sheenSoft * 0.32) * sheenBand);
      discCol = lerpRgb(discCol, sheenTint, totalSheen * 0.72);

      // Subtle white specular needle inside the wedge
      const hotSheen = Math.pow(Math.max(0, Math.cos(angle * 2 + 1.05)), 22) * (isRunout ? 0.12 : 0.32);
      discCol = lerpRgb(discCol, [255, 248, 255], hotSheen);

      // Sleek bright outer bevel rim
      if (dist > R * 0.955) {
        const rimT = clamp01((dist - R * 0.955) / (R * 0.045));
        const rimTint = lerpRgb([255, 110, 175], [100, 210, 245], sideSelect);
        discCol = lerpRgb(discCol, rimTint, rimT * 0.42);
      }

      col = blendOver(col, discCol, edgeAA);
    }
  }

  // Sleek metallic tonearm & headshell (for sizes >= 20)
  if (size >= 20) {
    const px = cx + R * 0.76;
    const py = cy - R * 0.58;
    const bendX = cx + R * 0.60;
    const bendY = cy + R * 0.02;
    const tipX = cx + R * 0.42;
    const tipY = cy + R * 0.34;

    const segDistAndT = (ax, ay, bx, by) => {
      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;
      const t = clamp01(((x - ax) * abx + (y - ay) * aby) / abLenSq);
      return [Math.hypot(x - (ax + t * abx), y - (ay + t * aby)), t];
    };

    const [d1] = segDistAndT(px, py, bendX, bendY);
    const [d2] = segDistAndT(bendX, bendY, tipX, tipY);
    const armDist = Math.min(d1, d2);

    // Subtle soft arm shadow onto the vinyl
    const [sd1] = segDistAndT(px - size * 0.015, py - size * 0.022, bendX - size * 0.015, bendY - size * 0.022);
    const [sd2] = segDistAndT(bendX - size * 0.015, bendY - size * 0.022, tipX - size * 0.015, tipY - size * 0.022);
    const armShadowDist = Math.min(sd1, sd2);
    const shadowW = R * 0.068;
    if (armShadowDist < shadowW && dist <= R) {
      col = blendOver(col, [5, 2, 12], (1 - armShadowDist / shadowW) * 0.45);
    }

    // Arm metallic tube
    const armR = Math.max(0.85, R * 0.036);
    if (armDist <= armR + 0.7) {
      const armAA = clamp01((armR - armDist) / 0.8 + 0.5);
      const metalT = clamp01(1 - armDist / armR);
      const armCol = lerpRgb([72, 66, 86], [244, 240, 252], Math.pow(metalT, 0.75));
      col = blendOver(col, armCol, armAA);
    }

    // Headshell cartridge pill at tip with glowing magenta/orange stylus accent
    const headLen = R * 0.14;
    const hAng = Math.atan2(tipY - bendY, tipX - bendX);
    const hx = (x - tipX) * Math.cos(-hAng) - (y - tipY) * Math.sin(-hAng);
    const hy = (x - tipX) * Math.sin(-hAng) + (y - tipY) * Math.cos(-hAng);
    const headHalfL = headLen * 0.5;
    const headHalfW = Math.max(1.2, R * 0.056);
    const rx = Math.max(Math.abs(hx) - headHalfL, 0);
    const ry = Math.max(Math.abs(hy) - headHalfW * 0.55, 0);
    const hDist = Math.hypot(rx, ry) - headHalfW * 0.45;
    if (hDist <= 0.7) {
      const hAA = clamp01((-hDist) / 0.8 + 0.5);
      const isTipAccent = hx > headHalfL * 0.25;
      const headCol = isTipAccent ? [255, 86, 143] : [36, 28, 48];
      col = blendOver(col, headCol, hAA);
    }

    // Precision gimbal pivot housing
    const pDist = Math.hypot(x - px, y - py);
    const podR = R * 0.145;
    if (pDist <= podR + 0.7) {
      const podAA = clamp01((podR - pDist) / 0.9 + 0.5);
      let podCol = [28, 22, 38];
      const ringDelta = Math.abs(pDist - podR * 0.78);
      if (ringDelta < podR * 0.16) {
        podCol = lerpRgb(podCol, [225, 218, 238], (1 - ringDelta / (podR * 0.16)) * 0.85);
      } else if (pDist < podR * 0.36) {
        podCol = lerpRgb([255, 86, 143], [255, 195, 92], pDist / (podR * 0.36));
      }
      col = blendOver(col, podCol, podAA);
    }
  }

  return col;
}

function renderVinylPng(size) {
  const samples = size >= 128 ? 2 : 3;
  const invSamples = 1 / (samples * samples);
  const raw = Buffer.alloc(size * (1 + size * 4));

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;

    for (let x = 0; x < size; x++) {
      let rAcc = 0, gAcc = 0, bAcc = 0, aAcc = 0;
      for (let sy = 0; sy < samples; sy++) {
        const py = y + (sy + 0.5) / samples;
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const [r, g, b, a] = renderSample(px, py, size);
          rAcc += r * a;
          gAcc += g * a;
          bAcc += b * a;
          aAcc += a;
        }
      }

      const idx = rowStart + 1 + x * 4;
      const outA = aAcc * invSamples;
      if (outA <= 0.0001) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
      } else {
        raw[idx] = Math.min(255, Math.round(rAcc / aAcc));
        raw[idx + 1] = Math.min(255, Math.round(gAcc / aAcc));
        raw[idx + 2] = Math.min(255, Math.round(bAcc / aAcc));
        raw[idx + 3] = Math.min(255, Math.round(outA * 255));
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function buildIcoFromPngs(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(count * 16);
  let offset = 6 + count * 16;

  for (let i = 0; i < count; i++) {
    const { size, png } = entries[i];
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += png.length;
  }

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

function main() {
  const buildDir = path.resolve(__dirname, '..', 'build');
  fs.mkdirSync(buildDir, { recursive: true });

  const png512 = renderVinylPng(512);
  fs.writeFileSync(path.join(buildDir, 'icon.png'), png512);

  const icoSizes = [16, 20, 24, 32, 48, 64, 128, 256];
  const icoEntries = icoSizes.map((size) => ({
    size,
    png: renderVinylPng(size)
  }));
  const ico = buildIcoFromPngs(icoEntries);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico);

  console.log('Generated icons:', path.join(buildDir, 'icon.png'), path.join(buildDir, 'icon.ico'));
}

main();

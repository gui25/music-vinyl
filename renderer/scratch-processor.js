class VinylScratchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();

    this.sourceSampleRate = 48000;
    this.bufferSeconds = 12;
    this.allocateBuffer(this.sourceSampleRate);

    this.isScratching = false;
    this.isPlaying = false;
    this.crackleLevel = 0.15;

    this.targetRate = 0;
    this.currentRate = 0;
    this.scratchEnv = 0;
    this.unfreezeSamples = 0;

    // Scratch playback cursors
    this.grabWritePos = 0;
    this.readPos = 0;
    this.relOffset = 0;

    // Forward micro-grain scrub (for scrubbing forward past grab point)
    this.grainPhaseA = 0;
    this.grainPhaseB = 0.5;
    this.grainLength = 0;
    this.grainMix = 0; // 0 = direct read, 1 = micro-grain scrub

    // Velocity-reactive stylus groove friction filter (2-pole SVF)
    this.svfLow = 0;
    this.svfBand = 0;
    this.noiseSeed = 0x13579bdf;
    this.pinkB0 = 0;
    this.pinkB1 = 0;
    this.pinkB2 = 0;

    // Ambient crackle state
    this.crackleEnv = 0;
    this.crackleSign = 1;
    this.crackleLp = 0;
    this.crackleHp = 0;

    // RMS & bass-weighted metering for beat-reactive visual glow
    this.rmsAccum = 0;
    this.bassAccum = 0;
    this.bassLp = 0;
    this.rmsCount = 0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg || !msg.type) return;

      switch (msg.type) {
        case 'format': {
          const sr = Number(msg.sampleRate);
          if (sr >= 8000 && sr <= 192000 && sr !== this.sourceSampleRate) {
            this.allocateBuffer(sr);
          }
          break;
        }
        case 'pcm': {
          const buf = msg.buffer;
          if (!buf || typeof buf.byteLength !== 'number' || ArrayBuffer.isView(buf)) return;
          if (buf.byteLength < 4 || (buf.byteLength % 4) !== 0) return;
          const int16 = new Int16Array(buf);
          this.ingestPcm(int16);
          break;
        }
        case 'start_scratch': {
          this.isScratching = true;
          this.grabWritePos = this.writePos;
          this.readPos = (this.writePos - 1 + this.bufferFrames) % this.bufferFrames;
          this.relOffset = 0;
          this.targetRate = 0;
          if (this.scratchEnv <= 0.0005) {
            this.currentRate = 0;
          }
          this.grainLength = Math.min(
            Math.floor(this.sourceSampleRate * 0.85),
            this.filledFrames
          );
          this.grainPhaseA = 0;
          this.grainPhaseB = 0.5;
          this.grainMix = 0;
          break;
        }
        case 'velocity': {
          const r = Number(msg.rate);
          if (Number.isFinite(r)) {
            this.targetRate = Math.max(-8, Math.min(8, r));
          }
          break;
        }
        case 'end_scratch': {
          this.isScratching = false;
          this.targetRate = this.isPlaying ? 1.0 : 0.0;
          this.unfreezeSamples = Math.floor(sampleRate * 0.12);
          break;
        }
        case 'playing': {
          this.isPlaying = Boolean(msg.isPlaying);
          break;
        }
        case 'crackle': {
          const lvl = Number(msg.level);
          if (Number.isFinite(lvl)) {
            this.crackleLevel = Math.max(0, Math.min(0.6, lvl));
          }
          break;
        }
      }
    };
  }

  allocateBuffer(sr) {
    this.sourceSampleRate = sr;
    this.bufferFrames = Math.floor(sr * this.bufferSeconds);
    this.bufL = new Float32Array(this.bufferFrames);
    this.bufR = new Float32Array(this.bufferFrames);
    this.writePos = 0;
    this.filledFrames = 0;
    this.grabWritePos = 0;
    this.readPos = 0;
    this.relOffset = 0;
    this.grainLength = 0;
    this.grainMix = 0;
    this.rmsAccum = 0;
    this.bassAccum = 0;
    this.bassLp = 0;
    this.rmsCount = 0;
    this.bassAlpha = 1 - Math.exp((-2 * Math.PI * 165) / sr);
    this.rmsTargetFrames = Math.max(256, Math.round(sr * 0.033));
  }

  ingestPcm(int16) {
    const frames = (int16.length / 2) | 0;
    if (frames <= 0) return;

    let energy = 0;
    let bassEnergy = 0;
    const scale = 1 / 32768;
    const freeze = this.isScratching || this.unfreezeSamples > 0;
    const bassAlpha = this.bassAlpha;

    for (let i = 0; i < frames; i++) {
      const l = int16[i * 2] * scale;
      const r = int16[i * 2 + 1] * scale;
      const mono = (l + r) * 0.5;
      this.bassLp += bassAlpha * (mono - this.bassLp);

      energy += l * l + r * r;
      bassEnergy += this.bassLp * this.bassLp;

      if (!freeze) {
        this.bufL[this.writePos] = l;
        this.bufR[this.writePos] = r;
        this.writePos = (this.writePos + 1) % this.bufferFrames;
        if (this.filledFrames < this.bufferFrames) {
          this.filledFrames++;
        }
      }
    }

    this.rmsAccum += energy * 0.5;
    this.bassAccum += bassEnergy;
    this.rmsCount += frames;
    if (this.rmsCount >= this.rmsTargetFrames) {
      const rms = Math.sqrt(this.rmsAccum / this.rmsCount);
      const bass = Math.sqrt(this.bassAccum / this.rmsCount);
      this.rmsAccum = 0;
      this.bassAccum = 0;
      this.rmsCount = 0;
      this.port.postMessage({ type: 'level', rms, bass });
    }
  }

  nextRandom() {
    let x = this.noiseSeed | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.noiseSeed = x;
    return (x >>> 0) / 4294967296 - 0.5;
  }

  softClip(x) {
    return Math.tanh(x);
  }

  wrapPos(pos) {
    const n = this.bufferFrames;
    if (pos >= 0 && pos < n) return pos;
    let p = pos % n;
    if (p < 0) p += n;
    return p;
  }

  readHermite(buf, pos) {
    const n = this.bufferFrames;
    let p = pos;
    if (p < 0 || p >= n) {
      p = p % n;
      if (p < 0) p += n;
    }

    const i1 = p | 0;
    const t = p - i1;
    const i0 = i1 === 0 ? n - 1 : i1 - 1;
    const i2 = i1 + 1 === n ? 0 : i1 + 1;
    const i3 = i2 + 1 === n ? 0 : i2 + 1;

    const xm1 = buf[i0];
    const x0 = buf[i1];
    const x1 = buf[i2];
    const x2 = buf[i3];

    const c0 = x0;
    const c1 = 0.5 * (x1 - xm1);
    const c2 = xm1 - 2.5 * x0 + 2.0 * x1 - 0.5 * x2;
    const c3 = 0.5 * (x2 - xm1) + 1.5 * (x0 - x1);

    return ((c3 * t + c2) * t + c1) * t + c0;
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];
    const len = outL.length;

    if (!this.isScratching && this.unfreezeSamples > 0) {
      this.unfreezeSamples = Math.max(0, this.unfreezeSamples - len);
    }

    const sr = sampleRate;
    const srRatio = this.sourceSampleRate / sr;
    const refScale = 48000 / sr;

    const envTarget = this.isScratching ? 1.0 : 0.0;
    const envAttack = 1 / Math.max(1, sr * 0.01);
    const envRelease = 1 / Math.max(1, sr * 0.18);
    const rateSlew = 1 - Math.exp(-1 / Math.max(1, sr * 0.0015));
    const modeFade = 1 / Math.max(1, sr * 0.008);

    // Sample-rate-correct pink noise & crackle filter coefficients
    const sqrtRefScale = Math.sqrt(refScale);
    const pinkP0 = Math.pow(0.997, refScale);
    const pinkP1 = Math.pow(0.985, refScale);
    const pinkP2 = Math.pow(0.950, refScale);
    const pinkG0 = 0.029 * sqrtRefScale;
    const pinkG1 = 0.032 * sqrtRefScale;
    const pinkG2 = 0.048 * sqrtRefScale;

    const crackleProb = 0.00045 * refScale * (0.5 + this.crackleLevel * 2.5);
    const crackleDecay = Math.pow(0.86, refScale);
    const crackleLpAlpha = 1 - Math.pow(1 - 0.28, refScale);
    const crackleHpAlpha = 1 - Math.pow(1 - 0.08, refScale);

    // Hoist SVF bandpass frequency calculation once per block (clamped to 0.24 * sampleRate)
    const blockAbsRate = Math.abs(this.currentRate);
    const fc = Math.min(sr * 0.24, 420 + Math.min(blockAbsRate, 6) * 860);
    const svfF = 2 * Math.sin((Math.PI * fc) / sr);
    const svfQ = 0.45;

    const n = this.bufferFrames;
    const maxGrain = Math.max(64, this.filledFrames - 8);
    const gLen = Math.min(
      this.grainLength > 64 ? this.grainLength : Math.min(2048, maxGrain),
      maxGrain
    );
    const baseStart = this.wrapPos(this.grabWritePos - gLen);
    const maxBack = -(this.filledFrames - 8);
    const fadeWidth = Math.min(384, Math.max(32, this.filledFrames - 16));
    const canScratch = this.filledFrames > 64;
    const popRateScale = 0.0022 * refScale;

    for (let i = 0; i < len; i++) {
      if (this.scratchEnv < envTarget) {
        this.scratchEnv = Math.min(1, this.scratchEnv + envAttack);
      } else if (this.scratchEnv > envTarget) {
        this.scratchEnv = Math.max(0, this.scratchEnv - envRelease);
      }

      this.currentRate += (this.targetRate - this.currentRate) * rateSlew;

      let sampleL = 0;
      let sampleR = 0;

      if (this.scratchEnv > 0.0005) {
        const effRate = this.currentRate;
        const absRate = Math.abs(effRate);
        const step = effRate * srRatio;

        if (canScratch) {
          // Stay in micro-grain mode when ahead of grab point & non-negative rate
          // (no dead-zone snap to 0 around effRate <= 0.02), and crossfade smoothly on switch.
          const wantGrain = this.relOffset > 0 && effRate >= 0;
          const grainTarget = wantGrain ? 1.0 : 0.0;
          if (this.grainMix < grainTarget) {
            this.grainMix = Math.min(1, this.grainMix + modeFade);
          } else if (this.grainMix > grainTarget) {
            this.grainMix = Math.max(0, this.grainMix - modeFade);
          }

          const nextOffset = this.relOffset + step;
          if (nextOffset >= maxBack) {
            this.relOffset = nextOffset;
            this.readPos = this.wrapPos(this.readPos + step);
          } else {
            this.relOffset = maxBack;
          }

          let dirL = 0;
          let dirR = 0;
          if (this.grainMix < 0.9995) {
            const distFromMaxBack = this.relOffset - maxBack;
            let backFade = 1;
            if (distFromMaxBack < fadeWidth) {
              const u = Math.max(0, distFromMaxBack / fadeWidth);
              backFade = u * u * (3 - 2 * u);
            }
            dirL = this.readHermite(this.bufL, this.readPos) * backFade;
            dirR = this.readHermite(this.bufR, this.readPos) * backFade;
          }

          let grnL = 0;
          let grnR = 0;
          if (this.grainMix > 0.0005) {
            const phaseInc = step / gLen;
            let pA = (this.grainPhaseA + phaseInc) % 1;
            if (pA < 0) pA += 1;
            let pB = (this.grainPhaseB + phaseInc) % 1;
            if (pB < 0) pB += 1;
            this.grainPhaseA = pA;
            this.grainPhaseB = pB;

            const winA = 0.5 - 0.5 * Math.cos(pA * 2 * Math.PI);
            const winB = 0.5 - 0.5 * Math.cos(pB * 2 * Math.PI);

            const posA = baseStart + pA * gLen;
            const posB = baseStart + pB * gLen;

            grnL = this.readHermite(this.bufL, posA) * winA + this.readHermite(this.bufL, posB) * winB;
            grnR = this.readHermite(this.bufR, posA) * winA + this.readHermite(this.bufR, posB) * winB;

            // Keep readPos synchronized with grain A while fully in grain mode
            // so exiting grain mode into reverse never jumps to a drifted offset.
            if (this.grainMix >= 0.9995) {
              this.readPos = this.wrapPos(baseStart + pA * gLen);
            }
          }

          const gMix = this.grainMix;
          const dMix = 1 - gMix;
          sampleL = dirL * dMix + grnL * gMix;
          sampleR = dirR * dMix + grnR * gMix;
        }

        // Velocity-reactive vinyl groove friction & stylus scratch texture
        const white = this.nextRandom();
        this.pinkB0 = pinkP0 * this.pinkB0 + white * pinkG0;
        this.pinkB1 = pinkP1 * this.pinkB1 + white * pinkG1;
        this.pinkB2 = pinkP2 * this.pinkB2 + white * pinkG2;
        const pink = (this.pinkB0 + this.pinkB1 + this.pinkB2 + white * 0.18) * 1.4;

        const high = pink - this.svfLow - svfQ * this.svfBand;
        this.svfBand += svfF * high;
        this.svfLow += svfF * this.svfBand;

        const popProb = Math.min(0.02, absRate * popRateScale);
        const rnd01 = this.nextRandom() + 0.5;
        const pop = rnd01 < popProb ? this.nextRandom() * 0.65 : 0;

        const frictionGain = Math.min(0.32, absRate * 0.13);
        const friction = (this.svfBand * 0.85 + pop * 0.35) * frictionGain;

        const mixFade = Math.min(1, absRate / 0.06);
        const songMix = Math.min(1.18, mixFade * (0.48 + absRate * 0.55));
        sampleL = (sampleL * songMix + friction) * this.scratchEnv;
        sampleR = (sampleR * songMix + friction * 0.94) * this.scratchEnv;
      }

      // Crossfade ambient crackle smoothly by (1 - scratchEnv) instead of abrupt if/else
      const crackleMix = 1 - this.scratchEnv;
      if (this.isPlaying && this.crackleLevel > 0.001 && crackleMix > 0.0005) {
        const rnd01 = this.nextRandom() + 0.5;
        if (rnd01 < crackleProb) {
          this.crackleEnv = (0.35 + (this.nextRandom() + 0.5) * 0.65) * this.crackleLevel * 0.18;
          this.crackleSign = this.nextRandom() >= 0 ? 1 : -1;
        }
        this.crackleEnv *= crackleDecay;
        const dustNoise = this.nextRandom() * this.crackleLevel * 0.012;
        const rawCrackle = this.crackleEnv * this.crackleSign + dustNoise;

        this.crackleLp += crackleLpAlpha * (rawCrackle - this.crackleLp);
        const hp = rawCrackle - this.crackleLp;
        this.crackleHp += crackleHpAlpha * (hp - this.crackleHp);
        const outDust = hp - this.crackleHp;

        sampleL += outDust * crackleMix;
        sampleR += outDust * 0.88 * crackleMix;
      } else {
        this.crackleEnv *= crackleDecay;
      }

      outL[i] = this.softClip(sampleL);
      outR[i] = this.softClip(sampleR);
    }

    // Keep readPos strictly bounded inside [0, bufferFrames)
    this.readPos = this.wrapPos(this.readPos);

    return true;
  }
}

registerProcessor('vinyl-scratch-processor', VinylScratchProcessor);

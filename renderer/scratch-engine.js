class ScratchEngine {
  constructor() {
    this.ctx = null;
    this.workletNode = null;
    this.ready = false;
    this.initPromise = null;
    this.sourceSampleRate = 48000;
    this.isPlaying = false;
    this.crackleLevel = 0.15;
    this.levelListeners = new Set();

    // Scratch lifecycle coordination (guards async resume/init races)
    this.pendingScratchActive = false;
    this._scratchToken = 0;
    this._scratchStartSent = false;
    this._pendingVelocityRate = null;
    this._processorErrorLogged = false;

    // Live audio activity & metering timestamps
    this._lastPcmTime = 0;
    this._lastLevelTime = 0;
    this._lastRms = 0;
    this._lastBass = 0;

    // Lazy-gated FFT visualizer state (zero allocations when disabled)
    this._vizEnabled = false;
    this._vizFftSize = 2048;
    this._vizRing = null;
    this._vizWritePos = 0;
    this._vizFilled = 0;
    this._vizDirty = false;
    this._vizRe = null;
    this._vizIm = null;
    this._vizMag = null;
    this._vizWindow = null;
    this._vizWinScale = 1;
    this._vizBitRev = null;
    this._vizCos = null;
    this._vizSin = null;
    this._vizSmooth = null;
    this._vizBandCache = null;
  }

  _now() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  _postToWorklet(msg, transfer) {
    if (!this.workletNode) return;
    try {
      if (transfer) {
        this.workletNode.port.postMessage(msg, transfer);
      } else {
        this.workletNode.port.postMessage(msg);
      }
    } catch (_) {
      // Safe guard if port or context was closed/detached
    }
  }

  async init() {
    if (this.ready) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });

        this.ctx.onstatechange = () => {
          try {
            if (!this.ctx || this.ctx.state === 'closed') {
              this.ready = false;
              this.pendingScratchActive = false;
              this._scratchStartSent = false;
              this._pendingVelocityRate = null;
            }
          } catch (_) {
            // Never throw from statechange handler
          }
        };

        await this.ctx.audioWorklet.addModule('./scratch-processor.js');
        this.workletNode = new AudioWorkletNode(this.ctx, 'vinyl-scratch-processor', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2]
        });

        this.workletNode.onprocessorerror = (err) => {
          if (!this._processorErrorLogged) {
            this._processorErrorLogged = true;
            console.error('ScratchEngine worklet processor error:', err);
          }
          this.pendingScratchActive = false;
          this._scratchStartSent = false;
          this._pendingVelocityRate = null;
        };

        this.workletNode.connect(this.ctx.destination);

        this.workletNode.port.onmessage = (e) => {
          if (e.data && e.data.type === 'level') {
            const rms = Number(e.data.rms) || 0;
            const bass = Number(e.data.bass) || 0;
            this._lastRms = rms;
            this._lastBass = bass;
            this._lastLevelTime = this._now();
            for (const cb of this.levelListeners) {
              cb({ rms, bass });
            }
          }
        };

        this._postToWorklet({ type: 'format', sampleRate: this.sourceSampleRate });
        this._postToWorklet({ type: 'playing', isPlaying: this.isPlaying });
        this._postToWorklet({ type: 'crackle', level: this.crackleLevel });

        if (this.ctx.state === 'suspended') {
          await this.ctx.resume().catch(() => {});
        }

        this.ready = true;
        return true;
      } catch (err) {
        console.error('ScratchEngine init error:', err);
        if (this.workletNode) {
          try { this.workletNode.disconnect(); } catch {}
          this.workletNode = null;
        }
        if (this.ctx) {
          try { this.ctx.close(); } catch {}
          this.ctx = null;
        }
        this.ready = false;
        this.initPromise = null;
        return false;
      }
    })();

    return this.initPromise;
  }

  async ensureResumed() {
    if (!this.ready) {
      await this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
  }

  onLevel(cb) {
    this.levelListeners.add(cb);
    return () => this.levelListeners.delete(cb);
  }

  isAudioActive(maxAgeMs = 150) {
    if (this._lastPcmTime <= 0) return false;
    return (this._now() - this._lastPcmTime) <= maxAgeMs;
  }

  getLiveLevels(maxAgeMs = 150) {
    const now = this._now();
    const pcmAge = this._lastPcmTime > 0 ? (now - this._lastPcmTime) : Infinity;
    if (pcmAge > maxAgeMs) {
      const decay = Number.isFinite(pcmAge) ? Math.exp(-(pcmAge - maxAgeMs) / 80) : 0;
      const rms = this._lastRms * decay;
      const bass = this._lastBass * decay;
      return {
        rms: rms < 0.0005 ? 0 : rms,
        bass: bass < 0.0005 ? 0 : bass,
        active: false
      };
    }
    return {
      rms: this._lastRms,
      bass: this._lastBass,
      active: true
    };
  }

  setSourceSampleRate(sr) {
    const rate = Number(sr);
    if (!Number.isFinite(rate) || rate < 8000 || rate > 192000 || rate === this.sourceSampleRate) {
      return;
    }
    this.sourceSampleRate = rate;
    if (this._vizBandCache) {
      this._vizBandCache.clear();
    }
    if (this.workletNode) {
      this._postToWorklet({ type: 'format', sampleRate: rate });
    }
  }

  pushPcm(uint8Chunk) {
    if (!uint8Chunk || typeof uint8Chunk.byteLength !== 'number') return;
    if (!this.workletNode && !this._vizEnabled) return;

    const byteLength = uint8Chunk.byteLength;
    if (byteLength < 4 || (byteLength % 4) !== 0) return;

    this._lastPcmTime = this._now();

    const byteOffset = uint8Chunk.byteOffset || 0;
    const copy = uint8Chunk.buffer.slice(byteOffset, byteOffset + byteLength);

    // Zero extra copy: ingest mono samples from `copy` BEFORE transferring it
    if (this._vizEnabled && this._vizRing) {
      this._ingestVisualizerPcm(new Int16Array(copy));
    }

    if (this.workletNode) {
      this._postToWorklet({ type: 'pcm', buffer: copy }, [copy]);
    }
  }

  setPlayingState(isPlaying) {
    this.isPlaying = Boolean(isPlaying);
    if (this.workletNode) {
      this._postToWorklet({ type: 'playing', isPlaying: this.isPlaying });
    }
  }

  setCrackleLevel(level) {
    this.crackleLevel = Number(level) || 0;
    if (this.workletNode) {
      this._postToWorklet({ type: 'crackle', level: this.crackleLevel });
    }
  }

  startScratch() {
    const token = ++this._scratchToken;
    this.pendingScratchActive = true;
    this._scratchStartSent = false;
    this._pendingVelocityRate = null;

    if (this.ready && this.workletNode && this.ctx && this.ctx.state === 'running') {
      this._scratchStartSent = true;
      this._postToWorklet({ type: 'start_scratch' });
      return Promise.resolve();
    }

    return this.ensureResumed().then(() => {
      if (token !== this._scratchToken || !this.pendingScratchActive) return;
      if (!this.workletNode) return;
      this._scratchStartSent = true;
      this._postToWorklet({ type: 'start_scratch' });
      if (this._pendingVelocityRate !== null) {
        const rate = this._pendingVelocityRate;
        this._pendingVelocityRate = null;
        this._postToWorklet({ type: 'velocity', rate });
      }
    });
  }

  updateScratchVelocity(radPerSec) {
    if (!this.pendingScratchActive) return;
    const NORMAL_OMEGA = (33.333 * 2 * Math.PI) / 60;
    const rate = radPerSec / NORMAL_OMEGA;
    if (!Number.isFinite(rate)) return;

    if (!this.workletNode || !this._scratchStartSent) {
      this._pendingVelocityRate = rate;
      return;
    }
    this._postToWorklet({ type: 'velocity', rate });
  }

  endScratch() {
    this._scratchToken++;
    const wasSent = this._scratchStartSent;
    this.pendingScratchActive = false;
    this._scratchStartSent = false;
    this._pendingVelocityRate = null;
    if (wasSent && this.workletNode) {
      this._postToWorklet({ type: 'end_scratch' });
    }
  }

  // ---- Lazy-gated main-thread Radix-2 FFT visualizer ----

  setVisualizerEnabled(enabled) {
    const next = Boolean(enabled);
    if (next === this._vizEnabled) return;
    this._vizEnabled = next;

    if (!next) {
      if (this._vizRing) this._vizRing.fill(0);
      if (this._vizSmooth) this._vizSmooth.fill(0);
      this._vizWritePos = 0;
      this._vizFilled = 0;
      this._vizDirty = false;
      return;
    }

    this._ensureVisualizerBuffers();
  }

  _ensureVisualizerBuffers() {
    if (this._vizRing) return;

    const N = this._vizFftSize;
    this._vizRing = new Float32Array(N);
    this._vizRe = new Float32Array(N);
    this._vizIm = new Float32Array(N);
    this._vizMag = new Float32Array((N >> 1) + 1);
    this._vizWindow = new Float32Array(N);
    this._vizBitRev = new Uint16Array(N);
    this._vizCos = new Float32Array(N >> 1);
    this._vizSin = new Float32Array(N >> 1);
    this._vizSmooth = new Float32Array(128);
    this._vizBandCache = new Map();

    // Hann window + coherent gain normalization (0 dBFS sine -> ~1.0 peak)
    let winSum = 0;
    const denom = N - 1;
    for (let i = 0; i < N; i++) {
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
      this._vizWindow[i] = w;
      winSum += w;
    }
    this._vizWinScale = winSum > 0 ? 2 / winSum : 1;

    // Bit-reversal table
    const bits = Math.round(Math.log2(N));
    for (let i = 0; i < N; i++) {
      let x = i;
      let r = 0;
      for (let b = 0; b < bits; b++) {
        r = (r << 1) | (x & 1);
        x >>>= 1;
      }
      this._vizBitRev[i] = r;
    }

    // Twiddle LUT
    const half = N >> 1;
    for (let i = 0; i < half; i++) {
      const angle = (-2 * Math.PI * i) / N;
      this._vizCos[i] = Math.cos(angle);
      this._vizSin[i] = Math.sin(angle);
    }
  }

  _ingestVisualizerPcm(int16) {
    const frames = (int16.length / 2) | 0;
    if (frames <= 0) return;

    const ring = this._vizRing;
    const N = this._vizFftSize;
    const scale = 0.5 / 32768;

    let start = 0;
    if (frames > N) {
      start = frames - N;
    }

    let wp = this._vizWritePos;
    for (let i = start; i < frames; i++) {
      const idx = i * 2;
      ring[wp] = (int16[idx] + int16[idx + 1]) * scale;
      wp++;
      if (wp === N) wp = 0;
    }
    this._vizWritePos = wp;

    const nextFilled = this._vizFilled + (frames - start);
    this._vizFilled = nextFilled < N ? nextFilled : N;
    this._vizDirty = true;
  }

  _runFft() {
    const N = this._vizFftSize;
    const half = N >> 1;
    const ring = this._vizRing;
    const win = this._vizWindow;
    const bitRev = this._vizBitRev;
    const re = this._vizRe;
    const im = this._vizIm;
    const wp = this._vizWritePos;

    // Copy oldest -> newest from circular buffer with Hann window + bit-reversal permutation
    for (let i = 0; i < N; i++) {
      let src = wp + i;
      if (src >= N) src -= N;
      const j = bitRev[i];
      re[j] = ring[src] * win[i];
      im[j] = 0;
    }

    // Iterative Radix-2 Cooley-Tukey FFT
    const cosTab = this._vizCos;
    const sinTab = this._vizSin;
    for (let size = 2; size <= N; size <<= 1) {
      const halfSize = size >> 1;
      const step = N / size;
      for (let i = 0; i < N; i += size) {
        let twIdx = 0;
        for (let k = 0; k < halfSize; k++) {
          const wr = cosTab[twIdx];
          const wi = sinTab[twIdx];
          const even = i + k;
          const odd = even + halfSize;
          const tr = wr * re[odd] - wi * im[odd];
          const ti = wr * im[odd] + wi * re[odd];
          re[odd] = re[even] - tr;
          im[odd] = im[even] - ti;
          re[even] += tr;
          im[even] += ti;
          twIdx += step;
        }
      }
    }

    const mag = this._vizMag;
    const winScale = this._vizWinScale;
    mag[0] = Math.abs(re[0]) * winScale * 0.5;
    for (let k = 1; k < half; k++) {
      const rv = re[k];
      const iv = im[k];
      mag[k] = Math.sqrt(rv * rv + iv * iv) * winScale;
    }
    mag[half] = Math.abs(re[half]) * winScale * 0.5;

    this._vizDirty = false;
  }

  _getBandMap(bandCount) {
    let map = this._vizBandCache.get(bandCount);
    if (map) return map;

    const N = this._vizFftSize;
    const maxBin = N >> 1;
    const sr = this.sourceSampleRate;
    const fMin = 35;
    const fMax = Math.max(fMin * 2, Math.min(15000, sr * 0.45));
    const ratio = fMax / fMin;
    const invDenom = bandCount > 1 ? 1 / (bandCount - 1) : 0;

    const mode = new Uint8Array(bandCount); // 0 = interpolated bin, 1 = RMS bin range
    const b0 = new Uint16Array(bandCount);
    const b1 = new Uint16Array(bandCount);
    const frac = new Float32Array(bandCount);
    const tiltDb = new Float32Array(bandCount);

    for (let i = 0; i < bandCount; i++) {
      const fLo = fMin * Math.pow(ratio, i / bandCount);
      const fHi = fMin * Math.pow(ratio, (i + 1) / bandCount);
      const loF = (fLo * N) / sr;
      const hiF = (fHi * N) / sr;

      if (hiF - loF < 1) {
        const mid = Math.max(1, Math.min(maxBin - 1, (loF + hiF) * 0.5));
        const idx = Math.floor(mid);
        mode[i] = 0;
        b0[i] = idx;
        b1[i] = idx + 1;
        frac[i] = mid - idx;
      } else {
        const lo = Math.max(1, Math.min(maxBin, Math.floor(loF)));
        const hi = Math.max(lo, Math.min(maxBin, Math.ceil(hiF)));
        mode[i] = 1;
        b0[i] = lo;
        b1[i] = hi;
        frac[i] = 1 / (hi - lo + 1);
      }

      // Gentle treble tilt (+6 dB across full spectrum) so highs track bass musically
      tiltDb[i] = i * invDenom * 6.0;
    }

    map = { mode, b0, b1, frac, tiltDb, sampleRate: sr };
    this._vizBandCache.set(bandCount, map);
    return map;
  }

  sampleSpectrum(outBands, dt) {
    if (!outBands || typeof outBands.length !== 'number' || outBands.length === 0) {
      return false;
    }
    const bandCount = outBands.length;
    if (!this._vizEnabled || !this._vizRing) {
      for (let i = 0; i < bandCount; i++) outBands[i] = 0;
      return false;
    }

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 1 / 60;
    const attackKeep = Math.exp(-28 * safeDt);
    const releaseKeep = Math.exp(-9 * safeDt);
    let smooth = this._vizSmooth;
    if (!smooth || bandCount > smooth.length) {
      const nextSmooth = new Float32Array(bandCount);
      if (smooth) {
        nextSmooth.set(smooth);
      }
      this._vizSmooth = nextSmooth;
      smooth = nextSmooth;
    }

    if (!this.isAudioActive(150) || this._vizFilled < 64) {
      let hasEnergy = false;
      for (let i = 0; i < bandCount; i++) {
        let v = smooth[i] * releaseKeep;
        if (v < 0.001) v = 0;
        else hasEnergy = true;
        smooth[i] = v;
        outBands[i] = v;
      }
      return hasEnergy;
    }

    if (this._vizDirty) {
      this._runFft();
    }

    const map = this._getBandMap(bandCount);
    const mode = map.mode;
    const b0 = map.b0;
    const b1 = map.b1;
    const frac = map.frac;
    const tiltDb = map.tiltDb;
    const mag = this._vizMag;

    const minDb = -60;
    const invDbSpan = 1 / 58; // -60 dB .. -2 dB -> 0 .. 1
    const dbMul = 20 / Math.LN10;
    let hasEnergy = false;

    for (let i = 0; i < bandCount; i++) {
      let m = 0;
      if (mode[i] === 0) {
        const lo = b0[i];
        const t = frac[i];
        m = mag[lo] + (mag[b1[i]] - mag[lo]) * t;
      } else {
        const lo = b0[i];
        const hi = b1[i];
        let sumSq = 0;
        for (let k = lo; k <= hi; k++) {
          const v = mag[k];
          sumSq += v * v;
        }
        m = Math.sqrt(sumSq * frac[i]);
      }

      let target = 0;
      if (m > 1e-6) {
        const db = Math.log(m) * dbMul + tiltDb[i];
        target = (db - minDb) * invDbSpan;
        if (target < 0) target = 0;
        else if (target > 1) target = 1;
      }

      const prev = smooth[i];
      const keep = target > prev ? attackKeep : releaseKeep;
      let next = prev * keep + target * (1 - keep);
      if (next < 0.001) next = 0;
      else hasEnergy = true;

      smooth[i] = next;
      outBands[i] = next;
    }

    return hasEnergy;
  }

  playNeedleDrop() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    void this.ensureResumed();
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(oscGain).connect(this.ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      oscGain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.12);

    this._playNoiseBurst(0.055, 1600, 1.8, 0.07);
  }

  playNeedleLift() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    void this.ensureResumed();
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    oscGain.gain.setValueAtTime(0.08, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(oscGain).connect(this.ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      oscGain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.06);

    this._playNoiseBurst(0.032, 2600, 2.4, 0.05);
  }

  playTouchBrake() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    void this.ensureResumed();
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.05);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain).connect(this.ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playSwitchClick() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    void this.ensureResumed();
    const now = this.ctx.currentTime;

    // Stage 1: crisp machined metallic detent click
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.024);
    gain.gain.setValueAtTime(0.10, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(gain).connect(this.ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.03);

    // Stage 2: subtle solid chassis thock 12ms later
    const thock = this.ctx.createOscillator();
    const thockGain = this.ctx.createGain();
    thock.type = 'sine';
    thock.frequency.setValueAtTime(165, now + 0.012);
    thock.frequency.exponentialRampToValueAtTime(75, now + 0.044);
    thockGain.gain.setValueAtTime(0.001, now + 0.012);
    thockGain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    thockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    thock.connect(thockGain).connect(this.ctx.destination);
    thock.onended = () => {
      thock.disconnect();
      thockGain.disconnect();
    };
    thock.start(now + 0.012);
    thock.stop(now + 0.05);

    this._playNoiseBurst(0.016, 3300, 2.8, 0.055);
  }

  _playNoiseBurst(durationSec, centerHz, q, peakGain) {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.max(64, Math.floor(this.ctx.sampleRate * durationSec));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerHz;
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(now);
  }
}

window.ScratchEngine = ScratchEngine;

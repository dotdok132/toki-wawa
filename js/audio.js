(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.noiseBuffer = null;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.3;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer();
      } catch (e) {
        this.ctx = null;
      }
    }

    _createNoiseBuffer() {
      if (!this.ctx) return null;
      const len = this.ctx.sampleRate * 1.0;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.3, this.ctx.currentTime, 0.02);
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _canPlay() {
      if (this.muted) return false;
      if (!this.ctx) this.init();
      return Boolean(this.ctx && this.master);
    }

    _tone(freq, type, duration, gainVal, slideTo = null, delay = 0) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(duration, filterType, freq, q, gainVal, delay = 0) {
      if (!this._canPlay() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playTypeTick(isRecognized = false) {
      if (isRecognized) {
        this._tone(740 + Math.random() * 120, 'sine', 0.09, 0.14, 1120);
        this._tone(1100, 'triangle', 0.08, 0.08);
      } else {
        this._noise(0.028, 'bandpass', 2300 + Math.random() * 400, 2.2, 0.11);
        this._tone(240 + Math.random() * 40, 'triangle', 0.03, 0.06, 160);
      }
    }

    playBrewStart() {
      this._noise(0.22, 'bandpass', 1200, 1.5, 0.16);
      this._tone(330, 'sine', 0.2, 0.16, 520);
      this._tone(495, 'triangle', 0.22, 0.1, 660, 0.04);
    }

    playBrewReady() {
      this._tone(587.33, 'sine', 0.2, 0.18);
      this._tone(880.0, 'sine', 0.26, 0.16, null, 0.05);
      this._tone(1174.66, 'triangle', 0.28, 0.1, null, 0.09);
    }

    playCast(spell) {
      if (!this._canPlay()) return;
      const primary = (spell && spell.primaryElement) || 'arcane';
      const powerBoost = spell && spell.tags && spell.tags.length >= 3 ? 1.25 : 1.0;

      if (primary === 'fire' || primary === 'cosmic') {
        this._noise(0.26 * powerBoost, 'lowpass', 760, 1.4, 0.24);
        this._tone(155, 'sawtooth', 0.22 * powerBoost, 0.18, 55);
      } else if (primary === 'ice' || primary === 'water') {
        this._tone(960, 'sine', 0.16, 0.17, 1480);
        this._noise(0.14, 'highpass', 2200, 2, 0.11);
      } else if (primary === 'lightning' || primary === 'sound') {
        this._noise(0.16, 'bandpass', 1900, 2.5, 0.21);
        this._tone(760, 'sawtooth', 0.14, 0.15, 220);
      } else if (primary === 'void' || primary === 'time' || primary === 'mind') {
        this._tone(185, 'sine', 0.32 * powerBoost, 0.24, 70);
        this._tone(277, 'triangle', 0.26 * powerBoost, 0.11, 105, 0.02);
      } else if (primary === 'poison' || primary === 'nature') {
        this._noise(0.2, 'bandpass', 950, 3.0, 0.18);
        this._tone(240, 'triangle', 0.18, 0.15, 160);
      } else if (primary === 'earth' || primary === 'blood') {
        this._tone(120, 'square', 0.22, 0.18, 50);
        this._noise(0.18, 'lowpass', 540, 1.2, 0.22);
      } else if (primary === 'wind') {
        this._noise(0.24, 'bandpass', 1600, 1.3, 0.18);
        this._tone(420, 'sine', 0.18, 0.12, 680);
      } else if (primary === 'light') {
        this._tone(523.25, 'sine', 0.22, 0.18, 784);
        this._tone(659.25, 'triangle', 0.24, 0.12, 987, 0.03);
      } else {
        this._tone(440, 'triangle', 0.14, 0.16, 620);
      }
    }

    playReaction(reactionId) {
      if (!this._canPlay()) return;
      if (reactionId === 'thermo' || reactionId === 'magma_quake' || reactionId === 'fire_tornado') {
        this._noise(0.24, 'bandpass', 1100, 1.2, 0.24);
        this._tone(240, 'sawtooth', 0.2, 0.18, 90);
      } else if (reactionId === 'superconduct' || reactionId === 'electroshock' || reactionId === 'deep_freeze') {
        this._tone(1200, 'sine', 0.18, 0.2, 2200);
        this._tone(880, 'sawtooth', 0.16, 0.12, 440, 0.03);
      } else if (reactionId === 'overload') {
        this._noise(0.28, 'lowpass', 950, 2, 0.28);
        this._tone(180, 'square', 0.22, 0.16, 58);
      } else if (reactionId === 'acid_blast') {
        this._noise(0.25, 'bandpass', 1500, 2.2, 0.22);
        this._tone(290, 'sawtooth', 0.22, 0.16, 110);
      } else {
        this._tone(320, 'sine', 0.24, 0.22, 120);
        this._tone(640, 'triangle', 0.2, 0.14, 240, 0.03);
      }
    }

    playShieldBreak() {
      this._tone(1050, 'triangle', 0.14, 0.22, 420);
      this._tone(1580, 'sine', 0.18, 0.18, 2100, 0.03);
      this._noise(0.18, 'highpass', 2200, 1.5, 0.18);
    }

    playHurt() {
      this._tone(130, 'sawtooth', 0.18, 0.24, 65);
      this._noise(0.14, 'lowpass', 600, 1, 0.18);
    }

    playWaveClear() {
      [392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
        this._tone(f, 'sine', 0.32, 0.18, null, idx * 0.08);
      });
    }

    playPickup() {
      this._tone(880, 'sine', 0.08, 0.1, 1320);
    }

    playCooldownFail() {
      this._tone(160, 'triangle', 0.07, 0.08, 120);
    }
  }

  Runecaster.Audio = new SoundEngine();
})(window);

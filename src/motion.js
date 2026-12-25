// AfterGlow monotonic-clock playback & counter state machine (B4 / M3 / M4)
'use strict';

class AgPlaybackClock {
  constructor({ cardDurationMs = 8500, counterDurationMs = 1200, now = () => performance.now() } = {}) {
    this.cardDurationMs = cardDurationMs;
    this.counterDurationMs = counterDurationMs;
    this.now = now;
    this.state = 'idle'; // entering | playing | paused | holding | inspecting | sharing | exporting | completed | disposed
    this.pauseReasons = new Set();
    this.cardElapsed = 0;
    this.counterElapsed = 0;
    this.lastTick = null;
    this.reducedMotion = false;
  }

  setReducedMotion(reduced) {
    this.reducedMotion = Boolean(reduced);
    if (this.reducedMotion) {
      this.counterElapsed = this.counterDurationMs;
      this.pause('reduced-motion');
    } else {
      this.resume('reduced-motion');
    }
  }

  startCard() {
    this.cardElapsed = 0;
    this.lastTick = this.now();
    this.state = this.pauseReasons.size ? 'paused' : 'playing';
  }

  startCounter() {
    this.counterElapsed = this.reducedMotion ? this.counterDurationMs : 0;
    this.lastTick = this.now();
  }

  pause(reason = 'manual') {
    this.tick();
    this.pauseReasons.add(reason);
    this.lastTick = null;
    this.state = reason === 'holding' ? 'holding' : (reason === 'inspecting' ? 'inspecting' : 'paused');
  }

  resume(reason = 'manual') {
    this.pauseReasons.delete(reason);
    if (this.pauseReasons.size === 0 && this.state !== 'disposed' && this.state !== 'completed') {
      this.lastTick = this.now();
      this.state = 'playing';
    }
  }

  tick() {
    if (this.pauseReasons.size > 0 || this.lastTick === null || this.state === 'disposed') {
      return { cardProgress: this.cardProgress(), counterProgress: this.counterProgress(), shouldAdvance: false };
    }
    const t = this.now();
    const dt = Math.max(0, t - this.lastTick);
    this.lastTick = t;
    this.cardElapsed = Math.min(this.cardDurationMs, this.cardElapsed + dt);
    this.counterElapsed = Math.min(this.counterDurationMs, this.counterElapsed + dt);
    return {
      cardProgress: this.cardProgress(),
      counterProgress: this.counterProgress(),
      shouldAdvance: this.cardElapsed >= this.cardDurationMs
    };
  }

  cardProgress() {
    return this.cardDurationMs > 0 ? Math.min(1, Math.max(0, this.cardElapsed / this.cardDurationMs)) : 1;
  }

  counterProgress() {
    if (this.reducedMotion) return 1;
    return this.counterDurationMs > 0 ? Math.min(1, Math.max(0, this.counterElapsed / this.counterDurationMs)) : 1;
  }

  easeOutCubic(t) {
    const c = Math.min(1, Math.max(0, t));
    return 1 - Math.pow(1 - c, 3);
  }

  counterValue(target) {
    if (typeof target !== 'number' || !Number.isFinite(target) || target <= 0) return target;
    const p = this.counterProgress();
    if (p >= 1) return Math.round(target);
    return Math.min(Math.round(target), Math.floor(Math.round(target) * this.easeOutCubic(p)));
  }

  dispose() {
    this.state = 'disposed';
    this.pauseReasons.clear();
    this.lastTick = null;
    this.cardElapsed = 0;
    this.counterElapsed = 0;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AgPlaybackClock };
}

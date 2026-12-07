// Synthesised sound: every effect is built with WebAudio oscillators and
// filtered noise, so the game ships no audio files at all. Sound starts
// only after the player's first gesture (browser autoplay rules) and stays
// off in deterministic screenshot mode.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    // A low bed of crowd noise that swells on goals.
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.012;
    noise.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.crowdGain) this.crowdGain.gain.value = muted ? 0 : 0.012;
  }

  tone(freq, seconds, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  kick() {
    this.tone(150, 0.09, 'sine', 0.25);
    this.tone(90, 0.12, 'triangle', 0.18);
  }

  pass() {
    this.tone(320, 0.07, 'sine', 0.12);
  }

  whistle(blasts) {
    for (let i = 0; i < blasts; i++) {
      this.tone(2350, 0.28, 'square', 0.06, i * 0.34);
      this.tone(2480, 0.28, 'square', 0.04, i * 0.34);
    }
  }

  cheer() {
    if (!this.ctx || this.muted) return;
    this.tone(660, 0.5, 'sine', 0.08);
    this.tone(880, 0.6, 'sine', 0.07, 0.08);
    this.tone(990, 0.7, 'sine', 0.06, 0.16);
    if (this.crowdGain) {
      const g = this.crowdGain.gain;
      const now = this.ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0.09, now + 0.15);
      g.linearRampToValueAtTime(0.012, now + 2.6);
    }
  }
}

// WebAudio synth: every sound is generated, no audio files. All calls are
// safe before the first user gesture (the context stays suspended, and each
// method no-ops when it cannot play). Music is a tiny bass step sequencer
// driven by the game loop so it stays in sync with play.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.step = 0;
    this.nextStepTime = 0;
    this.bassLine = [0, 0, 7, 0, 10, 0, 7, 5, 0, 0, 7, 0, 12, 10, 7, 5];
    this.baseFreq = 55;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = src;
    if (lowpass) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      src.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this.tone(880, 0.07, 'square', 0.08, 320);
  }

  enemyHit() {
    this.tone(220, 0.05, 'triangle', 0.1, 140);
  }

  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
    this.tone(big ? 90 : 140, big ? 0.45 : 0.25, 'sawtooth', 0.22, 40);
  }

  playerHit() {
    this.noise(0.35, 0.4, 800);
    this.tone(160, 0.4, 'sawtooth', 0.25, 50);
  }

  pickup() {
    this.tone(660, 0.08, 'sine', 0.16);
    setTimeout(() => this.tone(990, 0.1, 'sine', 0.16), 70);
  }

  bomb() {
    this.noise(0.7, 0.5, 600);
    this.tone(60, 0.6, 'sine', 0.35, 30);
  }

  bossAlarm() {
    this.tone(110, 0.35, 'sawtooth', 0.25, 82);
    setTimeout(() => this.tone(110, 0.35, 'sawtooth', 0.25, 82), 380);
  }

  waveClear() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.18), i * 90));
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'triangle', 0.2), i * 160));
  }

  // Called every frame while playing; schedules the next bass step when due.
  musicTick(now) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running' || !this.musicOn) return;
    if (this.nextStepTime === 0) this.nextStepTime = this.ctx.currentTime + 0.05;
    while (this.nextStepTime < this.ctx.currentTime + 0.12) {
      const degree = this.bassLine[this.step % this.bassLine.length];
      const freq = this.baseFreq * Math.pow(2, degree / 12);
      const t0 = this.nextStepTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.25);
      this.step += 1;
      this.nextStepTime += 0.23;
    }
  }
}

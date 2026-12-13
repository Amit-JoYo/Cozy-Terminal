import type { SfxName } from '../sim/types';

/** Generic airport audio synthesised with Web Audio: soft terminal ambience plus chimes. No audio files are used. */
export class AirportAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private amb!: GainNode; private sfxGain!: GainNode;
  private music = .5; private sfx = .7; private lastCoin = 0; private nextAnnounce = 0; started = false;

  /** Must be called from a user gesture (browsers block audio until then). */
  start() {
    if (this.started) { void this.ctx?.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC(); this.started = true;
    this.master = this.ctx.createGain(); this.master.gain.value = 1; this.master.connect(this.ctx.destination);
    this.amb = this.ctx.createGain(); this.sfxGain = this.ctx.createGain(); this.amb.connect(this.master); this.sfxGain.connect(this.master);
    this.buildAmbience(); this.setVolumes(this.music, this.sfx);
  }
  setVolumes(music: number, sfx: number) {
    this.music = music; this.sfx = sfx;
    if (!this.ctx) return;
    this.amb.gain.setTargetAtTime(music * .5, this.ctx.currentTime, .1); this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, .05);
  }
  private buildAmbience() {
    const c = this.ctx!, len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } // brown noise: a low terminal rumble
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; const g = c.createGain(); g.gain.value = .35;
    src.connect(lp).connect(g).connect(this.amb); src.start();
    [196, 246.9, 293.7, 392].forEach((f, i) => { // very quiet slow pad
      const o = c.createOscillator(), og = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sine'; o.frequency.value = f; og.gain.value = .018; lfo.frequency.value = .08 + i * .03; lg.gain.value = .012;
      lfo.connect(lg).connect(og.gain); o.connect(og).connect(this.amb); o.start(); lfo.start();
    });
  }
  private tone(freq: number, t0: number, dur: number, type: OscillatorType = 'sine', vol = .25) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(this.sfxGain); o.start(t0); o.stop(t0 + dur + .05);
  }
  play(name: SfxName) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime;
    switch (name) {
      case 'coin': if (t - this.lastCoin < .12) return; this.lastCoin = t; this.tone(1568, t, .12, 'triangle', .06); this.tone(2093, t + .06, .16, 'triangle', .05); break;
      case 'chime': this.tone(659.3, t, .7, 'sine', .22); this.tone(523.3, t + .35, 1, 'sine', .22); break;
      case 'ding': this.tone(880, t, .5, 'sine', .2); break;
      case 'bell': this.tone(784, t, .4, 'triangle', .2); this.tone(784, t + .22, .4, 'triangle', .2); break;
      case 'levelup': [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, t + i * .11, .45, 'triangle', .22)); break;
      case 'buy': this.tone(440, t, .08, 'square', .08); this.tone(660, t + .07, .14, 'triangle', .15); break;
      case 'storm': this.tone(70, t, 1.4, 'sawtooth', .12); this.tone(74, t, 1.4, 'sawtooth', .1); break;
    }
  }
  /** Occasional soft public-address chime. Call from the game loop with real seconds. */
  tick(now: number) {
    if (!this.ctx || now < this.nextAnnounce) return;
    if (this.nextAnnounce > 0) this.play('chime');
    this.nextAnnounce = now + 30 + Math.random() * 35;
  }
}

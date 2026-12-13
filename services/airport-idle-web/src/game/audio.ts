import type { SfxName } from '../sim/types';

const PENTA = [1046.5, 1174.7, 1318.5, 1568, 1760];
const CHIMES = [[659.3, 523.3], [784, 659.3, 523.3], [523.3, 659.3, 784, 659.3], [587.3, 880, 659.3]];

/** Generic airport audio synthesised with Web Audio: terminal ambience, a crowd murmur that follows how busy it is, soft chimes and aircraft. No audio files. */
export class AirportAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private amb!: GainNode; private sfxGain!: GainNode; private crowd!: GainNode; private white!: AudioBuffer;
  private music = .5; private sfx = .7; private muted = false;
  private lastCoin = 0; private lastJet = 0; private nextAnnounce = 0; started = false;

  /** Must be called from a user gesture (browsers block audio until then). Safe to call again. */
  start() {
    if (this.started) { if (this.ctx?.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC(); this.started = true;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.sfxGain = c.createGain(); this.sfxGain.connect(this.master);
    const verb = c.createConvolver(), wet = c.createGain(); verb.buffer = this.impulse(1.8); wet.gain.value = .26; this.sfxGain.connect(verb); verb.connect(wet); wet.connect(this.master);
    this.white = this.noise(2, false);
    this.buildAmbience(); this.applyVolumes();
    if (c.state === 'suspended') void c.resume();
  }
  setVolumes(music: number, sfx: number, muted = false) { this.music = music; this.sfx = sfx; this.muted = muted; this.applyVolumes(); }
  private applyVolumes() {
    if (!this.ctx) return; const now = this.ctx.currentTime, m = this.muted ? 0 : 1;
    this.amb.gain.setTargetAtTime(this.music * .5 * m, now, .1); this.sfxGain.gain.setTargetAtTime(this.sfx * m, now, .05);
  }
  private impulse(secs: number) {
    const c = this.ctx!, len = Math.floor(c.sampleRate * secs), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return buf;
  }
  private noise(secs: number, brown: boolean) {
    const c = this.ctx!, len = Math.floor(c.sampleRate * secs), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return buf;
  }
  private buildAmbience() {
    const c = this.ctx!;
    const rumble = c.createBufferSource(); rumble.buffer = this.noise(4, true); rumble.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; const rg = c.createGain(); rg.gain.value = .35;
    rumble.connect(lp).connect(rg).connect(this.amb); rumble.start();
    [196, 246.9, 293.7, 392].forEach((f, i) => {   // a very quiet, slowly breathing pad
      const o = c.createOscillator(), og = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sine'; o.frequency.value = f; og.gain.value = .018; lfo.frequency.value = .08 + i * .03; lg.gain.value = .012;
      lfo.connect(lg).connect(og.gain); o.connect(og).connect(this.amb); o.start(); lfo.start();
    });
    // crowd murmur: band-passed noise whose level follows the number of passengers (see setCrowd)
    const murmur = c.createBufferSource(); murmur.buffer = this.noise(5, true); murmur.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = .8;
    this.crowd = c.createGain(); this.crowd.gain.value = 0;
    const swell = c.createOscillator(), sg = c.createGain(); swell.frequency.value = .13; sg.gain.value = .25; swell.connect(sg).connect(this.crowd.gain);
    murmur.connect(bp).connect(this.crowd).connect(this.amb); murmur.start(); swell.start();
  }
  /** Busier airport, louder murmur. Call a few times a second with the number of people on screen. */
  setCrowd(n: number) { if (this.ctx) this.crowd.gain.setTargetAtTime(Math.min(.55, n / 260), this.ctx.currentTime, .6); }

  private tone(freq: number, t0: number, dur: number, type: OscillatorType = 'sine', vol = .25) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(this.sfxGain); o.start(t0); o.stop(t0 + dur + .05);
  }
  /** A soft bell: the note plus a quiet octave above, so it sounds warm and not electronic. */
  private bell(freq: number, t0: number, dur: number, vol: number) { this.tone(freq, t0, dur, 'sine', vol); this.tone(freq * 2, t0, dur * .6, 'sine', vol * .22); }
  private whoosh(t0: number, dur: number, vol: number, from: number, to: number) {
    const c = this.ctx!, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.white; src.loop = true; bp.type = 'bandpass'; bp.Q.value = .9;
    bp.frequency.setValueAtTime(from, t0); bp.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + dur * .45); g.gain.linearRampToValueAtTime(0, t0 + dur);
    src.connect(bp).connect(g).connect(this.sfxGain); src.start(t0); src.stop(t0 + dur + .1);
  }

  play(name: SfxName) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime;
    switch (name) {
      case 'coin': if (t - this.lastCoin < .1) return; this.lastCoin = t; this.tone(PENTA[Math.floor(Math.random() * PENTA.length)], t, .14, 'triangle', .04); break;
      case 'chime': { const seq = CHIMES[Math.floor(Math.random() * CHIMES.length)]; seq.forEach((f, i) => this.bell(f, t + i * .34, 1, .2)); break; }
      case 'ding': this.bell(880, t, .6, .18); break;
      case 'bell': this.bell(784, t, .4, .16); this.bell(784, t + .22, .4, .16); break;
      case 'levelup': [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.bell(f, t + i * .11, .5, .2)); break;
      case 'buy': this.tone(440, t, .08, 'square', .06); this.tone(660, t + .07, .14, 'triangle', .13); break;
      case 'storm': this.whoosh(t, 2.4, .12, 150, 500); this.tone(70, t, 1.6, 'sawtooth', .07); break;
      case 'jet': if (t - this.lastJet < 2.5) return; this.lastJet = t; this.whoosh(t, 3, .09, 380, 1500); break;
      case 'horn': this.tone(196, t, .9, 'sawtooth', .07); this.tone(247, t + .02, .9, 'sawtooth', .06); this.tone(196, t + 1.1, .9, 'sawtooth', .07); this.tone(247, t + 1.12, .9, 'sawtooth', .06); break;
    }
  }
  /** Occasional soft public-address chime. Call from the game loop with real seconds. */
  tick(now: number) {
    if (!this.ctx || now < this.nextAnnounce) return;
    if (this.nextAnnounce > 0) this.play('chime');
    this.nextAnnounce = now + 35 + Math.random() * 40;
  }
}

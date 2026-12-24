// Alle enkeltlyder, laget av oscillatorer og støy. Virker også i OfflineAudioContext (brukes i lydtesten).
export type Ctx = BaseAudioContext;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const MIN = 0.0001;

export interface Tone { type?: OscillatorType | PeriodicWave; f: number; f2?: number; bend?: number; a?: number; hold?: number; d: number; g: number; det?: number; vib?: [number, number]; lp?: number }
export interface Noise { type?: BiquadFilterType; f: number; f2?: number; q?: number; a?: number; hold?: number; d: number; g: number; brown?: boolean }

export class Synth {
  /** world går gjennom dempefilteret (under vann), ui og musikk går utenom. */
  world: GainNode; music: GainNode; ui: GainNode; muffle: BiquadFilterNode; out: GainNode;
  white: AudioBuffer; pink: AudioBuffer; click: AudioBuffer; reedWave: PeriodicWave; hornWave: PeriodicWave;
  constructor(public c: Ctx) {
    const pre = c.createGain(), comp = c.createDynamicsCompressor(), clip = c.createWaveShaper(); this.out = c.createGain();
    comp.threshold.value = -7; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = .002; comp.release.value = .18;
    const n = 4097, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1), a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); } clip.curve = cv; // myk vegg, aldri over 0,96
    pre.gain.value = .8; pre.connect(comp).connect(clip).connect(this.out).connect(c.destination);
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000; this.muffle.Q.value = .4; this.muffle.connect(pre);
    this.world = c.createGain(); this.world.connect(this.muffle); this.music = c.createGain(); this.music.connect(this.muffle); this.ui = c.createGain(); this.ui.connect(pre);
    const sr = c.sampleRate, L = sr * 4, mk = (f: (d: Float32Array) => void, len = L) => { const b = c.createBuffer(1, len, sr); f(b.getChannelData(0)); return b; };
    this.white = mk((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.pink = mk((d) => { // lages litt for lang, og halen tones inn i starten så sløyfa ikke klikker
      const m = Math.floor(sr * .1), r = new Float32Array(d.length + m); let a = 0, b = 0, e = 0; for (let i = 0; i < r.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + .03 * w; b = .963 * b + .09 * w; e = .57 * e + .3 * w; r[i] = Math.max(-1, Math.min(1, (a * 2.2 + b * 1.1 + e * .5) * .8)); }
      for (let i = 0; i < d.length; i++) { const k = i / m * Math.PI / 2; d[i] = i < m ? r[i]! * Math.sin(k) + r[d.length + i]! * Math.cos(k) : r[i]!; }
    });
    this.click = mk((d) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(t * 2 * Math.PI * 2900) * .6 + (Math.random() * 2 - 1) * .5) * Math.exp(-t * 420) * Math.min(1, t * 6000); } }, Math.floor(sr * .02));
    const wave = (h: number[]) => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((v, i) => { im[i + 1] = v; }); return c.createPeriodicWave(re, im); };
    this.reedWave = wave([1, .62, .75, .4, .48, .22, .3, .14, .18, .08, .1, .05]); this.hornWave = wave([1, .9, .8, .75, .6, .55, .4, .35, .3, .2, .2, .15, .12, .1]);
  }
  gain(g: number, to: AudioNode) { const n = this.c.createGain(); n.gain.value = g; n.connect(to); return n; }
  filt(type: BiquadFilterType, f: number, q: number, to: AudioNode) { const n = this.c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; }
  private env(p: AudioParam, t: number, a: number, hold: number, d: number, g: number) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(g, t + a); if (hold) p.setValueAtTime(g, t + a + hold); p.exponentialRampToValueAtTime(MIN, t + a + hold + d); p.linearRampToValueAtTime(0, t + a + hold + d + .012); }
  tone(to: AudioNode, t: number, o: Tone) {
    const c = this.c, a = o.a ?? .004, h = o.hold ?? 0, end = t + a + h + o.d + .02, os = c.createOscillator(), g = c.createGain();
    if (typeof o.type === 'object') os.setPeriodicWave(o.type); else os.type = o.type ?? 'sine';
    os.frequency.setValueAtTime(Math.max(10, o.f), t); if (o.f2) os.frequency.exponentialRampToValueAtTime(Math.max(10, o.f2), t + (o.bend ?? a + h + o.d)); if (o.det) os.detune.value = o.det;
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg).connect(os.detune); l.start(t); l.stop(end); }
    this.env(g.gain, t, a, h, o.d, o.g); os.connect(g).connect(o.lp ? this.filt('lowpass', o.lp, .7, to) : to); os.start(t); os.stop(end); return end;
  }
  noise(to: AudioNode, t: number, o: Noise) {
    const c = this.c, a = o.a ?? .003, h = o.hold ?? 0, end = t + a + h + o.d + .02, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = o.brown ? this.pink : this.white; s.loop = true; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + h + o.d);
    this.env(g.gain, t, a, h, o.d, o.g); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 3); s.stop(end); return end;
  }
  /** Trekkspillstemme: to tunger litt ute av stemming. sag: belgen går tom. */
  reed(to: AudioNode, t: number, f: number, dur: number, g: number, sag = 0) {
    for (const det of [-7, 8]) this.tone(to, t, { type: this.reedWave, f, f2: sag ? f * (1 - sag) : undefined, a: .035, hold: Math.max(.01, dur - .09), d: .09, g: g * .5, det, lp: Math.min(4200, 1100 + f * 2.4) });
  }
  /** Stemme gjennom formanter. v: vokal fra/til. */
  voice(to: AudioNode, t: number, f: number, f2: number, dur: number, g: number, v: [Vowel, Vowel], breath = false) {
    const c = this.c, amp = c.createGain(); this.env(amp.gain, t, .025, dur * .5, dur * .5, g); let src: AudioScheduledSourceNode;
    if (breath) { const s = c.createBufferSource(); s.buffer = this.white; s.loop = true; src = s; } else { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); src = o; }
    for (let i = 0; i < 3; i++) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = breath ? 9 : 7; b.frequency.setValueAtTime(VOW[v[0]][i]!, t); b.frequency.linearRampToValueAtTime(VOW[v[1]][i]!, t + dur); const k = c.createGain(); k.gain.value = [1, .7, .35][i]! * (breath ? 2.4 : 1.5); src.connect(b).connect(k).connect(amp); }
    amp.connect(to); src.start(t); src.stop(t + dur + .1); return t + dur + .1;
  }
  bubble(to: AudioNode, t: number, f: number, g: number) { this.tone(to, t, { f, f2: f * rnd(1.6, 2.4), a: .006, d: rnd(.05, .1), g }); }

  // ---------- spillet ----------
  splash(to: AudioNode, t: number, big: number) {
    const s = Math.min(1, Math.max(.05, big / 5)), d = .18 + s * 1.4;
    if (big < .5) { this.tone(to, t, { f: rnd(380, 460), f2: 130, bend: .08, d: .11, g: .3 }); this.bubble(to, t + .06, rnd(500, 700), .16); this.noise(to, t, { f: 1700, f2: 800, q: .8, d: .13, g: .16 }); return; }
    this.noise(to, t, { type: 'lowpass', f: 1200 + 1600 * s, f2: 260, a: .008, d, g: .3 + .3 * s, brown: true }); this.noise(to, t + .02, { f: 3400, f2: 1300, q: .6, a: .02 + s * .05, d: d * .8, g: .1 + .15 * s });
    this.tone(to, t, { f: 150 - 60 * s, f2: 42, d: .14 + .3 * s, g: .25 + .35 * s }); for (let i = 0; i < 3 + s * 6; i++) this.bubble(to, t + .12 + Math.random() * d * .8, rnd(300, 900), .05 + .05 * s);
  }
  whoosh(to: AudioNode, t: number, g = .3, long = false) { this.noise(to, t, { f: 420, f2: long ? 2600 : 1500, q: 1.5, a: long ? .12 : .05, d: long ? .32 : .13, g }); }
  hit(to: AudioNode, t: number, what: 'spiller' | 'fisk' | 'draug' | 'luft') {
    if (what === 'luft') { this.whoosh(to, t, .2); return; } const p = rnd(.82, 1.3);
    this.noise(to, t, { f: 1500 * p, f2: 700, q: .7, a: .001, d: .08, g: .95 }); // klask
    if (what === 'spiller') { this.tone(to, t, { type: 'triangle', f: 520 * p, f2: 190 * p, bend: .09, d: .19, g: .75 }); this.tone(to, t, { f: 1180 * p, f2: 860 * p, d: .07, g: .22 }); this.voice(to, t + .05, 210 * p, 150 * p, .16, .3, ['ø', 'u']); }
    else if (what === 'fisk') { this.tone(to, t, { f: 260 * p, f2: 90, bend: .07, d: .15, g: .75 }); this.noise(to, t + .015, { type: 'lowpass', f: 900, f2: 240, d: .16, g: .35 }); this.tone(to, t + .02, { type: 'triangle', f: 640 * p, f2: 980 * p, d: .08, g: .16 }); }
    else { this.tone(to, t, { f: 96, f2: 40, d: .5, g: .6 }); this.voice(to, t + .04, 92, 58, .5, .5, ['o', 'u']); this.noise(to, t, { f: 300, q: 2, d: .3, g: .3 }); }
  }
  flop(to: AudioNode, t: number, m: number) { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const u = t + i * rnd(.08, .13), p = rnd(.8, 1.25) / Math.sqrt(m); this.noise(to, u, { f: 1100 * p, f2: 420, q: .8, a: .002, d: .055, g: .3 }); this.tone(to, u, { f: 210 * p, f2: 95, d: .07, g: .25 }); } }
  napp(to: AudioNode, t: number) { this.tone(to, t, { f: 480, f2: 120, bend: .09, d: .13, g: .5 }); for (let i = 0; i < 4; i++) { const u = t + .05 + i * .1, f = i % 2 ? 1568 : 1175; this.tone(to, u, { type: 'triangle', f, d: .13, g: .4 }); this.tone(to, u, { f: f * 2.76, d: .06, g: .12 }); } }
  hooked(to: AudioNode, t: number) { this.noise(to, t, { f: 2800, q: 2, d: .05, g: .3 }); [392, 587, 784].forEach((f, i) => this.reed(to, t + i * .055, f, .09, .22)); }
  snap(to: AudioNode, t: number) { this.noise(to, t, { type: 'highpass', f: 2600, a: .001, d: .06, g: .7 }); this.tone(to, t, { type: 'sawtooth', f: 900, f2: 70, bend: .22, d: .38, g: .32, vib: [31, 120], lp: 3200 }); this.voice(to, t + .3, 190, 110, .35, .22, ['ø', 'o']); }
  escaped(to: AudioNode, t: number) { this.tone(to, t, { f: 980, f2: 210, bend: .45, a: .02, d: .45, g: .25, vib: [7, 40] }); this.splash(to, t + .38, .4); }
  catch(to: AudioNode, t: number, r: number, mut: boolean) {
    this.flop(to, t, 1); const s = [392, 494, 587, 784, 988, 1175, 1568], n = 3 + r + (mut ? 1 : 0); for (let i = 0; i < n; i++) this.reed(to, t + .06 + i * .085, s[i]!, i === n - 1 ? .34 + r * .16 : .1, .24);
    if (r > 1 || mut) { [0, 4, 7].forEach((k) => this.reed(to, t + .06 + (n - 1) * .085, 392 * 2 ** (k / 12), .5 + r * .16, .13)); for (let i = 0; i < 5 + r * 3; i++) this.tone(to, t + .3 + i * .05, { f: 2093 * 2 ** ([0, 4, 7, 12][i % 4]! / 12), d: .22, g: .06 }); }
  }
  coin(to: AudioNode, t: number, step = 0, g = .3) { const f = 987.8 * 2 ** (step / 12); this.tone(to, t, { type: 'triangle', f, d: .08, g }); this.tone(to, t + .06, { type: 'triangle', f: f * 1.335, d: .3, g }); this.tone(to, t + .06, { f: f * 3.01, d: .1, g: g * .3 }); }
  kasse(to: AudioNode, t: number, n: number) { const s = [0, 2, 4, 7, 9][n % 5]! + 12 * Math.min(1, Math.floor(n / 5)) + (n > 9 ? Math.min(5, (n - 9)) : 0) - 7; this.tone(to, t, { f: 190, f2: 70, d: .07, g: .4 }); this.noise(to, t, { f: 3600, q: 1.2, d: .035, g: .3 }); this.coin(to, t + .02, s, .27); }
  storkasse(to: AudioNode, t: number, n: number) { this.kasse(to, t, n); this.tone(to, t, { f: 120, f2: 40, d: .32, g: .8 }); this.noise(to, t + .03, { type: 'highpass', f: 5200, a: .004, d: .5, g: .15 }); [0, 4, 7, 12].forEach((k, i) => { this.reed(to, t + .06 + i * .02, 523 * 2 ** ((k + Math.min(6, n)) / 12), .32, .13); }); for (let i = 0; i < 7; i++) this.coin(to, t + .12 + i * .055 + Math.random() * .02, rnd(-3, 12), .09); }
  stempel(to: AudioNode, t: number) { this.tone(to, t, { f: 165, f2: 38, bend: .12, a: .001, d: .38, g: 1.25 }); this.noise(to, t, { type: 'lowpass', f: 1400, f2: 200, a: .001, d: .12, g: .6, brown: true }); this.noise(to, t + .13, { f: 2400, q: .7, d: .07, g: .1 }); }
  klikk(to: AudioNode, t: number) { this.tone(to, t, { f: 620, f2: 300, d: .045, g: .28 }); this.noise(to, t, { f: 2200, q: 2, a: .001, d: .02, g: .22 }); }
  hover(to: AudioNode, t: number) { this.tone(to, t, { f: 420, f2: 360, d: .025, g: .05 }); }
  feil(to: AudioNode, t: number) { for (const u of [0, .13]) this.reed(to, t + u, 116, .09, .4); }
  fanfare(to: AudioNode, t: number) { // liten, astmatisk
    const seq: [number, number, number][] = [[392, 0, .11], [392, .14, .11], [392, .28, .11], [523, .42, .3], [494, .76, .1], [523, .88, .1], [659, 1, .62]]; for (const [f, u, d] of seq) this.reed(to, t + u, f, d, .3); for (const f of [262, 330, 392]) { this.reed(to, t + .42, f, .28, .12); this.reed(to, t + 1, f, .62, .12); }
    this.noise(to, t + 1.6, { f: 900, f2: 380, q: 1.2, a: .1, d: .45, g: .1 }); this.reed(to, t + 1.66, 659, .3, .12, .12); this.tone(to, t + 2.02, { type: this.reedWave, f: 330, f2: 180, d: .22, g: .06 });
  }
  tap(to: AudioNode, t: number) { [330, 311, 294].forEach((f, i) => this.reed(to, t + i * .36, f, .3, .28)); this.reed(to, t + 1.08, 277, 1.1, .3, .26); this.reed(to, t + 1.08, 139, 1.1, .22, .3); this.tone(to, t + 2.2, { f: 75, f2: 45, d: .4, g: .4 }); }
  hurt(to: AudioNode, t: number, pid: number) { const f = [150, 185, 235, 120][pid % 4]! * rnd(.93, 1.1); this.voice(to, t, f * 1.45, f, rnd(.18, .28), .65, [(['ø', 'a', 'æ'] as const)[Math.floor(Math.random() * 3)]!, 'u']); }
  overboard(to: AudioNode, t: number, pid: number) { const f = [210, 260, 330, 165][pid % 4]!; this.voice(to, t, f * 1.5, f * .75, .55, .5, ['a', 'o']); }
  climb(to: AudioNode, t: number) { for (let i = 0; i < 3; i++) this.noise(to, t + i * .09, { f: 700 + i * 250, f2: 380, q: 2, a: .01, d: .08, g: .25 }); this.tone(to, t + .25, { f: 130, f2: 65, d: .1, g: .35 }); }
  death(to: AudioNode, t: number) { this.reed(to, t, 220, .4, .3); this.reed(to, t + .42, 208, .9, .3, .2); this.squawk(to, t + 1.2, 1.15); }
  revive(to: AudioNode, t: number) { [262, 330, 392, 523].forEach((f, i) => this.reed(to, t + i * .09, f, i === 3 ? .4 : .1, .24)); }
  honk(to: AudioNode, t: number, pid: number) { // hver spiller sitt horn, alle like dårlige
    const f = [146, 196, 104, 262][pid % 4]! * rnd(.98, 1.02), d = [.55, .42, .85, .34][pid % 4]!;
    for (const [m, det] of [[1, 0], [1.26, 9], [.5, -6]] as const) this.tone(to, t, { type: this.hornWave, f: f * m * 1.04, f2: f * m * .985, bend: .12, a: .02, hold: d, d: .09, g: .17, det, lp: 1900 }); this.noise(to, t, { f: 1300, q: .8, a: .02, hold: d, d: .08, g: .05 }); this.tone(to, t + d + .06, { type: this.hornWave, f: f * .9, f2: f * .5, d: .13, g: .13, lp: 1200 });
  }
  squawk(to: AudioNode, t: number, p = 1) { p *= rnd(.9, 1.12); const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const u = t + i * .17; this.tone(to, u, { type: 'sawtooth', f: 880 * p, f2: (i ? 640 : 1250) * p, bend: .06, a: .015, hold: .04, d: .09, g: .2, lp: 3600, vib: [45, 70] }); this.noise(to, u, { f: 2100 * p, q: 3, a: .015, d: .1, g: .1 }); } }
  bail(to: AudioNode, t: number) { this.noise(to, t, { f: 600, f2: 1700, q: 1.1, a: .04, d: .12, g: .25 }); this.noise(to, t + .2, { type: 'lowpass', f: 1900, f2: 400, a: .02, d: .3, g: .26, brown: true }); for (let i = 0; i < 4; i++) this.bubble(to, t + .24 + i * .05, rnd(350, 800), .08); }
  engineTry(to: AudioNode, t: number, ok: boolean) {
    this.noise(to, t, { f: 900, f2: 2100, q: 3, a: .03, d: .16, g: .22 }); const n = ok ? 7 : 4; let u = t + .16; for (let i = 0; i < n; i++) { this.tone(to, u, { type: 'square', f: 74, f2: 46, d: .055, g: .38, lp: 520 }); this.noise(to, u, { f: 420, q: 1, d: .05, g: .22 }); u += ok ? .13 - i * .012 : .12 + i * .045; }
    if (!ok) { this.voice(to, u + .02, 95, 60, .2, .4, ['ø', 'u']); this.noise(to, u + .2, { f: 700, f2: 260, q: .8, a: .05, d: .4, g: .12 }); }
  }
  stall(to: AudioNode, t: number) { let u = t; for (let i = 0; i < 6; i++) { this.tone(to, u, { type: 'square', f: 80 - i * 7, f2: 38, d: .07, g: .36, lp: 480 }); u += .09 + i * .035; } this.noise(to, u, { f: 520, f2: 200, a: .05, d: .5, g: .14 }); }
  creak(to: AudioNode, t: number, g: number) { // stikk og glipp i treverk
    const c = this.c, d = rnd(.25, .7), o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; const f = rnd(38, 85); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(.6, 1.9), t + d);
    const b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(); b1.type = b2.type = 'bandpass'; b1.Q.value = 11; b2.Q.value = 8; b1.frequency.value = rnd(380, 620); b2.frequency.value = rnd(950, 1500); this.env(a.gain, t, d * .35, 0, d * .65, g); o.connect(b1).connect(a); o.connect(b2).connect(a); a.connect(to); o.start(t); o.stop(t + d + .05);
  }
  capsize(to: AudioNode, t: number) { for (let i = 0; i < 4; i++) this.creak(to, t + i * .14, .8); this.tone(to, t + .5, { f: 88, f2: 28, d: 1.1, g: .8 }); this.splash(to, t + .45, 6); for (let i = 0; i < 9; i++) this.bubble(to, t + 1.1 + i * .11, rnd(140, 330), .15); }
  righted(to: AudioNode, t: number) { this.creak(to, t, .6); this.splash(to, t + .25, 3.4); [392, 523].forEach((f, i) => this.reed(to, t + .6 + i * .13, f, .16, .2)); }
  sink(to: AudioNode, t: number) { this.creak(to, t, .8); this.creak(to, t + .5, .7); this.tone(to, t, { type: 'triangle', f: 170, f2: 34, a: .1, d: 2.3, g: .4 }); for (let i = 0; i < 24; i++) this.bubble(to, t + .3 + i * .085 + Math.random() * .05, rnd(110, 420), .14); }
  leak(to: AudioNode, t: number) { this.noise(to, t, { f: 1300, q: 1, a: .001, d: .06, g: .6 }); this.tone(to, t, { type: 'triangle', f: 330, f2: 110, d: .1, g: .5 }); this.noise(to, t + .06, { type: 'highpass', f: 2700, a: .02, d: .55, g: .15 }); }
  thunder(to: AudioNode, t: number) { this.noise(to, t, { type: 'highpass', f: 900, f2: 260, a: .002, d: .28, g: .3 }); this.noise(to, t + .03, { type: 'lowpass', f: 520, f2: 70, a: .02, d: 3.4, g: .75, brown: true }); for (let i = 0; i < 6; i++) this.noise(to, t + .3 + i * rnd(.28, .5), { type: 'lowpass', f: rnd(110, 260), a: .08, d: rnd(.5, 1.1), g: rnd(.2, .45), brown: true }); this.tone(to, t + .02, { f: 62, f2: 28, d: 1.8, g: .4 }); }
  boom(to: AudioNode, t: number) { this.noise(to, t, { type: 'highpass', f: 1200, a: .001, d: .1, g: .7 }); this.tone(to, t, { f: 135, f2: 26, bend: .5, a: .001, d: 1.1, g: 1 }); this.noise(to, t, { type: 'lowpass', f: 2600, f2: 90, a: .002, d: 1.7, g: .85, brown: true }); this.splash(to, t + .35, 4.5); this.tone(to, t + .1, { f: 3300, d: .9, g: .035 }); }
  zap(to: AudioNode, t: number) { for (let i = 0; i < 6; i++) { const u = t + i * rnd(.035, .06); this.tone(to, u, { type: 'sawtooth', f: rnd(900, 2600), f2: rnd(90, 260), d: .05, g: .24, lp: 5200 }); this.noise(to, u, { type: 'highpass', f: 3800, a: .001, d: .035, g: .24 }); } this.tone(to, t, { type: 'square', f: 100, a: .005, hold: .18, d: .1, g: .16, lp: 1400 }); }
  bell(to: AudioNode, t: number, f = 830) { for (const [m, g, d] of [[1, .3, 2], [2.01, .16, 1.3], [2.76, .13, .9], [5.4, .06, .35]] as const) this.tone(to, t, { f: f * m, a: .002, d, g }); }
  fog(to: AudioNode, t: number) { for (const [m, det] of [[1, -5], [1, 6], [1.5, 0]] as const) this.tone(to, t, { type: 'sawtooth', f: 68 * m, f2: 64 * m, a: .5, hold: 1.1, d: 1.2, g: m > 1 ? .09 : .22, det, lp: 340 }); }
  /** Hvalsang: lange, late glidninger. */
  hval(to: AudioNode, t: number) { for (const [o, a, b, d] of [[0, 110, 290, 1.5], [1.4, 260, 90, 1.9], [3, 150, 400, .8]] as const) for (const m of [1, 2.01]) this.tone(to, t + o, { f: a * m, f2: b * m, a: .3, hold: d * .4, d, g: m > 1 ? .08 : .3, vib: [5, 9] }); }
  whisper(to: AudioNode, t: number) { const v: Vowel[] = ['a', 'o', 'i', 'u', 'ø', 'æ']; let u = t; const n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const d = rnd(.09, .24); this.voice(to, u, 100, 100, d, rnd(.18, .34), [v[Math.floor(Math.random() * 6)]!, v[Math.floor(Math.random() * 6)]!], true); if (Math.random() < .5) this.noise(to, u + d, { type: 'highpass', f: 4200, a: .02, d: .07, g: .045 }); u += d + rnd(.03, .12); } }
  shriek(to: AudioNode, t: number) { this.voice(to, t, 420, 1100, .9, .7, ['æ', 'i']); this.voice(to, t, 445, 1010, .9, .5, ['a', 'æ']); this.tone(to, t, { f: 70, f2: 35, d: 1, g: .6 }); this.noise(to, t, { f: 1800, f2: 3600, q: 2, a: .1, d: .7, g: .2 }); }
  growl(to: AudioNode, t: number) { this.voice(to, t, 72, 46, .9, .8, ['o', 'u']); this.voice(to, t, 76, 49, .9, .6, ['ø', 'o']); this.whisper(to, t + .3); }
  heart(to: AudioNode, t: number, g: number) { this.tone(to, t, { f: 72, f2: 40, d: .14, g }); this.tone(to, t + .19, { f: 62, f2: 36, d: .16, g: g * .75 }); }
}
type Vowel = 'a' | 'o' | 'u' | 'i' | 'ø' | 'æ';
const VOW: Record<Vowel, [number, number, number]> = { a: [750, 1200, 2500], o: [450, 800, 2500], u: [320, 700, 2300], i: [290, 2250, 3000], ø: [430, 1450, 2300], æ: [680, 1720, 2500] };

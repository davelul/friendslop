// Lydmotoren: hav, vær, motor, snøre, draug, musikk og hendelser. Alt er syntese, ingen filer.
import type { AudioApi } from '../ui/api';
import type { GameEvent, LineState, Pid, Snapshot } from '../sim/types';
import { qrot, type Vec3 } from '../sim/math';
import { onSfx, type UiSound } from '../ui/sfx';
import { Music } from './music';
import { Synth, type Ctx } from './synth';

type Upd = Parameters<AudioApi['update']>[0];
const cl = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Lydene som går hele tida. Bare styrker og toner endres. */
class Beds {
  sea: GainNode; wash: GainNode; seaF: BiquadFilterNode; wind: GainNode; windF: BiquadFilterNode; howl: GainNode; howlF: BiquadFilterNode; rain: GainNode; eng: GainNode; engO: OscillatorNode; engF: BiquadFilterNode; engP: StereoPannerNode; slosh: GainNode; sloshF: BiquadFilterNode;
  line: GainNode; lineO: OscillatorNode; lineF: BiquadFilterNode; whine: GainNode; whineO: OscillatorNode; drone: GainNode; night: GainNode; deep: GainNode;
  constructor(s: Synth) {
    const c = s.c, W = s.world, loop = (b: AudioBuffer, to: AudioNode, rate = 1) => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.playbackRate.value = rate; n.connect(to); n.start(0, Math.random() * 3); return n; };
    const osc = (type: OscillatorType, f: number, to: AudioNode | AudioParam) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; if (to instanceof AudioParam) o.connect(to); else o.connect(to); o.start(); return o; };
    const lfo = (f: number, depth: number, p: AudioParam) => { const g = c.createGain(); g.gain.value = depth; osc('sine', f, g); g.connect(p); };
    // hav: to sider med hver sin dønning
    this.sea = s.gain(0, W); this.seaF = s.filt('lowpass', 420, .5, this.sea); this.wash = s.gain(0, W);
    for (const [p, f1, f2, r] of [[-.65, .097, .061, .92], [.65, .083, .053, 1.07]] as const) { const pan = c.createStereoPanner(); pan.pan.value = p; pan.connect(this.seaF); const g = s.gain(.62, pan); lfo(f1, .24, g.gain); lfo(f2, .12, g.gain); loop(s.pink, g, r); const pw = c.createStereoPanner(); pw.pan.value = -p; pw.connect(this.wash); const h = s.gain(.3, pw), bf = s.filt('bandpass', 1500, .5, h); lfo(f1 * 1.31, .28, h.gain); loop(s.pink, bf, r * 1.2); }
    this.wind = s.gain(0, W); this.windF = s.filt('bandpass', 380, 1.4, this.wind); loop(s.pink, this.windF, .8); this.howl = s.gain(0, W); this.howlF = s.filt('bandpass', 640, 14, this.howl); loop(s.pink, this.howlF, 1.1);
    this.rain = s.gain(0, W); loop(s.white, s.filt('highpass', 1900, .3, s.filt('lowpass', 7800, .3, this.rain)));
    // motor: sagtann blir til dunk, støy slippes gjennom på hvert slag
    this.engP = c.createStereoPanner(); this.engP.connect(W); this.eng = s.gain(0, this.engP); this.engF = s.filt('lowpass', 900, .8, this.eng); const pulse = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 256; cv[i] = Math.exp(-x * 5) * Math.min(1, x * 26); } pulse.curve = cv; this.engO = osc('sawtooth', 15, pulse);
    const dc = c.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 28; pulse.connect(dc); dc.connect(s.filt('bandpass', 95, 1.3, s.gain(1.5, this.engF))); dc.connect(s.filt('bandpass', 260, 2, s.gain(1, this.engF))); const gate = s.gain(0, s.filt('bandpass', 620, .9, this.engF)); pulse.connect(gate.gain); loop(s.pink, gate, 1.3);
    this.slosh = s.gain(0, W); this.sloshF = s.filt('bandpass', 420, 1.1, this.slosh); { const g = s.gain(.6, this.sloshF); lfo(.52, .35, g.gain); loop(s.pink, g, 1.4); }
    this.line = s.gain(0, s.ui); this.lineF = s.filt('bandpass', 900, 9, this.line); this.lineO = osc('sawtooth', 45, this.lineF); this.whine = s.gain(0, s.ui); this.whineO = osc('triangle', 600, this.whine); lfo(6.5, 14, this.whineO.detune);
    this.drone = s.gain(0, W); const df = s.filt('lowpass', 260, 2, this.drone); for (const f of [46.2, 48.9, 69.6]) osc('sawtooth', f, s.gain(.3, df)); lfo(.23, 90, df.frequency);
    this.night = s.gain(0, s.music); for (const f of [73.4, 73.9, 110.3]) osc('triangle', f, s.gain(f > 100 ? .16 : .3, this.night)); this.deep = s.gain(0, s.ui); loop(s.pink, s.filt('lowpass', 170, .8, this.deep), .5);
  }
}

export class GameAudio implements AudioApi {
  private selSlag = 0; private musT = 0; private s: Synth | null = null; private beds!: Beds; private music!: Music; private vol = .7; private hidden = false; private acc = 1; private clockV: number | null = null;
  private voices: number[] = []; private lastAt = new Map<string, number>(); private lines = new Map<Pid, LineState>(); private prevHeel = 0; private heelV = 0; private creakT = 2; private flopT = 1; private ringT = 0; private heartT = 0; private whisperT = 2; private nightT = 6; private gullT = 8; private clickT = 0; private reelT = 0; private windT = 0; private bubT = 0; private near = 0; private boatAt: Vec3 = [0, 0, 0];

  /** ctx gis bare av lydtesten. I spillet lages den ved første klikk. */
  constructor(ctx?: Ctx) {
    if (ctx) { this.init(ctx); return; }
    onSfx((k, n) => this.ui(k, n)); const go = () => this.unlock(); addEventListener('pointerdown', go, { capture: true }); addEventListener('keydown', go, { capture: true });
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.applyVol(); });
  }
  private init(c: Ctx) { this.s = new Synth(c); this.s.out.gain.value = 0; this.s.music.gain.value = 0; this.beds = new Beds(this.s); this.music = new Music(this.s); this.applyVol(); }
  private now() { return this.clockV ?? this.s!.c.currentTime; }
  /** Bare for test: egen klokke for OfflineAudioContext. */
  set clock(t: number) { this.clockV = t; }
  unlock() {
    if (!this.s) { try { this.init(new AudioContext({ latencyHint: 'interactive' })); } catch { return; } }
    const c = this.s!.c; if (c instanceof AudioContext && c.state !== 'running') void c.resume().catch(() => {});
  }
  setVolume(v: number) { this.vol = cl(v); this.applyVol(); }
  private applyVol() { if (this.s) this.s.out.gain.setTargetAtTime(this.hidden ? 0 : this.vol ** 1.6 * 1.05 * (this.vol > 0 ? 1 : 0), this.now(), .06); }

  /** Slipper en lyd gjennom hvis det er plass. gap: minste tid mellom like lyder. */
  private ok(key: string, dur: number, prio: 0 | 1 | 2 = 1, gap = .03) {
    if (!this.s) return false; const t = this.now(); if (this.clockV === null && this.s.c.state !== 'running') return false;
    if (t - (this.lastAt.get(key) ?? -9) < gap) return false; this.voices = this.voices.filter((e) => e > t); if (this.voices.length >= [9, 16, 24][prio]!) return false;
    this.lastAt.set(key, t); this.voices.push(t + dur); return true;
  }
  /** Panorering, avstand og luftdemping. */
  private at(p: Vec3, ear: Vec3, yaw: number, g = 1, reach = 9): AudioNode {
    const s = this.s!, dx = p[0] - ear[0], dy = p[1] - ear[1], dz = p[2] - ear[2], d = Math.hypot(dx, dy, dz), pan = s.c.createStereoPanner();
    pan.pan.value = cl((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1.5, d) * .8, -.8, .8); pan.connect(s.world); const v = s.gain(g / (1 + (d / reach) ** 1.5), pan); return d > 14 ? s.filt('lowpass', Math.max(700, 12000 - d * 130), .5, v) : v;
  }

  ui(k: UiSound, n = 0) {
    if (!this.ok('ui' + k, .3, k === 'hover' ? 0 : 2, k === 'hover' ? .05 : .02)) return; const s = this.s!, t = this.now() + .003, to = s.ui;
    if (k === 'klikk') s.klikk(to, t); else if (k === 'hover') s.hover(to, t); else if (k === 'feil') s.feil(to, t); else if (k === 'kasse') s.kasse(to, t, n); else if (k === 'storkasse') s.storkasse(to, t, n); else if (k === 'stempel') s.stempel(to, t); else if (k === 'fanfare') s.fanfare(to, t); else s.tap(to, t);
  }

  event(e: GameEvent, me: Pid, ear: Vec3, yaw: number) {
    const s = this.s; if (!s) return; const t = this.now() + .003, at = (p: Vec3, g = 1, r = 9) => this.at(p, ear, yaw, g, r), boat = (g = 1) => at(this.boatAt, g, 14);
    switch (e.k) {
      case 'splash': if (this.ok('splash', .3 + e.big * .2, e.big > 1 ? 1 : 0, .05)) s.splash(at(e.p, 1, 5 + e.big * 5), t, e.big); break;
      case 'bite': if (e.pid === me) { if (this.ok('bite', .5, 2)) s.napp(s.ui, t); } else if (this.ok('bite2', .2, 0, .2)) s.tone(boat(.3), t, { f: 480, f2: 160, d: .12, g: .4 }); break;
      case 'hooked': if (this.ok('hook', .3, 2)) s.hooked(e.pid === me ? s.ui : boat(.35), t); break;
      case 'snap': if (this.ok('snap', .7, 2)) s.snap(e.pid === me ? s.ui : boat(.5), t); break;
      case 'escaped': if (e.pid === me && this.ok('esc', .8)) s.escaped(s.ui, t); break;
      case 'catch': if (this.ok('catch', 1, 2)) s.catch(e.pid === me ? s.ui : at(e.p, .5), t, cl(e.rarity, 0, 3), !!e.mut); break;
      case 'hit': if (this.ok('hit' + e.what, .3, e.what === 'luft' ? 0 : 2, .04)) s.hit(at(e.p, e.by === me ? 1 : .85), t, e.what); break;
      case 'klask': if (this.ok('klask', .35, 2, .04)) { const o = at(e.p, e.by === me ? 1.1 : .85); s.hit(o, t, 'fisk'); s.flop(o, t + .03, cl(e.kg / 6, .5, 6)); const m = 1 / Math.cbrt(Math.max(.4, e.kg / 4)); // fisken har en mening om dette
        if (e.dead && !e.flat && e.combo) { s.voice(o, t + .06, 420 * m, 120 * m, .5, .5, ['ø', 'u']); s.tone(o, t + .5, { type: 'triangle', f: 160, f2: 60, d: .25, g: .3 }); } else if (e.flat) { s.noise(o, t, { f: 500, f2: 120, q: 1, a: .002, d: .4, g: .9 }); s.voice(o, t + .1, 160, 90, .7, .3, ['u', 'ø']); } else if (e.combo) s.voice(o, t + .03, (e.air ? 820 : 560) * m, 700 * m, .16, .5, ['æ', 'i']);
        if (e.air) s.bell(s.gain(.35, s.ui), t, 1245); if (e.combo > 1) s.tone(s.ui, t + .04, { type: 'triangle', f: 330 * 1.122 ** Math.min(12, e.combo), d: .12, g: .14 }); } break;
      case 'sloyd': if (this.ok('sloyd', .6, 2)) { const o = at(e.p, 1); s.noise(o, t, { f: 900, f2: 200, q: 1.2, a: .01, d: .3, g: .7 }); s.flop(o, t + .1, .8); s.bubble(o, t + .15, 240, .3); if (e.mul >= 1.3) s.bell(s.gain(.4, s.ui), t + .15, 1047); if (e.hit >= 0) s.voice(o, t + .3, 320, 210, .45, .5, ['æ', 'ø']); } break;
      case 'is': if (this.ok('is', .4)) { const o = at(e.p, 1); for (let i = 0; i < 4; i++) s.tone(o, t + i * .035, { type: 'triangle', f: rnd(1400, 2600), d: .05, g: .16 }); s.flop(o, t, 1); if (e.what === 'rømning') s.voice(o, t + .1, 500, 900, .4, .5, ['i', 'æ']); } break;
      case 'gir': if (this.ok('gir', .15, 1)) { const o = at(e.p, .8); s.tone(o, t, { type: 'square', f: 150 + e.n * 30, f2: 90, d: .05, g: .35, lp: 1400 }); s.noise(o, t, { f: 2200, a: .001, d: .03, g: .4 }); } break;
      case 'inkasso': if (!this.ok('ink' + e.what, .7, 2, .3)) break; if (e.what === 'slag') s.voice(boat(.8), t, 190, 130, .35, .6, ['ø', 'u']); else if (e.what === 'plask') s.voice(boat(.9), t, 300, 120, .7, .6, ['æ', 'o']); else if (e.what === 'tar') { s.kasse(boat(.7), t, 0); s.voice(boat(.6), t + .3, 130, 110, .4, .4, ['a', 'o']); } else s.bell(boat(.6), t, 440); break;
      case 'beist': {
        if (!this.ok('b' + e.id + e.what, .8, 2, .25)) break; const o = at(e.p, 1, 40), D = s.gain(.9, s.world);
        if (e.what === 'kommer') { if (e.id === 'hval') s.hval(D, t); else if (e.id === 'lokk') { s.bell(at(e.p, .8, 60), t, 660); s.bell(at(e.p, .8, 60), t + .5, 550); } else if (e.id !== 'tlf') { s.fog(D, t); s.growl(D, t + .8); } }
        else if (e.what === 'avslort' || e.what === 'angrep') { s.shriek(D, t); s.growl(D, t + .2); } else if (e.what === 'synger' || e.what === 'oppe') s.hval(D, t); else if (e.what === 'svelger') { s.growl(D, t); s.splash(D, t + .2, 6); s.voice(D, t + .9, 90, 40, .8, .8, ['ø', 'u']); } else if (e.what === 'kile') s.voice(D, t, rnd(120, 190), 230, .3, .7, ['i', 'æ']); else if (e.what === 'spytter' || e.what === 'blaast') { s.noise(D, t, { f: 300, f2: 2600, q: .7, a: .15, d: .9, g: .9 }); s.voice(D, t, 80, 220, .6, .8, ['æ', 'ø']); s.splash(D, t + .2, 7); }
        else if (e.what === 'au' || e.what === 'slipper') s.voice(o, t, 260, 130, .4, .7, ['ø', 'æ']); else if (e.what === 'mett') { s.voice(o, t, 70, 45, .5, .9, ['ø', 'o']); s.bubble(o, t + .4, 120, .5); } else if (e.what === 'treff') s.thunder(D, t); else if (e.what === 'svar') { s.hit(o, t, 'luft'); s.voice(o, t + .2, 210, 190, .8, .4, ['a', 'i']); } else s.hit(o, t, 'draug'); break;
      }
      case 'prat': { // Selmer mumler med værbitt selstemme, ei stavelse per femte bokstav
        const rad = e.kilde === 'radio', rar = rad && e.mood === 'sjokk', o = rad ? s.filt('bandpass', rar ? 700 : 1500, 1.1, boat(.95)) : at(e.p, .95, e.kilde === 'selmer' ? 60 : 16), n = Math.min(14, Math.round(e.len / 5)), m = rar ? .55 : e.kilde === 'inkasso' ? .7 : rad ? 1.25 : e.mood === 'sjokk' ? 1.55 : e.mood === 'glad' ? 1.18 : e.mood === 'sur' ? .82 : 1; if (!this.ok('prat', n * .125, 1, .1)) break; if (rad) { s.noise(boat(.5), t, { f: 2600, q: .6, a: .01, d: .16, g: .5 }); s.noise(boat(.3), t + .1, { f: 1900, q: .5, a: .05, hold: n * .125, d: .2, g: rar ? .3 : .16 }); s.noise(boat(.5), t + n * .125 + .15, { f: 2200, q: .6, a: .01, d: .12, g: .5 }); } const V = ['ø', 'a', 'o', 'u', 'æ', 'i'] as const;
        for (let i = 0; i < n; i++) { const f = 118 * m * rnd(.86, 1.2) * (i === n - 1 ? .8 : 1); s.voice(o, t + i * .125, f * 1.08, f * .9, rnd(.09, .15), .5, [V[Math.floor(Math.random() * 6)]!, V[Math.floor(Math.random() * 6)]!]); } if (e.mood === 'sur') s.noise(o, t + n * .125, { f: 500, f2: 240, q: 1, a: .02, d: .16, g: .22 }); break;
      }
      case 'hurt': if (this.ok('hurt' + e.pid, .3, 1, .18)) s.hurt(e.pid === me ? s.ui : boat(.6), t, e.pid); break;
      case 'overboard': if (this.ok('over', .7, 2)) s.overboard(at(e.p, .9, 14), t, e.pid); break;
      case 'climb': if (this.ok('climb', .4)) s.climb(at(e.p), t); break;
      case 'death': if (this.ok('death', 2, 2)) s.death(e.pid === me ? s.ui : at(e.p, .6, 20), t); break;
      case 'revive': if (this.ok('rev', .8)) s.revive(e.pid === me ? s.ui : at(e.p, .6), t); break;
      case 'honk': if (this.ok('honk' + e.pid, 1, 1, .16)) s.honk(at(e.p, .85, 22), t, e.pid); break;
      case 'squawk': if (this.ok('sq' + e.pid, .7, 1, .14)) s.squawk(at(e.p, .9, 14), t, [1, 1.2, .82, 1.4][(e.pid + 4) % 4]); break;
      case 'bail': if (this.ok('bail', .5, 1, .1)) s.bail(at(e.p, .8), t); break;
      case 'engine': if (this.ok('eng', 1, 2)) s.engineTry(at(e.p, .9), t, e.ok); break;
      case 'stall': if (this.ok('stall', 1.5, 2)) s.stall(boat(.9), t); break;
      case 'capsize': if (this.ok('cap', 2.5, 2, 1)) s.capsize(boat(), t); break;
      case 'righted': if (this.ok('right', 1, 2)) s.righted(boat(), t); break;
      case 'sink': if (this.ok('sink', 2.8, 2, 1)) s.sink(boat(), t); break;
      case 'leak': if (this.ok('leak', .7, 2, .3)) s.leak(boat(.8), t); break;
      case 'brott': if (e.what === 'kommer') { s.squawk(s.ui, t, .5); s.squawk(s.ui, t + .35, .42); for (const o of [0, .5, 1]) s.tone(s.ui, t + o, { type: 'sawtooth', f: 78, f2: 62, d: .42, g: .22, lp: 420 }); } else s.thunder(s.gain(.8, s.world), t); break;
      case 'utstyr': for (const [i, f] of [523, 659, 784, 1047].entries()) s.tone(s.ui, t + i * .09, { type: 'triangle', f, d: .28, g: .22 }); break;
      case 'thunder': if (this.ok('thunder', 4, 1, .5)) { const p = s.c.createStereoPanner(); p.pan.value = rnd(-.6, .6); p.connect(s.world); s.thunder(s.gain(rnd(.6, .95), p), t + rnd(.05, .5)); } break;
      case 'boom': if (this.ok('boom', 2.2, 2, .05)) s.boom(at(e.p, 1.1, 24), t); break;
      case 'zap': if (this.ok('zap', .4, 2, .06)) s.zap(at(e.from, .9), t); break;
      case 'kr': if (this.ok('kr', .4)) { const n = Math.min(5, 1 + Math.floor(Math.abs(e.n) / 50)); for (let i = 0; i < n; i++) s.coin(s.ui, t + i * .06, i * 2 - 2, .2); } break;
      case 'draug': if (!this.ok('dr' + e.what, 1.5, 2)) break; if (e.what === 'kommer') { s.fog(s.world, t); s.whisper(s.gain(.7, s.world), t + 1); } else if (e.what === 'avslort') s.shriek(s.gain(.7, s.world), t); else if (e.what === 'grep') s.growl(s.gain(.85, s.world), t); else { s.noise(s.world, t, { f: 2400, f2: 140, q: 1.4, a: .5, d: .9, g: .3 }); s.bell(s.world, t + 1.1, 620); } break;
      case 'phase': if (!this.ok('phase', 2, 2)) break; if (e.phase === 'dag') { s.bell(s.world, t); s.squawk(s.gain(.4, s.world), t + .9); } else if (e.phase === 'kveld') { s.bell(s.world, t); s.bell(s.world, t + .45); } else if (e.phase === 'natt') { s.fog(s.world, t); s.bell(s.world, t + 1.8, 415); } break;
    }
  }

  update(o: Upd, dt: number) {
    const s = this.s; if (!s) return; if (this.clockV === null && s.c.state !== 'running') return; const t = this.now(), { g } = o, b = o.s.boat, B = this.beds, land = g.phase === 'havn' || g.phase === 'tap' || g.phase === 'seier' || g.phase === 'lobby', calm = o.menu || land, line = o.line;
    this.boatAt = b.p; const kai = g.phase === 'brygge', sel = g.sel; if (kai && sel) { const k = sel.slagN * 1000 + sel.hitN; if (k > this.selSlag) this.musT = t + (sel.slagN * 1000 > this.selSlag ? 7 : 1.6); this.selSlag = k; } // slår du Selmer, stopper trekkspillet
    this.music.run(t, o.menu || (kai && t > this.musT) || g.phase === 'havn' || g.phase === 'lobby' || g.phase === 'seier', g.phase === 'havn' || g.phase === 'seier' ? 'havn' : 'meny');
    if (!calm) { this.reel(o, t, dt); this.around(o, t, dt); } else { this.lines.clear(); this.reelT = 0; }
    this.acc += dt; if (this.acc < .05) return; const step = this.acc; this.acc = 0;
    const set = (p: AudioParam, v: number, k = .15) => p.setTargetAtTime(v, t, k), sea = o.s.sea, st = o.s.storm, uw = o.underwater && !calm, natt = g.phase === 'natt' && !calm;
    set(s.muffle.frequency, uw ? 420 : 18000, uw ? .05 : .12); set(B.deep.gain, uw ? .09 : 0, .1); set(s.music.gain, calm ? (o.menu ? .5 : .42) : kai ? (t < this.musT ? 0 : .2) : natt ? .5 : 0, kai && t < this.musT ? .03 : calm ? .8 : .5);
    set(B.sea.gain, ((calm ? .1 : .13) + sea * .2 * (calm ? .5 : 1)) * .34, .5); set(B.seaF.frequency, 300 + sea * 520 + st * 300, .5); set(B.wash.gain, (.05 + sea * .16 * (calm ? .5 : 1)) * .45, .5);
    set(B.rain.gain, st ** 1.6 * (calm ? .016 : .045), .6); if ((this.windT -= step) < 0) { this.windT = rnd(.8, 2.4); const w = rnd(.55, 1), lvl = (.03 + sea * .06 + st * .2) * (calm ? .4 : 1); set(B.wind.gain, lvl * w, .9); set(B.windF.frequency, 260 + 420 * w * (.5 + st), 1); set(B.howl.gain, st * st * w * (calm ? .06 : .32), .8); set(B.howlF.frequency, 420 + 520 * w, 1.1); }
    const dx = b.p[0] - o.ear[0], dz = b.p[2] - o.ear[2], bd = Math.hypot(dx, dz), thr = Math.abs(b.throttle), up = g.upgrades.naboensmotor ?? 0, run = b.engine && !o.menu && !land;
    set(B.eng.gain, run ? (.11 + thr * .09) * (1 + up * .22) / (1 + (bd / 10) ** 1.5) : 0, run ? .15 : .06); set(B.engO.frequency, (g.boat === 'sjark' ? 9 : 13) + thr * (g.boat === 'sjark' ? 11 : 24) + up * 2 + Math.sin(t * 3.1) * .5, .22); set(B.engF.frequency, 520 + thr * 900 + up * 350, .2); set(B.engP.pan, cl((dx * Math.cos(o.earYaw) - dz * Math.sin(o.earYaw)) / Math.max(4, bd) * .5, -.5, .5), .1);
    const hv = Math.abs(b.heel - this.prevHeel) / step; this.prevHeel = b.heel; this.heelV += (Math.min(3, hv) - this.heelV) * .2; const on = 1 / (1 + (bd / 6) ** 2);
    set(B.slosh.gain, calm ? 0 : cl(b.water * 1.6) * (.07 + .17 * cl(this.heelV)) * on, .2); set(B.sloshF.frequency, 300 + 260 * cl(this.heelV) + 160 * b.water, .2);
    const ten = !calm && line?.s === 'kamp' ? cl(line.tension) : 0, q = cl((ten - .3) / .7); set(B.line.gain, q ** 1.4 * .42, .05); set(B.lineO.frequency, 34 + q * 95 + Math.random() * 9, .04); set(B.lineF.frequency, 620 + q * 1750, .05); set(B.whine.gain, cl((ten - .66) / .34) ** 1.5 * .075, .04); set(B.whineO.frequency, 520 + q * q * 1100, .05);
    let near = 0; const dr = o.s.dr; if (dr && !calm) { const r = dr.frame === 'b' ? qrot(b.q, dr.p) : null, w: Vec3 = r ? [r[0] + b.p[0], r[1] + b.p[1], r[2] + b.p[2]] : dr.p; near = cl(1 - (Math.hypot(w[0] - o.ear[0], w[2] - o.ear[2]) - 1) / 15); if ((this.whisperT -= step * (.4 + near)) < 0) { this.whisperT = rnd(2.2, 5); if (near > .1 && this.ok('whisper', 1.2, 1, 1)) s.whisper(this.at(w, o.ear, o.earYaw, .4 + near * .5, 7), t); } } this.near = near;
    set(B.night.gain, natt ? .16 : 0, 2.5);
    const me = o.s.pl.find((p) => p.id === o.me), bad = me && !calm && me.mode !== 'maake' ? Math.max(cl((38 - me.hp) / 38), me.mode === 'uti' ? cl((.45 - me.air) / .45) : 0) : 0; if (bad > 0 && t > this.heartT) { this.heartT = t + 1.05 - bad * .55; if (this.ok('heart', .3, 2)) s.heart(s.ui, t, .3 + bad * .4); }
    for (const x of o.s.be ?? []) if (x.k === 'tlf' && x.b > 0 && !calm && t > this.ringT) { this.ringT = t + 3; const r = this.at(x.p, o.ear, o.earYaw, .8, 26); for (const q of [0, .5]) for (let i = 0; i < 9; i++) s.tone(r, t + q + i * .04, { type: 'triangle', f: i % 2 ? 1180 : 1390, d: .05, g: .3 }); }
    set(B.drone.gain, Math.max(near * near * .3, calm ? 0 : (o.s.dyp ?? 0) * .12, calm ? 0 : (o.s.slukt ?? 0) * .4), .5);
    if (natt && (this.nightT -= step) < 0) { this.nightT = rnd(9, 17); const k = Math.random(), f = [146.8, 155.6, 110, 116.5][Math.floor(k * 4)]!; if (k < .3) s.fog(s.gain(.3, s.music), t); else for (const m of [1, 1.0595 * (k > .6 ? 1 : 1.122)]) for (const det of [-6, 7]) s.tone(s.music, t, { type: s.reedWave, f: f * m, a: 1.6, hold: 1, d: 2.6, g: .055, det, lp: 700 }); }
  }

  /** Sveiveklikk, brems og kast. Klikkene legges ut litt i forveien så de går jevnt. */
  private reel(o: Upd, t: number, dt: number) {
    const s = this.s!, seen = new Set<Pid>();
    for (const l of o.s.ln) { seen.add(l.pid); const was = this.lines.get(l.pid); if (l.s === 'flyr' && was !== 'flyr' && this.ok('cast' + l.pid, .5)) s.whoosh(l.pid === o.me ? s.ui : this.at(o.s.boat.p, o.ear, o.earYaw, .5), t, .4, true); this.lines.set(l.pid, l.s); }
    for (const k of this.lines.keys()) if (!seen.has(k)) this.lines.delete(k);
    const l = o.line; if (!l) { this.reelT = 0; return; } const pull = l.s === 'hjem' || (o.reeling && (l.s === 'kamp' || l.s === 'venter')); this.reelT = pull ? Math.min(2.5, this.reelT + dt) : 0;
    const rate = l.s === 'flyr' ? 34 : l.s === 'kamp' && l.surge && !pull ? 42 : pull ? 9 + this.reelT * 6 - cl(l.tension) * 4 : 0; if (!rate) { this.clickT = 0; return; }
    if (this.clickT < t) this.clickT = t + .005; while (this.clickT < t + .06) { const n = s.c.createBufferSource(); n.buffer = s.click; n.playbackRate.value = rnd(.92, 1.08) * (l.s === 'flyr' ? 1.3 : l.surge ? .8 : 1 + this.reelT * .12); n.connect(s.gain(l.s === 'flyr' ? .07 : pull ? .24 : .15, s.ui)); n.start(this.clickT); this.clickT += 1 / rate; }
  }
  /** Knirk, sprell, bobler og måker rundt båten. */
  private around(o: Upd, t: number, dt: number) {
    const s = this.s!, b = o.s.boat; if (Math.abs(b.heel) > .4 && !b.capsized && this.ok('vipp', .75)) { const w = this.at(b.p, o.ear, o.earYaw, .8); s.voice(w, t, 260 + Math.abs(b.heel) * 380, 330 + Math.abs(b.heel) * 520, .5, .55, ['o', 'ø']); s.creak(w, t + .1, 1); } if ((this.creakT -= dt * (.15 + this.heelV * .7 + Math.abs(b.heel) * 1.3)) < 0) { this.creakT = rnd(.6, 1.6); if (this.ok('creak', .6, 0, .3)) s.creak(this.at(b.p, o.ear, o.earYaw, 1, 8), t, .16 + .4 * cl(Math.abs(b.heel) * 1.4 + this.heelV * .3)); }
    if ((this.bubT -= dt * b.water) < 0) { this.bubT = rnd(.08, .4); if (b.water > .12 && this.ok('bub', .1, 0, .05)) s.bubble(this.at(b.p, o.ear, o.earYaw, .7, 5), t, rnd(180, 520), .1); }
    let live = 0; for (const i of o.s.it) if (i.kind === 'fisk' && i.alive && !i.stun && i.frame === 'b') live++; if (live && (this.flopT -= dt * Math.min(3, live)) < 0) { this.flopT = rnd(.5, 1.5); let k = Math.floor(Math.random() * live); const f = o.s.it.find((i) => i.kind === 'fisk' && i.alive && !i.stun && i.frame === 'b' && k-- === 0); if (f && this.ok('flop', .3, 0, .1)) { const r = qrot(b.q, f.p); s.flop(this.at([r[0] + b.p[0], r[1] + b.p[1], r[2] + b.p[2]], o.ear, o.earYaw, .55, 5), t, cl(f.kg / 8, .5, 6)); } }
    if (o.g.phase !== 'natt' && o.s.storm < .5 && (this.gullT -= dt) < 0) { this.gullT = rnd(9, 26); if (this.ok('gull', .8, 0)) s.squawk(this.at([o.ear[0] + rnd(-30, 30), o.ear[1] + 14, o.ear[2] + rnd(-30, 30)], o.ear, o.earYaw, .5, 18), t, rnd(.9, 1.2)); }
  }
}

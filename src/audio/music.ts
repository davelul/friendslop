// Liten sjømannsvals som skriver seg selv: bass, akkorder og en melodi som får hvile innimellom.
import type { Synth } from './synth';
const DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10], RY = [[2, 1, 2, 1], [3, 3], [2, 1, 3], [3, 2, 1], [1, 1, 1, 3], [2, 1, 1, 1, 1], [5, 1]];
const PROG = { meny: [[0, 6, 0, 4, 0, 6, 4, 0], [2, 6, 0, 4, 5, 6, 0, 0]], havn: [[0, 3, 0, 4, 0, 3, 4, 0], [3, 0, 3, 4, 3, 0, 4, 0]] };
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
interface Note { at: number; len: number; deg: number }

export class Music {
  private next = 0; private bar = 0; private sec = 0; private a: Note[][] = []; private b: Note[][] = []; private root = 62; private mode = DOR; private mood: 'meny' | 'havn' = 'meny';
  constructor(private s: Synth) {}
  private phrase(prog: number[]) { // åtte takter, der takt 5 og 6 gjentar motivet
    const bars: Note[][] = []; let d = 4;
    const make = (ch: number, last: boolean): Note[] => {
      if (last) { d = 0; return [{ at: 0, len: 5, deg: 0 }]; } const out: Note[] = []; let at = 0;
      for (const len of pick(RY)) { if (at === 0 || at === 3) { const t = [ch, ch + 2, ch + 4, ch + 7, ch - 3].sort((x, y) => Math.abs(x - d) - Math.abs(y - d)); d = pick(t.slice(0, 2)); } else d += pick([-1, 1, 1, -1, 2]); d = Math.max(-2, Math.min(9, d)); out.push({ at, len, deg: d }); at += len; } return out;
    };
    for (let i = 0; i < 8; i++) bars.push(i === 4 || i === 5 ? bars[i - 4]!.map((n) => ({ ...n })) : make(prog[i]!, i === 7)); return bars;
  }
  private compose() { this.mode = this.mood === 'havn' ? MIX : DOR; this.root = pick(this.mood === 'havn' ? [60, 62, 55] : [62, 57, 59]); const P = PROG[this.mood]; this.a = this.phrase(P[0]!); this.b = this.phrase(P[1]!); }
  private hz(deg: number, oct = 0) { const o = Math.floor(deg / 7), k = this.mode[((deg % 7) + 7) % 7]!; return 440 * 2 ** ((this.root + k + 12 * (o + oct) - 69) / 12); }
  /** Legger ut takter litt i forveien. now er lydklokka. */
  run(now: number, on: boolean, mood: 'meny' | 'havn', ahead = .35) {
    if (!on) { this.next = 0; return; } if (mood !== this.mood || !this.a.length) { this.mood = mood; this.compose(); this.bar = this.sec = 0; }
    if (!this.next || this.next < now - .05) this.next = now + .12;
    const e = mood === 'havn' ? .158 : .182, to = this.s.music;
    while (this.next < now + ahead) {
      const t0 = this.next, i = this.bar % 8, part = [0, 0, 1, 0, 2, 0][this.sec % 6]!, prog = PROG[mood][part === 1 ? 1 : 0]!, ch = prog[i]!, mel = part === 2 ? null : (part === 1 ? this.b : this.a)[i]!, S = this.s, hum = () => Math.random() * .012;
      const bass = i % 2 && Math.random() < .5 ? ch + 4 - 7 : ch; for (const [k, dg] of [[0, ch], [3, bass]] as const) { S.tone(to, t0 + k * e + hum(), { type: 'triangle', f: this.hz(dg, -2), a: .012, hold: e * 1.1, d: .16, g: .3 }); S.tone(to, t0 + k * e, { type: S.reedWave, f: this.hz(dg, -2), a: .015, hold: e, d: .1, g: .05, lp: 420 }); }
      for (const k of i % 4 === 3 ? [2, 4, 5] : [2, 5]) for (const c of [0, 2, 4]) S.reed(to, t0 + k * e + hum(), this.hz(ch + c, ch + c > 5 ? -1 : 0), e * .62, .042);
      S.tone(to, t0, { f: 92, f2: 48, d: .09, g: .22 }); for (const k of [2, 5]) S.noise(to, t0 + k * e + hum(), { f: 2600, q: 3, a: .001, d: .025, g: .06 });
      if (mel) for (const n of mel) { const f = this.hz(n.deg, 1), t = t0 + n.at * e + hum(); if (n.len > 2 && Math.random() < .3) S.reed(to, Math.max(0, t - .05), this.hz(n.deg + 1, 1), .045, .07); S.reed(to, t, f, n.len * e * .92, .125, this.sec % 6 === 5 && i === 7 ? .05 : 0); if (part === 1 && n.len > 1) S.reed(to, t, this.hz(n.deg - 2, 1), n.len * e * .88, .06); }
      this.next += 6 * e; this.bar++; if (this.bar % 8 === 0) { this.sec++; if (this.sec % 6 === 0) this.compose(); if (Math.random() < .5) this.next += 3 * e; }
    }
  }
}

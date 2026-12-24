import { lerp, lerp3, qnlerp, wrapAngle } from '../sim/math';
import type { Snapshot } from '../sim/types';

const lerpA = (a: number, b: number, k: number) => a + wrapAngle(b - a) * k;
/** Blander to øyeblikksbilder. Alt om bord er i båtens rom, så løse fisk følger dekket nøyaktig uansett lagg. */
export function mix(a: Snapshot, b: Snapshot, k: number): Snapshot {
  if (k <= 0) return a; if (k >= 1) return b;
  const far = Math.hypot(a.boat.p[0] - b.boat.p[0], a.boat.p[2] - b.boat.p[2]) > 12;
  return {
    hk: b.hk, n: b.n, t: lerp(a.t, b.t, k), sea: lerp(a.sea, b.sea, k), day: Math.abs(a.day - b.day) > 0.3 ? b.day : lerp(a.day, b.day, k), storm: lerp(a.storm, b.storm, k),
    boat: far ? b.boat : { ...b.boat, p: lerp3(a.boat.p, b.boat.p, k), q: qnlerp(a.boat.q, b.boat.q, k), water: lerp(a.boat.water, b.boat.water, k), throttle: lerp(a.boat.throttle, b.boat.throttle, k), rudder: lerp(a.boat.rudder, b.boat.rudder, k), heel: lerp(a.boat.heel, b.boat.heel, k) },
    pl: b.pl.map((p) => { const o = a.pl.find((x) => x.id === p.id); return o && o.mode === p.mode ? { ...p, p: lerp3(o.p, p.p, k), yaw: lerpA(o.yaw, p.yaw, k), pitch: lerp(o.pitch, p.pitch, k) } : p; }),
    ln: b.ln.map((l) => { const o = a.ln.find((x) => x.pid === l.pid); return o && o.s === l.s ? { ...l, p: lerp3(o.p, l.p, k), tension: lerp(o.tension, l.tension, k), reelV: lerp(o.reelV ?? 0, l.reelV ?? 0, k), lift: lerp(o.lift ?? 0, l.lift ?? 0, k), power: lerp(o.power, l.power, k), dist: lerp(o.dist, l.dist, k) } : l; }),
    it: b.it.map((i) => { const o = a.it.find((x) => x.id === i.id); return o && o.frame === i.frame && o.by === i.by ? { ...i, p: lerp3(o.p, i.p, k), yaw: lerpA(o.yaw, i.yaw, k), roll: lerp(o.roll, i.roll, k) } : i; }),
    dr: b.dr && a.dr && a.dr.frame === b.dr.frame ? { ...b.dr, p: lerp3(a.dr.p, b.dr.p, k), yaw: lerpA(a.dr.yaw, b.dr.yaw, k), reveal: lerp(a.dr.reveal, b.dr.reveal, k) } : b.dr,
    dyp: lerp(a.dyp ?? 0, b.dyp ?? 0, k), slukt: lerp(a.slukt ?? 0, b.slukt ?? 0, k),
    be: b.be?.map((x) => { const o = a.be?.find((y) => y.id === x.id); return o ? { ...x, p: lerp3(o.p, x.p, k), yaw: lerpA(o.yaw, x.yaw, k), a: lerp(o.a, x.a, k), b: lerp(o.b, x.b, k) } : x; }),
    ik: b.ik && a.ik && a.ik.frame === b.ik.frame ? { ...b.ik, p: lerp3(a.ik.p, b.ik.p, k), yaw: lerpA(a.ik.yaw, b.ik.yaw, k) } : b.ik,
    rw: b.rw && a.rw ? { ...b.rw, d: lerp(a.rw.d, b.rw.d, k), h: lerp(a.rw.h, b.rw.h, k) } : b.rw, ka: b.ka && a.ka ? lerp3(a.ka, b.ka, k) : b.ka,
    tv: b.tv && a.tv && a.tv.st !== 'sitter' === (b.tv.st !== 'sitter') ? { ...b.tv, p: lerp3(a.tv.p, b.tv.p, k), yaw: lerpA(a.tv.yaw, b.tv.yaw, k) } : b.tv,
  };
}
/** Klientens klokke går litt bak verten, og hele verden (bølger, båt, fisk) tegnes for samme tidspunkt. */
export class ViewBuffer {
  private buf: Snapshot[] = []; clock = 0; private started = false; delay: number; private jitter = 0; private lastAt = 0;
  constructor(delay = 0.1) { this.delay = delay; }
  push(s: Snapshot, now = 0) {
    const l = this.buf[this.buf.length - 1]; if (l && s.n <= l.n) return;
    if (l && now) { const j = Math.abs(now - this.lastAt - (s.t - l.t)); this.jitter = Math.max(j, this.jitter * 0.98); } this.lastAt = now;
    this.buf.push(s); if (this.buf.length > 60) this.buf.shift(); if (!this.started) { this.started = true; this.clock = s.t - this.delay; }
  }
  get ready() { return this.buf.length > 0; }
  get latest() { return this.buf[this.buf.length - 1]!; }
  sample(dt: number): Snapshot {
    const last = this.latest, want = last.t - this.delay - Math.min(0.15, this.jitter * 0.8); this.clock += dt; const e = want - this.clock;
    if (Math.abs(e) > 1) this.clock = want; else this.clock += e * Math.min(1, dt * 2.5);
    this.clock = Math.min(this.clock, last.t);
    let i = this.buf.length - 1; while (i > 0 && this.buf[i - 1]!.t > this.clock) i--;
    if (i === 0) return this.buf[0]!; const a = this.buf[i - 1]!, b = this.buf[i]!; if (i > 3) this.buf.splice(0, i - 3);
    return mix(a, b, (this.clock - a.t) / Math.max(1e-4, b.t - a.t));
  }
}

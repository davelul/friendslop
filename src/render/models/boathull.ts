// Skrogformen: følger halfWidth() i sim/boats.ts der folk går, men får spissere baug, spring og stevn utenfor det.
import * as THREE from 'three';
import { halfWidth, type BoatDef } from '../../sim/boats';
import { clamp, mix, type V3 } from './kit';
import { v3, type Look, type St, type Yard } from './boatgeo';

/** sheer/stern: hvor mye ripa løfter seg i baug og hekk. ext: hvor langt baugen stikker foran det man kan stå på. boxy: høyt tall gir rette sider. th: samlet hudtykkelse. */
export interface HullCfg { sheer: number; sheerPow: number; stern: number; boxy: number; rake: number; th: number; ext: number; bp: number; bq: number; rocker: number }
interface OP { x: number; z: number; nx: number; nz: number }
const _a = v3(), _b = v3(), _c = v3(), _d = v3();
/** i går fra styrbord hekk rundt baugen til babord hekk. f er 0 ved ripa og 1 ved kjølen. */
export class Hull {
  readonly out: OP[] = []; readonly n: number; readonly L: number; readonly Lb: number;
  constructor(readonly def: BoatDef, readonly cfg: HullCfg, half = 32) {
    this.L = def.length / 2; this.Lb = this.L + cfg.ext; this.n = half * 2;
    for (let i = 0; i <= half * 2; i++) { const s = i <= half ? 1 : -1, a = i <= half ? i / half : 2 - i / half, z = this.zOf(a); this.out.push({ x: s * this.half(z), z, nx: 0, nz: 0 }); }
    this.out.forEach((p, i) => { if (i === 0 || i === this.n) { const q = this.out[i ? i - 1 : 1]!, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), s = Math.sign(p.x); p.nx = Math.abs(dz) / l * s; p.nz = Math.abs(dx) / l * 0; return; } const a = this.out[i - 1]!, b = this.out[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); p.nx = -dz / l; p.nz = dx / l; });
  }
  private zOf(a: number) { return -this.cfg.ext / 2 + (this.L + this.cfg.ext / 2) * Math.cos(Math.PI * a); }
  half(z: number) { if (z >= 0) return halfWidth(this.def, z); const u = Math.min(1, -z / this.Lb); return this.def.beam / 2 * (1 - u ** this.cfg.bp) ** this.cfg.bq; }
  u(z: number) { return z < 0 ? clamp(-z / this.Lb, 0, 1) : -clamp(z / this.L, 0, 1); }
  top(z: number) { const u = this.u(z); return this.def.gunwaleY + (u > 0 ? this.cfg.sheer * u ** this.cfg.sheerPow : this.cfg.stern * u * u); }
  keel(z: number) { const u = this.u(z); return this.def.bottomY + (u > 0 ? (this.def.gunwaleY - this.def.bottomY) * this.cfg.rocker * u ** 5 : 0); }
  /** Punkt på innsiden av skroget for flyttall i. off er vannrett utover. */
  at(fi: number, y: number, off: number, v = new THREE.Vector3()): THREE.Vector3 {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor(fi))), k = fi - i, a = this.out[i]!, b = this.out[i + 1]!, x = mix(a.x + a.nx * off, b.x + b.nx * off, k), z = mix(a.z + a.nz * off, b.z + b.nz * off, k), t = this.top(z), f = clamp((t - y) / (t - this.keel(z)), 0, 1), u = Math.max(0, this.u(z));
    return v.set(x * Math.sqrt(Math.max(0, 1 - f ** this.cfg.boxy)), y, z * (1 - this.cfg.rake * f * f * u * u));
  }
  idx(z: number, side: number) { const a = Math.acos(clamp((z + this.cfg.ext / 2) / (this.L + this.cfg.ext / 2), -1, 1)) / Math.PI * (this.n / 2); return side > 0 ? a : this.n - a; }
  zAt(fi: number) { const i = Math.min(this.n - 1, Math.max(0, Math.floor(fi))); return mix(this.out[i]!.z, this.out[i + 1]!.z, fi - i); }
  /** Punkt og ekte normal (utover) for høydeandelen f, forskjøvet off langs normalen. */
  surf(fi: number, f: number, off: number, p = v3(), n = v3()) {
    const q = (i: number, g: number, v: THREE.Vector3) => { const z = this.zAt(i); return this.at(i, mix(this.top(z), this.keel(z), g), 0, v); };
    const e = 0.3, i0 = clamp(fi - e, 0, this.n), i1 = clamp(fi + e, 0, this.n), g0 = clamp(f - 0.02, 0, 0.995), g1 = clamp(f + 0.02, 0.005, 1); q(i0, f, _a); q(i1, f, _b).sub(_a); q(fi, g0, _c); q(fi, g1, _d).sub(_c); n.crossVectors(_d, _b).normalize(); q(fi, f, p); if (n.x * p.x < 0 && Math.abs(p.x) > 0.02) n.negate(); else if (Math.abs(p.x) <= 0.02 && n.y > 0 && f > 0.5) n.negate(); p.addScaledVector(n, off); return { p, n };
  }
  /** Fremste z der skroget er minst ax bredt ved høyden y. */
  front(y: number, ax: number) { const v = v3(), m = this.n / 2; let px = 0, pz = this.at(m, y, 0, v).z; for (let i = m - 0.25; i >= 0; i -= 0.25) { this.at(i, y, 0, v); if (v.x >= ax) return mix(pz, v.z, (ax - px) / Math.max(1e-5, v.x - px)); px = v.x; pz = v.z; } return 0; }
  /** Halv bredde innvendig ved ekte z. Baugen heller, så z må letes opp. */
  inner(z: number, y: number) { const v = v3(); if (z > -this.Lb * 0.25) return this.at(this.idx(z, 1), y, 0, v).x; let a = this.idx(z, 1) - 2, b = this.n / 2; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (this.at(m, y, 0, v).z > z) a = m; else b = m; } return v.x; }

  /** Bordganger. off0/off1 er midten av bordet ved øvre og nedre kant, så klink og kravell bruker samme kode. */
  strake(y: Yard, side: number, f0: number, f1: number, off0: number, off1: number, th: number, l: Look, o: { ch?: number; from?: number; to?: number; step?: number; caps?: [boolean, boolean]; pillow?: number; back?: Look; flush?: number } = {}) {
    const a = side > 0 ? this.idx(o.from ?? this.L, 1) : this.idx(o.from ?? this.L, -1), z1 = o.to ?? -this.Lb * 0.9965, b = this.idx(z1, side), N = Math.max(2, Math.ceil(Math.abs(b - a) / (o.step ?? 1))), st: St[] = [], p0 = v3(), p1 = v3(), n0 = v3(), n1 = v3();
    for (let i = 0; i <= N; i++) { const fi = mix(a, b, i / N), z = this.zAt(fi), fl = o.flush ? clamp((-z - this.Lb + o.flush) / o.flush, 0, 1) ** 2 : 0, t = th * (1 - fl * 0.5); this.surf(fi, f0, mix(off0, t * 0.5, fl), p0, n0); this.surf(fi, f1, mix(off1, t * 0.5 + 0.001, fl), p1, n1); const A = v3().subVectors(p1, p0), w = A.length(); A.divideScalar(w); const B = v3().addVectors(n0, n1); B.addScaledVector(A, -B.dot(A)).normalize(); st.push({ o: v3().addVectors(p0, p1).multiplyScalar(0.5), a: A, b: B, w, h: t }); }
    y.loft(st, l, { ch: o.ch ?? 0.005, caps: o.caps ?? [true, false], inset: 0.012, pillow: o.pillow, back: o.back });
  }
  /** List langs skroget i høyden yOf(z), midten off utenfor innsiden. w er vannrett, h loddrett. */
  band(y: Yard, side: number, yOf: (z: number) => number, off: number, w: number, h: number, l: Look, o: { ch?: number; from?: number; to?: number; flat?: boolean; step?: number; wear?: (z: number) => number; caps?: [boolean, boolean]; pillow?: number } = {}) {
    const a = this.idx(o.from ?? this.L, side), b = this.idx(o.to ?? -this.Lb * 0.995, side), N = Math.max(2, Math.ceil(Math.abs(b - a) / (o.step ?? 1))), st: St[] = [], v = v3();
    for (let i = 0; i <= N; i++) { const fi = mix(a, b, i / N), z = this.zAt(fi), Y = yOf(z), t = this.top(z); this.at(fi, Math.min(Y, t), off, v); const j = clamp(Math.round(fi), 0, this.n), q = this.out[j]!, z2 = this.zAt(clamp(fi + 0.4, 0, this.n)), z0 = this.zAt(clamp(fi - 0.4, 0, this.n)), A = v3(q.nx, 0, q.nz).normalize(), T = v3(-q.nz, (yOf(z2) - yOf(z0)) / Math.max(0.02, Math.hypot(this.half(z2) - this.half(z0), z2 - z0)), q.nx).normalize(); const B = v3().crossVectors(T, A).normalize(); if (B.y < 0) B.negate(); st.push({ o: v3(v.x, Y, v.z), a: A, b: B, w, h, wear: o.wear?.(z) }); }
    y.loft(st, l, { ch: o.ch ?? 0.008, caps: o.caps ?? [true, true], pillow: o.pillow });
  }
  /** Dampbøyd spant fra ripe til ripe under dørken. */
  rib(y: Yard, z: number, w: number, th: number, f0: number, off: number, l: Look, o: { half?: number; seg?: number; f1?: number } = {}) {
    const st: St[] = [], N = o.seg ?? 12, go = (s: number, rev: boolean) => { for (let i = 0; i <= N; i++) { const k = rev ? 1 - i / N : i / N, f = mix(f0, o.f1 ?? 0.985, k ** 0.8), { p, n } = this.surf(this.idx(z, s), f, off); st.push({ o: p.clone(), a: v3(0, 0, 1), b: n.clone(), w, h: th }); } };
    if (o.half) go(o.half, false); else { go(1, false); go(-1, true); } for (const s of st) { s.a.addScaledVector(s.b, -s.a.dot(s.b)).normalize(); } y.loft(st, l, { ch: 0.005, inset: 0.008 });
  }
  /** Stevnens og kjølens bane, sett fra siden: (y, z) med start i stevntoppen. */
  spine(head: number, z1: number): { y: number; z: number }[] {
    const p: { y: number; z: number }[] = [], Lb = this.Lb, r = this.cfg.rake, t = this.top(-Lb), k = this.keel(-Lb); for (let i = 0; i <= 12; i++) { const f = i / 12; p.push({ y: mix(t, k, f), z: -Lb * (1 - r * f * f) }); }
    const d = { y: p[0]!.y - p[1]!.y, z: p[0]!.z - p[1]!.z }, q = Math.hypot(d.y, d.z); for (let i = 1; i <= 3; i++) p.unshift({ y: t + d.y / q * head * i / 3, z: -Lb + d.z / q * head * i / 3 - 0.0 }); for (let i = 1; i <= 22; i++) { const z = mix(-Lb, z1, (i / 22) ** 1.3), u = Math.max(0, this.u(z)); p.push({ y: this.keel(z), z: z * (1 - r * u * u) }); } return p;
  }
  /** Flat vifte innenfor skroget ved høyde y. */
  plate(y: number, off: number, zMax = Infinity, zc = 0): THREE.BufferGeometry {
    const v = v3(), pos: number[] = [0, y, zc], ix: number[] = []; let m = 0; const add = (x: number, z: number) => { pos.push(x, y, z); m++; };
    if (zMax < this.L) { const w = this.at(this.idx(zMax, 1), y, off, v).x; add(w, zMax); for (let i = 0; i <= this.n; i++) if (this.out[i]!.z < zMax) { this.at(i, y, off, v); add(v.x, v.z); } add(-w, zMax); } else for (let i = 0; i <= this.n; i++) { this.at(i, y, off, v); add(v.x, v.z); }
    for (let i = 1; i <= m; i++) ix.push(0, i, i % m + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** Lokket som holder havet ute. Følger ripa, så det også dekker den høye baugen. */
  lid(off: number, drop = 0.004): THREE.BufferGeometry {
    const m = this.n / 2, pos: number[] = [], ix: number[] = [], v = v3(); for (let i = 0; i <= m; i++) for (const j of [i, this.n - i]) { const z = this.out[j]!.z, y = this.top(z) - drop; this.at(j, y, off, v); pos.push(v.x, y, v.z); }
    for (let i = 0; i < m; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** Punkt på utsiden, til navn, lapper og fendere. */
  skin(z: number, side: number, y: number, off: number): V3 { const v = this.at(this.idx(z, side), y, off); return [v.x, v.y, v.z]; }
  /** Surring rundt en firkantet stevn. c er midten av tverrsnittet, t retningen langs stevnen (y, z), hw og hh halve mål. */
  lash(y: Yard, c: { y: number; z: number }, t: [number, number], hw: number, hh: number, n: number, r: number, col: string) {
    for (let j = 0; j < n; j++) { const p: V3[] = [], o = (j - (n - 1) / 2) * r * 1.95; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, q = Math.cos(a), k = Math.sin(a), X = Math.sign(q) * Math.abs(q) ** 0.42 * (hw + r * 0.75), B = Math.sign(k) * Math.abs(k) ** 0.42 * (hh + r * 0.75), O = o + 0.004 * Math.sin(a + j * 2); p.push([X, c.y + t[0] * O - t[1] * B, c.z + t[1] * O + t[0] * B]); } y.rope(p, r, col, { closed: true, seg: 44, rs: 6 }); }
  }
  /** Teip som følger skroget. off(f) er avstanden fra innsiden ut til huden ved høydeandelen f; teipen strekker seg over klinkhakkene. */
  tape(y: Yard, z: number, side: number, yy: number, len: number, w: number, ang: number, off: (f: number) => number, lift: number, l: Look) {
    const rows: V3[][] = [], c = Math.cos(ang), s = Math.sin(ang), N = Math.max(6, Math.ceil(len / 0.03)); for (let j = 0; j <= 4; j++) { const r: V3[] = []; for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * len + (i === 0 || i === N ? (j % 2 ? 0.006 : -0.004) : 0), b = (j / 4 - 0.5) * w, Z = z + a * c - b * s, Y = yy + a * s + b * c, t = this.top(Z), k = t - this.keel(Z), f = clamp((t - Y) / k, 0.001, 0.98), d = 0.018 / k, o = Math.max(off(f), off(clamp(f - d, 0, 1)) - 0.003, off(clamp(f + d, 0, 1)) - 0.003), q = this.surf(this.idx(Z, side), f, o + lift + (j === 0 || j === 4 ? -0.0015 : 0.0005)).p; r.push([q.x, q.y, q.z]); } rows.push(r); }
    y.sheet(rows, l, { flip: side < 0, uvm: (i, j) => [i / N * len, j / 4 * w], edge: (i, j) => (j === 0 || j === 4 || i === 0 || i === N ? 0.5 : 0) });
  }
  /** Dreining om y som legger en gjenstands z-akse langs skroget. */
  yaw(z: number, side: number) { const a = this.at(this.idx(z + 0.08, side), 0.2, 0), b = this.at(this.idx(z - 0.08, side), 0.2, 0); return Math.atan2(a.x - b.x, a.z - b.z); }
}
export type { V3 };

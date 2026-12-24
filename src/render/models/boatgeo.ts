// Snekkerbenken: bord med fas og endeved, tau, nagler, og rutenettet som regner ut hvor lyset slipper til om bord.
import * as THREE from 'three';
import { once, placeMatrix, type Col, type Place, type V3 } from './kit';
import { KI, PER, boatMat, inked, type BoatU, type Kind } from './boattex';
import { Rng } from '../../sim/math';

const srgb = (c: Col) => { const h = new THREE.Color(c).getHex(THREE.SRGBColorSpace); return [h >> 16 & 255, h >> 8 & 255, h & 255] as const; };
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _m = new THREE.Matrix4();
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** wear: 0 ny .. 1 utslitt. gloss: 0.5 er nøytral. ute: utenpå skroget (vannlinje). jit: hvor ulikt hvert bord er farget. */
export interface Look { k: Kind; c: Col; wear?: number; gloss?: number; ute?: boolean; jit?: number; edge?: number; /** rødt bunnstoff under vannlinja */ bunn?: boolean }
export interface AddOpts { grain?: 'x' | 'y' | 'z'; uvScale?: number; edge?: number; paint?: (x: number, y: number, z: number, c: THREE.Color, nx: number, ny: number, nz: number) => void; box?: boolean }
/** Et tverrsnitt langs et bord: o er midten, a går på tvers, b er oversiden, w og h er mål. */
export interface St { o: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; w: number; h: number; wear?: number }
interface LoftO { ch?: number; caps?: [boolean, boolean]; end?: boolean; inset?: number; pillow?: number; back?: Look; /** undersiden ses aldri */ open?: boolean }

/** Punktlister som vokser. Alt på en båt ender i ett slikt sett. */
export class Yard {
  private p = new Float32Array(30000); private nn = new Float32Array(30000); private uv = new Float32Array(20000); private c = new Uint8Array(40000); private m = new Uint8Array(40000); private ix = new Uint32Array(60000); n = 0; ni = 0;
  private stack: THREE.Matrix4[] = []; private M: THREE.Matrix4 | null = null; readonly rng: Rng; private look = { r: 0, g: 0, b: 0, a: 128, k: 0, w: 0, f: 0 };
  constructor(seed = 7) { this.rng = new Rng(seed); }
  at(t: Place, f: () => void): this { const m = placeMatrix(t); if (this.M) m.premultiply(this.M); this.stack.push(m); this.M = m; f(); this.stack.pop(); this.M = this.stack[this.stack.length - 1] ?? null; return this; }
  private grow(v: number, i: number) {
    if ((this.n + v) * 3 > this.p.length) { const s = Math.ceil(((this.n + v) * 1.6)); const g = <T extends Float32Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as { new(n: number): T })(s * k); b.set(a as never); return b; }; this.p = g(this.p, 3); this.nn = g(this.nn, 3); this.uv = g(this.uv, 2); this.c = g(this.c, 4); this.m = g(this.m, 4); }
    if (this.ni + i > this.ix.length) { const b = new Uint32Array(Math.ceil((this.ni + i) * 1.6)); b.set(this.ix); this.ix = b; }
  }
  /** Velg utseende for det som kommer. Hvert bord får sin egen lille fargeforskjell. */
  set(l: Look, vary = true) { const q = this.look, [r, g, b] = srgb(l.c), j = vary ? (l.jit ?? 0.07) : 0, d = 1 + this.rng.range(-j, j), h = this.rng.range(-j, j) * 0.35; q.r = Math.min(255, r * d * (1 + h)); q.g = Math.min(255, g * d); q.b = Math.min(255, b * d * (1 - h)); q.a = Math.round((l.gloss ?? 0.5) * 255); q.k = KI[l.k]; q.w = Math.round((l.wear ?? 0.3) * 255); q.f = (l.ute ? 1 : 0) + (l.bunn ? 2 : 0); }
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, e: number, w = this.look.w, k = this.look.k) {
    const i = this.n++, q = this.look; if (this.M) { _v.set(x, y, z).applyMatrix4(this.M); x = _v.x; y = _v.y; z = _v.z; _n.set(nx, ny, nz).applyMatrix3(_nm).normalize(); nx = _n.x; ny = _n.y; nz = _n.z; }
    const a = i * 3, b = i * 2, c = i * 4; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.nn[a] = nx; this.nn[a + 1] = ny; this.nn[a + 2] = nz; this.uv[b] = u; this.uv[b + 1] = v; this.c[c] = q.r; this.c[c + 1] = q.g; this.c[c + 2] = q.b; this.c[c + 3] = q.a; this.m[c] = k; this.m[c + 1] = w; this.m[c + 2] = Math.round(Math.max(0, Math.min(1, e)) * 255); this.m[c + 3] = q.f; return i;
  }
  private tri(a: number, b: number, c: number) { this.ix[this.ni++] = a; this.ix[this.ni++] = b; this.ix[this.ni++] = c; }
  private prep() { if (this.M) _nm.getNormalMatrix(this.M); }

  /** Et bord med fasede kanter, langs vilkårlige tverrsnitt. Normalene er vektet, så én fas ser rund ut. */
  loft(st: St[], l: Look, o: LoftO = {}): this {
    const N = st.length; if (N < 2) return this; this.set(l); const lA = { ...this.look }; let lB = lA; if (o.back) { this.set(o.back); lB = { ...this.look }; this.look = { ...lA }; } this.prep(); const P = PER[l.k], u0 = this.rng.next(), v0 = this.rng.next(), ek = l.edge ?? 1, r = this.rng;
    const t = v3().crossVectors(st[0]!.a, st[0]!.b), dir = v3().subVectors(st[1]!.o, st[0]!.o), sg = t.dot(dir) >= 0 ? 1 : -1, minH = Math.min(st[0]!.h, st[N - 1]!.h, st[N >> 1]!.h), minW = Math.min(st[0]!.w, st[N - 1]!.w, st[N >> 1]!.w), ch = Math.min(o.ch ?? 0.006, minH * 0.42, minW * 0.42), ins = Math.min(o.inset ?? 0.012, minW * 0.22), caps = o.caps ?? [true, true], pil = o.pillow ?? 0;
    // Ringene: ender krympet med fasen, så full bredde
    interface R { i: number; f: number; sh: number; end: number; ed: number } const rings: R[] = []; const len0 = st[0]!.o.distanceTo(st[1]!.o), len1 = st[N - 1]!.o.distanceTo(st[N - 2]!.o);
    if (caps[0]) { rings.push({ i: 0, f: 0, sh: ch, end: -1, ed: 1 }, { i: 0, f: Math.min(0.4, ch / len0), sh: 0, end: 0, ed: 1 }, { i: 0, f: Math.min(0.45, (ch + ins) / len0), sh: 0, end: 0, ed: 0 }); } else rings.push({ i: 0, f: 0, sh: 0, end: 0, ed: 0 });
    for (let i = 1; i < N - 1; i++) rings.push({ i, f: 0, sh: 0, end: 0, ed: 0 });
    if (caps[1]) { rings.push({ i: N - 2, f: 1 - Math.min(0.45, (ch + ins) / len1), sh: 0, end: 0, ed: 0 }, { i: N - 2, f: 1 - Math.min(0.4, ch / len1), sh: 0, end: 0, ed: 1 }, { i: N - 2, f: 1, sh: ch, end: 1, ed: 1 }); } else rings.push({ i: N - 2, f: 1, sh: 0, end: 0, ed: 0 });
    this.grow(rings.length * 13 + 26, rings.length * 13 * 6 + 80);
    const O = v3(), A = v3(), B = v3(), T = v3(), prev = v3(); let u = 0, base = this.n; const first = this.n;
    rings.forEach((g, gi) => {
      const s = st[g.i]!, q = st[Math.min(N - 1, g.i + 1)]!; O.lerpVectors(s.o, q.o, g.f); A.lerpVectors(s.a, q.a, g.f).normalize(); B.lerpVectors(s.b, q.b, g.f).normalize(); T.crossVectors(A, B).multiplyScalar(sg); if (gi) u += O.distanceTo(prev); prev.copy(O);
      const w = (s.w + (q.w - s.w) * g.f) / 2 - g.sh, h = (s.h + (q.h - s.h) * g.f) / 2 - g.sh, wr = s.wear === undefined ? this.look.w : Math.round((s.wear + ((q.wear ?? s.wear) - s.wear) * g.f) * 255), wi = Math.max(w - ch - ins, w * 0.4), wc = w - ch, hc = h - ch, se = minH < 0.03 ? 0.55 : 0.8;
      // a, b, na, nb, kant
      const pt = (a: number, b: number, na: number, nb: number, e: number, v: number) => { const bk = lB !== lA && (b < 0 || na < 0); if (lB !== lA) this.look = bk ? lB : lA; let nx = A.x * na + B.x * nb, ny = A.y * na + B.y * nb, nz = A.z * na + B.z * nb; if (g.end) { nx = T.x * g.end; ny = T.y * g.end; nz = T.z * g.end; } this.put(O.x + A.x * a + B.x * b, O.y + A.y * a + B.y * b, O.z + A.z * a + B.z * b, nx, ny, nz, u / P[0] + u0, v / P[1] + v0, Math.max(e, g.ed) * ek, bk ? lB.w : wr); };
      const pn = pil ? 0.12 : 0; let v = 0; pt(-wc, h, -pn, 1, 1, v); v += ins; pt(-wi, h + pil, -pn, 1, 0, v); v += wi * 2; pt(wi, h + pil, pn, 1, 0, v); v += ins; pt(wc, h, pn, 1, 1, v); v += ch * 1.4; pt(w, hc, 1, 0, 1, v); v += hc * 2; pt(w, -hc, 1, 0, se, v); v += ch * 1.4; pt(wc, -h, 0, -1, 1, v); v += ins; pt(wi, -h, 0, -1, 0, v); v += wi * 2; pt(-wi, -h, 0, -1, 0, v); v += ins; pt(-wc, -h, 0, -1, 1, v); v += ch * 1.4; pt(-w, -hc, -1, 0, se, v); v += hc * 2; pt(-w, hc, -1, 0, 1, v); v += ch * 1.4; pt(-wc, h, -pn, 1, 1, v);
    });
    this.look = { ...lA }; for (let g = 0; g < rings.length - 1; g++) for (let j = 0; j < 12; j++) { if (o.open && j > 4 && j < 10) continue; const a = base + g * 13 + j, b = a + 13; if (sg > 0) { this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); } else { this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b); } }
    // Endeved
    for (const e of [0, 1]) if (caps[e]) {
      const gi = e ? rings.length - 1 : 0, g = rings[gi]!, src = first + gi * 13, wood = l.k === 'tre' && o.end !== false, s = st[e ? N - 1 : 0]!, k = wood ? KI.ende : this.look.k, Q = wood ? PER.ende : P, f = this.n, ou = 0.42 + r.next() * 0.16, ov = 0.2 + r.next() * 0.3, iv = this.M ? _m.copy(this.M).invert() : null;
      for (let j = 0; j < 12; j++) { const a = (src + j) * 3; _v.set(this.p[a]!, this.p[a + 1]!, this.p[a + 2]!); if (iv) _v.applyMatrix4(iv); O.copy(e ? s.o : st[0]!.o); _v.sub(O); const la = _v.dot(s.a), lb = _v.dot(s.b); T.crossVectors(s.a, s.b).multiplyScalar(sg * g.end); this.put(O.x + _v.x, O.y + _v.y, O.z + _v.z, T.x, T.y, T.z, la / Q[0] + ou, lb / Q[1] + ov, j % 3 ? 0.35 : 0.6, undefined, k); }
      for (let j = 1; j < 11; j++) if ((e === 0) === (sg > 0)) this.tri(f, f + j, f + j + 1); else this.tri(f, f + j + 1, f + j);
    }
    return this;
  }
  /** Rett bord fra p til q. up er oversiden. wob: hvor skjevt snekkeren jobbet, i meter. */
  board(p: V3, q: V3, w: number, h: number, l: Look, o: LoftO & { up?: V3; wob?: number; seg?: number; sag?: number } = {}): this {
    const a = v3(...p), b = v3(...q), d = v3().subVectors(b, a), L = d.length(); d.divideScalar(L); const up = v3(...(o.up ?? (Math.abs(d.y) > 0.9 ? [0, 0, 1] : [0, 1, 0]))), A = v3().crossVectors(d, up).normalize(), B = v3().crossVectors(A, d).normalize(), wob = o.wob ?? 0.0012, n = o.seg ?? Math.max(1, Math.ceil(L / 0.3)), st: St[] = [], r = this.rng;
    for (let i = 0; i <= n; i++) { const k = i / n, c = v3().lerpVectors(a, b, k).addScaledVector(A, r.range(-wob, wob)).addScaledVector(B, r.range(-wob, wob) - (o.sag ?? 0) * 4 * k * (1 - k)); st.push({ o: c, a: A, b: B, w: w + r.range(-wob, wob) * 2, h }); }
    return this.loft(st, l, o);
  }
  /** Naglehode eller mutter. */
  nail(p: THREE.Vector3 | V3, n: THREE.Vector3 | V3, r: number, l: Look, sides = 7, dome = 0.45): this {
    const P = Array.isArray(p) ? v3(...p) : p, N = (Array.isArray(n) ? v3(...n) : n.clone()).normalize(), a = v3().crossVectors(N, Math.abs(N.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(), b = v3().crossVectors(N, a); this.set(l); this.prep(); this.grow(sides * 2 + 1, sides * 9); const h = r * dome, u0 = this.rng.next(), f = this.n;
    this.put(P.x + N.x * h, P.y + N.y * h, P.z + N.z * h, N.x, N.y, N.z, u0, 0, 0.5); for (const [q, z, t] of [[0.72, 0.72, 0.55], [1, -0.12, 1.4]] as const) for (let i = 0; i < sides; i++) { const an = i / sides * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), dx = a.x * c + b.x * s, dy = a.y * c + b.y * s, dz = a.z * c + b.z * s; this.put(P.x + dx * r * q + N.x * h * z, P.y + dy * r * q + N.y * h * z, P.z + dz * r * q + N.z * h * z, N.x + dx * t, N.y + dy * t, N.z + dz * t, u0 + c * r, s * r, 0.2); }
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, a1 = f + 1 + i, b1 = f + 1 + j, c1 = a1 + sides, d1 = b1 + sides; this.tri(f, a1, b1); this.tri(a1, c1, b1); this.tri(b1, c1, d1); } return this;
  }
  /** Rutenett av punkter. Normalene regnes ut. uvm: meter (langs, på tvers). */
  sheet(rows: V3[][], l: Look, o: { flip?: boolean; ring?: boolean; uvm?: (i: number, j: number) => [number, number]; edge?: (i: number, j: number) => number; wear?: (i: number, j: number) => number } = {}): this {
    const h = rows.length, w = rows[0]!.length; this.set(l); this.grow(h * w, h * w * 6); const P = PER[l.k], u0 = this.rng.next(), v0 = this.rng.next(), f = this.n, Q = (i: number, j: number) => rows[Math.max(0, Math.min(h - 1, j))]![o.ring ? (i < 0 ? w - 2 : i > w - 1 ? 1 : i) : Math.max(0, Math.min(w - 1, i))]!, sg = o.flip ? -1 : 1; this.prep();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = Q(i, j), a = Q(i - 1, j), b = Q(i + 1, j), c = Q(i, j - 1), d = Q(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; let nx = (vy * uz - vz * uy) * sg, ny = (vz * ux - vx * uz) * sg, nz = (vx * uy - vy * ux) * sg; let ln = Math.hypot(nx, ny, nz); if (ln < 1e-10) { /* pol: bruk snittet av naboraden */ const J = j > h / 2 ? j - 1 : j + 1; nx = ny = nz = 0; for (let k = 0; k < w - 1; k++) { const a2 = Q(k, J), b2 = Q(k + 1, J), c2 = Q(k, j), ex = b2[0] - a2[0], ey = b2[1] - a2[1], ez = b2[2] - a2[2], fx = c2[0] - a2[0], fy = c2[1] - a2[1], fz = c2[2] - a2[2], sj = J < j ? sg : -sg; nx += (fy * ez - fz * ey) * sj; ny += (fz * ex - fx * ez) * sj; nz += (fx * ey - fy * ex) * sj; } ln = Math.hypot(nx, ny, nz); if (ln < 1e-12) { ny = 1; ln = 1; } } const q = 1 / ln; nx *= q; ny *= q; nz *= q; const m = o.uvm ? o.uvm(i, j) : [i * 0.05, j * 0.05] as [number, number]; this.put(p[0], p[1], p[2], nx, ny, nz, m[0] / P[0] + u0, m[1] / P[1] + v0, o.edge?.(i, j) ?? 0, o.wear ? Math.round(o.wear(i, j) * 255) : undefined); }
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = f + j * w + i, b = a + 1, c = a + w, d = c + 1; if (sg > 0) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); } }
    return this;
  }
  /** Støpt form: superellipse med halvakser hw og hd, dratt opp langs en profil av [skala, y, z-forskyvning]. Samme rad to ganger gir skarp kant. */
  oval(prof: [number, number, number?][], hw: number, hd: number, n: number, seg: number, l: Look, o: { from?: number; to?: number; edge?: (j: number) => number } = {}): this {
    const a0 = o.from ?? 0, a1 = o.to ?? Math.PI * 2, full = o.from === undefined, per = Math.PI * (hw + hd), rows = prof.map(([s, y, dz = 0]) => { const r: V3[] = []; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), q = Math.sin(a); r.push([Math.sign(c) * Math.abs(c) ** n * hw * s, y, Math.sign(q) * Math.abs(q) ** n * hd * s + dz]); } return r; });
    let acc = 0; const vs = prof.map((p, j) => { if (j) acc += Math.hypot((p[0] - prof[j - 1]![0]) * (hw + hd) / 2, p[1] - prof[j - 1]![1]); return acc; }); return this.sheet(rows, l, { ring: full, uvm: (i, j) => [i / seg * per * (a1 - a0) / 6.283, vs[j]!], edge: o.edge ? (_i, j) => o.edge!(j) : undefined });
  }
  /** Ferdig geometri fra verktøykassa, i samme form som Build.add, men i båtmaterialet. */
  add(g: THREE.BufferGeometry, k: OldKey, color: Col, t: Place = {}, o: AddOpts & { look?: Partial<Look> } = {}): this { return this.geo(g, { ...OLD[k], c: color, ...o.look }, t, o); }
  geo(g: THREE.BufferGeometry, l: Look, t: Place = {}, o: AddOpts = {}): this {
    const m = placeMatrix(t, _m).clone(), had = this.M, full = had ? m.clone().premultiply(had) : m; if (!g.getAttribute('normal')) g.computeVertexNormals(); const P = g.getAttribute('position'), N = g.getAttribute('normal'), n = P.count, ix = g.index, cnt = ix ? ix.count : n; this.set(l); const base = [this.look.r, this.look.g, this.look.b] as const; this.grow(n, cnt); this.M = full; this.prep();
    const Q = PER[l.k], u0 = this.rng.next(), v0 = this.rng.next(), us = 1 / (o.uvScale ?? 1), nat = o.box ? null : natural(g), isBox = g.type === 'RoundedBoxGeometry', gr = o.grain ?? longest(g), f = this.n, col = new THREE.Color(), nm = new THREE.Matrix3().getNormalMatrix(m), pv = v3(), nv = v3();
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let u: number, v: number;
      if (nat) [u, v] = nat(i); else if (gr === 'z') { u = z; v = ay >= ax ? x : y; if (az > ax && az > ay) { u = y; v = x; } } else if (gr === 'x') { u = x; v = ay >= az ? z : y; if (ax > ay && ax > az) { u = y; v = z; } } else { u = y; v = ax >= az ? z : x; if (ay > ax && ay > az) { u = x; v = z; } }
      if (o.paint) { pv.set(x, y, z).applyMatrix4(m); nv.set(nx, ny, nz).applyMatrix3(nm).normalize(); col.setRGB(base[0] / 255, base[1] / 255, base[2] / 255, THREE.SRGBColorSpace); o.paint(pv.x, pv.y, pv.z, col, nv.x, nv.y, nv.z); const h = col.getHex(THREE.SRGBColorSpace); this.look.r = h >> 16 & 255; this.look.g = h >> 8 & 255; this.look.b = h & 255; }
      const e = o.edge ?? (isBox ? Math.min(1, (1 - Math.max(ax, ay, az)) * 3.4) * (l.edge ?? 1) : 0); this.put(x, y, z, nx, ny, nz, u * us / Q[0] + u0, v * us / Q[1] + v0, e);
    }
    const neg = full.determinant() < 0; for (let i = 0; i < cnt; i += 3) { const a = f + (ix ? ix.getX(i) : i), b = f + (ix ? ix.getX(i + 1) : i + 1), c = f + (ix ? ix.getX(i + 2) : i + 2); if (neg) this.tri(a, c, b); else this.tri(a, b, c); }
    this.M = had; return this;
  }
  /** Slått tau langs punkter. */
  rope(pts: V3[], r: number, c: Col, o: { seg?: number; rs?: number; closed?: boolean; k?: Kind; wear?: number; gloss?: number } = {}): this {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), o.closed ?? false), L = cv.getLength(), k = o.k ?? 'tau', g = new THREE.TubeGeometry(cv, o.seg ?? Math.max(4, Math.ceil(L / Math.max(0.02, r * 2.2))), r, o.rs ?? 7, o.closed ?? false), uv = g.getAttribute('uv') as THREE.BufferAttribute, lay = k === 'tau' ? 1 / (r * 6.5 * 4) : 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L * lay, uv.getY(i) * (k === 'tau' ? 1 : r * 6.28));
    return this.geo(g, { k, c, wear: o.wear ?? 0.3, gloss: o.gloss ?? 0.5, jit: 0.05 }, {}, {});
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nn.slice(0, this.n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, this.n * 2), 2)); g.setAttribute('aC', new THREE.BufferAttribute(this.c.slice(0, this.n * 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(this.m.slice(0, this.n * 4), 4)); g.setIndex(new THREE.BufferAttribute(this.ix.slice(0, this.ni), 1)); return g;
  }
}
type OldKey = 'matte' | 'gloss' | 'metal' | 'wood' | 'paint' | 'rust' | 'rubber' | 'thin' | 'glow';
const OLD: Record<OldKey, Omit<Look, 'c'>> = { matte: { k: 'matt' }, gloss: { k: 'plast' }, metal: { k: 'metall', wear: 0.12 }, wood: { k: 'tre' }, paint: { k: 'maling', wear: 0.28 }, rust: { k: 'jern', wear: 0.45 }, rubber: { k: 'gummi' }, thin: { k: 'plast' }, glow: { k: 'glo', gloss: 0.35 } };
const longest = (g: THREE.BufferGeometry): 'x' | 'y' | 'z' => { g.computeBoundingBox(); const s = g.boundingBox!.getSize(_v); return s.x > s.y && s.x > s.z ? 'x' : s.y > s.z ? 'y' : 'z'; };
/** Bruk formens egne UV-er i meter der de finnes, så mønsteret følger røret og ikke verdensaksene. */
function natural(g: THREE.BufferGeometry): ((i: number) => [number, number]) | null {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined, p = (g as unknown as { parameters?: Record<string, number> }).parameters; if (!uv) return null;
  if (g.type === 'TubeGeometry') { const q = p as unknown as { path: THREE.Curve<THREE.Vector3>; radius: number }, mx = uv.getX(uv.count - 1); if (Math.abs(mx - 1) > 1e-6) return (i) => [uv.getX(i), uv.getY(i)]; const L = q.path.getLength(); return (i) => [uv.getX(i) * L, uv.getY(i) * q.radius * 6.283]; }
  if (g.type === 'CylinderGeometry') { const r = Math.max(p!.radiusTop!, p!.radiusBottom!), N = g.getAttribute('normal'), P = g.getAttribute('position'); return (i) => Math.abs(N.getY(i)) > 0.97 ? [P.getX(i), P.getZ(i)] : [uv.getY(i) * p!.height!, uv.getX(i) * r * 6.283]; }
  if (g.type === 'ConeGeometry') return (i) => [uv.getY(i) * p!.height!, uv.getX(i) * p!.radius! * 6.283];
  if (g.type === 'TorusGeometry') return (i) => [uv.getX(i) * p!.radius! * p!.arc!, uv.getY(i) * p!.tube! * 6.283];
  if (g.type === 'SphereGeometry') return (i) => [uv.getX(i) * p!.radius! * 6.283, uv.getY(i) * p!.radius! * 3.14];
  if (g.type === 'LatheGeometry') { const pt = (p as unknown as { points: THREE.Vector2[] }).points, n = pt.length; let R = 0, l = 0; const arc = pt.map((q, i) => { R = Math.max(R, q.x); if (i) l += q.distanceTo(pt[i - 1]!); return l; }); return (i) => [arc[i % n]!, uv.getX(i) * R * 6.283]; }
  if (g.type === 'CapsuleGeometry') { g.computeBoundingBox(); const s = g.boundingBox!.getSize(v3()); return (i) => [uv.getY(i) * s.y, uv.getX(i) * s.x * 3.14]; }
  return null;
}

/** Bygges én gang per nøkkel. Alle mesher får båtens eget materiale. */
export const forge = (key: string, u: BoatMats, f: (y: Yard) => void, seed = 7): THREE.Mesh => part(once('smie:' + key, () => { const y = new Yard(seed); f(y); return y.build(); }), u);
export interface BoatMats { u: BoatU; m: THREE.MeshStandardMaterial; d: THREE.MeshStandardMaterial }
export const boatMats = (u: BoatU): BoatMats => ({ u, m: boatMat(u), d: boatMat(u, { merke: true }) });
export const part = (g: THREE.BufferGeometry, u: BoatMats, shadow = true): THREE.Mesh => { const m = inked(new THREE.Mesh(g, u.m)); m.castShadow = shadow; m.receiveShadow = true; return m; };

/* ------------------------------------------------------------ hvor lyset slipper til */
/**
 * Båten tegnes inn i et rutenett, og fra hver rute spørres det i 14 retninger hvor åpent det er. Ett feiesøk per retning, så det tar noen millisekunder.
 * Resultatet er snittet (alfa) og tyngdepunktet (rgb) av åpningen, og shaderen får dermed skygge i kroker for alle normaler, per piksel.
 */
export function lightVolume(geos: THREE.BufferGeometry[], lo: V3, hi: V3, h: number, reach: number) {
  const X = Math.ceil((hi[0] - lo[0]) / h) + 2, Y = Math.ceil((hi[1] - lo[1]) / h) + 2, Z = Math.ceil((hi[2] - lo[2]) / h) + 2, n = X * Y * Z, occ = new Float32Array(n), ox = lo[0] - h, oy = lo[1] - h, oz = lo[2] - h, ih = 1 / h, cell = h * h;
  for (const g of geos) {
    const p = g.getAttribute('position').array, ix = g.index!.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i]! * 3, b = ix[i + 1]! * 3, c = ix[i + 2]! * 3, ax = p[a]!, ay = p[a + 1]!, az = p[a + 2]!, ux = p[b]! - ax, uy = p[b + 1]! - ay, uz = p[b + 2]! - az, vx = p[c]! - ax, vy = p[c + 1]! - ay, vz = p[c + 2]! - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, area = Math.sqrt(nx * nx + ny * ny + nz * nz) * 0.5; if (area < 1e-9) continue; const e = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz), m = Math.min(60, Math.max(1, Math.ceil(Math.sqrt(e) * ih * 1.3))), w = area / (m * m) / cell * 0.62;
      for (let s = 0; s < m; s++) for (let t = 0; t < m; t++) { let q = (s + 0.5) / m, r = (t + 0.5) / m; if (q + r > 1) { q = 1 - q; r = 1 - r; } const x = (ax + ux * q + vx * r - ox) * ih | 0, y = (ay + uy * q + vy * r - oy) * ih | 0, z = (az + uz * q + vz * r - oz) * ih | 0; if (x > 0 && y > 0 && z > 0 && x < X - 1 && y < Y - 1 && z < Z - 1) { const k = x + X * (y + Y * z); occ[k] = occ[k]! + w; } }
    }
  }
  for (let i = 0; i < n; i++) if (occ[i]! > 0) occ[i] = Math.min(1, occ[i]!);
  const S = new Float32Array(n * 4), T = new Float32Array(n), D: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) D.push([a, b, c]);
  for (const [dx, dy, dz] of D) {
    const l = Math.hypot(dx, dy, dz), k = 1 - Math.exp(-l * h / reach), off = dx + X * (dy + Y * dz), qx = dx / l, qy = dy / l, qz = dz / l; T.fill(1);
    const y0 = dy > 0 ? Y - 2 : 1, y1 = dy > 0 ? 0 : Y - 1, ys = dy > 0 ? -1 : 1, z0 = dz > 0 ? Z - 2 : 1, z1 = dz > 0 ? 0 : Z - 1, zs = dz > 0 ? -1 : 1, x0 = dx > 0 ? X - 2 : 1, x1 = dx > 0 ? 0 : X - 1, xs = dx > 0 ? -1 : 1;
    for (let z = z0; z !== z1; z += zs) for (let y = y0; y !== y1; y += ys) { const r = X * (y + Y * z); for (let x = x0; x !== x1; x += xs) { const i = x + r, j = i + off, t = (1 - occ[j]!) * (T[j]! + (1 - T[j]!) * k); T[i] = t; const o = i * 4; S[o] = S[o]! + t * qx; S[o + 1] = S[o + 1]! + t * qy; S[o + 2] = S[o + 2]! + t * qz; S[o + 3] = S[o + 3]! + t; } }
  }
  const out = new Uint8Array(n * 4), f = 255 / D.length; for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const o = (x + X * (y + Y * z)) * 4, edge = x === 0 || y === 0 || z === 0 || x === X - 1 || y === Y - 1 || z === Z - 1; if (edge) { out[o] = out[o + 1] = out[o + 2] = 127; out[o + 3] = 255; continue; } out[o] = S[o]! * f + 127; out[o + 1] = S[o + 1]! * f + 127; out[o + 2] = S[o + 2]! * f + 127; out[o + 3] = Math.min(255, S[o + 3]! * f); }
  const t = new THREE.Data3DTexture(out, X, Y, Z); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { tex: t, lo: v3(ox, oy, oz), size: v3(X * h, Y * h, Z * h) };
}

/* ------------------------------------------------------------ malte bokstaver */
interface SignO { bg?: string; fg?: string; wob?: number; font?: string; align?: 'left' | 'center'; border?: string }
/** All skrift på en båt deler ett ark og ett tegnekall. */
export class Signs {
  private c: HTMLCanvasElement; private g: CanvasRenderingContext2D; private x = 4; private y = 4; private row = 0; private rng = new Rng(19); readonly tex: THREE.CanvasTexture;
  constructor(private W = 1024, private H = 1024) { this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.g = this.c.getContext('2d')!; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 8; this.tex.premultiplyAlpha = true; }
  /** Tegner teksten og gir tilbake ruta den ligger i: u0, v0, u1, v1. w og h i meter, px er punkter per meter. */
  text(lines: string[], w: number, h: number, st: SignO = {}, px = 420): [number, number, number, number] {
    const W = Math.round(w * px), H = Math.round(h * px), g = this.g, r = this.rng; if (this.x + W + 4 > this.W) { this.x = 4; this.y += this.row + 6; this.row = 0; } const X = this.x, Y = this.y; this.x += W + 6; this.row = Math.max(this.row, H);
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.translate(X, Y); if (st.bg) { g.fillStyle = st.bg; g.fillRect(0, 0, W, H); } else { g.fillStyle = st.fg ?? '#222'; g.globalAlpha = 0.01; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } if (st.border) { g.strokeStyle = st.border; g.lineWidth = H * 0.05; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
    const lh = H * 0.86 / lines.length; g.fillStyle = g.strokeStyle = st.fg ?? '#222'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    lines.forEach((l, i) => {
      const F = st.font ?? '900 {}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif', set = (s: number) => (g.font = F.replace('{}', s.toFixed(1))); let fs = lh * 0.9; set(fs); const tw = g.measureText(l).width; if (tw > W * 0.93) { fs *= W * 0.93 / tw; set(fs); }
      const wo = st.wob ?? 0.3, full = g.measureText(l).width; let x = st.align === 'left' ? W * 0.04 : (W - full) / 2; for (const ch of l) { const cw = g.measureText(ch).width; g.save(); g.translate(x + cw / 2, H * 0.07 + lh * (i + 0.53) + r.range(-1, 1) * wo * fs * 0.10); g.rotate(r.range(-1, 1) * wo * 0.13); const s = 1 + r.range(-1, 1) * wo * 0.09; g.scale(s, s); g.textAlign = 'center'; g.fillText(ch, 0, 0); if (wo > 0.1) { g.lineWidth = fs * 0.03; g.stroke; g.strokeText(ch, r.range(-1, 1) * fs * 0.012, r.range(-1, 1) * fs * 0.012); } g.restore(); x += cw; }
    });
    // Penselstrøk som tok slutt, og hjørner som har flasset
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < W * H / 900; i++) { g.globalAlpha = r.range(0.15, 0.8); const q = r.range(0.4, H * 0.022); g.beginPath(); g.ellipse(r.next() * W, r.next() * H, q * r.range(1, 5), q * 0.6, r.range(-0.2, 0.2), 0, 7); g.fill(); } g.restore();
    return [X / this.W, 1 - (Y + H) / this.H, (X + W) / this.W, 1 - Y / this.H];
  }
  /** Fri tegning, i punkter. */
  draw(w: number, h: number, f: (g: CanvasRenderingContext2D, W: number, H: number) => void, px = 420): [number, number, number, number] { const W = Math.round(w * px), H = Math.round(h * px), g = this.g; if (this.x + W + 4 > this.W) { this.x = 4; this.y += this.row + 6; this.row = 0; } const X = this.x, Y = this.y; this.x += W + 6; this.row = Math.max(this.row, H); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.translate(X, Y); f(g, W, H); g.restore(); return [X / this.W, 1 - (Y + H) / this.H, (X + W) / this.W, 1 - Y / this.H]; }
}
/** Samler merkelapper til én geometri. */
export class Decals {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private c: number[] = []; private m: number[] = []; private ix: number[] = [];
  /** f(s, t) gir punktet på flaten, s og t i 0..1, t = 1 er øverst. */
  patch(r: [number, number, number, number], f: (s: number, t: number) => V3, o: { nx?: number; ny?: number; wear?: number; gloss?: number; ute?: boolean; flip?: boolean } = {}) {
    const X = o.nx ?? 1, Y = o.ny ?? 1, b = this.pos.length / 3, w = Math.round((o.wear ?? 0.2) * 255), a = v3(), c = v3(), d = v3();
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { const s = i / X, t = j / Y, p = f(s, t), e = 0.01, pu = f(s + (s < 0.5 ? e : -e), t), pv = f(s, t + (t < 0.5 ? e : -e)); a.set(...p); c.set(...pu).sub(a).multiplyScalar(s < 0.5 ? 1 : -1); d.set(...pv).sub(a).multiplyScalar(t < 0.5 ? 1 : -1); c.cross(d).normalize(); this.pos.push(...p); this.nor.push(c.x, c.y, c.z); this.uv.push(r[0] + (r[2] - r[0]) * s, r[1] + (r[3] - r[1]) * t); this.c.push(255, 255, 255, Math.round((o.gloss ?? 0.5) * 255)); this.m.push(KI.merke, w, 0, o.ute ? 1 : 0); }
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = b + j * (X + 1) + i, e = q + X + 1; this.ix.push(q, q + 1, e, q + 1, e + 1, e); } return this;
  }
  /** Flat lapp med midten i p, dreid som et vanlig plan. */
  flat(r: [number, number, number, number], w: number, h: number, t: Place, o: Parameters<Decals['patch']>[2] = {}) { const m = placeMatrix(t).clone(); return this.patch(r, (s, q) => { _v.set((s - 0.5) * w, (q - 0.5) * h, 0).applyMatrix4(m); return [_v.x, _v.y, _v.z]; }, o); }
  build(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(this.m), 4)); g.setIndex(this.ix); return g; }
}
export const decalMesh = (g: THREE.BufferGeometry, u: BoatMats): THREE.Mesh => { const m = inked(new THREE.Mesh(g, u.d)); m.receiveShadow = true; m.renderOrder = 0.5; return m; };

// Felles for båtene: skroget (følger halfWidth() i sim/boats.ts), lokket, slagvannet, hullene, fisken i kassa og oppgraderingene.
import * as THREE from 'three';
import { halfWidth, type BoatDef } from '../../sim/boats';
import type { UpgradeId } from '../../sim/content';
import type { BoatSnap } from '../../sim/types';
import { Build, Puffs, bake, box, cap, clamp, cone, cyl, damp, extrude, grid, halo, lathe, lump, mat, meshes, mix, once, put, sign, sph, sstep, tor, tube, warp, TAU, type Col, type MatKey, type V3 } from './kit';
import { addGullEyes, duck } from './hats';

export interface HullCfg { sheer: number; sheerPow: number; stern: number; boxy: number; rake: number; th: number }
const US: Partial<Record<MatKey, number>> = { wood: 0.6, paint: 1.1, gloss: 0.8 };
interface OP { x: number; z: number; nx: number; nz: number }
/** Skrogflaten. i går fra styrbord hekk rundt baugen til babord hekk, y er høyden. */
export class Hull {
  readonly out: OP[] = []; readonly n: number; readonly arc: number[] = [0];
  constructor(readonly def: BoatDef, readonly cfg: HullCfg, half = 30) {
    const L = def.length / 2; this.n = half * 2;
    for (let i = 0; i <= half * 2; i++) { const s = i <= half ? 1 : -1, a = i <= half ? i / half : 2 - i / half, z = L * Math.cos(Math.PI * a); this.out.push({ x: s * halfWidth(def, z), z, nx: 0, nz: 0 }); }
    this.out.forEach((p, i) => { if (i === 0 || i === this.n) { p.nx = Math.sign(p.x); p.nz = 1; return; } const a = this.out[i - 1]!, b = this.out[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); p.nx = -dz / l; p.nz = dx / l; });
    for (let i = 1; i <= this.n; i++) this.arc.push(this.arc[i - 1]! + Math.hypot(this.out[i]!.x - this.out[i - 1]!.x, this.out[i]!.z - this.out[i - 1]!.z));
  }
  u(z: number) { return clamp(-z / (this.def.length / 2), -1, 1); }
  top(z: number) { const u = this.u(z); return this.def.gunwaleY + (u > 0 ? this.cfg.sheer * u ** this.cfg.sheerPow : this.cfg.stern * u * u); }
  keel(z: number) { const u = this.u(z); return this.def.bottomY + (u > 0 ? (this.def.gunwaleY - this.def.bottomY) * 0.42 * u ** 5 : 0); }
  /** Punkt på skroget for flyttall i. off er utover (0 = innside). */
  at(fi: number, y: number, off: number, v = new THREE.Vector3()): THREE.Vector3 {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor(fi))), k = fi - i, a = this.out[i]!, b = this.out[i + 1]!, x = mix(a.x + a.nx * off, b.x + b.nx * off, k), z = mix(a.z + a.nz * off, b.z + b.nz * off, k), f = clamp((this.top(z) - y) / (this.top(z) - this.keel(z)), 0, 1), u = Math.max(0, this.u(z));
    return v.set(x * Math.sqrt(Math.max(0, 1 - f ** this.cfg.boxy)), y, z * (1 - this.cfg.rake * f * f * u * u));
  }
  /** Indeks for en gitt z på styrbord (1) eller babord (-1) side. */
  idx(z: number, side: number) { const a = Math.acos(clamp(z / (this.def.length / 2), -1, 1)) / Math.PI * (this.n / 2); return side > 0 ? a : this.n - a; }
  /** Fremste z der skroget er minst ax bredt ved høyden y. */
  front(y: number, ax: number) {
    const v = new THREE.Vector3(), m = this.n / 2; let px = 0, pz = this.at(m, y, 0, v).z;
    for (let i = m - 0.25; i >= 0; i -= 0.25) { this.at(i, y, 0, v); if (v.x >= ax) return mix(pz, v.z, (ax - px) / Math.max(1e-5, v.x - px)); px = v.x; pz = v.z; } return 0;
  }
  /** Bord mellom to høydeandeler, regnet fra ripa (0) til kjølen (1). */
  strake(b: Build, f0: number, f1: number, off0: number, off1: number, k: MatKey, c: Col, inside = false, sub = 3) {
    const rows: V3[][] = [], v = new THREE.Vector3(), z = (i: number) => this.out[i]!.z;
    for (let j = 0; j <= sub; j++) { const f = mix(f0, f1, j / sub), row: V3[] = []; for (let i = 0; i <= this.n; i++) { const y = mix(this.top(z(i)), this.keel(z(i)), f); this.at(i, y, mix(off0, off1, j / sub), v); row.push([v.x, v.y, v.z]); } rows.push(row); }
    b.add(grid(rows, inside, (i, j) => [mix(f0, f1, j / sub) * (this.def.gunwaleY - this.def.bottomY) / US[k]! * 1.2 + f0 * 3.7, this.arc[i]! / US[k]!]), k, c, {}, { uv: true, ao: inside ? 0.35 : 0.12 });
    // akterspeilet
    const L = this.def.length / 2, tr: V3[][] = []; for (let j = 0; j <= sub; j++) { const f = mix(f0, f1, j / sub), y = mix(this.top(L), this.keel(L), f), o = mix(off0, off1, j / sub), w = this.at(0, y, o, v).x, row: V3[] = []; for (let i = 0; i <= 6; i++) row.push([w * (i / 3 - 1), y, L + o]); tr.push(row); }
    b.add(grid(tr, inside), k, c, {}, { grain: 'x', ao: inside ? 0.35 : 0.12 });
  }
  /** Kjøl og stevn i ett, tegnet langs undersiden så det aldri blir luft imellom. */
  spine(b: Build, k: MatKey, c: Col, w: number, depth: number, z1: number, yTop = 0.12) {
    const L = this.def.length / 2, p: [number, number, number][] = []; for (let i = 0; i <= 10; i++) { const f = mix(yTop, 1, i / 10); p.push([mix(this.top(-L), this.keel(-L), f), -L * (1 - this.cfg.rake * f * f), this.cfg.th * (1 - f ** 5)]); } for (let i = 1; i <= 26; i++) { const z = mix(-L, z1, (i / 26) ** 1.4), u = Math.max(0, this.u(z)); p.push([this.keel(z), z * (1 - this.cfg.rake * u * u), 0]); }
    const i0: V3[] = [], o0: V3[] = []; p.forEach(([y, z, off], i) => { const a = p[Math.max(0, i - 1)]!, e = p[Math.min(p.length - 1, i + 1)]!; let ny = -(e[1] - a[1]), nz = e[0] - a[0]; const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; i0.push([0, y - ny * 0.05, z - nz * 0.05]); o0.push([0, y + ny * (off + depth), z + nz * (off + depth)]); });
    const at = (r: V3[], x: number): V3[] => r.map((q) => [x, q[1], q[2]]), face = (r: V3[][], ok: (n: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => boolean) => { let g = grid(r, false); if (!ok(g.getAttribute('normal'))) g = grid(r, true); b.add(g, k, c, {}, { grain: 'z' }); };
    face([at(i0, w / 2), at(o0, w / 2)], (n) => n.getX(5) > 0); face([at(i0, -w / 2), at(o0, -w / 2)], (n) => n.getX(5) < 0); face([at(o0, -w / 2), at(o0, w / 2)], (n) => n.getY(p.length - 2) < 0); b.add(box(w, depth + 0.05, 0.03, 0), k, c, { p: [0, p[p.length - 1]![0] - (depth - 0.05) / 2, z1] });
  }
  /** List rundt hele båten. sec: tverrsnitt (utover, opp) rundt høyden y(z). */
  rail(b: Build, sec: [number, number][], k: MatKey, c: Col, yOf: (z: number) => number = (z) => this.top(z)) {
    const v = new THREE.Vector3(), rows: V3[][] = []; const pts = [...sec, sec[0]!];
    const idx: number[] = []; for (let i = 0; i <= this.n; i++) idx.push(i);
    for (const [o, dy] of pts) { const row: V3[] = []; for (const i of idx) { const z = this.out[i]!.z; this.at(i, yOf(z), o, v); row.push([v.x, yOf(z) + dy, v.z]); } const a = row[0]!; row.push([0, a[1], a[2]], [...a]); rows.push(row); }
    const m = rows[0]!.length; b.add(grid(rows, false, (i, j) => [j * 0.07 / US[k]!, (i <= this.n ? this.arc[i]! : this.arc[this.n]! + (i - this.n) * this.def.beam * 0.5) / US[k]!]), k, c, {}, { uv: true }); void m;
  }
  /** Flat vifte innenfor skroget ved høyde y, eventuelt bare forover fra zMax. */
  plate(y: number, off: number, zMax = Infinity, zc = 0): THREE.BufferGeometry {
    const v = new THREE.Vector3(), pos: number[] = [0, y, zc], ix: number[] = []; let m = 0; const add = (x: number, z: number) => { pos.push(x, y, z); m++; };
    if (zMax < this.def.length / 2) { const w = this.at(this.idx(zMax, 1), y, off, v).x; add(w, zMax); for (let i = 0; i <= this.n; i++) if (this.out[i]!.z < zMax) { this.at(i, y, off, v); add(v.x, v.z); } add(-w, zMax); }
    else for (let i = 0; i <= this.n; i++) { this.at(i, y, off, v); add(v.x, v.z); }
    for (let i = 1; i <= m; i++) ix.push(0, i, i % m + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  /** Maling som følger skroget. Teksten tegnes av `sign`. */
  decal(s: THREE.Mesh, side: number, z0: number, z1: number, yb: (z: number) => number, h: number): THREE.Mesh {
    const v = new THREE.Vector3(), rows: V3[][] = [], n = 14; for (let j = 0; j <= 3; j++) { const row: V3[] = []; for (let i = 0; i <= n; i++) { const z = mix(z0, z1, i / n); this.at(this.idx(z, side), yb(z) + h * (1 - j / 3), this.cfg.th + 0.03, v); row.push([v.x, v.y, v.z]); } rows.push(row); }
    s.geometry = grid(rows, false, (i, j) => [i / n, 1 - j / 3]); return s;
  }
}

const lidMat = () => once('lokk', () => { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }); return m; });

/* ------------------------------------------------------------ slagvann */
const bilgeT = { value: 0 };
/** Skittent slagvann: krusninger og skum regnes per piksel, resten er en vanlig flate. aF = (meter til skroget, dybde over dørken). */
const bilgeMat = () => once('slagvann', () => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, transparent: true, opacity: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = bilgeT;
    s.vertexShader = 'attribute vec2 aF; varying vec2 vF; varying vec3 vL, vTx, vTz;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aF; vL = position; vTx = normalMatrix * vec3(1.,0.,0.); vTz = normalMatrix * vec3(0.,0.,1.);');
    s.fragmentShader = `uniform float uT; varying vec2 vF; varying vec3 vL, vTx, vTz;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(bh(i), bh(i+vec2(1,0)), f.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), f.x), f.y); }
      float bw(vec2 p){ return bn(p*7. + vec2(uT*.9, -uT*.6)) * .6 + bn(p*15. - vec2(uT*1.3, uT*.8)) * .4; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vF.y < 0.) discard; vec2 q = vL.xz; float silt = bn(q*2.1 + vec2(uT*.07, 0.)) * .65 + bn(q*6. - uT*.05) * .35, wv = bw(q);
        vec3 wc = mix(vec3(.030,.105,.090), vec3(.115,.125,.060), smoothstep(.35,.75,silt)); wc *= 1. + smoothstep(.0,.35,vF.y) * -.25; wc += vec3(.10,.16,.13) * smoothstep(.62,.80,wv);
        float edge = min(vF.x, vF.y * 1.6), fw = .026 + .040 * bn(q*9. + uT*.35), foam = 1. - smoothstep(fw, fw + .010, edge);
        float ring = smoothstep(.012,.0,abs(edge - fw - .045 - .02*sin(uT*1.7 + q.x*4.))) * step(.45, bn(q*11. - uT*.3)); float suds = smoothstep(.76,.80, bn(q*5. + vec2(-uT*.12, uT*.09)) * .7 + bn(q*24.) * .3);
        float fo = clamp(foam + ring * .8 + suds * .7, 0., 1.); diffuseColor.rgb = mix(wc, vec3(.62,.66,.54), fo); diffuseColor.a = mix(mix(.62, .93, smoothstep(.0,.22,vF.y)), .97, fo);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { const float e = .025; float h0 = bw(vL.xz); normal = normalize(normal - (vTx * (bw(vL.xz + vec2(e,0.)) - h0) + vTz * (bw(vL.xz + vec2(0.,e)) - h0)) * .85 * (1. - fo)); }`);
  }; return m;
});
export class Bilge {
  readonly mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private aF: THREE.BufferAttribute; private fi: number[] = []; private ry: Float32Array; private sx = 0; private sz = 0; private vx = 0; private vz = 0; private lvl = 0; private can: THREE.Object3D; readonly group = new THREE.Group();
  private static R = 7; private q = new THREE.Quaternion(); private up = new THREE.Vector3(); private v = new THREE.Vector3(); private ph = 0; private amp = 0;
  constructor(private h: Hull) {
    const M = 46, R = Bilge.R, n = 1 + M * R; for (let i = 0; i < M; i++) this.fi.push(i / (M - 1) * h.n); this.ry = new Float32Array(M).fill(h.def.deckY);
    const g = new THREE.BufferGeometry(), ix: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.aF = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (let i = 0; i < M; i++) { const j = (i + 1) % M; ix.push(0, 1 + i, 1 + j); for (let r = 1; r < R; r++) { const a = 1 + (r - 1) * M + i, b = 1 + (r - 1) * M + j, c = 1 + r * M + i, d = 1 + r * M + j; ix.push(a, c, b, b, c, d); } }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('aF', this.aF); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, bilgeMat()); this.mesh.renderOrder = 1; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.can = bake('boks', (b) => { b.add(cyl(0.033, 0.033, 0.12, 14), 'metal', '#d8dfe2', { r: [0, 0, Math.PI / 2] }); b.add(cyl(0.0338, 0.0338, 0.085, 14), 'gloss', '#2a9d5a', { r: [0, 0, Math.PI / 2] }); }); this.group.add(this.mesh, this.can);
  }
  update(b: BoatSnap, dt: number, t: number) {
    const d = this.h.def, w = clamp(b.water, 0, 1); this.lvl = damp(this.lvl, w, 6, dt); const on = this.lvl > 0.006 && !b.capsized; this.group.visible = on; if (!on) return; bilgeT.value = t;
    // Verdens opp i båtrom gir helningen på en rolig vannflate. En løs fjær gjør at vannet kommer etter, skvulper forbi og tilbake.
    this.q.set(b.q[0], b.q[1], b.q[2], b.q[3]).invert(); this.up.set(0, 1, 0).applyQuaternion(this.q); const uy = Math.max(0.3, this.up.y), tx = clamp(-this.up.x / uy, -0.9, 0.9), tz = clamp(-this.up.z / uy, -0.5, 0.5), h = Math.min(dt, 0.05);
    this.vx += ((tx - this.sx) * 42 - this.vx * 1.7) * h; this.vz += ((tz - this.sz) * 26 - this.vz * 1.6) * h; this.sx = clamp(this.sx + this.vx * h, -1.1, 1.1); this.sz = clamp(this.sz + this.vz * h, -0.6, 0.6);
    this.amp = damp(this.amp, Math.min(0.09, (Math.abs(this.vx) * d.beam + Math.abs(this.vz) * d.length * 0.5) * 0.035), 3, dt); this.ph += h * 6.5;
    const y0 = d.deckY + 0.012 + (d.gunwaleY - d.deckY - 0.03) * Math.pow(this.lvl, 0.8), D = d.deckY, hi = d.gunwaleY - 0.012, M = this.fi.length, R = Bilge.R, k = 0.008, A = this.amp, kx = 7 / d.beam, kz = 6 / d.length, sA = Math.sin(this.ph) * A, cA = Math.cos(this.ph * 0.83) * A, P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, F = this.aF.array as Float32Array, sx = this.sx, sz = this.sz;
    const put3 = (n: number, x: number, z: number, edge: number) => {
      const a = x * 5 + t * 3.1, c = z * 3.7 - t * 2.3, y = y0 + sx * x + sz * z + k * Math.sin(a) * Math.sin(c) + sA * Math.cos(x * kx) + cA * Math.sin(z * kz + x), o = n * 3; P[o] = x; P[o + 1] = clamp(y, D - 0.03, hi); P[o + 2] = z; F[n * 2] = edge; F[n * 2 + 1] = y - D;
      const nx = -sx - k * 5 * Math.cos(a) * Math.sin(c) + sA * kx * Math.sin(x * kx) - cA * Math.cos(z * kz + x), nz = -sz - k * 3.7 * Math.sin(a) * Math.cos(c) - cA * kz * Math.cos(z * kz + x), l = 1 / Math.hypot(nx, 1, nz); N[o] = nx * l; N[o + 1] = l; N[o + 2] = nz * l; return P[o + 1]!;
    };
    put3(0, 0, 0, 1);
    for (let i = 0; i < M; i++) { const v = this.h.at(this.fi[i]!, Math.max(D, this.ry[i]!), 0.004, this.v), len = Math.hypot(v.x, v.z); for (let r = 0; r < R; r++) { const s = (r + 1) / R, y = put3(1 + r * M + i, v.x * s, v.z * s, len * (1 - s)); if (r === R - 1) this.ry[i] = y; } }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true; this.aF.needsUpdate = true;
    const cx = clamp(sx * -1.6 + Math.sin(t * 0.3) * 0.2, -0.45, 0.45) * d.beam * 0.5, cz = Math.sin(t * 0.21) * d.length * 0.1; this.can.position.set(cx, Math.max(D + 0.03, clamp(y0 + sx * cx + sz * cz, D, hi) + 0.012 + sA * Math.cos(cx * kx)), cz); this.can.rotation.set(0, t * 0.4, Math.sin(t * 2) * 0.12 + sx * 0.6);
  }
}

/* ------------------------------------------------------------ hull og gaffateip */
export class Damage {
  readonly group = new THREE.Group(); private s: { hole: THREE.Object3D; tape: THREE.Object3D; jet: THREE.Object3D; was: boolean; thr: number; y: number }[] = [];
  constructor(private h: Hull, sites: [z: number, side: number, y: number][]) {
    sites.forEach(([z, side, y], k) => {
      const g = new THREE.Group(), v = h.at(h.idx(z, side), y, h.cfg.th * 0.5), a = h.at(h.idx(z + 0.1, side), y, 0).sub(h.at(h.idx(z - 0.1, side), y, 0)); g.position.copy(v); g.rotation.y = Math.atan2(-a.z, a.x) + (side > 0 ? Math.PI : 0); const o = h.cfg.th * 0.5 + 0.016; // lokal +z peker ut
      const hole = bake('hull', (b) => { for (const s of [-1, 1]) { b.add(warp(cyl(0.085, 0.085, 0.004, 13), (q) => { const an = Math.atan2(q.z, q.x), r = 1 + 0.28 * Math.sin(an * 5 + s); q.x *= r; q.z *= r; }), 'matte', '#0d0b0c', { p: [0, 0, 0], r: [Math.PI / 2, 0, 0] }, { ao: 0 }); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + s * 0.3; b.add(cone(0.016, 0.08, 4), 'wood', i % 2 ? '#d8a468' : '#b98350', { p: [Math.cos(q) * 0.082, Math.sin(q) * 0.082, 0.012 * s], r: [s * 0.35, 0, q + Math.PI / 2 + (i % 3 - 1) * 0.5] }); } } });
      const hf = hole.clone(), hb = hole.clone(); hf.position.z = o; hb.position.z = -o; const H = new THREE.Group(); H.add(hf, hb);
      const tp = bake('teip', (b) => { for (const [r, l, x] of [[0.62, 0.3, 0], [-0.55, 0.28, 0.01], [0.05, 0.25, 0.03]] as const) { b.add(box(l, 0.062, 0.006, 0.002), 'metal', '#aab4ba', { p: [x, 0, 0], r: [0, 0, r] }, { paint: (px, py, _z, c) => { if (Math.sin((px * Math.cos(r) + py * Math.sin(r)) * 160) > 0.86) c.multiplyScalar(0.82); } }); } });
      const tf = tp.clone(), tb = tp.clone(); tf.position.z = o + 0.002; tb.position.z = -o - 0.002; tb.rotation.z = 0.7; const T = new THREE.Group(); T.add(tf, tb);
      const jet = new THREE.Mesh(once('straale', () => { const g2 = tube([[0, 0, 0], [0, 0.05, -0.13], [0, 0.03, -0.27], [0, -0.07, -0.4]], 0.032, 14, 8); return g2; }), once('straalem', () => new THREE.MeshStandardMaterial({ color: '#c9f2f4', roughness: 0.15, emissive: '#2d6b70', emissiveIntensity: 0.25 }))); jet.position.z = -o;
      g.add(H, T, jet); this.group.add(g); this.s.push({ hole: H, tape: T, jet, was: k % 3 === 0, thr: 1 - (k + 1) / (sites.length + 1), y });
    });
  }
  update(b: BoatSnap, t: number) {
    for (let i = 0; i < this.s.length; i++) { const s = this.s[i]!, open = b.hull < s.thr + 0.02; if (open) s.was = true; s.hole.visible = open; s.tape.visible = s.was && !open; const f = 0.7 + 0.3 * Math.sin(t * 17 + i * 2) * Math.sin(t * 7.3); s.jet.visible = open && !b.capsized; s.jet.scale.set(0.8 + f * 0.4, 0.6 + f * 0.5, 0.75 + f * 0.35); }
  }
}

/* ------------------------------------------------------------ fisk som stikker opp av kassa */
const TAILC = ['#6fa3b8', '#8a7a45', '#1f8a87', '#f0512d', '#5d6d84', '#7f8fa6', '#6fa3b8', '#f2a6b0'];
export class Catch {
  readonly group = new THREE.Group(); private im: THREE.InstancedMesh[] = []; private pop: Float32Array; private slots: { p: V3; r: V3; s: number; k: number; j: number }[] = []; private o = new THREE.Object3D(); private n = -1;
  constructor(max: number, place: (i: number) => { p: V3; r: V3; s: number }) {
    const tail = () => { const b = new Build(); b.add(warp(cyl(0.022, 0.062, 0.3, 14), (v) => { v.z *= 0.62; }, true), 'gloss', '#ffffff', { p: [0, 0.03, 0] }, { paint: (x, _y, _z, c) => { if (Math.abs(x) > 0.036) c.setRGB(1.25, 1.25, 1.2); } }); const f = extrude([[-0.018, 0], [-0.06, 0.09], [-0.1, 0.17], [-0.04, 0.135], [0, 0.1], [0.04, 0.135], [0.1, 0.17], [0.06, 0.09], [0.018, 0]], 0.012, 0.004, true); b.add(f, 'gloss', '#c9d2d4', { p: [0, 0.16, 0] }); return b.geo(); };
    const head = () => { const b = new Build(); b.add(warp(sph(0.075, 16, 12), (v) => { v.y *= 1.7; v.z *= 0.72; if (v.y > 0) v.x *= 1 - v.y * 3; }, true), 'gloss', '#ffffff', { p: [0, 0.06, 0] }); b.add(tor(0.024, 0.0095, 14, 6), 'gloss', '#ffe2d4', { p: [0, 0.183, 0], r: [Math.PI / 2, 0, 0] }); b.add(sph(0.022, 10, 8), 'gloss', '#3a0d14', { p: [0, 0.18, 0], s: [1, 0.4, 1] }); for (const s of [-1, 1]) { b.add(sph(0.031, 12, 10), 'gloss', '#fffef6', { p: [0.012, 0.125, s * 0.043] }, { ao: 0 }); b.add(sph(0.016, 10, 8), 'gloss', '#101014', { p: [0.016, 0.135, s * 0.066] }, { ao: 0 }); } return b.geo(); };
    const cnt = [0, 0]; for (let i = 0; i < max; i++) { const k = i % 3 === 1 ? 1 : 0; this.slots.push({ ...place(i), k, j: cnt[k]!++ }); }
    [tail, head].forEach((f, k) => { if (!cnt[k]) return; const m = new THREE.InstancedMesh(once('kassefisk' + k, f), mat('gloss'), cnt[k]!); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.im[k] = m; this.group.add(m); });
    const c = new THREE.Color(); this.slots.forEach((s, i) => this.im[s.k]!.setColorAt(s.j, c.set(TAILC[(i * 5 + 1) % TAILC.length]!))); this.pop = new Float32Array(max);
  }
  update(n: number, dt: number, t: number) {
    let busy = n !== this.n; this.n = n;
    for (let i = 0; i < this.slots.length; i++) { const w = i < n ? 1 : 0; if (Math.abs(this.pop[i]! - w) > 0.002) { this.pop[i] = damp(this.pop[i]!, w, 9, dt); busy = true; } }
    if (!busy && n === 0) { this.group.visible = false; return; } this.group.visible = true;
    // Bare de øverste sprellene, resten har gitt opp.
    for (let i = 0; i < this.slots.length; i++) { const s = this.slots[i]!, live = i > n - 4 && i < n, w = live ? Math.sin(t * 16 + i * 2) * 0.22 * sstep(0.1, 0.7, Math.sin(t * 1.4 + i * 1.9)) : 0, q = Math.max(0.0001, this.pop[i]!) * s.s; this.o.position.set(s.p[0], s.p[1] - (1 - this.pop[i]!) * 0.15, s.p[2]); this.o.rotation.set(s.r[0], s.r[1], s.r[2] + w); this.o.scale.set(q, q * (1 + Math.abs(w) * 0.4), q); this.o.updateMatrix(); this.im[s.k]!.setMatrixAt(s.j, this.o.matrix); }
    for (const m of this.im) if (m) m.instanceMatrix.needsUpdate = true;
  }
}

/* ------------------------------------------------------------ lys */
export class Lamp {
  readonly light: THREE.PointLight; private bulb: THREE.MeshBasicMaterial; private h: THREE.Sprite; private c = new THREE.Color();
  constructor(parent: THREE.Object3D, p: V3, private col: string, private power: number, dist: number, r = 0.045, private flick = 0.12, hs = 1.2, bulbPos: V3 = p) {
    this.light = new THREE.PointLight(col, 0, dist, 1); this.light.position.set(...p); this.bulb = new THREE.MeshBasicMaterial({ color: col }); const m = new THREE.Mesh(once('pære' + r, () => sph(r, 14, 10)), this.bulb); m.position.set(...bulbPos); this.h = halo(col, hs); this.h.position.set(...bulbPos); parent.add(this.light, m, this.h);
  }
  update(night: number, t: number) { const on = sstep(0.18, 0.55, night), f = 1 - this.flick * (0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 7.7)); this.light.intensity = this.power * on * f; this.bulb.color.copy(this.c.set(this.col)).multiplyScalar(0.55 + on * 1.1 * f); this.h.material.opacity = on * 0.42 * f; }
}

/* ------------------------------------------------------------ oppgraderinger langs ripa */
type Prop = { o: THREE.Object3D; tick?: (dt: number, t: number, n: number, b: BoatSnap) => void };
const clampOn = (b: Build) => { b.add(box(0.05, 0.09, 0.13, 0.012), 'metal', '#5c666d', { p: [0, -0.02, 0] }); };
const PROPS: Partial<Record<UpgradeId, () => Prop>> = {
  magnetkrok: () => { const o = bake('u:magnet', (b) => { b.add(tor(0.085, 0.032, 22, 10, Math.PI), 'gloss', '#e4392b', { p: [0, 0.16, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(cyl(0.032, 0.032, 0.05, 12), 'gloss', '#e4392b', { p: [0, 0.135, s * 0.085] }); b.add(cyl(0.033, 0.033, 0.045, 12), 'metal', '#e8eef0', { p: [0, 0.09, s * 0.085] }); b.add(box(0.012, 0.07, 0.04, 0.004), 'metal', '#a9b3b8', { p: [0.01, 0.055, s * 0.1], r: [0.5 * s, 0.3, 0.4] }); } b.add(box(0.05, 0.025, 0.24, 0.008), 'metal', '#a9b3b8', { p: [0, 0.055, 0] }); clampOn(b); }); return { o }; },
  energidrikk: () => { const o = bake('u:energi', (b) => { for (const [x, z, r] of [[0, -0.06, 0], [0, 0.035, 0], [0.01, 0.1, 1.45]] as const) b.at({ p: [x, r ? 0.05 : 0.1, z], r: [r, 0, 0] }, () => { b.add(cyl(0.034, 0.034, 0.14, 14), 'gloss', '#1a1c22'); b.add(cyl(0.0345, 0.0345, 0.055, 14), 'gloss', '#b8ff2a'); b.add(cyl(0.027, 0.033, 0.012, 14), 'metal', '#dfe5e8', { p: [0, 0.075, 0] }); }); b.add(box(0.1, 0.02, 0.27, 0.006), 'wood', '#a9784a', { p: [0, 0.02, 0.01] }); }); return { o, tick: (_d, t) => { o.rotation.z = Math.sin(t * 43) * 0.03; o.position.x = Math.sin(t * 61) * 0.003; } }; },
  blyhyre: () => ({ o: bake('u:bly', (b) => { b.add(tor(0.014, 0.005, 12, 6), 'metal', '#8b9298', { p: [0, 0.12, 0] }); b.add(lathe([[0, 0.11], [0.02, 0.1], [0.06, 0.0], [0.065, -0.05], [0, -0.055]], 16), 'metal', '#5a6068', { p: [0, 0.055, 0], s: 1.15 }); const s = sign(['10 KG'], 0.09, 0.035, { fg: '#e8edf0', worn: false }); s.updateMatrix(); }) }),
  torskboks: () => ({ o: bake('u:boks', (b) => { clampOn(b); b.at({ p: [0, 0.13, 0], r: [0, 0, -1.15] }, () => { b.add(cyl(0.085, 0.085, 0.2, 20, true), 'thin', '#e8c33a'); b.add(cyl(0.086, 0.086, 0.09, 20, true), 'thin', '#d8402c'); b.add(cyl(0.08, 0.08, 0.01, 20), 'metal', '#c9d2d6', { p: [0, -0.095, 0] }); for (const y of [-0.1, 0.1]) b.add(tor(0.086, 0.007, 22, 6), 'metal', '#dfe5e8', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); b.add(cyl(0.079, 0.079, 0.008, 20), 'metal', '#c9d2d6', { p: [-0.085, 0.135, 0], r: [0, 0, 1.0] }); }); b.add(cyl(0.018, 0.022, 0.09, 10), 'metal', '#5c666d', { p: [0, 0.05, 0] }); }) }),
  fagforening: () => { const f = new THREE.Group(), pole = bake('u:fag', (b) => { b.add(cyl(0.011, 0.013, 0.62, 8), 'wood', '#b98350', { p: [0, 0.31, 0] }); b.add(sph(0.02, 10, 8), 'gloss', '#ffc52e', { p: [0, 0.63, 0] }); clampOn(b); }), s = put(new THREE.Group(), [0, 0.49, 0.18], [0, Math.PI / 2, 0]); for (const q of [0, 1]) s.add(put(sign(['LØNN', 'NÅ!'], 0.34, 0.24, { bg: '#d3271f', fg: '#fff3d0', wobble: 0.6 }), [0, 0, q ? -0.004 : 0.004], [0, q * Math.PI, 0])); f.add(pole, s); return { o: f, tick: (_d, t) => { s.rotation.y = Math.PI / 2 + Math.sin(t * 3.3) * 0.16; s.position.x = Math.sin(t * 3.3) * 0.02; } }; },
  dobbelkrok: () => ({ o: bake('u:krok', (b) => { clampOn(b); b.add(cyl(0.012, 0.012, 0.18, 10), 'metal', '#d7dee2', { p: [0, 0.18, 0] }); b.add(tor(0.02, 0.007, 12, 6), 'metal', '#d7dee2', { p: [0, 0.285, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(tor(0.055, 0.012, 18, 8, Math.PI * 1.05), 'metal', '#d7dee2', { p: [0, 0.095, s * 0.055], r: [Math.PI, Math.PI / 2, 0] }); b.add(cone(0.02, 0.05, 8), 'metal', '#ffffff', { p: [0, 0.115, s * 0.112], r: [s * 0.1, 0, 0] }); } }) }),
  flaks: () => ({ o: bake('u:flaks', (b) => { b.add(lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.12], [0.02, 0.17], [0.018, 0.21], [0, 0.21]], 18), 'gloss', '#3fae5d', { p: [0, 0.01, 0] }); b.add(cyl(0.017, 0.019, 0.04, 10), 'matte', '#c99a62', { p: [0, 0.235, 0] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; b.add(sph(0.017, 10, 8), 'gloss', '#eaffd8', { p: [0.054, 0.075 + Math.sin(a) * 0.02, Math.cos(a) * 0.02], s: [0.3, 1, 1] }); } }) }),
  staltrad: () => ({ o: bake('u:stal', (b) => { b.add(cyl(0.06, 0.06, 0.09, 18), 'metal', '#b9c2c7', { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] }, { paint: (_x, _y, z, c) => { if (Math.sin(z * 700) > 0) c.multiplyScalar(0.7); } }); for (const s of [-1, 1]) b.add(cyl(0.082, 0.082, 0.014, 20), 'wood', '#b06f3a', { p: [0, 0.085, s * 0.055], r: [Math.PI / 2, 0, 0] }); b.add(tube([[0.055, 0.1, 0.02], [0.11, 0.05, 0.03], [0.13, -0.08, 0.02], [0.1, -0.14, 0.05], [0.14, -0.2, 0.03]], 0.0045, 18, 5), 'metal', '#dfe5e8'); }) }),
  turbosveiv: () => { const g = new THREE.Group(), base = bake('u:sveivb', (b) => { clampOn(b); b.add(cyl(0.06, 0.06, 0.07, 18), 'metal', '#8b46d8', { p: [0, 0.1, 0], r: [0, 0, Math.PI / 2] }); b.add(tube([[0, 0.15, -0.03], [0, 0.19, -0.1], [0, 0.15, -0.15]], 0.021, 12, 8), 'metal', '#dfe5e8'); for (let i = 0; i < 3; i++) b.add(cone(0.022, 0.07, 8), 'gloss', ['#ff7a1c', '#ffc52e', '#e4392b'][i]!, { p: [0, 0.13 + i * 0.012, -0.175 - i * 0.012], r: [-1.6, 0, 0], s: 1 - i * 0.2 }); }), arm = bake('u:sveiva', (b) => { b.add(box(0.014, 0.17, 0.02, 0.005), 'metal', '#dfe5e8', { p: [0.045, 0.06, 0] }); b.add(cap(0.017, 0.05, 10), 'gloss', '#ffc52e', { p: [0.08, 0.14, 0], r: [0, 0, Math.PI / 2] }); }); arm.position.y = 0.1; g.add(base, arm); return { o: g, tick: (dt) => { arm.rotation.x -= dt * 22; } }; },
  kjedelyn: () => { const g = new THREE.Group(), base = bake('u:lyn', (b) => { b.add(box(0.13, 0.12, 0.2, 0.014), 'gloss', '#22252c', { p: [0, 0.07, 0] }); b.add(box(0.134, 0.035, 0.204, 0.01), 'gloss', '#ffc52e', { p: [0, 0.055, 0] }); for (const s of [-1, 1]) { b.add(cyl(0.015, 0.018, 0.035, 10), 'metal', '#c9d2d6', { p: [0, 0.145, s * 0.06] }); b.add(tube([[0, 0.16, s * 0.06], [0.03, 0.24, s * 0.09], [0, 0.29, s * 0.05]], 0.009, 14, 6), 'gloss', s > 0 ? '#e4392b' : '#2a2d35'); b.add(cone(0.017, 0.05, 6), 'metal', '#d7dee2', { p: [0, 0.3, s * 0.04], r: [-s * 1.2, 0, 0] }); } }), geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(new Float32Array(9 * 3), 3); geo.setAttribute('position', pa); const l = new THREE.Line(geo, once('gnistlinje', () => new THREE.LineBasicMaterial({ color: '#c8f4ff' }))), h = halo('#7fdcff', 0.45); h.position.y = 0.3; h.renderOrder = 5; l.frustumCulled = false; g.add(base, l, h); return { o: g, tick: (_d, t, n) => { const on = Math.sin(t * 5.1) + Math.sin(t * 8.3) > 0.9 - n * 0.3; l.visible = on; h.material.opacity = on ? 0.5 + Math.random() * 0.5 : 0; if (on) { for (let i = 0; i < 9; i++) pa.setXYZ(i, (Math.random() - 0.5) * 0.04, 0.3 + (Math.random() - 0.5) * 0.06 + Math.sin(i / 8 * Math.PI) * 0.05, -0.04 + i / 8 * 0.08); pa.needsUpdate = true; } } }; },
  gullagn: () => { const g = new THREE.Group(), base = bake('u:agn', (b) => { b.add(lathe([[0, 0], [0.075, 0], [0.085, 0.03], [0.085, 0.15], [0.075, 0.17], [0.065, 0.165], [0.065, 0.13], [0, 0.13]], 20), 'gloss', '#ffc52e', { p: [0, 0.01, 0] }); for (const y of [0.05, 0.12]) b.add(tor(0.086, 0.006, 22, 6), 'matte', '#22252c', { p: [0, y + 0.01, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52; b.add(cone(0.017, 0.03, 3), 'matte', '#22252c', { p: [0.087, 0.095 + Math.sin(a) * 0.02, Math.cos(a) * 0.02], r: [a - Math.PI / 2, 0, 0], s: [0.25, 1, 1] }); } b.add(lump(sph(0.066, 14, 8), 0.012, 25), 'glow', '#8dff3a', { p: [0, 0.155, 0], s: [1, 0.35, 1] }, { ao: 0 }); for (let i = 0; i < 3; i++) b.add(tube([[Math.cos(i * 2.1) * 0.03, 0.15, Math.sin(i * 2.1) * 0.03], [Math.cos(i * 2.1) * 0.06, 0.21, Math.sin(i * 2.1) * 0.06], [Math.cos(i * 2.1 + 0.5) * 0.1, 0.19, Math.sin(i * 2.1 + 0.5) * 0.1]], 0.009, 10, 6), 'glow', '#c6ff6a', {}, { ao: 0 }); }), h = halo('#8dff3a', 0.6); h.position.y = 0.18; g.add(base, h); return { o: g, tick: (_d, t) => { h.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.6); } }; },
  maneskinn: () => { const g = new THREE.Group(), pole = bake('u:manest', (b) => { clampOn(b); b.add(tube([[0, 0, 0], [0, 0.42, 0], [0.03, 0.52, 0.02], [0.12, 0.53, 0.05]], 0.01, 20, 6), 'metal', '#5c666d'); }), m = new THREE.Mesh(once('mane', () => { const p: [number, number][] = []; for (let i = 0; i <= 14; i++) { const a = 1.0 + i / 14 * 4.28; p.push([Math.cos(a) * 0.1, Math.sin(a) * 0.1]); } for (let i = 0; i <= 12; i++) { const a = 5.1 - i / 12 * 3.92; p.push([0.04 + Math.cos(a) * 0.077, Math.sin(a) * 0.077]); } return extrude(p, 0.03, 0.008); }), once('manem', () => new THREE.MeshBasicMaterial({ color: '#ffeeb0' }))), h = halo('#ffe9a0', 0.65), piv = new THREE.Group(); m.position.y = -0.13; h.position.y = -0.13; piv.position.set(0.12, 0.53, 0.05); piv.add(m, h); h.material.opacity = 0.35; g.add(pole, piv); return { o: g, tick: (_d, t) => { piv.rotation.z = Math.sin(t * 1.9) * 0.25; m.rotation.y = Math.sin(t * 0.9) * 0.9; } }; },
};
/** Ting på ripa: ett fast sted per oppgradering, så man kjenner igjen båten sin. */
export class Upgrades {
  readonly group = new THREE.Group(); private live = new Map<UpgradeId, Prop>(); private slot = new Map<UpgradeId, [number, number]>(); private ring: THREE.Object3D[] = []; private duckG = new THREE.Group(); private pump: { g: THREE.Object3D; jet: THREE.Object3D } | null = null; private bob = 0;
  constructor(private h: Hull, zs: { s: number[]; p: number[] }, private pumpAt: { z: number; side: number }, private ringY: number, private ringR: number, private scale = 1) {
    const ids = Object.keys(PROPS) as UpgradeId[]; ids.forEach((id, i) => { const side = i % 2 ? -1 : 1, l = side > 0 ? zs.s : zs.p; this.slot.set(id, [side, l[Math.floor(i / 2) % l.length]!]); });
  }
  update(up: Partial<Record<UpgradeId, number>>, b: BoatSnap, dt: number, t: number) {
    for (const [id, [side, z]] of this.slot) {
      const n = up[id] ?? 0; let p = this.live.get(id); if (!p) { if (!n) continue; p = PROPS[id]!(); const w = new THREE.Group(), v = this.h.at(this.h.idx(z, side), this.h.top(z), this.h.cfg.th * 0.5); w.position.set(v.x, this.h.top(z) + 0.028, v.z); w.rotation.y = side > 0 ? 0 : Math.PI; w.scale.setScalar(this.scale); w.add(p.o); this.group.add(w); this.live.set(id, p); }
      p.o.visible = n > 0; if (n > 0) p.tick?.(dt, t, n, b);
    }
    const f = up.flytekork ?? 0; if (f > 0 && !this.ring.length) this.makeRing(); for (let i = 0; i < this.ring.length; i++) this.ring[i]!.visible = f > i; this.duckG.visible = f > 0;
    if (f > 0) { this.bob = damp(this.bob, b.throttle * (b.engine ? 1 : 0), 3, dt); this.duckG.rotation.set(-this.bob * 0.12 + Math.sin(t * 2.2) * 0.035, Math.sin(t * 0.8) * 0.05 + b.rudder * 0.2, Math.sin(t * 1.7) * 0.05); (this.duckG.userData.eyes as { update(dt: number, t: number): void }).update(dt, t); }
    const pu = up.lensepumpe ?? 0; if (pu > 0 && !this.pump) this.makePump(); if (this.pump) { this.pump.g.visible = pu > 0; const run = pu > 0 && b.water > 0.012; this.pump.jet.visible = run; if (run) { const q = 0.8 + 0.25 * Math.sin(t * 24); this.pump.jet.scale.set(q * (0.7 + pu * 0.3), 1, q * (0.7 + pu * 0.3)); } this.pump.g.position.y = run ? Math.sin(t * 40) * 0.004 : 0; }
  }
  private makeRing() {
    const h = this.h, R = this.ringR, mk = (off: number, y: number, r: number, c1: string, c2: string, n: number) => {
      const b = new Build(), rows: V3[][] = [], v = new THREE.Vector3(), rs = 14; const pts: V3[] = []; for (let i = 0; i <= h.n; i++) { h.at(i, h.def.gunwaleY, h.cfg.th + off, v); const p = h.out[i]!; pts.push([v.x, p.nx, v.z]); } const L = h.def.length / 2 + h.cfg.th + off; const w0 = pts[0]!; const loop: { x: number; z: number; nx: number; nz: number }[] = h.out.map((p, i) => ({ x: pts[i]![0], z: pts[i]![2], nx: i === 0 || i === h.n ? Math.sign(p.x) * 0.707 : p.nx, nz: i === 0 || i === h.n ? 0.707 : p.nz })); for (const x of [-0.5, 0, 0.5]) loop.push({ x: w0[0] * x, z: L, nx: 0, nz: 1 }); loop.push(loop[0]!);
      for (let j = 0; j <= rs; j++) { const a = j / rs * TAU, row: V3[] = []; for (const p of loop) row.push([p.x + p.nx * Math.cos(a) * r, y + Math.sin(a) * r, p.z + p.nz * Math.cos(a) * r]); rows.push(row); }
      const c = new THREE.Color(c2); b.add(grid(rows, true), 'gloss', c1, {}, { paint: (x, _y, z, q) => { if (Math.sin(Math.atan2(x / h.def.beam, z / h.def.length) * n) > 0.35) q.copy(c); } }); const o = meshes(b.geos()); this.group.add(o); this.ring.push(o);
    };
    mk(R * 0.9, this.ringY, R, '#ffd21f', '#ffbf00', 14); mk(R * 0.8, this.ringY + R * 1.35, R * 0.72, '#fffaf0', '#ef3a3a', 16);
    // Andehodet foran baugen. Overgikk alle forventninger.
    const k = R / 0.2, d = bake('andehode', (b) => {
      b.add(warp(cyl(0.2, 0.3, 0.5, 22, true), (v) => { v.z -= (v.y + 0.25) * 0.15; }, true), 'gloss', '#ffd21f', { p: [0, 0.1, 0] }); b.add(sph(0.36, 30, 22), 'gloss', '#ffd21f', { p: [0, 0.52, -0.1] });
      b.add(warp(sph(0.2, 22, 14), (v) => { v.y *= 0.27; v.z *= 1.2; v.y += v.z * v.z * 0.8; }, true), 'gloss', '#ff7a1c', { p: [0, 0.47, -0.49], r: [-0.12, 0, 0] }); b.add(warp(sph(0.165, 22, 12), (v) => { v.y *= 0.2; }, true), 'gloss', '#e8600c', { p: [0, 0.4, -0.45], r: [0.24, 0, 0] });
      b.add(tube([[0, 0.86, -0.1], [0.03, 0.97, -0.06], [0, 1.0, 0.04]], 0.028, 10, 8), 'gloss', '#ffd21f'); for (const s of [-1, 1]) b.add(sph(0.07, 12, 8), 'gloss', '#ffa04a', { p: [s * 0.27, 0.42, -0.31], s: [0.5, 0.8, 0.8], r: [0, s * -0.8, 0] }); b.add(cyl(0.03, 0.03, 0.05, 10), 'gloss', '#fffaf0', { p: [0, 0.3, 0.28], r: [1.3, 0, 0] });
    }); const e = addGullEyes(d); e.group.scale.setScalar(2.35); e.group.position.set(0, -0.41, 0.11); this.duckG.userData.eyes = e; this.duckG.add(d); this.duckG.position.set(0, this.ringY + R * 0.15, -this.h.def.length / 2 - this.h.cfg.th - R * 1.05); this.duckG.scale.setScalar(k * 0.74); this.group.add(this.duckG); void duck;
  }
  private makePump() {
    const { z, side } = this.pumpAt, h = this.h, v = h.at(h.idx(z, side), h.top(z), h.cfg.th), D = h.def.deckY, T = h.top(z), x = v.x - side * 0.17, g = new THREE.Group(), o = h.at(h.idx(z, side), T, h.cfg.th + 0.1).x;
    g.add(bake(`u:pumpe:${h.def.kind}`, (b) => { b.add(cyl(0.075, 0.085, 0.13, 18), 'gloss', '#ef5a3c', { p: [x, D + 0.07, z] }); b.add(cyl(0.05, 0.075, 0.05, 16), 'gloss', '#22252c', { p: [x, D + 0.155, z] }); b.add(box(0.05, 0.03, 0.1, 0.008), 'gloss', '#22252c', { p: [x, D + 0.19, z] }); b.add(tube([[x + side * 0.05, D + 0.08, z], [x + side * 0.1, D + 0.16, z + 0.05], [v.x - side * 0.075, T - 0.08, z + 0.03], [v.x - side * 0.03, T + 0.09, z], [o, T + 0.06, z], [o + side * 0.03, T - 0.04, z]], 0.027, 40, 10), 'gloss', '#3fb1d8', {}, { paint: (px, py, _z, c) => { if (Math.sin((px * side - py) * 190) > 0.2) c.multiplyScalar(0.72); } }); }));
    const jet = new THREE.Mesh(tube([[0, 0, 0], [side * 0.09, -0.02, 0], [side * 0.2, -0.16, 0], [side * 0.26, -0.45, 0], [side * 0.28, -1.0, 0]], 0.028, 18, 8), once('straalem', () => new THREE.MeshStandardMaterial({ color: '#c9f2f4', roughness: 0.15, emissive: '#2d6b70', emissiveIntensity: 0.25 }))); jet.position.set(o + side * 0.03, T - 0.05, z); g.add(jet); this.group.add(g); this.pump = { g, jet };
  }
}

/* ------------------------------------------------------------ påhengsmotor */
const motorBase = (lv: number) => bake('motor' + lv, (b) => {
  const O = '#e07a2a', D = '#3a4148';
  if (!lv) {
    b.add(warp(box(0.3, 0.3, 0.3, 0.09, 5), (v) => { if (v.y > 0) { v.x *= 0.9; v.z *= 0.94; } }), 'paint', O, { p: [0, 0.545, -0.14] }, { uvScale: 0.6 }); b.add(box(0.312, 0.05, 0.312, 0.02), 'rubber', D, { p: [0, 0.41, -0.14] });
    b.add(cyl(0.05, 0.06, 0.05, 14), 'metal', '#c9d2d6', { p: [0, 0.715, -0.14] }); b.add(box(0.15, 0.022, 0.03, 0.008), 'rubber', '#22252c', { p: [0.02, 0.7, -0.14], r: [0, 0.4, 0] });
    b.add(tube([[0.13, 0.5, -0.03], [0.2, 0.48, 0.05], [0.2, 0.4, 0.1]], 0.02, 14, 8), 'rust', '#c98a5a'); b.add(box(0.2, 0.07, 0.006, 0.002), 'metal', '#aab4ba', { p: [0.03, 0.62, -0.294], r: [0, 0, 0.35] });
  } else {
    const big = lv > 1 ? 2 : 1; // Naboens. Altfor stor. Han vet ikke at den er borte.
    for (let m = 0; m < big; m++) b.at({ p: [big > 1 ? (m ? 0.33 : -0.33) : 0, 0, 0] }, () => {
      b.add(warp(box(0.52, 0.66, 0.78, 0.14, 5), (v) => { if (v.y > 0) { v.x *= 1 - v.y * 0.25; } if (v.y > 0.1) v.z += (v.y - 0.1) * 0.35; }), 'gloss', '#17191f', { p: [0, 0.82, 0.2] });
      for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) b.add(tube([[s * 0.24, 0.72 + i * 0.03, 0.0 + i * 0.13], [s * 0.35, 0.74 + i * 0.03, 0.02 + i * 0.13], [s * 0.36, 0.95 + i * 0.03, 0.1 + i * 0.13], [s * 0.35, 1.2 + i * 0.03, 0.22 + i * 0.13]], 0.032, 16, 10), 'metal', '#eef3f5'); const fl: [number, number][] = [[-0.3, 0], [-0.1, 0.03], [0.02, 0.11], [0.04, 0.05], [0.2, 0.13], [0.2, 0.04], [0.36, 0.06], [0.1, -0.08], [-0.3, -0.09]]; b.add(extrude(fl, 0.01, 0.003), 'gloss', '#ff6a1c', { p: [s * 0.262, 0.66, 0.2], r: [0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [s > 0 ? -1 : 1, 1, 1] }); b.add(extrude(fl, 0.012, 0.003), 'gloss', '#ffc52e', { p: [s * 0.264, 0.645, 0.13], r: [0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [s > 0 ? -0.6 : 0.6, 0.6, 1] }); }
      b.add(box(0.2, 0.12, 0.26, 0.03), 'metal', '#dfe5e8', { p: [0, 1.2, 0.16] }); b.add(cyl(0.1, 0.12, 0.09, 18), 'metal', '#c9d2d6', { p: [0, 1.3, 0.16] }); b.add(box(0.56, 0.06, 0.82, 0.02), 'metal', '#c9d2d6', { p: [0, 0.5, 0.2] });
    });
  }
});
export class Outboard {
  readonly group = new THREE.Group(); private kick = new THREE.Group(); private prop: THREE.Object3D; private bodies: THREE.Object3D[] = []; private smoke = new Puffs(16, '#ffffff'); private lv = -1; private rud = 0; private cough = 0;
  constructor(private L: number) {
    this.group.position.set(0, 0, L); this.group.add(this.kick, this.smoke.mesh);
    this.kick.add(bake('motorlegg', (b) => {
      b.add(box(0.16, 0.24, 0.11, 0.02), 'metal', '#6d787e', { p: [0, 0.4, 0.0] }); b.add(box(0.09, 0.8, 0.14, 0.03), 'paint', '#c9cfd2', { p: [0, 0.0, 0.13] }); b.add(box(0.2, 0.02, 0.26, 0.008), 'metal', '#aab4ba', { p: [0, -0.2, 0.15] }); b.add(cap(0.05, 0.16, 12), 'paint', '#c9cfd2', { p: [0, -0.34, 0.16], r: [Math.PI / 2, 0, 0] }); b.add(extrude([[0, 0], [0.12, -0.02], [0.08, -0.16], [0.02, -0.14]], 0.02), 'paint', '#c9cfd2', { p: [0, -0.36, 0.08], r: [0, -Math.PI / 2, 0] });
      for (const s of [-1, 1]) b.add(cyl(0.013, 0.013, 0.12, 8), 'metal', '#dfe5e8', { p: [s * 0.09, 0.42, -0.07], r: [Math.PI / 2, 0, 0] });
      b.add(tube([[0, 0.5, -0.26], [0, 0.52, -0.4], [0, 0.6, -0.58]], 0.02, 14, 10), 'metal', '#5c666d'); b.add(cap(0.03, 0.12, 12), 'rubber', '#22252c', { p: [0, 0.632, -0.66], r: [Math.PI / 2 + 0.36, 0, 0] }); b.add(tor(0.031, 0.007, 14, 6), 'gloss', '#e4392b', { p: [0, 0.612, -0.605], r: [0.36, 0, 0] });
    }));
    this.prop = bake('propell', (b) => { b.add(cone(0.045, 0.1, 12), 'metal', '#d9b04a', { p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) b.at({ r: [0, 0, i / 3 * TAU] }, () => { b.add(warp(sph(0.075, 12, 8), (v) => { v.x *= 0.62; v.z *= 0.13; }), 'metal', '#d9b04a', { p: [0, 0.095, 0], r: [0, 0.65, 0] }); }); }); this.prop.position.set(0, -0.34, 0.3); this.kick.add(this.prop);
  }
  update(b: BoatSnap, dt: number, t: number, lv: number) {
    if (lv !== this.lv) { this.lv = lv; const k = Math.min(2, lv); for (let i = 0; i < 3; i++) { if (this.bodies[i]) this.bodies[i]!.visible = i === k; } if (!this.bodies[k]) { const m = new THREE.Group(); m.add(motorBase(k)); if (k === 0) for (const s of [-1, 1]) m.add(put(sign(['PRUST 2'], 0.2, 0.06, { fg: '#fff3d0', wobble: 0.2 }), [s * 0.151, 0.52, -0.14], [0, s * Math.PI / 2, 0])); else for (const x of k > 1 ? [-0.33, 0.33] : [0]) m.add(put(sign(['NABOEN 300'], 0.4, 0.09, { fg: '#ff6a1c' }), [x, 0.95, 0.626], [0, 0, 0]), put(sign(['IKKE RØR.', 'MVH ODDVAR'], 0.3, 0.12, { bg: '#fff6c9', fg: '#22252c', wobble: 0.5 }), [x, 0.83, -0.204], [0, Math.PI, 0.06])); this.kick.add(m); this.bodies[k] = m; } }
    this.rud = damp(this.rud, b.rudder, 9, dt); const e = b.engine ? 1 : 0, sh = e * (0.008 + 0.006 * lv) * (0.7 + b.throttle * 0.5); this.cough = damp(this.cough, e, 4, dt);
    this.kick.rotation.set(Math.sin(t * 71) * sh * 1.4, -this.rud * 0.6 + Math.sin(t * 57) * sh, Math.sin(t * 83) * sh * 2.6); this.kick.position.y = Math.sin(t * 93) * sh * 0.4; this.prop.rotation.z += dt * e * (8 + Math.abs(b.throttle) * 34) * (b.throttle < 0 ? -1 : 1);
    if (e && this.smoke.tick(dt, (3 + Math.abs(b.throttle) * 4) * (1 + lv * 0.4))) { const s = lv > 0 ? (Math.random() < 0.5 ? -1 : 1) : 1; this.smoke.emit(lv > 0 ? s * 0.35 : 0.2, lv > 0 ? 1.25 : 0.42, lv > 0 ? 0.35 : 0.12, (Math.random() - 0.4) * 0.3, 0.3 + Math.random() * 0.25, 0.7 + Math.max(0, b.throttle) * 1.6, 0.65 + Math.random() * 0.35, 0.05 + lv * 0.022); } this.smoke.update(dt, -0.25);
  }
}
export { lidMat };

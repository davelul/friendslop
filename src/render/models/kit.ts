// Felles verktøykasse for alle modellene: materialer, teksturer, geometribygger og små hjelpere.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rng } from '../../sim/math';

export type V3 = [number, number, number];
export type Col = string | number;
export const TAU = Math.PI * 2;

const cache = new Map<string, unknown>();
/** Bygg én gang, del siden. */
export function once<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) { v = make(); cache.set(key, v); }
  return v;
}

/* ---------------------------------------------------------------- støy */
const hash3 = (x: number, y: number, z: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Myk verdistøy, -1..1 */
export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - xi), v = s(y - yi), w = s(z - zi);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const p = (i: number, j: number, k: number) => hash3(xi + i, yi + j, zi + k);
  return 2 * L(
    L(L(p(0, 0, 0), p(1, 0, 0), u), L(p(0, 1, 0), p(1, 1, 0), u), v),
    L(L(p(0, 0, 1), p(1, 0, 1), u), L(p(0, 1, 1), p(1, 1, 1), u), v), w) - 1;
}

/** Verdistøy 0..1 som gjentar seg for u, v i 0..1 med n ruter. */
function tileNoise(u: number, v: number, n: number, seed: number) {
  const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), a = s(x - xi), b = s(y - yi), h = (i: number, j: number) => hash3((xi + i) % n, (yi + j) % n, seed * 91);
  return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
}

/* ---------------------------------------------------------------- teksturer */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Tegner noe slik at det fortsetter over kantene. */
function wrapDraw(w: number, h: number, x: number, y: number, r: number, f: (x: number, y: number) => void) {
  for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) f(x + dx, y + dy);
}
const blot = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string, rng: Rng) => {
  g.fillStyle = c; g.beginPath();
  const n = 9, off = rng.next() * 6;
  for (let i = 0; i <= n; i++) { const a = i / n * TAU; const q = r * (0.7 + 0.45 * Math.abs(Math.sin(a * 2.3 + off))); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8); }
  g.fill();
};
const S = 256;
const TEX = {
  wood: () => canvasTex(S, S, (g) => {
    const r = new Rng(3); g.fillStyle = '#f2ece2'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const x = r.next() * S, a = r.range(0.04, 0.2), k = r.range(1, 5), ph = r.next() * 6;
      g.strokeStyle = `rgba(74,44,20,${a})`; g.lineWidth = r.range(0.6, 2.6);
      wrapDraw(S, S, x, S / 2, S, (px) => { g.beginPath(); for (let y = 0; y <= S; y += 8) g.lineTo(px + Math.sin(y / S * TAU + ph) * k, y); g.stroke(); });
    }
    for (let i = 0; i < 4; i++) {
      const x = r.next() * S, y = r.next() * S;
      for (let k = 5; k > 0; k--) { g.strokeStyle = `rgba(60,32,12,${0.42 - k * 0.05})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, k * 1.8, k * 3.6, 0, 0, TAU); g.stroke(); }
    }
  }, true),
  paint: () => canvasTex(S, S, (g) => {
    const r = new Rng(11); g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(8, 40); wrapDraw(S, S, x, y, 60, (a, b) => blot(g, a, b, q, `rgba(90,80,60,${r.range(0.01, 0.05)})`, new Rng(i))); }
    for (let i = 0; i < 46; i++) { const x = r.next() * S, y = r.next() * S; g.strokeStyle = `rgba(70,60,48,${r.range(0.05, 0.22)})`; g.lineWidth = r.range(0.5, 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-6, 6), y + r.range(8, 42)); g.stroke(); }
    // Avflassing: terskel på støy som gjentar seg pent over kanten
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, n = tileNoise(u, v, 4, 1) * 0.5 + tileNoise(u, v, 11, 2) * 0.28 + tileNoise(u, v, 30, 3) * 0.16 + tileNoise(u, v, 70, 4) * 0.06, k = n - 0.738, o = (y * S + x) * 4;
      if (k > 0) { const e = k < 0.012 ? 0.9 : 1, q = k < 0.012 ? [222, 214, 200] : [158 + n * 20, 134 + n * 16, 104]; d[o] = q[0]! * e; d[o + 1] = q[1]! * e; d[o + 2] = q[2]! * e; }
    }
    g.putImageData(im, 0, 0);
  }, true),
  rust: () => canvasTex(S, S, (g) => {
    const r = new Rng(21); g.fillStyle = '#e9d9cb'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(2, 22); wrapDraw(S, S, x, y, 40, (a, b) => blot(g, a, b, q, `rgba(${r.int(120, 170)},${r.int(58, 84)},${r.int(24, 40)},${(0.32 - q * 0.011).toFixed(3)})`, new Rng(i))); }
  }, true),
  knit: () => canvasTex(128, 128, (g) => {
    g.fillStyle = '#a89f94'; g.fillRect(0, 0, 128, 128); g.lineCap = 'round';
    for (let y = -1; y < 9; y++) for (let x = 0; x < 8; x++) for (const s of [-1, 1]) {
      g.strokeStyle = s < 0 ? '#fffaf2' : '#efe6da'; g.lineWidth = 6.4;
      g.beginPath(); g.moveTo(x * 16 + 8 + s * 6, y * 16); g.lineTo(x * 16 + 8 + s * 2, y * 16 + 14); g.stroke();
    }
  }, true),
  selbu: () => canvasTex(S, S, (g) => {
    // Åttebladrose, 20 x 20 masker. Mormor ville vært nesten fornøyd.
    const n = 20, q = S / n; g.fillStyle = '#d9d2c6'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = Math.abs(x - 9.5) - 0.5, cy = Math.abs(y - 9.5) - 0.5, a = Math.max(cx, cy), b = Math.min(cx, cy);
      const rose = a - b >= 1 && a - b <= 4 && b >= 0 && b <= 4 && a <= 7, edge = a === 9 && (x + y) % 2 === 0, dot = a === b && a >= 6 && a < 9;
      const dark = rose || edge || dot;
      for (const s of [-1, 1]) { g.strokeStyle = dark ? (s < 0 ? '#2b2a33' : '#1d1c24') : (s < 0 ? '#fffdf6' : '#efe9dc'); g.lineWidth = q * 0.42; g.beginPath(); g.moveTo(x * q + q / 2 + s * q * 0.34, y * q); g.lineTo(x * q + q / 2 + s * q * 0.14, y * q + q * 0.82); g.stroke(); }
    }
  }, true),
  oil: () => canvasTex(S, S, (g) => {
    const r = new Rng(5); g.fillStyle = '#fdfcf8'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) { const x = r.next() * S, y = r.next() * S, l = r.range(20, 80), a = r.range(-0.5, 0.5); g.strokeStyle = i % 3 ? `rgba(80,60,20,${r.range(0.04, 0.12)})` : 'rgba(255,255,255,.5)'; g.lineWidth = r.range(1.5, 5); wrapDraw(S, S, x, y, 90, (p, q) => { g.beginPath(); g.moveTo(p, q); g.quadraticCurveTo(p + l / 2, q + a * 60, p + l, q + a * 20); g.stroke(); }); }
    for (let i = 0; i < 24; i++) blot(g, r.next() * S, r.next() * S, r.range(2, 9), `rgba(70,64,40,${r.range(0.04, 0.13)})`, new Rng(i));
  }, true),
  grime: () => canvasTex(S, S, (g) => {
    const r = new Rng(8); g.fillStyle = '#fcfbf9'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(4, 26); wrapDraw(S, S, x, y, 40, (a, b) => blot(g, a, b, q, `rgba(70,62,54,${r.range(0.01, 0.045)})`, new Rng(i))); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(50,44,40,${r.range(0.04, 0.14)})`; g.fillRect(r.next() * S, r.next() * S, r.range(1, 2.4), r.range(1, 2.4)); }
  }, true),
  rock: () => canvasTex(S, S, (g) => {
    const r = new Rng(77); g.fillStyle = '#efece6'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 170; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(4, 34); wrapDraw(S, S, x, y, 50, (a, b) => blot(g, a, b, q, i % 3 ? `rgba(60,56,52,${r.range(0.02, 0.1)})` : `rgba(255,255,250,${r.range(0.05, 0.25)})`, new Rng(i))); }
    for (let i = 0; i < 20; i++) { let x = r.next() * S, y = r.next() * S; g.strokeStyle = 'rgba(40,36,34,.35)'; g.lineWidth = r.range(0.7, 2); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r.range(-22, 22); y += r.range(4, 20); g.lineTo(x, y); } g.stroke(); }
  }, true),
};
type TexKey = keyof typeof TEX;
export const tex = (k: TexKey) => once('tex:' + k, () => TEX[k]());

/* ---------------------------------------------------------------- materialer */
/** Litt ekstra himmellys langs kantene, så siluettene alltid spretter. Skalerer med omgivelseslyset, så det gløder ikke om natta. */
export function rim<T extends THREE.MeshStandardMaterial>(m: T, k = 0.9): T {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('vec3 totalDiffuse =',
      `float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0); reflectedLight.indirectDiffuse *= 1.0 + rimF * ${k.toFixed(2)}; vec3 totalDiffuse =`);
  };
  m.customProgramCacheKey = () => 'rim' + k.toFixed(2);
  return m;
}
const MATDEF = {
  matte: { map: 'grime', roughness: 0.88 }, gloss: { map: 'grime', roughness: 0.32 }, skin: { map: 'grime', roughness: 0.55 },
  metal: { map: 'grime', roughness: 0.38, metalness: 0.35 }, wood: { map: 'wood', roughness: 0.85 }, paint: { map: 'paint', roughness: 0.55 },
  rust: { map: 'rust', roughness: 0.9, metalness: 0.1 }, knit: { map: 'knit', roughness: 1 }, selbu: { map: 'selbu', roughness: 1 }, oil: { map: 'oil', roughness: 0.34 },
  rubber: { map: 'grime', roughness: 0.6 }, rock: { map: 'rock', roughness: 0.95 },
} as const satisfies Record<string, { map: TexKey; roughness: number; metalness?: number }>;
export type MatKey = keyof typeof MATDEF | 'glow' | 'thin';
/** Meter per teksturrute. */
const UVS: Record<MatKey, number> = { matte: 0.8, gloss: 0.8, skin: 0.7, metal: 0.7, wood: 0.6, paint: 1.1, rust: 0.7, knit: 0.2, selbu: 0.17, oil: 0.7, rubber: 0.7, rock: 4, glow: 1, thin: 0.8 };

export function mat(k: MatKey): THREE.Material {
  return once('mat:' + k, () => {
    if (k === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true });
    if (k === 'thin') return rim(new THREE.MeshStandardMaterial({ vertexColors: true, map: tex('grime'), roughness: 0.75, side: THREE.DoubleSide }));
    const d = MATDEF[k];
    return rim(new THREE.MeshStandardMaterial({ vertexColors: true, map: tex(d.map), roughness: d.roughness, metalness: 'metalness' in d ? d.metalness : 0 }));
  });
}
/** Egen utgave av et materiale, for ting som skal fargelegges per spiller. */
export function matClone(k: MatKey, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const m = (mat(k) as THREE.MeshStandardMaterial).clone();
  rim(m); m.setValues(o); return m;
}

/* ---------------------------------------------------------------- geometri */
export const box = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.18, seg = 1): THREE.BufferGeometry => r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 16, open = false): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const sph = (r: number, w = 18, h = 13): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h);
export const cap = (r: number, l: number, seg = 14): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 5, seg);
export const tor = (R: number, r: number, seg = 24, rs = 10, arc = TAU): THREE.BufferGeometry => new THREE.TorusGeometry(R, r, rs, seg, arc);
export const cone = (r: number, h: number, seg = 14): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, seg);
/** Sørger for at dreieprofilen går mot klokka, ellers blir formen vrengt. */
const ccw = (p: THREE.Vector2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i]!, r = p[(i + 1) % p.length]!; a += q.x * r.y - r.x * q.y; } return a < 0 ? p.reverse() : p; };
export const lathe = (pts: [number, number][], seg = 24): THREE.BufferGeometry => new THREE.LatheGeometry(ccw(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y))), seg);
/** Glatt dreieprofil gjennom noen få punkter. */
export const latheS = (pts: [number, number][], seg = 24, n = 18): THREE.BufferGeometry =>
  new THREE.LatheGeometry(ccw(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))), seg);
export const tube = (pts: V3[], r: number, seg = pts.length * 4, rs = 8, closed = false): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed);
export const extrude = (pts: [number, number][], d: number, bevel = 0.006, curve = false): THREE.BufferGeometry => {
  const s = new THREE.Shape();
  if (curve) { const c = new THREE.SplineCurve([...pts, pts[0]!].map(([x, y]) => new THREE.Vector2(x, y))); s.setFromPoints(c.getPoints(pts.length * 5)); }
  else s.setFromPoints(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -d / 2); return g;
};
/** Sveis punkter og regn ut myke normaler på nytt. */
export function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const c = new THREE.BufferGeometry(); c.setAttribute('position', g.getAttribute('position').clone()); if (g.index) c.setIndex(g.index.clone());
  const m = mergeVertices(c, 1e-4); m.computeVertexNormals(); return m;
}
/** Gjør noe klumpete og hjemmelaget. */
export function lump(g: THREE.BufferGeometry, amp: number, freq = 5, seed = 0): THREE.BufferGeometry {
  const m = weld(g), p = m.getAttribute('position') as THREE.BufferAttribute, n = m.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = noise3(x * freq + seed * 7.3, y * freq + 3.1, z * freq - seed) * amp;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  m.computeVertexNormals(); return m;
}
/** Flytt punkter med en egen funksjon. */
export function warp(g: THREE.BufferGeometry, f: (v: THREE.Vector3) => void, reweld = false): THREE.BufferGeometry {
  const m = reweld ? weld(g) : g, p = m.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); }
  m.computeVertexNormals(); return m;
}
/** Flate gjennom et rutenett av punkter. rows[j][i]. */
export function grid(rows: V3[][], flip = false, uv?: (i: number, j: number) => [number, number]): THREE.BufferGeometry {
  const h = rows.length, w = rows[0]!.length, pos: number[] = [], uvs: number[] = [], ix: number[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { pos.push(...rows[j]![i]!); const q = uv ? uv(i, j) : [i / (w - 1), j / (h - 1)]; uvs.push(q[0]!, q[1]!); }
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    if (flip) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}

export interface Place { p?: V3; r?: V3; s?: number | V3; m?: THREE.Matrix4 }
export interface PartOpts { uv?: boolean; grain?: 'x' | 'y' | 'z'; uvScale?: number; uvOff?: number; ao?: number; paint?: (x: number, y: number, z: number, c: THREE.Color, nx: number, ny: number, nz: number) => void }
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
export function placeMatrix(t: Place, out = new THREE.Matrix4()): THREE.Matrix4 {
  if (t.m) return out.copy(t.m);
  _e.set(...(t.r ?? [0, 0, 0])); _q.setFromEuler(_e); _p.set(...(t.p ?? [0, 0, 0]));
  if (typeof t.s === 'number') _s.setScalar(t.s); else _s.set(...(t.s ?? [1, 1, 1]));
  return out.compose(_p, _q, _s);
}

/** Samler deler til én sammenslått mesh per materiale. */
export class Build {
  private parts = new Map<MatKey, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [];
  /** Alt som legges til inni f flyttes med t. */
  at(t: Place, f: () => void): this {
    const m = placeMatrix(t); const top = this.stack[this.stack.length - 1]; if (top) m.premultiply(top);
    this.stack.push(m); f(); this.stack.pop(); return this;
  }
  add(src: THREE.BufferGeometry, k: MatKey, color: Col, t: Place = {}, o: PartOpts = {}): this {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(src.getAttribute('position').array), 3));
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(src.getAttribute('normal').array), 3));
    const n = g.getAttribute('position').count;
    if (src.index) g.setIndex(Array.from(src.index.array)); else g.setIndex(Array.from({ length: n }, (_, i) => i));
    placeMatrix(t, _m);
    if (_m.determinant() < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } }
    // UV og fargelegging skjer i delens eget rom etter plassering, men før foreldrestabelen.
    g.applyMatrix4(_m);
    const P = g.getAttribute('position'), N = g.getAttribute('normal');
    const uv = new Float32Array(n * 2), col = new Float32Array(n * 3), us = 1 / (o.uvScale ?? UVS[k]), gr = o.grain ?? 'z';
    const suv = o.uv ? src.getAttribute('uv') : null;
    _c.set(color);
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      if (suv) { uv[i * 2] = suv.getX(i); uv[i * 2 + 1] = suv.getY(i); }
      else {
        let u: number, v: number;
        if (gr === 'z') { v = z; u = ay >= ax ? x : y; if (az > ax && az > ay) { u = x; v = y; } }
        else if (gr === 'x') { v = x; u = ay >= az ? z : y; if (ax > ay && ax > az) { u = z; v = y; } }
        else { v = y; u = ax >= az ? z : x; if (ay > ax && ay > az) { u = x; v = z; } }
        uv[i * 2] = u * us + (o.uvOff ?? 0); uv[i * 2 + 1] = v * us + (o.uvOff ?? 0);
      }
      _c2.copy(_c); o.paint?.(x, y, z, _c2, nx, ny, nz);
      const sh = 1 - (o.ao ?? 0.2) * (0.5 - 0.5 * ny);
      col[i * 3] = _c2.r * sh; col[i * 3 + 1] = _c2.g * sh; col[i * 3 + 2] = _c2.b * sh;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const top = this.stack[this.stack.length - 1]; if (top) g.applyMatrix4(top);
    const l = this.parts.get(k); if (l) l.push(g); else this.parts.set(k, [g]);
    return this;
  }
  /** Ferdige geometrier per materiale. */
  geos(): [MatKey, THREE.BufferGeometry][] { return [...this.parts].map(([k, l]) => [k, l.length === 1 ? l[0]! : mergeGeometries(l)!]); }
  geo(k?: MatKey): THREE.BufferGeometry { const g = this.geos(); return (k ? g.find((x) => x[0] === k) : g[0])![1]; }
}
export type Baked = [MatKey, THREE.BufferGeometry][];
/** Lager meshene av en ferdig bygd og delt geometri. */
export function meshes(b: Baked, shadow = true, override?: Partial<Record<MatKey, THREE.Material>>): THREE.Group {
  const g = new THREE.Group();
  for (const [k, geo] of b) {
    const m = new THREE.Mesh(geo, override?.[k] ?? mat(k)); m.castShadow = shadow && k !== 'glow'; m.receiveShadow = k !== 'glow'; m.name = k; g.add(m);
  }
  return g;
}
/** Bygg (én gang per nøkkel) og få en gruppe med mesher. */
export function bake(key: string, f: (b: Build) => void, shadow = true, override?: Partial<Record<MatKey, THREE.Material>>): THREE.Group {
  return meshes(once('bake:' + key, () => { const b = new Build(); f(b); return b.geos(); }), shadow, override);
}

/* ---------------------------------------------------------------- skilt og tekst */
export interface SignStyle { bg?: string; fg?: string; font?: string; border?: string; px?: number; wobble?: number; worn?: boolean; align?: 'center' | 'left'; pad?: number; emissive?: boolean }
/** Et skilt med håndmalt tekst. w og h i meter. Gjennomsiktig bakgrunn når bg mangler. */
export function sign(lines: string[], w: number, h: number, st: SignStyle = {}): THREE.Mesh {
  const key = `sign:${lines.join('|')}:${w}:${h}:${JSON.stringify(st)}`;
  const { geo, m } = once(key, () => {
    const px = st.px ?? 320, W = Math.round(px * Math.max(1, w / h) ** 0.5), H = Math.round(W * h / w);
    const t = canvasTex(W, H, (g) => {
      const r = new Rng(lines[0]!.length * 31 + lines.length);
      if (st.bg) { g.fillStyle = st.bg; g.fillRect(0, 0, W, H); }
      if (st.border) { g.strokeStyle = st.border; g.lineWidth = H * 0.05; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
      const pad = (st.pad ?? 0.12) * H, lh = (H - pad * 2) / lines.length;
      g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = st.fg ?? '#222';
      lines.forEach((l, i) => {
        let fs = lh * 0.92; const f = st.font ?? '900 {}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
        g.font = f.replace('{}', String(fs)); const tw = g.measureText(l).width + l.length * 0.5; if (tw > W - pad * 2) { fs *= (W - pad * 2) / tw; g.font = f.replace('{}', String(fs)); }
        const wob = st.wobble ?? 0;
        if (!wob) { g.fillText(l, W / 2, pad + lh * (i + 0.53)); return; }
        let x = W / 2 - g.measureText(l).width / 2; g.textAlign = 'left';
        for (const ch of l) { const cw = g.measureText(ch).width; g.save(); g.translate(x + cw / 2, pad + lh * (i + 0.53) + r.range(-1, 1) * wob * fs * 0.12); g.rotate(r.range(-1, 1) * wob * 0.16); const sc = 1 + r.range(-1, 1) * wob * 0.1; g.scale(sc, sc); g.fillText(ch, -cw / 2, 0); g.restore(); x += cw; }
        g.textAlign = 'center';
      });
      if (st.worn !== false) {
        g.globalCompositeOperation = st.bg ? 'source-atop' : 'destination-out';
        for (let i = 0; i < 60; i++) blot(g, r.next() * W, r.next() * H, r.range(0.5, H * 0.035), st.bg ? `rgba(70,50,30,${r.range(0.08, 0.3)})` : `rgba(0,0,0,${r.range(0.2, 0.9)})`, new Rng(i));
      }
    });
    const m: THREE.Material = st.emissive
      ? new THREE.MeshBasicMaterial({ map: t, transparent: !st.bg, alphaTest: st.bg ? 0 : 0.35, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, alphaTest: st.bg ? 0 : 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    return { geo: new THREE.PlaneGeometry(w, h), m };
  });
  const s = new THREE.Mesh(geo, m); s.receiveShadow = true; return s;
}
export const put = <T extends THREE.Object3D>(o: T, p?: V3, r?: V3, s?: number | V3): T => {
  if (p) o.position.set(...p); if (r) o.rotation.set(...r);
  if (s !== undefined) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); return o;
};

/* ---------------------------------------------------------------- lyshalo */
export const haloTex = () => once('halo', () => canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 12; i++) { const q = i / 12; r.addColorStop(q, `rgba(255,255,255,${((1 - q) ** 3 * 0.9 * (q < 0.98 ? 1 : 0)).toFixed(4)})`); }
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
}));
export function halo(color: Col, size: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  s.scale.setScalar(size); s.renderOrder = 6; return s;
}

/* ---------------------------------------------------------------- røykdotter og små partikler */
/** Tegneserierøyk: ugjennomsiktige blomkåldotter som popper opp, vokser litt og krymper bort. Ingen allokering per bilde. */
const puffGeo = () => once('puffgeo', () => { const b = new Build(); for (const [x, y, z, r] of [[0, 0, 0, 0.72], [0.5, 0.12, 0.1, 0.48], [-0.46, 0.05, 0.22, 0.52], [0.05, 0.5, -0.12, 0.5], [-0.08, -0.12, -0.52, 0.46], [0.12, -0.2, 0.5, 0.44]] as const) b.add(sph(r, 14, 10), 'matte', '#fff', { p: [x, y, z] }); return b.geo(); });
/** Eksos: samme dotter, men myke i kanten og tynnere mot slutten, så den ligner røyk og ikke popkorn. */
const eksos = (color: Col) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, depthWrite: false }); m.onBeforeCompile = (s) => {
  s.vertexShader = 'attribute float aTynn; varying float vTynn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTynn = aTynn;');
  s.fragmentShader = 'varying float vTynn;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat kn = saturate(dot(normal, normalize(vViewPosition))); normal = normalize(normal * .45 + (viewMatrix * vec4(0., 1., 0., 0.)).xyz);').replace('#include <opaque_fragment>', 'diffuseColor.a = smoothstep(.12, .95, kn) * vTynn;\n#include <opaque_fragment>');
}; m.customProgramCacheKey = () => 'eksos'; return m; };
export class Puffs {
  private tynn: THREE.InstancedBufferAttribute | null = null;
  readonly mesh: THREE.InstancedMesh;
  private a: Float32Array; private i = 0; private acc = 0;
  constructor(private n: number, color: Col, myk = false) {
    this.mesh = new THREE.InstancedMesh(myk ? puffGeo().clone() : puffGeo(), myk ? eksos(color) : rim(new THREE.MeshStandardMaterial({ color, roughness: 1 }), 1.2), n);
    if (myk) { this.tynn = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); this.mesh.geometry.setAttribute('aTynn', this.tynn); this.mesh.renderOrder = 5; }
    this.mesh.frustumCulled = false; this.a = new Float32Array(n * 9);
    _m.makeScale(0, 0, 0); for (let k = 0; k < n; k++) this.mesh.setMatrixAt(k, _m);
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) {
    const o = this.i * 9; this.i = (this.i + 1) % this.n; const a = this.a;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = vx; a[o + 4] = vy; a[o + 5] = vz; a[o + 6] = life; a[o + 7] = life; a[o + 8] = size;
  }
  /** true når det er på tide med en ny dott, gitt rate per sekund. */
  tick(dt: number, rate: number) { this.acc += dt * rate; if (this.acc >= 1) { this.acc = Math.min(this.acc - 1, 1); return true; } return false; }
  update(dt: number, gravity = 0, grow = true) {
    const a = this.a; let any = false;
    for (let k = 0; k < this.n; k++) {
      const o = k * 9; if (a[o + 6]! <= 0) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(k, _m); continue; }
      any = true; a[o + 6]! -= dt; a[o + 4]! -= gravity * dt;
      a[o]! += a[o + 3]! * dt; a[o + 1]! += a[o + 4]! * dt; a[o + 2]! += a[o + 5]! * dt;
      const u = 1 - Math.max(0, a[o + 6]!) / a[o + 7]!, s = a[o + 8]! * (this.tynn ? 0.55 + 2.6 * Math.sqrt(u) : grow ? sstep(-0.05, 0.16, u) * (1 + u * 0.9) * (1 - sstep(0.4, 1, u)) : 1 - u * u); if (this.tynn) this.tynn.array[k] = 0.6 * sstep(0, 0.08, u) * (1 - u) ** 1.3;
      _e.set(k * 1.7, k * 2.4 + u * 1.2, k); _m.makeRotationFromEuler(_e); _m.scale(_s.setScalar(s)); _m.setPosition(a[o]!, a[o + 1]!, a[o + 2]!); this.mesh.setMatrixAt(k, _m);
    }
    this.mesh.visible = any; if (any) { this.mesh.instanceMatrix.needsUpdate = true; if (this.tynn) this.tynn.needsUpdate = true; }
  }
}

/* ---------------------------------------------------------------- øyne */
const eyeWhite = () => once('eyewhite', () => { const m = rim(new THREE.MeshStandardMaterial({ color: '#fffdf4', roughness: 0.18 }), 0.5); return m; });
const pupilGeo = () => once('pupilgeo', () => {
  const b = new Build(); const f = (r: number, th: number) => { const g = new THREE.SphereGeometry(r, 18, 5, 0, TAU, 0, th); g.rotateX(-Math.PI / 2); return g; };
  b.add(f(1.025, 0.62), 'gloss', '#0c0b10', {}, { ao: 0 });
  b.add(f(1.05, 0.17), 'gloss', '#ffffff', { r: [0.3, 0.26, 0] }, { ao: 0 });
  return b.geo();
});
const pupilMat = () => once('pupilmat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }));
const symbolMat = (k: 'spiral' | 'kryss') => once('sym:' + k, () => new THREE.MeshBasicMaterial({
  map: canvasTex(128, 128, (g) => {
    g.fillStyle = '#fffdf4'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#15131c'; g.lineCap = 'round'; g.lineWidth = 11;
    g.beginPath();
    if (k === 'spiral') for (let a = 0; a < TAU * 3; a += 0.2) g.lineTo(64 + Math.cos(a) * a * 2.7, 64 + Math.sin(a) * a * 2.7);
    else { g.lineWidth = 17; g.moveTo(34, 34); g.lineTo(94, 94); g.moveTo(94, 34); g.lineTo(34, 94); }
    g.stroke();
  }), color: '#d8d8d2',
}));
const symGeo = () => once('symgeo', () => {
  const g = new THREE.SphereGeometry(1.03, 20, 7, 0, TAU, 0, 1.15); g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 0.54, 0.5 + p.getY(i) * 0.54); return g;
});
export type EyeMode = 'normal' | 'spiral' | 'kryss';
export interface EyeCfg { r: number; p: V3; yaw?: number; pitch?: number; pupil?: number; lid?: Col; lidRest?: number }
const _w = new THREE.Vector3(), _wq = new THREE.Quaternion();
/** Et par (eller flere) googly-øyne med ekte dingledangle i pupillene. Ser mot -z. */
export class Eyes {
  readonly group = new THREE.Group();
  readonly balls: THREE.Group[] = []; readonly whites: THREE.Mesh[] = [];
  private pupils: THREE.Mesh[] = []; private syms: THREE.Mesh[] = []; private lids: THREE.Mesh[] = [];
  private st: Float32Array; private last = new THREE.Vector3(); private vel = new THREE.Vector3(); private first = true; private mode: EyeMode = 'normal';
  private blinkT = 1 + Math.random() * 3; private lidNow = 0;
  /** 0 = stirrer stivt (Draugen), 1 = full dingledangle */
  jiggle = 1; lid = 0; lookX = 0; lookY = 0;
  constructor(private cfg: EyeCfg[]) {
    this.st = new Float32Array(cfg.length * 4);
    for (const c of cfg) {
      const g = new THREE.Group(); g.position.set(...c.p); g.rotation.set(c.pitch ?? 0, c.yaw ?? 0, 0, 'YXZ'); g.scale.setScalar(c.r);
      const w = new THREE.Mesh(once('eyeball', () => new THREE.SphereGeometry(1, 22, 16)), eyeWhite()); w.castShadow = true; g.add(w); this.whites.push(w);
      const pu = new THREE.Mesh(pupilGeo(), pupilMat()); pu.scale.set(1, 1, 1); g.add(pu); this.pupils.push(pu);
      if (c.pupil) { pu.scale.set(c.pupil, c.pupil, 1); }
      const sy = new THREE.Mesh(symGeo(), symbolMat('spiral')); sy.visible = false; g.add(sy); this.syms.push(sy);
      if (c.lid !== undefined) {
        const l = new THREE.Mesh(once('lidgeo', () => { const q = new THREE.SphereGeometry(1.09, 20, 8, 0, TAU, 0, Math.PI / 2); return q; }), once('lid:' + c.lid, () => new THREE.MeshStandardMaterial({ color: c.lid, roughness: 0.6, side: THREE.DoubleSide })));
        g.add(l); this.lids.push(l);
      }
      this.group.add(g); this.balls.push(g);
    }
  }
  setMode(m: EyeMode) {
    if (m === this.mode) return; this.mode = m;
    for (let i = 0; i < this.pupils.length; i++) { this.pupils[i]!.visible = m === 'normal'; this.syms[i]!.visible = m !== 'normal'; if (m !== 'normal') { this.syms[i]!.material = symbolMat(m); this.syms[i]!.rotation.z = 0; } }
  }
  update(dt: number, t: number) {
    const s = this.st, h = Math.min(dt, 0.05); if (h <= 0) return;
    this.group.getWorldPosition(_w); this.group.getWorldQuaternion(_wq).invert();
    let ax = 0, ay = 0;
    if (this.first) this.first = false; else {
      const vx = (_w.x - this.last.x) / h, vy = (_w.y - this.last.y) / h, vz = (_w.z - this.last.z) / h;
      if (vx * vx + vy * vy + vz * vz < 900) { _p.set(-(vx - this.vel.x) / h, -(vy - this.vel.y) / h, -(vz - this.vel.z) / h).clampLength(0, 60).applyQuaternion(_wq); ax = _p.x; ay = _p.y; }
      this.vel.set(vx, vy, vz);
    }
    this.last.copy(_w);
    // Tyngdekraft i hodets eget rom, så øynene renner ned uansett hvilken vei han ligger.
    _p.set(0, -1, 0).applyQuaternion(_wq); const gx = _p.x, gy = _p.y;
    const R = 0.62;
    for (let i = 0; i < this.pupils.length; i++) {
      const o = i * 4, k = 60, tx = this.lookX * 0.42 + gx * 0.12, ty = this.lookY * 0.42 + gy * 0.12;
      if (this.jiggle > 0) {
        s[o + 2]! += ((tx - s[o]!) * k + ax * (1.5 + i * 0.35) + gx * 1.5 - s[o + 2]! * (3.4 + i * 0.7)) * h;
        s[o + 3]! += ((ty - s[o + 1]!) * k + ay * (1.5 + i * 0.3) + gy * 1.5 - s[o + 3]! * (3.4 + i * 0.6)) * h;
        s[o]! += s[o + 2]! * h; s[o + 1]! += s[o + 3]! * h;
        const d = Math.hypot(s[o]!, s[o + 1]!);
        if (d > R) { const nx = s[o]! / d, ny = s[o + 1]! / d; s[o] = nx * R; s[o + 1] = ny * R; const vn = s[o + 2]! * nx + s[o + 3]! * ny; if (vn > 0) { s[o + 2]! -= 1.6 * vn * nx; s[o + 3]! -= 1.6 * vn * ny; } }
      }
      const px = s[o]! * this.jiggle + this.lookX * 0.2 * (1 - this.jiggle), py = s[o + 1]! * this.jiggle + this.lookY * 0.2 * (1 - this.jiggle);
      this.pupils[i]!.rotation.set(Math.asin(THREE.MathUtils.clamp(py, -0.95, 0.95)), -Math.asin(THREE.MathUtils.clamp(px, -0.95, 0.95)), 0, 'YXZ');
      if (this.mode === 'spiral') this.syms[i]!.rotation.z = t * (i % 2 ? -7 : 7);
    }
    if (this.lids.length) {
      this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = 1.5 + Math.random() * 4;
      const want = this.blinkT < 0 ? 1 : this.lid; this.lidNow += (want - this.lidNow) * Math.min(1, dt * 26);
      for (let i = 0; i < this.lids.length; i++) this.lids[i]!.rotation.x = 1.25 - (this.lidNow + (this.cfg[i]!.lidRest ?? 0) * (1 - this.lidNow)) * 1.9;
    }
  }
}

/** Demping uten avhengigheter av bildefrekvens. */
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const _d = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _el = new THREE.Vector3(), _hv = new THREE.Vector3();
/** To-ledds arm. upper og fore henger begge i samme foreldre og peker langs -y. Strekker seg hvis målet er for langt unna. */
export function reach(upper: THREE.Object3D, fore: THREE.Object3D, sx: number, sy: number, sz: number, target: THREE.Vector3, a: number, b: number, px: number, py: number, pz: number) {
  upper.position.set(sx, sy, sz); _d.copy(target).sub(upper.position); let d = _d.length(); if (d < 1e-4) { _d.set(0, -1e-3, 0); d = 1e-3; } _d.divideScalar(d);
  const st = Math.max(1, d / (a + b) * 1.001), A = a * st, B = b * st, x = (d * d + A * A - B * B) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x));
  _hv.set(px, py, pz).addScaledVector(_d, -(_d.x * px + _d.y * py + _d.z * pz)).normalize();
  _el.copy(upper.position).addScaledVector(_d, x).addScaledVector(_hv, h);
  fore.position.copy(_el); _hv.copy(_el).sub(upper.position).normalize(); upper.quaternion.setFromUnitVectors(_down, _hv); upper.scale.y = st;
  _hv.copy(target).sub(_el).normalize(); fore.quaternion.setFromUnitVectors(_down, _hv); fore.scale.y = st;
}

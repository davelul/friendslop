// Skapningene langt ute: blekksprutarmen, den falske kaia, hvalen, sjøormen, telefonkiosken og inkassomannen.
// Hver av dem er ett skjelett med ferdig sammenslåtte deler, så selv de største koster bare noen få tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../sim/math';
import type { BeastModels } from '../api';
import { hudBump, vaat } from './fish';
import { Build, Puffs, box, canvasTex, cap, clamp, cone, cyl, damp, extrude, grid, halo, latheS, lump, matClone, mix, noise3, once, placeMatrix, sph, sstep, tor, tube, warp, TAU, type Col, type MatKey, type PartOpts, type Place, type V3 } from './kit';

/* ------------------------------------------------------------ lapper: all tekst og alle tatoveringer i ett ark */
const ARK = { kai: [0, 0, 256, 160], gratis: [256, 0, 384, 256], vanlig: [0, 160, 256, 96], utgang: [640, 0, 256, 128], telefon: [640, 128, 384, 80], drift: [0, 256, 200, 256], mor: [200, 256, 256, 256], inkasso: [456, 256, 256, 128], skylder: [712, 256, 200, 256], anker: [456, 384, 128, 128], purring: [584, 384, 128, 128], hvit: [896, 0, 128, 128] } as const;
type Lapp = keyof typeof ARK;
const ark = () => once('beist:ark', () => canvasTex(1024, 512, (g) => {
  const F = (px: number, s = '900') => `${s} ${px}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`, r = new Rng(4);
  const felt = (n: Lapp, bg: string | null, f: (w: number, h: number) => void) => { const [x, y, w, h] = ARK[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = g.lineJoin = 'round'; f(w, h); g.restore(); };
  const skriv = (s: string, x: number, y: number, px: number, c: string, rot = 0, w = '900') => { g.save(); g.translate(x, y); g.rotate(rot); g.font = F(px, w); g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
  const slitt = (w: number, h: number, n: number) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(60,44,28,${r.range(0.05, 0.22)})`; g.beginPath(); g.ellipse(r.next() * w, r.next() * h, r.range(1, 7), r.range(1, 5), r.next() * 3, 0, TAU); g.fill(); } };
  felt('hvit', '#ffffff', () => {});
  felt('kai', '#1d56a5', (w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(10, 10, w - 20, h - 20); skriv('KAI', w / 2, h * 0.46, 92, '#fff'); skriv('(ekte)', w / 2, h * 0.8, 27, '#fff', 0, '700'); slitt(w, h, 20); });
  felt('gratis', '#26302c', (w, h) => { g.strokeStyle = '#a9773f'; g.lineWidth = 20; g.strokeRect(0, 0, w, h); skriv('GRATIS', w / 2, h * 0.27, 70, '#fff7e0', -0.03); skriv('KAFFFE', w / 2, h * 0.57, 70, '#ffd257', 0.02); skriv('bare kom helt inntil', w / 2, h * 0.84, 27, '#ffb0a8', -0.01, '700'); });
  felt('vanlig', '#fdf5dd', (w, h) => { g.strokeStyle = '#b3382b'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); skriv('HELT VANLIG', w / 2, h * 0.36, 32, '#b3382b'); skriv('BRYGGE', w / 2, h * 0.69, 32, '#b3382b'); slitt(w, h, 14); });
  felt('utgang', '#0b7a3c', (w, h) => { skriv('UTGANG', w / 2 + 16, h * 0.54, 50, '#eafff0'); g.strokeStyle = '#eafff0'; g.lineWidth = 9; g.beginPath(); g.moveTo(38, h / 2); g.lineTo(14, h / 2); g.moveTo(24, h / 2 - 12); g.lineTo(12, h / 2); g.lineTo(24, h / 2 + 12); g.stroke(); });
  felt('telefon', '#c81f1a', (w, h) => skriv('TELEFON', w / 2, h * 0.54, 60, '#fff6dc'));
  felt('drift', '#fffbe9', (w, h) => { skriv('UTE', w / 2, h * 0.24, 62, '#20242c', -0.06); skriv('AV', w / 2, h * 0.45, 50, '#20242c', 0.04); skriv('DRIFT', w / 2, h * 0.67, 56, '#20242c', -0.03); skriv('(ikke ta den)', w / 2, h * 0.88, 24, '#c0302a', 0.03, '700'); g.fillStyle = 'rgba(220,196,120,.85)'; g.fillRect(w / 2 - 34, 0, 68, 20); });
  felt('mor', null, (w, h) => { g.fillStyle = '#e0364e'; g.beginPath(); g.moveTo(w / 2, h * 0.86); g.bezierCurveTo(-w * 0.12, h * 0.42, w * 0.16, -h * 0.06, w / 2, h * 0.26); g.bezierCurveTo(w * 0.84, -h * 0.06, w * 1.12, h * 0.42, w / 2, h * 0.86); g.fill(); g.lineWidth = 9; g.strokeStyle = '#141a2e'; g.stroke(); g.fillStyle = '#fff0cc'; g.beginPath(); g.moveTo(6, h * 0.42); g.quadraticCurveTo(w / 2, h * 0.56, w - 6, h * 0.42); g.lineTo(w - 6, h * 0.66); g.quadraticCurveTo(w / 2, h * 0.8, 6, h * 0.66); g.closePath(); g.fill(); g.stroke(); skriv('MOR', w / 2, h * 0.612, 58, '#141a2e'); });
  felt('inkasso', '#5b3a22', (w, h) => { g.strokeStyle = '#e8bd55'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); skriv('INKASSO', w / 2, h * 0.42, 46, '#f4cf6c'); skriv('vi finner deg', w / 2, h * 0.75, 24, '#f4cf6c', 0, '700'); });
  felt('skylder', '#fffdf4', (w, h) => { skriv('DU', w / 2, 34, 42, '#c0261e'); skriv('SKYLDER', w / 2, 74, 40, '#c0261e'); g.strokeStyle = '#8b93a0'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(22, 114 + i * 21); g.lineTo(i === 4 ? 96 : r.range(120, 178), 114 + i * 21); g.stroke(); } skriv('MYE', w * 0.7, h - 28, 40, '#c0261e', -0.12); });
  felt('anker', null, (w, h) => { g.strokeStyle = '#17305c'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, 24, 13, 0, TAU); g.moveTo(w / 2, 38); g.lineTo(w / 2, h - 16); g.moveTo(w * 0.28, 52); g.lineTo(w * 0.72, 52); g.moveTo(14, h * 0.6); g.quadraticCurveTo(20, h - 14, w / 2, h - 14); g.quadraticCurveTo(w - 20, h - 14, w - 14, h * 0.6); g.stroke(); });
  felt('purring', '#ffe066', (w, h) => { skriv('3.', w / 2, h * 0.32, 48, '#20242c'); skriv('PURRING', w / 2, h * 0.68, 28, '#20242c', -0.05); });
}));
/** Flate med en lapp på, vendt mot +z. */
function lapp(n: Lapp, w: number, h: number, sx = 1, sy = 1): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, sx, sy), uv = g.getAttribute('uv'), [X, Y, W, H] = ARK[n]; for (let i = 0; i < uv.count; i++) uv.setXY(i, (X + 1 + uv.getX(i) * (W - 2)) / 1024, 1 - (Y + 1 + (1 - uv.getY(i)) * (H - 2)) / 512); return g;
}

/* ------------------------------------------------------------ materialer */
/** Våt hud med penselstrøk, flekker og porer. Ganges med fargen i punktene. */
const pels = () => once('beist:pels', () => canvasTex(512, 512, (g) => {
  const r = new Rng(17), S = 512; g.fillStyle = '#efeae2'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const over = (x: number, y: number, q: number, f: (x: number, y: number) => void) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -q && x + dx < S + q && y + dy > -q && y + dy < S + q) f(x + dx, y + dy); };
  for (let i = 0; i < 320; i++) { const x = r.next() * S, y = r.next() * S, n = r.range(24, 90), a = r.range(-0.5, 0.5), lys = r.chance(0.5), al = r.range(0.04, 0.15), w = r.range(3, 14); over(x, y, 100, (px, py) => { g.strokeStyle = lys ? `rgba(255,255,255,${al * 1.6})` : `rgba(40,34,60,${al})`; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * n * 0.5, py + Math.sin(a) * n * 0.5 + 8, px + Math.cos(a) * n, py + Math.sin(a) * n); g.stroke(); }); }
  for (let i = 0; i < 150; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(2, 9), al = r.range(0.08, 0.26), lys = r.chance(0.35); over(x, y, 14, (px, py) => { g.fillStyle = lys ? `rgba(255,255,255,${al * 1.4})` : `rgba(38,26,48,${al})`; g.beginPath(); g.ellipse(px, py, q, q * 0.8, i, 0, TAU); g.fill(); }); }
}, true));
/** Legger teksturen fra tre kanter i hvilestilling, så store, bulkete flater ikke får sømmer eller strekkmerker. */
function tredelt<T extends THREE.MeshStandardMaterial>(m: T, skala: number): T {
  const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}:3:${skala}`;
  m.onBeforeCompile = (s, r) => {
    f(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR0; varying vec3 vN0;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvR0 = position * ${skala.toFixed(3)}; vN0 = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR0; varying vec3 vN0; vec3 vekt3() { vec3 w = pow(abs(normalize(vN0)), vec3(5.0)); return w / (w.x + w.y + w.z); }')
      .replace('#include <map_fragment>', '{ vec3 w = vekt3(); diffuseColor.rgb *= texture2D(map, vR0.zy).rgb * w.x + texture2D(map, vR0.xz).rgb * w.y + texture2D(map, vR0.xy).rgb * w.z; }')
      .replace('#include <bumpmap_pars_fragment>', `uniform sampler2D bumpMap; uniform float bumpScale;
        float h3(vec3 p, vec3 w) { return texture2D(bumpMap, p.zy).x * w.x + texture2D(bumpMap, p.xz).x * w.y + texture2D(bumpMap, p.xy).x * w.z; }
        vec2 dHdxy_fwd() { vec3 w = vekt3(); float h = h3(vR0, w); return vec2(h3(vR0 + dFdx(vR0), w) - h, h3(vR0 + dFdy(vR0), w) - h) * bumpScale; }
        vec3 perturbNormalArb(vec3 p, vec3 n, vec2 d, float fd) { vec3 sx = normalize(dFdx(p.xyz)), sy = normalize(dFdy(p.xyz)), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * fd; return normalize(abs(det) * n - sign(det) * (d.x * r1 + d.y * r2)); }`);
  }; return m;
}
/** Litt eget lys i øyne og tenner, så blikket holder seg hvitt i skygge, tåke og natt. */
function lysne<T extends THREE.Material>(m: T, q: number): T { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}:l${q}`; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${q.toFixed(3)};`); }; return m; }
/** Egne utgaver for beina i skjelettet, så de aldri bytter program med vanlige mesher. rubber = tykk hud, metal = blanke tenner og øyne, thin = lapper. */
const bm = (k: MatKey): THREE.Material => once('beist:m:' + k, () => {
  if (k === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true, map: ark() });
  if (k === 'thin') return new THREE.MeshStandardMaterial({ vertexColors: true, map: ark(), emissive: '#ffffff', emissiveMap: ark(), emissiveIntensity: 0.16, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (k === 'skin') return tredelt(vaat(new THREE.MeshStandardMaterial({ vertexColors: true, map: pels(), bumpMap: hudBump(), bumpScale: 1.5, roughness: 0.38 }), { rim: 0.9, blank: 1.1, tynn: 0.4 }), 1.05);
  if (k === 'rubber') return tredelt(vaat(new THREE.MeshStandardMaterial({ vertexColors: true, map: pels(), bumpMap: hudBump(), bumpScale: 4.5, roughness: 0.38 }), { rim: 0.9, blank: 0.8, tynn: 0.12 }), 0.26);
  if (k === 'metal') return lysne(vaat(matClone(k, { roughness: 0.16, metalness: 0 }), { rim: 0.6, blank: 1 }), 0.17);
  if (k === 'gloss') return vaat(matClone(k, { roughness: 0.16, metalness: 0 }), { rim: 0.6, blank: 1 });
  return matClone(k);
});

/* ------------------------------------------------------------ skjelett */
type Vekt = (x: number, y: number, z: number) => readonly [number, number, number];
interface Bein { par: number; p: V3; r?: V3 }
/** Tegner deler rundt et skjelett i hvilestilling. */
class Rigg {
  bein: Bein[] = []; hvile: THREE.Matrix4[] = []; private deler = new Map<MatKey, THREE.BufferGeometry[]>();
  ben(p: V3, par = -1, r?: V3) { const m = placeMatrix({ p, r }); if (par >= 0) m.premultiply(this.hvile[par]!); this.hvile.push(m); return this.bein.push({ par, p, r }) - 1; }
  /** Stive deler, tegnet i beinets eget rom. */
  fast(i: number, f: (b: Build) => void) { const b = new Build(); b.at({ m: this.hvile[i]! }, () => f(b)); return this.ta(b, () => [i, i, 0]); }
  /** Myke deler i modellens rom: [bein a, bein b, andel b]. */
  myk(w: Vekt, f: (b: Build) => void) { const b = new Build(); f(b); return this.ta(b, w); }
  private ta(b: Build, w: Vekt) {
    for (const [k, g] of b.geos()) {
      const p = g.getAttribute('position'), n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const [a, c, q] = w(p.getX(i), p.getY(i), p.getZ(i)); si[i * 4] = a; si[i * 4 + 1] = c; sw[i * 4] = 1 - q; sw[i * 4 + 1] = q; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const l = this.deler.get(k); if (l) l.push(g); else this.deler.set(k, [g]);
    } return this;
  }
  ferdig() { return [...this.deler].map(([k, l]) => [k, mergeGeometries(l)!] as const); }
}
/** Lys som ikke er lapper må peke på det hvite hjørnet i arket. */
const HV: PartOpts = { ao: 0 }; const hvitUv = (g: THREE.BufferGeometry) => { const uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.9375, 0.875); return g; };
const lys = (g: THREE.BufferGeometry) => { const q = g.getAttribute('uv') ? g : (g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2)), g); return hvitUv(q); };
interface Figur<T> { group: THREE.Group; b: THREE.Bone[]; m: Partial<Record<MatKey, THREE.SkinnedMesh>>; i: T }
/** Reiser et nytt eksemplar. Geometri og hvilestilling deles, bare beina er egne. */
function reis<T>(key: string, lag: (r: Rigg) => T, c: V3, R: number, mats: Partial<Record<MatKey, THREE.Material>> = {}, skygge = true): Figur<T> {
  const k = once('beist:' + key, () => { const r = new Rigg(), i = lag(r); return { i, bein: r.bein, geo: r.ferdig(), inv: r.hvile.map((m) => m.clone().invert()) }; });
  const group = new THREE.Group(), b = k.bein.map((d) => { const o = new THREE.Bone(); o.position.set(...d.p); if (d.r) o.rotation.set(...d.r); return o; }); k.bein.forEach((d, i) => (d.par < 0 ? group : b[d.par]!).add(b[i]!));
  const sk = new THREE.Skeleton(b, k.inv), m: Figur<T>['m'] = {}; for (const [n, g] of k.geo) { const x = new THREE.SkinnedMesh(g, mats[n] ?? bm(n)); x.bind(sk, _I); x.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), R); x.castShadow = skygge && n !== 'glow' && n !== 'thin'; x.receiveShadow = n !== 'glow'; group.add(x); m[n] = x; }
  return { group, b, m, i: k.i };
}
const _I = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const C = (h: string) => new THREE.Color(h);

/** Myk kurve gjennom noen punkter, slås opp med lengde. Rett fram utenfor endene. */
class Bane {
  readonly P: THREE.Vector3[]; n = 0; len = 0; private s: Float32Array; private xyz: Float32Array; private N = 0;
  constructor(max: number, private sub = 8) { this.P = Array.from({ length: max }, () => new THREE.Vector3()); this.s = new Float32Array(max * sub + 1); this.xyz = new Float32Array((max * sub + 1) * 3); }
  sett(i: number, x: number, y: number, z: number) { this.P[i]!.set(x, y, z); if (i >= this.n) this.n = i + 1; return this.P[i]!; }
  bygg() {
    const { P, n, sub, xyz, s } = this; let k = 0, L = 0;
    for (let i = 0; i < n - 1; i++) {
      const p1 = P[i]!, p2 = P[i + 1]!, p0 = i ? P[i - 1]! : _a.copy(p1).multiplyScalar(2).sub(p2), p3 = i < n - 2 ? P[i + 2]! : _b.copy(p2).multiplyScalar(2).sub(p1), d1 = Math.max(1e-3, Math.sqrt(p1.distanceTo(p2))), d0 = Math.max(1e-3, Math.sqrt(p0.distanceTo(p1))), d2 = Math.max(1e-3, Math.sqrt(p2.distanceTo(p3)));
      for (let q = i ? 1 : 0; q <= sub; q++) { const t = q / sub, t2 = t * t, t3 = t2 * t; for (let a = 0; a < 3; a++) { const x0 = p0.getComponent(a), x1 = p1.getComponent(a), x2 = p2.getComponent(a), x3 = p3.getComponent(a), m1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1, m2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1; xyz[k * 3 + a] = x1 + m1 * t + (-3 * x1 + 3 * x2 - 2 * m1 - m2) * t2 + (2 * x1 - 2 * x2 + m1 + m2) * t3; } if (k) L += Math.hypot(xyz[k * 3]! - xyz[k * 3 - 3]!, xyz[k * 3 + 1]! - xyz[k * 3 - 2]!, xyz[k * 3 + 2]! - xyz[k * 3 - 1]!); s[k++] = L; }
    } this.N = k; this.len = L; return this;
  }
  ved(l: number, out: THREE.Vector3) {
    const { s, xyz, N } = this; let i = 0; if (l >= this.len) i = N - 2; else if (l > 0) { let a = 0, b = N - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m]! <= l) a = m; else b = m; } i = a; }
    const t = (l - s[i]!) / Math.max(1e-5, s[i + 1]! - s[i]!), o = i * 3; return out.set(xyz[o]! + (xyz[o + 3]! - xyz[o]!) * t, xyz[o + 1]! + (xyz[o + 4]! - xyz[o + 1]!) * t, xyz[o + 2]! + (xyz[o + 5]! - xyz[o + 2]!) * t);
  }
}
/** Én fjær: dingler, spretter og roer seg. */
class Fjaer { x = 0; v = 0; constructor(private k = 120, private c = 9) {} mot(t: number, dt: number) { for (let r = dt; r > 0; r -= 0.012) { const h = Math.min(0.012, r); this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

/* ------------------------------------------------------------ øyne på skjelettet */
interface OyeCfg { r: number; p: V3; yaw?: number; pitch?: number; lokk?: Col; iris?: Col; pupill?: number; hvit?: Col }
const hette = (r: number, th: number, seg = 22) => { const g = new THREE.SphereGeometry(r, seg, 6, 0, TAU, 0, th); g.rotateX(-Math.PI / 2); return g; };
interface OyeBen { ball: number; pup: number; lokk: number; ned: number }
/** Digert googly-øye mot -z. Hvitt, iris og pupill i 'metal', øyelokk i hud. */
function oye(r: Rigg, par: number, o: OyeCfg, hud: MatKey = 'skin'): OyeBen {
  const ball = r.ben(o.p, par, [o.pitch ?? 0, o.yaw ?? 0, 0]), pup = r.ben([0, 0, 0], ball), lokk = r.ben([0, 0, 0], ball), ned = r.ben([0, 0, 0], ball), p = o.pupill ?? 0.5, vein = C('#e98d80'), W = o.hvit ?? '#fffbea';
  r.fast(ball, (b) => b.add(sph(o.r, 28, 20), 'metal', W, {}, { ao: 0.12, paint: (x, y, z, c) => { const q = sstep(-0.35, 0.5, z / o.r) * sstep(0.1, 0.4, noise3(x / o.r * 5, y / o.r * 5, z / o.r * 2)); c.lerp(vein, q * 0.6); } }));
  r.fast(pup, (b) => { if (o.iris) b.add(hette(o.r * 1.012, p * 1.45), 'metal', o.iris, {}, { ao: 0, paint: (x, y, _z, c) => c.multiplyScalar(0.72 + 0.4 * Math.abs(Math.sin(Math.atan2(y, x) * 7))) }); b.add(hette(o.r * 1.026, p), 'metal', '#0d0b12', {}, { ao: 0 }); b.add(hette(o.r * 1.04, p * 0.3, 12), 'metal', '#ffffff', { r: [p * 0.52, p * 0.46, 0] }, { ao: 0 }); });
  if (o.lokk) for (const [i, s] of [[lokk, 1], [ned, -1]] as const) r.fast(i, (b) => { b.add(new THREE.SphereGeometry(o.r * (s > 0 ? 1.075 : 1.06), 26, 9, 0, TAU, 0, Math.PI / 2), hud, o.lokk!, { r: s < 0 ? [Math.PI, 0, 0] : [0, 0, 0] }); b.add(tor(o.r * 1.045, o.r * 0.055, 30, 7), hud, C(typeof o.lokk === 'string' ? o.lokk : '#888').multiplyScalar(0.72).getStyle(), { r: [Math.PI / 2, 0, 0] }); });
  return { ball, pup, lokk, ned };
}
/** Styrer blikk og øyelokk for et sett øyne. x og y er blikket, lukk 0 = oppsperret, 1 = igjen. */
class Blikk {
  x = 0; y = 0; lukk = 0.2; ned = 0; skjel = 0; private fx: Fjaer[]; private fy: Fjaer[]; private bT = 1.5; private nu = 0;
  constructor(private b: THREE.Bone[], private o: OyeBen[], stiv = 90) { this.fx = o.map((_, i) => new Fjaer(stiv * (1 + i * 0.25), 7 + i)); this.fy = o.map((_, i) => new Fjaer(stiv * (1 + i * 0.2), 6 + i)); }
  dytt(vx: number, vy: number) { for (let i = 0; i < this.fx.length; i++) { this.fx[i]!.v += vx * (1 + i * 0.4); this.fy[i]!.v += vy * (1 - i * 0.3); } }
  update(dt: number) {
    if ((this.bT -= dt) < -0.14) this.bT = 1.6 + Math.random() * 4; const w = this.bT < 0 ? 1 : this.lukk; this.nu = damp(this.nu, w, 18, dt);
    this.o.forEach((o, i) => { const s = i % 2 ? 1 : -1; this.b[o.pup]!.rotation.set(clamp(this.fy[i]!.mot(this.y, dt), -1.1, 1.1), clamp(-this.fx[i]!.mot(this.x, dt) + s * this.skjel, -1.1, 1.1), 0, 'YXZ'); this.b[o.lokk]!.rotation.x = mix(1.2, -0.5, this.nu); this.b[o.ned]!.rotation.x = mix(-1.35, -0.42, Math.max(this.ned, sstep(0.5, 1, this.nu))); });
  }
}
/** Vanndråper: samme partikler som røyken, bare blanke og dråpeformede. */
const draaper = (n: number) => { const p = new Puffs(n, '#c9edf6'); p.mesh.geometry = once('beist:draape', () => { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.7, 1.25, 0.7); const c = new Float32Array(g.getAttribute('position').count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }); (p.mesh.material as THREE.MeshStandardMaterial).setValues({ roughness: 0.05, emissive: '#2a6f86', emissiveIntensity: 0.12, transparent: true, opacity: 0.55, depthWrite: false }); return p; };

/* ------------------------------------------------------------ blekksprutarmen */
const AN = 27, AL = 5.8, Al = AL / (AN - 1), armR = (u: number) => 0.3 * Math.pow(Math.max(0, 1 - u), 0.7) + 0.034, klubbe = (u: number) => Math.exp(-(((u - 0.885) / 0.07) ** 2));
const armRigg = (r: Rigg) => {
  const bein = Array.from({ length: AN }, (_, i) => r.ben([0, i * Al, 0])), w: Vekt = (_x, y) => { const f = clamp(y / Al, 0, AN - 1.001), i = Math.floor(f); return [i, i + 1, sstep(0, 1, f - i)]; };
  const M = 24, N = 104, rows: V3[][] = []; for (let j = 0; j <= N; j++) { const u = j / N, k = klubbe(u), q = armR(u) * (u > 0.985 ? Math.sqrt(Math.max(0, (1 - u) / 0.015)) : 1), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU, s = Math.sin(a), c = Math.cos(a); row.push([c * q * (1 + 1.15 * k), u * AL, s * q * (s < 0 ? 0.72 - 0.2 * k : 1 - 0.15 * k)]); } rows.push(row); }
  const rygg = C('#7c1638'), side = C('#d2443f'), under = C('#ffd3a6'), mork = C('#4a0f30'), tupp = C('#ff8a6a');
  r.myk(w, (b) => {
    b.add(lump(grid(rows), 0.016, 4.2), 'skin', '#fff', {}, { ao: 0, paint: (x, y, z, c, nx, _ny, nz) => { const u = y / AL, s = nz / Math.max(0.2, Math.hypot(nx, nz)); c.copy(rygg).lerp(side, sstep(0.75, -0.35, s) * 0.85); const f = noise3(x * 7, y * 4.2, z * 7), g = noise3(x * 13 + 9, y * 8, z * 13); if (s > -0.45) { c.lerp(mork, sstep(0.18, 0.42, f) * 0.75); c.lerp(tupp, sstep(0.3, 0.5, g) * 0.6); } c.lerp(under, sstep(-0.42, -0.78, s)); c.lerp(tupp, sstep(0.74, 1, u) * 0.45); c.multiplyScalar(0.7 + 0.34 * sstep(0.1, 0.5, u)); } });
    const kopp = latheS([[0, -0.1], [0.42, -0.02], [0.66, 0.2], [0.84, 0.34], [1.0, 0.24], [0.98, 0], [0.8, -0.35]], 11, 7), lys0 = C('#fff0d8'), dyp = C('#c4506a');
    let y = 0.5; for (let i = 0; y < AL * 0.975; i++) { const u = y / AL, k = klubbe(u), q = armR(u), s = i % 2 ? 1 : -1, R = q * (0.4 + 0.2 * k) * (i % 5 === 2 ? 1.15 : 1); b.add(kopp, 'skin', '#fff', { p: [s * q * (0.43 + 0.62 * k), y, -q * (0.66 - 0.18 * k)], r: [-Math.PI / 2, 0, -s * (0.36 - 0.2 * k)], s: [R, R * 0.8, R] }, { ao: 0, paint: (x, yy, z, c) => { const d = Math.hypot(x - s * q * (0.43 + 0.62 * k), yy - y) / R; void z; c.copy(dyp).lerp(lys0, sstep(0.35, 0.8, d)); } }); y += R * 1.02 + 0.012; }
    const rn = new Rng(5); for (let i = 0; i < 30; i++) { const u = 0.1 + rn.next() ** 1.6 * 0.5, a = rn.range(0.1, 3.0), q = armR(u) * 0.97, R = rn.range(0.022, 0.06); b.add(latheS([[0, 0.25], [0.36, 0.3], [0.5, 0.72], [0.62, 0.62], [1, 0], [0.9, -0.2]], 9, 8), 'skin', i % 4 ? '#e9e2cf' : '#b9c7bd', { p: [Math.cos(a) * q, u * AL, Math.sin(a) * q], r: [Math.PI / 2, 0, a - Math.PI / 2], s: [R, R * 1.1, R] }, { ao: 0.1, paint: (x, yy, z, c) => { if (Math.hypot(x - Math.cos(a) * q, yy - u * AL, z - Math.sin(a) * q) < R * 0.42) c.set('#3a2b38'); } }); }
    // Klokka til forrige eier
    const wu = 0.635, R = armR(wu); for (const d of [-0.022, 0, 0.022]) b.add(tor(R * 1.02, 0.022, 30, 8), 'gloss', '#d9a92e', { p: [0, wu * AL + d, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.96, 1] });
    b.add(cyl(0.1, 0.108, 0.05, 26), 'gloss', '#f0c24a', { p: [0, wu * AL, R + 0.03], r: [Math.PI / 2, 0, 0] }); b.add(cyl(0.083, 0.083, 0.056, 26), 'gloss', '#fffbee', { p: [0, wu * AL, R + 0.031], r: [Math.PI / 2, 0, 0] }, { ao: 0 }); for (const [a, l] of [[0.5, 0.06], [2.4, 0.045]] as const) b.add(box(0.012, l, 0.006, 0), 'gloss', '#1c1a22', { p: [Math.sin(a) * l * 0.45, wu * AL + Math.cos(a) * l * 0.45, R + 0.062], r: [0, 0, -a] }); b.add(cyl(0.014, 0.014, 0.03, 8), 'gloss', '#f0c24a', { p: [0.115, wu * AL, R + 0.03], r: [0, 0, Math.PI / 2] });
    b.add(warp(lapp('anker', 0.27, 0.27, 6, 1), (v) => { v.z -= v.x * v.x * 2.4; }), 'thin', '#ffffff', { p: [0, 0.75 * AL, armR(0.75) + 0.02], r: [0, 0, Math.PI] }, { uv: true, ao: 0 });
  });
  const kul = [[0.8, 0.3], [0.73, -0.5], [0.67, 0.8]].map(([u, a], j) => { const i = Math.round(u! * (AN - 1)), q = armR(u!), k = r.ben([Math.sin(a!) * q * 0.8, 0, Math.cos(a!) * q * 0.8], bein[i]!, [Math.PI / 2, 0, 0]); r.fast(k, (b) => { b.at({ r: [0, 0, 0] }, () => { b.add(warp(sph(0.085, 16, 12), (v) => { if (v.y > 0) v.y *= 1.35; }), 'gloss', '#ff4a55', {}, { ao: 0, paint: (_x, y, _z, c) => { void y; c.offsetHSL(0, 0, 0.03); } }); if (j !== 1) for (const s of [0.7, -0.7]) b.add(box(0.13, 0.014, 0.036, 0.005), 'gloss', '#f0c48f', { p: [0, 0.113, 0], r: [0, s, 0] }); }); }); return k; });
  return { bein, kul };
};
/** rail: ripas høyde over vannet (jolla 0.48, sjarken 1.0). slap: øk for et klask i dekket. */
export function makeArm(): { group: THREE.Group; update(o: { rise: number; grip: number; hits: number; t: number; rail?: number; slap?: number }, dt: number): void } {
  const f = reis('arm', armRigg, [0, 0.5, -0.4], 4.6), { b } = f, P = b.slice(0, AN), V = P.map(() => new THREE.Vector3()), S = P.map(() => new THREE.Vector3()), B = new Bane(8), dr = draaper(26); f.group.add(dr.mesh);
  const kul = f.i.kul.map(() => new Fjaer(210, 8)); let hN = -1, sN = 0, au = 0, bolge = 9, ny = true, vrid = 0, slag = 0, hvor = 0, rO = 0; const fase = Math.random() * 20, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const pose = (i: number, a: V3, bb: V3, c: V3, d: V3, k: number, g: number, o: number) => B.sett(i, mix(mix(mix(a[0], bb[0], k), c[0], g), d[0], o), mix(mix(mix(a[1], bb[1], k), c[1], g), d[1], o), mix(mix(mix(a[2], bb[2], k), c[2], g), d[2], o));
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t + fase, R = o.rail ?? 0.48, rise = clamp(o.rise, 0, 1), opp = rise - rO; rO = rise;
      if (hN >= 0 && o.hits > hN) { au = 1; bolge = AN * 0.62; vrid = (Math.random() < 0.5 ? -1 : 1) * 1; for (let i = 6; i < AN; i++) { const q = i / AN; V[i]!.x += (Math.random() - 0.5) * 9 * q; V[i]!.y += (3 + Math.random() * 5) * q; V[i]!.z += (2 + Math.random() * 4) * q; } } hN = o.hits;
      if ((o.slap ?? 0) > sN) slag = 1; sN = o.slap ?? 0; au = Math.max(0, au - dt * 1.15); slag = Math.max(0, slag - dt * 1.6); hvor = damp(hvor, Math.sin(t * 0.7) * 0.75 + Math.sin(t * 1.9) * 0.25, 5, dt);
      const g = sstep(0, 1, o.grip) * (1 - sstep(0, 0.35, au) * 0.85), k = sstep(0.4, 0.95, rise), oy = sstep(0.05, 0.5, au), klem = g * (0.5 + 0.5 * Math.sin(t * 3.1)) * 0.05, klapp = Math.max(0, Math.sin(t * 5.2)) ** 3 * (Math.sin(t * 0.9) > 0 ? 1 : 0.2), se = Math.sin(t * 1.25), loft = Math.sin(slag * Math.PI) * 1.3, sk = Math.sin(t * 34) * au * au;
      const D = R - 0.42; // omtrent dørken
      pose(0, [0, -3.4, 0.7], [0, -3.4, 0.9], [0, -3.4, 1.0], [0, -3.4, 0.9], k, g, oy); pose(1, [0, -1.2, 0.32], [0, -1.1, 0.5], [0, -1, 0.5], [0.1, -1, 0.6], k, g, oy); pose(2, [0.06, 0.1, 0.18], [0.05, 0.35, 0.42], [0, R - 0.3, 0.16], [0.15, 0.4, 0.55], k, g, oy);
      pose(3, [-0.06, 1.0, 0.12], [0.1 * se, 1.6, 0.36], [0, R + 0.27 - klem, -0.38], [-0.2, 1.55, 0.7], k, g, oy); pose(4, [0.05, 1.8, 0.08], [0.2 * se, 2.62 + R * 0.4, -0.1], [hvor * 0.12, R + 0.02 - klem, -0.86], [0.1, 2.35, 0.3], k, g, oy);
      pose(5, [Math.sin(t * 5) * 0.1, 2.45, 0.05], [0.3 * se, 2.72 + R * 0.4, -0.82], [hvor * 0.5, D + 0.13 + loft, -1.12], [vrid * 0.45, 2.75, -0.35], k, g, oy); pose(6, [Math.sin(t * 5 + 1) * 0.2, 2.95, 0], [0.5 * se + 0.1, 2.05 + R * 0.4 + 0.2 * Math.sin(t * 2.1), -1.42], [hvor * 1.05, D + 0.12 + klapp * 0.34 + loft * 1.6, -1.42 - 0.12 * Math.cos(t * 1.3)], [vrid * 0.75 + sk * 0.4, 2.35, -0.85], k, g, oy);
      pose(7, [Math.sin(t * 5 + 2) * 0.3, 3.35, -0.02], [0.7 * Math.sin(t * 1.25 + 0.5), 1.22 + R * 0.4 + 0.3 * Math.sin(t * 2.1 + 1), -1.25], [hvor * 1.6, D + 0.16 + klapp * 0.75 + loft * 1.9, -1.5 + 0.3 * Math.sin(t * 1.1)], [vrid * 0.5 + sk * 0.8, 1.95, -0.55], k, g, oy); B.bygg();
      const ned = (1 - sstep(0, 1, rise)) * 4.1; for (let i = 0; i < AN; i++) {
        const u = i / (AN - 1), s = S[i]!, v = V[i]!; B.ved(B.len - (AN - 1 - i) * Al, _c); _c.y -= ned; _c.x += Math.sin(t * 1.7 - i * 0.42) * 0.05 * u; _c.z += Math.cos(t * 1.4 - i * 0.38) * 0.04 * u * (1 - g);
        if (ny) { s.copy(_c); v.set(0, 0, 0); continue; } const K = mix(260, 95, u) * (1 - 0.35 * sstep(0, 0.6, au)), Q = mix(20, 7.5, u); for (let q = dt; q > 0; q -= 0.011) { const h = Math.min(0.011, q); v.addScaledVector(_d.copy(_c).sub(s), K * h).multiplyScalar(1 - Math.min(0.9, Q * h)); s.addScaledVector(v, h); }
      } ny = false; bolge += dt * 26; X.set(1, 0, 0);
      for (let i = 0; i < AN; i++) {
        const e = P[i]!; Y.copy(S[Math.min(AN - 1, i + 1)]!).sub(S[Math.max(0, i - 1)]!).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); e.position.copy(S[i]!); e.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
        const dd = Math.abs(i - bolge), dd2 = Math.abs(i - (AN * 1.24 - bolge)), pu = 1 + 0.6 * Math.exp(-dd * dd * 0.35) * sstep(0, 0.3, au) + 0.35 * Math.exp(-dd2 * dd2 * 0.4) * sstep(0, 0.3, au) + 0.035 * Math.sin(t * 2.6 - i * 0.5) + klem * 1.2 * Math.exp(-(((i - 17) / 2.5) ** 2)); e.scale.set(pu, 1, pu);
      }
      f.i.kul.forEach((q, i) => b[q]!.scale.setScalar(Math.max(0.001, kul[i]!.mot(o.hits > i ? 1 : 0, dt))));
      if (rise > 0.02 && dr.tick(dt, 7 + 60 * Math.max(0, opp / dt) + 34 * au)) { const i = 10 + ((Math.random() * (AN - 11)) | 0), s = S[i]!; if (s.y > 0.1) dr.emit(s.x + (Math.random() - 0.5) * 0.2, s.y - 0.08, s.z + (Math.random() - 0.5) * 0.2, V[i]!.x * 0.3, V[i]!.y * 0.25, V[i]!.z * 0.3, 0.75, 0.022 + Math.random() * 0.026); } dr.update(dt, 9.8, false); f.group.visible = rise > 0.003;
    },
  };
}

/* ------------------------------------------------------------ sjøormen */
const SN = 46, SL = 20.5, Sl = SL / (SN - 1), ormR = (s: number) => { const u = s / SL; return (0.34 + 0.27 * sstep(0, 0.28, u)) * (1 - sstep(0.36, 1, u) * 0.93) + 0.02; };
const ormRigg = (r: Rigg) => {
  const bein = Array.from({ length: SN }, (_, i) => r.ben([0, 0, i * Sl])), w: Vekt = (_x, _y, z) => { const f = clamp(z / Sl, 0, SN - 1.001), i = Math.floor(f); return [i, i + 1, sstep(0, 1, f - i)]; };
  const G = C('#0f6b57'), G2 = C('#35b08a'), D = C('#083b3f'), B0 = C('#ffe9b8'), B1 = C('#e2a65a'), K = '#ff6a4a';
  const M = 24, N = 210, rows: V3[][] = []; for (let j = 0; j <= N; j++) { const z = j / N * SL, q = ormR(z) * (j === N ? 0.05 : 1), rib = Math.abs(Math.sin(z * Math.PI / 0.3)), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU, c = Math.cos(a), s = Math.sin(a), bu = sstep(-0.35, -0.75, s); row.push([c * q * 0.96, s * q * (s > 0 ? 1.1 : 0.94) * (1 - 0.1 * bu * (1 - Math.sqrt(rib))), z]); } rows.push(row); }
  r.myk(w, (b) => {
    b.add(warp(grid(rows, true), () => {}, true), 'skin', '#fff', {}, { ao: 0, paint: (x, y, z, c, nx, ny) => { const f = noise3(x * 3, y * 3, z * 1.6), h = noise3(x * 7, y * 7 + 5, z * 4), a = Math.atan2(nx, ny); c.copy(G).lerp(G2, sstep(0.75, -0.3, ny) * 0.75); c.lerp(D, sstep(0.05, 0.4, f) * 0.7 + sstep(0.85, 1, ny) * 0.4); c.lerp(G2, sstep(0.25, 0.5, h) * 0.5); const sk = Math.sin(a * 11 + (Math.floor(z / 0.17) % 2) * Math.PI) * Math.sin(z / 0.17 * Math.PI); c.multiplyScalar(0.93 + 0.12 * sk * sstep(-0.3, 0, ny)); const bu = sstep(-0.4, -0.66, ny); c.lerp(_kol.copy(B0).lerp(B1, sstep(0.55, 0.05, Math.abs(Math.sin(z * Math.PI / 0.3)))), bu); } });
    // Ryggkam av skeive taggfinner
    const ra = new Rng(12), finne = extrude([[-0.5, -0.1], [-0.42, 0.3], [-0.2, 0.62], [0.16, 0.9], [0.66, 1.04], [0.45, 0.72], [0.4, 0.4], [0.55, -0.1]], 0.07, 0.03); for (let z = 0.35; z < SL - 1.2; z += 0.36 + ra.next() * 0.06) { const q = ormR(z), s = (0.3 + 0.34 * sstep(0, 5, z)) * (0.35 + 0.65 * (1 - sstep(9, SL, z))) * ra.range(0.86, 1.12), y0 = q * 1.03; b.add(finne, 'skin', K, { p: [0, y0, z], r: [ra.range(-0.05, 0.05), -Math.PI / 2, 0], s: [s, s * 1.05, 1] }, { ao: 0, paint: (_x, y, _z, c) => { const h = (y - y0) / s; c.set('#ffb35c').lerp(_kol.set('#d3322f'), sstep(0.9, 0.05, h)); } }); }
    b.add(extrude([[0, -0.1], [0.5, -0.8], [1.35, -1.15], [1.0, -0.35], [1.05, 0], [1.0, 0.35], [1.35, 1.15], [0.5, 0.8], [0, 0.1]], 0.06, 0.03, true), 'skin', K, { p: [0, 0, SL - 0.75], r: [0, -Math.PI / 2, 0], s: [1, 1, 1] }, { ao: 0, paint: (_x, y, _z, c) => c.set('#d3322f').lerp(_kol.set('#ffb35c'), sstep(0.2, 1, Math.abs(y))) });
    const rn = new Rng(8); for (let i = 0; i < 46; i++) { const z = 1.5 + rn.next() * (SL - 6), a = rn.range(0.2, 2.94), q = ormR(z) * 1.0, R = rn.range(0.04, 0.1); b.add(latheS([[0, 0.25], [0.36, 0.3], [0.5, 0.72], [0.62, 0.62], [1, 0], [0.9, -0.2]], 8, 6), 'skin', i % 3 ? '#eae4d2' : '#f1b28c', { p: [Math.cos(a) * q * 0.94, Math.sin(a) * q * 1.04, z], r: [0, 0, a - Math.PI / 2], s: [R, R, R] }, { ao: 0.1 }); }
  });
  // Hodet: gammal, sur mann med bart
  const hode = r.ben([0, 0.05, -0.12]), kjeve = r.ben([0, -0.2, 0.02], hode), rod = '#5c0f22';
  r.fast(hode, (b) => {
    b.add(lump(warp(sph(1, 46, 34), (v) => { const f = -v.z; v.x *= 0.6 * (1 - 0.18 * sstep(0.1, 1, f)) * (1 + 0.1 * sstep(-0.2, -0.8, v.y)); v.z *= f > 0 ? 1.2 : 0.62; v.y = Math.max(v.y, -0.36) * 0.62 * (1 - 0.3 * sstep(0.25, 1, f)) + 0.1 * Math.exp(-((f - 0.92) ** 2) * 22); }, true), 0.03, 3.2), 'skin', '#fff', {}, { ao: 0.15, paint: (x, y, z, c) => { c.copy(G2).lerp(G, sstep(0.0, 0.45, y)); c.lerp(D, sstep(0.12, 0.42, noise3(x * 5, y * 5, z * 5)) * 0.6); c.lerp(B0, sstep(0.0, -0.2, y) * 0.8); for (const s of [-1, 1]) c.lerp(_kol.set('#ff9a78'), 0.55 * (1 - sstep(0.05, 0.24, Math.hypot(x - s * 0.47, y + 0.02, z + 0.52)))); } });
    b.add(warp(cyl(1, 1, 0.02, 28), (v) => { v.x *= 0.52; v.z *= v.z < 0 ? 1.08 : 0.4; }), 'skin', rod, { p: [0, -0.235, 0] }, { ao: 0 });
    b.add(lump(sph(0.24, 22, 16), 0.03, 7), 'skin', '#f58a72', { p: [0, 0.16, -1.16], s: [1.25, 0.95, 1.05] }, { ao: 0.1 }); for (const s of [-1, 1]) b.add(sph(0.06, 10, 8), 'metal', '#2a0e18', { p: [s * 0.12, 0.13, -1.385], s: [1, 0.8, 0.5] });
    for (const s of [-1, 1]) { // hvalrossbart, ører av finner, poser
      for (let i = 0; i < 5; i++) { const u = i / 4; b.add(warp(cap(0.105 - 0.03 * u, 0.4 - 0.08 * u, 12), (v) => { const k = 0.5 - v.y / 0.58; v.x *= 1.1 - 0.8 * k; v.z *= 1 - 0.6 * k; v.x += s * k * k * 0.26; }), 'skin', i % 2 ? '#fffaf0' : '#eee4d0', { p: [s * (0.1 + 0.38 * u), -0.17 - 0.03 * u, -1.2 + 0.42 * u * u], r: [0.25, 0, s * (0.35 + 0.5 * u)] }, { ao: 0.25 }); }
      b.add(warp(sph(0.17, 16, 10), (v) => { v.y *= 0.5; v.z *= 0.7; }), 'skin', '#1c8f73', { p: [s * 0.29, 0.12, -0.93], r: [0.3, s * 0.35, s * -0.25] });
      b.add(extrude([[0, -0.1], [0.42, -0.36], [0.62, 0.02], [0.52, 0.42], [0.16, 0.3], [0, 0.12]], 0.05, 0.025, true), 'skin', K, { p: [s * 0.52, 0.12, 0.12], r: [0, s > 0 ? -0.75 : Math.PI + 0.75, 0], s: [1, 1, 1] }, { ao: 0, paint: (x, _y, _z, c) => c.set('#ffb35c').lerp(_kol.set('#d3322f'), sstep(0.95, 0.5, Math.abs(x))) });
    }
    for (const [x, y, z, l] of [[-0.22, -0.3, -1.0, 0.16], [0.26, -0.3, -0.94, 0.24], [-0.4, -0.28, -0.66, 0.2], [0.42, -0.28, -0.6, 0.18], [0.05, -0.3, -1.08, 0.13]] as const) b.add(cone(0.055, l, 10), 'metal', '#fff3cf', { p: [x, y - l * 0.35, z], r: [Math.PI, 0, x * 0.4] });
    b.add(cone(0.06, 0.16, 10), 'gloss', '#f2c230', { p: [-0.05, -0.33, -1.07], r: [Math.PI, 0, 0.2] });
  });
  r.fast(kjeve, (b) => {
    b.add(lump(warp(sph(1, 34, 22), (v) => { const f = -v.z; v.x *= 0.52 * (1 - 0.14 * sstep(0.2, 1, f)); v.z *= f > 0 ? 1.12 : 0.5; v.y = v.y > 0 ? v.y * 0.05 : v.y * 0.27; }, true), 0.015, 4), 'skin', '#fff', {}, { ao: 0.2, paint: (x, y, z, c) => { c.copy(B0).lerp(B1, 0.35 * sstep(0.1, -0.3, y)); if (y > -0.03) c.set(rod); c.lerp(G2, sstep(0.36, 0.5, Math.abs(x)) * 0.8); void z; } });
    b.add(tube([[0, 0.03, 0.1], [0, 0.1, -0.4], [0.02, 0.05, -0.85]], 0.13, 14, 12), 'skin', '#ff7d92', { s: [1.3, 0.6, 1] }); for (const s of [-1, 1]) b.add(tube([[0, 0.02, -0.8], [s * 0.05, 0.02, -0.98], [s * 0.16, 0.06, -1.14]], 0.04, 9, 7), 'skin', '#ff7d92');
    for (const [x, z, l] of [[-0.3, -0.86, 0.3], [0.3, -0.86, 0.34], [-0.44, -0.5, 0.18], [0.45, -0.46, 0.2]] as const) b.add(cone(0.06, l, 10), 'metal', '#fff3cf', { p: [x, l * 0.38, z], r: [-0.1, 0, x * -0.3] });
    for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; b.add(warp(cap(0.092, 0.42 - Math.abs(u) * 0.35, 10), (v) => { const k = 0.5 - v.y / 0.5; v.x *= 1.1 - 0.8 * k; v.z *= 1 - 0.6 * k; }), 'skin', i % 2 ? '#fff6e2' : '#e6dcc4', { p: [u * 0.62, -0.3, -0.86 + u * u * 0.7], r: [0.15, 0, u * 0.5] }, { ao: 0.25 }); }
  });
  const oyne = [-1, 1].map((s) => oye(r, hode, { r: 0.19, p: [s * 0.25, 0.36, -0.86], yaw: s * -0.14, lokk: '#1c8f73', iris: '#ffc23a', pupill: 0.42 })), bryn = [-1, 1].map((s) => { const i = r.ben([s * 0.26, 0.52, -0.92], hode); r.fast(i, (b) => { for (let k = 0; k < 6; k++) b.add(warp(cap(0.09, 0.2, 9), (v) => { const q = 0.5 + v.y / 0.35; v.x *= 1.15 - 0.6 * q; v.z *= 1.15 - 0.6 * q; }), 'skin', k % 2 ? '#fffaf0' : '#eee4d0', { p: [(k - 2.5) * 0.085, 0.02 + (k % 2) * 0.03, -0.02], r: [-0.9, 0, (k - 2.5) * -0.16 - s * 0.35] }, { ao: 0.3 }); }); return i; });
  // Manen, i dotter som henger etter
  const man = [[0.15, 0.95], [1, 0.8], [2, 0.62], [3, 0.46]].flatMap(([i, l]) => [-1, 1].map((s) => { const n = Math.round(i!), q = ormR(n * Sl), k = r.ben([s * q * 0.35, q * 0.9, 0], bein[n]!); r.fast(k, (b) => { const rr = new Rng(n * 9 + s + 3); for (let j = 0; j < 11; j++) { const L = l! * rr.range(0.75, 1.2), a = s * (0.1 + j * 0.17); b.add(warp(cap(0.085, L, 5), (v) => { const h = 0.5 + v.y / (L + 0.17); v.x *= 1.3 - 1.15 * h; v.z *= 0.8 - 0.6 * h; v.z += h * h * L * 0.55; v.y += L * 0.42; }), 'skin', '#fff', { p: [s * j * 0.026, -j * 0.02, rr.range(-0.12, 0.12)], r: [0.5 + rr.range(-0.15, 0.15), 0, -a * 1.05] }, { ao: 0.1, paint: (_x, y, _z, c) => { void y; c.set(['#e23b32', '#ff6a4a', '#ff8f52'][j % 3]!); } }); } }); return k; }));
  return { bein, hode, kjeve, oyne, bryn, man };
};
const _kol = new THREE.Color();
export function makeSerpent(): ReturnType<BeastModels['makeSerpent']> {
  const f = reis('orm', ormRigg, [0, 0, 0], 60), { b, i: I } = f, B = new Bane(18), Yn = new Float32Array(SN), blikk = new Blikk(b, I.oyne, 70), p = Array.from({ length: SN }, () => new THREE.Vector3()), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), man = I.man.map(() => new Fjaer(60, 5)), kj = new Fjaer(170, 11), hq = new THREE.Quaternion(), hp = new THREE.Vector3(), dr = draaper(26), hv = new THREE.Vector3(); f.group.add(dr.mesh); let ny = true, brol = 0, bT = 1, snu = 0, sint = 0; for (const m of Object.values(f.m)) m!.frustumCulled = false;
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t, n = Math.min(18, o.path.length); if (n < 3) return; B.n = 0; for (let i = 0; i < n; i++) { const q = o.path[i]!; B.sett(i, q[0], q[1], q[2]); } B.bygg(); sint = damp(sint, clamp(o.angry, 0, 1), 5, dt);
      // Banen kommer i rykk på 40 cm, så høyden siles per ledd
      for (let i = 0; i < SN; i++) { const s = i * Sl, q = p[i]!; B.ved(s, q); Yn[i] = ny ? q.y : damp(Yn[i]!, q.y, 9, dt); q.y = Yn[i]! + (0.95 + sint * 0.75) * (1 - sstep(0, 3.9, s)) + 0.1 * Math.sin(t * 2 - s * 0.9); }
      Y.set(0, 1, 0); for (let i = SN - 1; i >= 0; i--) { Z.copy(p[Math.min(SN - 1, i + 1)]!).sub(p[Math.max(0, i - 1)]!).normalize(); Y.y += 0.6; Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); const e = b[I.bein[i]!]!; e.position.copy(p[i]!); e.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); const q = 1 + 0.03 * Math.sin(t * 2.2 - i * 0.6); e.scale.set(q, q, 1); }
      // Hodet snur seg mot innsida av svingen, der båten er
      const a = o.path[0]!, c = o.path[Math.min(2, n - 1)]!, d = o.path[Math.min(5, n - 1)]!, kr = (c[0] - a[0]) * (d[2] - c[2]) - (c[2] - a[2]) * (d[0] - c[0]); snu = damp(snu, clamp(kr * 0.16, -1, 1) * (0.9 + 0.25 * sint + 0.15 * Math.sin(t * 0.9)), 3, dt); Z.set(a[0] - c[0], 0, a[2] - c[2]).normalize(); const yaw = Math.atan2(-Z.x, -Z.z) + snu;
      if ((bT -= dt) < 0) { bT = sint > 0.45 ? 2.2 + Math.random() * 1.6 : 5 + Math.random() * 5; brol = 1; } brol = Math.max(0, brol - dt / (sint > 0.45 ? 1.3 : 0.7)); const rop = Math.sin(Math.min(1, brol * 1.25) * Math.PI) ** 0.6 * (0.25 + 0.75 * sint), h = b[I.hode]!; _e.set(-0.08 + 0.1 * Math.sin(t * 1.7) - rop * 0.18 + sint * 0.12, yaw, 0.09 * Math.sin(t * 1.3) + rop * 0.07 * Math.sin(t * 40), 'YXZ'); hq.setFromEuler(_e); hp.copy(p[0]!); hp.y += 0.12; if (ny) { h.position.copy(hp); h.quaternion.copy(hq); } else { h.position.copy(hp); h.quaternion.slerp(hq, 1 - Math.exp(-10 * dt)); }
      b[I.kjeve]!.rotation.x = -kj.mot(0.05 + 0.04 * Math.sin(t * 2.3) + rop * 0.95 + sint * 0.1, dt); I.bryn.forEach((q, i) => { const s = i ? 1 : -1; b[q]!.rotation.z = s * mix(0.2, 0.62, sint) + 0.04 * Math.sin(t * 3 + i); b[q]!.position.y = 0.52 - 0.07 * sint + 0.09 * rop; });
      hv.copy(h.position).sub(_c.copy(hp)); blikk.x = clamp(Math.sin(t * 0.6) * 0.25 + (sint > 0.3 ? 0 : 0.2 * Math.sin(t * 1.7)), -0.5, 0.5); blikk.y = -0.18; blikk.lukk = mix(0.42, 0.24, sint) - rop * 0.2; blikk.ned = 0.45; blikk.update(dt);
      I.man.forEach((q, i) => { const s = i % 2 ? 1 : -1, r = man[i]!; r.mot(0.35 * sint + 0.45 * rop, dt); b[q]!.rotation.set(-r.x * 0.9 + 0.1 * Math.sin(t * 2.6 - i * 0.5), 0, s * -0.1 * Math.sin(t * 2.1 - i * 0.4)); const g = 1 + 0.22 * Math.max(0, r.x); b[q]!.scale.setScalar(g); });
      if (dr.tick(dt, 16)) { const i = (Math.random() * SN * 0.7) | 0, q = p[i]!; if (q.y > 0.2) dr.emit(q.x, q.y - ormR(i * Sl) * 0.7, q.z, (Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8, 0.7, 0.05 + Math.random() * 0.05); } dr.update(dt, 9.8, false); ny = false;
    },
  };
}

/* ------------------------------------------------------------ den falske kaia og det som holder den */
/** Halvskål i breddeplan. H > 0 er oppe, H < 0 nede. */
const skaal = (X: number, zf: number, zb: number, H: number, inne: boolean, n = 24, m = 52, y0 = 0): THREE.BufferGeometry => { const R: V3[][] = []; for (let j = 0; j <= n; j++) { const E = j / n * Math.PI / 2, c = Math.pow(Math.cos(E), 0.72) + 1e-4, row: V3[] = []; for (let i = 0; i <= m; i++) { const a = i / m * TAU, ca = Math.cos(a); row.push([X * Math.sin(a) * c * (1 - 0.1 * sstep(0, 1, -ca)), y0 + H * Math.sin(E), -ca * (ca > 0 ? zf : zb) * c]); } R.push(row); } return grid(R, (H < 0) !== inne); };
const leppe = (a: number, X: number, zf: number, zb: number): [number, number] => { const ca = Math.cos(a); return [X * Math.sin(a) * (1 - 0.1 * sstep(0, 1, -ca)), -ca * (ca > 0 ? zf : zb)]; };
/** Tann med fot i origo og spiss mot +y, litt krum. */
const tann = (R: number, L: number, k: number) => warp(latheS([[0, L], [R * 0.26, L * 0.82], [R * 0.6, L * 0.46], [R * 0.92, L * 0.06], [R * 0.8, -L * 0.12]], 9, 6), (v) => { v.z += k * (Math.max(0, v.y) / L) ** 2; v.x *= 1.12; });
const KN = 9, HENGSEL: V3 = [0, 0.2, 6.4];
const lokkRigg = (r: Rigg) => {
  const kropp = r.ben([0, 0, 0]), over = r.ben(HENGSEL, kropp), under = r.ben(HENGSEL, kropp), O: Vekt = () => [over, over, 0], U: Vekt = () => [under, under, 0], K: Vekt = () => [kropp, kropp, 0];
  const brun = C('#8a4526'), mork = C('#3a1c1e'), krem = C('#e9b777'), oliven = C('#5d5a2c'), buk = C('#d8a778'), gane = C('#c2385a'), svelg = C('#2a0716'), lep = '#5a2420';
  const hud = (x: number, y: number, z: number, c: THREE.Color, _nx: number, ny: number) => { const a = noise3(x * 0.42, y * 0.42, z * 0.42), b = noise3(x * 1.1 + 7, y * 1.1, z * 1.1), d = noise3(x * 2.6, y * 2.6 + 3, z * 2.6); c.copy(brun).lerp(oliven, sstep(0.0, 0.5, a) * 0.7).lerp(buk, sstep(0.1, -0.7, ny) * 0.55); c.lerp(mork, sstep(0.12, 0.36, b) * 0.75); c.lerp(krem, sstep(0.3, 0.48, d) * 0.8); };
  const kjott = (x: number, y: number, z: number, c: THREE.Color) => { c.copy(gane).lerp(svelg, sstep(-1.5, 5.2, z) * 0.92); c.multiplyScalar(0.8 + 0.28 * Math.sin(z * 4.2 + Math.abs(x) * 0.8 + noise3(x, y, z) * 1.5)); c.lerp(_kol.set('#ff9aa8'), sstep(0.25, 0.5, noise3(x * 1.4, y * 1.4, z * 1.4)) * 0.25); };
  const vorte = (b: Build, p: V3, R: number, i: number) => b.add(lump(warp(sph(R, R > 0.3 ? 12 : 8, R > 0.3 ? 9 : 5), (v) => { v.y *= 1.15; }), R * 0.2, 2.2 / R, i), 'rubber', i % 3 ? '#a45a32' : '#d79a5c', { p }, { ao: 0.25 });
  const rn = new Rng(31), utpaa = (a: number, E: number, X: number, zf: number, zb: number, H: number): V3 => { const c = Math.pow(Math.cos(E), 0.72), [x, z] = leppe(a, X, zf, zb); return [x * c, 0.15 + H * Math.sin(E), z * c]; };
  r.myk(O, (b) => {
    b.add(lump(skaal(6.35, 7.7, 7.2, 5.5, false, 22, 48, 0.1), 0.3, 0.75), 'rubber', '#fff', {}, { ao: 0.1, paint: hud }); b.add(lump(skaal(5.75, 7.1, 6.6, 4.75, true, 16, 40, 0.05), 0.12, 0.9), 'rubber', '#fff', {}, { ao: 0, paint: kjott });
    b.add(lump(tube(Array.from({ length: 28 }, (_, i) => { const [x, z] = leppe(i / 28 * TAU, 6.1, 7.45, 6.9); return [x, 0.12 + 0.28 * Math.cos(i / 28 * TAU * 3) * 0.4, z] as V3; }), 0.44, 72, 9, true), 0.1, 1.4), 'rubber', lep, {}, {});
    for (let i = 0; i < 60; i++) vorte(b, utpaa(rn.range(-2.2, 2.2), rn.range(0.12, 1.25), 6.42, 7.8, 7.2, 5.6), rn.range(0.12, 0.44), i);
    for (const s of [-1, 1]) { b.add(lump(warp(sph(1, 24, 18), (v) => { if (v.y < 0) { v.x *= 1 + v.y * 0.3; v.z = (v.z - 0.1) * (1 + v.y * 0.35) + 0.1; v.y *= 0.8; } }), 0.14, 2.2, s + 2), 'rubber', '#fff', { p: [s * 2.65, 5.0, -3.9], s: [1.95, 1.7, 2.0] }, { paint: hud }); b.add(lump(tube([[s * 0.75, 7.0, -5.1], [s * 2.1, 7.7, -5.35], [s * 3.7, 7.25, -4.7], [s * 4.45, 6.2, -3.9]], 0.34, 18, 9), 0.1, 2), 'rubber', '#4a2220', {}, {}); }
    // Nesebor, og en tapper liten blomst
    for (const s of [-1, 1]) { b.add(tor(0.26, 0.13, 16, 8), 'rubber', '#a45a32', { p: [s * 0.75, 3.15, -6.75], r: [0.7, s * -0.15, 0], s: [1, 0.8, 1] }); b.add(sph(0.24, 12, 8), 'rubber', '#1d0a10', { p: [s * 0.75, 3.12, -6.65] }); }
    // Tenner, tannregulering og en gulltann
    const N = 25; for (let i = 0; i < N; i++) { const a = (i / (N - 1) - 0.5) * 4.3 + rn.range(-0.03, 0.03), [x, z] = leppe(a, 5.95, 7.3, 6.7), L = (i % 2 ? 1.15 : 1.75) * rn.range(0.8, 1.2) * (1 - 0.35 * sstep(1, 2.1, Math.abs(a))), R = 0.24 + L * 0.075, gull = i === 14; b.add(tann(R, L, 0.32), 'metal', gull ? '#f5bc2f' : '#fff', { p: [x, 0.14, z], r: [Math.PI, a + Math.PI, 0] }, { ao: 0.1, paint: (_x, y, _z, c) => { if (!gull) c.set('#fff4d2').lerp(_kol.set('#a8843f'), sstep(-L * 0.35, 0.2, y) * 0.75); } }); if (Math.abs(a) < 0.95 && !gull) b.add(box(0.2, 0.2, 0.1, 0.03), 'metal', '#c3d3dd', { p: [x * 1.045, -0.42, z * 1.045 - 0.02], r: [0, -a, 0] }); }
    b.add(tube(Array.from({ length: 11 }, (_, i) => { const [x, z] = leppe((i / 10 - 0.5) * 1.95, 6.26, 7.68, 6.7); return [x, -0.42 + 0.05 * (i % 2), z] as V3; }), 0.04, 40, 6), 'metal', '#dfeaf0');
    for (let i = 0; i < 26; i++) { const p = utpaa(rn.range(-1.9, 1.9), rn.range(0.3, 1.2), 6.55, 7.95, 7.2, 5.72); b.add(lys(sph(rn.range(0.05, 0.12), 8, 6)), 'glow', i % 3 ? '#6ff2dc' : '#c8ff8a', { p }, { uv: true, ao: 0 }); }
    b.add(lapp('utgang', 2.0, 1.0), 'glow', '#ffffff', { p: [0, 2.75, 2.5], r: [0, Math.PI, 0.05] }, { uv: true, ao: 0 }); b.add(box(2.12, 1.12, 0.12, 0.03), 'metal', '#2b3438', { p: [0, 2.75, 2.59], r: [0, 0, -0.05] }); for (const s of [-1, 1]) b.add(cyl(0.02, 0.02, 1.4, 5), 'metal', '#98a6ad', { p: [s * 0.8, 3.95, 2.57] });
  });
  r.myk(U, (b) => {
    b.add(lump(skaal(6.6, 8.2, 7.2, -3.4, false, 11, 36, -0.1), 0.24, 0.8, 4), 'rubber', '#fff', {}, { ao: 0.1, paint: (x, y, z, c, nx, ny) => { hud(x, y, z, c, nx, ny); c.lerp(buk, 0.45); } }); b.add(lump(skaal(6.0, 7.55, 6.6, -2.7, true, 10, 36, -0.1), 0.1, 0.9, 2), 'rubber', '#fff', {}, { ao: 0, paint: kjott });
    b.add(lump(tube(Array.from({ length: 28 }, (_, i) => { const [x, z] = leppe(i / 28 * TAU, 6.35, 7.95, 6.9); return [x, -0.16, z] as V3; }), 0.5, 64, 8, true), 0.12, 1.4), 'rubber', lep, {}, {});
    const N = 23; for (let i = 0; i < N; i++) { const a = (i / (N - 1) - 0.5) * 4.4 + rn.range(-0.03, 0.03), [x, z] = leppe(a, 6.2, 7.8, 6.7), q = sstep(0.25, 0.75, Math.abs(a)), L = mix(0.8, i % 2 ? 1.9 : 2.6, q) * rn.range(0.85, 1.15); b.add(tann(0.22 + L * 0.075, L, -0.3), 'metal', '#fff', { p: [x, -0.05, z], r: [0, -a + Math.PI, 0] }, { ao: 0.1, paint: (_x, y, _z, c) => c.set('#fff4d2').lerp(_kol.set('#a8843f'), sstep(L * 0.3, -0.1, y) * 0.75) }); }
    const [bx, bz] = leppe(1.0, 6.2, 7.8, 6.7); b.add(tor(0.52, 0.17, 26, 10), 'metal', '#fff', { p: [bx, 1.05, bz], r: [Math.PI / 2 + 0.3, 0.2, 0] }, { ao: 0.2, paint: (x, _y, z, c) => c.set(Math.sin(Math.atan2(z - bz, x - bx) * 4) > 0 ? '#ff5a2c' : '#fffaf0') });
    for (let i = 0; i < 24; i++) { const a = rn.range(-1.9, 1.9), [x, z] = leppe(a, 6.75, 8.35, 7.2); vorte(b, [x, rn.range(-1, -0.2), z], rn.range(0.12, 0.34), i); }
  });
  r.myk(K, (b) => {
    b.add(lump(warp(sph(1, 30, 20), (v) => { const k = sstep(0, 1, v.z); v.x *= 5.6 * (1 - 0.62 * k); v.y *= (v.y > 0 ? 5.0 : 4.6) * (1 - 0.6 * k); v.z *= v.z > 0 ? 11.5 : 4; }, true), 0.32, 0.6, 3), 'rubber', '#fff', { p: [0, -0.4, 8.2] }, { ao: 0.15, paint: (x, y, z, c, nx, ny) => { hud(x, y, z, c, nx, ny); c.lerp(_kol.copy(gane).lerp(svelg, 0.55), sstep(7.4, 6.6, z)); } });
    b.add(sph(1, 22, 16), 'wood', '#070108', { p: [0, 1.0, 4.75], s: [2.3, 1.9, 0.9] }, { ao: 0 });
    for (let i = 0; i < 7; i++) b.add(warp(cone(0.32, 2.7 - i * 0.18, 7), (v) => { v.z += (v.y + 1) ** 2 * 0.12; }), 'rubber', '#fff', { p: [0, 4.9 - i * 0.36 - (i > 4 ? (i - 4) * 0.25 : 0), 6.2 + i * 1.5], r: [0.35, 0, rn.range(-0.1, 0.1)] }, { paint: (_x, y, _z, c) => c.copy(mork).lerp(krem, sstep(4.6, 6.4, y)) });
    b.add(extrude([[0, -0.7], [1.8, -2.9], [3.4, -3.3], [3.0, -1.2], [3.3, 0], [3.0, 1.2], [3.4, 3.3], [1.8, 2.9], [0, 0.7]], 0.3, 0.1, true), 'rubber', '#6e3322', { p: [0, 0.3, 18.8], r: [0, -Math.PI / 2, 0] }, {});
    for (const s of [-1, 1]) b.add(extrude([[0, -0.9], [2.1, -1.6], [3.5, -0.9], [3.7, 0.5], [2.4, 1.5], [0, 0.9]], 0.3, 0.1, true), 'rubber', '#6e3322', { p: [s * 4.9, -0.6, 8.6], r: [Math.PI / 2 - 0.3, 0, s > 0 ? -0.35 : Math.PI + 0.35] }, {});
  });
  const oyne = [oye(r, over, { r: 1.28, p: [-2.6, 6.15 - HENGSEL[1], -5.2 - HENGSEL[2]], lokk: '#8a4526', iris: '#ffd23c', pupill: 0.34 }, 'rubber'), oye(r, over, { r: 1.62, p: [2.7, 6.35 - HENGSEL[1], -5.15 - HENGSEL[2]], lokk: '#8a4526', iris: '#ffd23c', pupill: 0.27 }, 'rubber')];
  const drov = r.ben([0, 3.7, -2.5], over); r.fast(drov, (b) => { b.add(warp(latheS([[0, 0.1], [0.42, 0], [0.24, -0.6], [0.2, -1.1], [0.42, -1.6], [0.34, -1.95], [0, -2.1]], 14, 14), (v) => { v.z *= 0.85; }), 'rubber', '#ff6f8c', {}, { ao: 0.2 }); });
  const T = [0, 1, 2, 3, 4, 5], tunge = T.map((i) => r.ben([0, -1.5, 4.2 - i * 2.15], kropp)), tw: Vekt = (_x, _y, z) => { const f = clamp((4.2 - z) / 2.15, 0, 4.999), i = Math.floor(f); return [tunge[i]!, tunge[i + 1]!, sstep(0, 1, f - i)]; };
  r.myk(tw, (b) => b.add(lump(warp(sph(1, 22, 30), (v) => { const u = 0.5 - v.z / 2; v.x *= 2.0 * (1 - 0.25 * u) - (Math.abs(v.x) < 0.3 ? 0 : 0); v.y = v.y * 0.6 - (Math.abs(v.x) < 0.22 && v.y > 0 ? 0.14 : 0); v.z *= 6.2; }, true), 0.07, 1.3), 'rubber', '#ff6f8c', { p: [0, -1.5, -1.4] }, { ao: 0.25 }));

  // Stilken og handa som holder serveringsbrettet
  const stilk = Array.from({ length: KN }, (_, i) => r.ben([0, -12 + i * 1.4, 0])), sw: Vekt = (_x, y) => { const f = clamp((y + 12) / 1.4, 0, KN - 1.001), i = Math.floor(f); return [stilk[i]!, stilk[i + 1]!, sstep(0, 1, f - i)]; }, kjot = '#c9626a';
  r.myk(sw, (b) => { const R: V3[][] = []; for (let j = 0; j <= 44; j++) { const u = j / 44, q = mix(0.55, 0.26, u) + 0.05 * Math.sin(u * 40), row: V3[] = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; row.push([Math.cos(a) * q, -12 + u * 11.2, Math.sin(a) * q]); } R.push(row); } b.add(lump(grid(R), 0.06, 1.6), 'skin', '#fff', {}, { paint: (x, y, z, c) => c.set('#7a3240').lerp(_kol.set(kjot), sstep(-12, -2, y)).lerp(_kol.set('#4a1c30'), sstep(0.15, 0.4, noise3(x * 2, y * 1.2, z * 2)) * 0.6) }); });
  const kai = r.ben([0, 0, 0]), vink = r.ben([-0.42, 1.38, 0], undefined, undefined); r.bein[vink]!.par = kai;
  const hand = r.ben([0, 0, 0], kai);
  r.fast(kai, (b) => {
    const D = 0.85, tre = ['#c79a63', '#b98a54', '#d3a872', '#a97c4a']; // dørk
    for (let i = 0; i < 17; i++) b.add(box(0.36, 0.09, 3.7 + (i * 37 % 5) * 0.05, 0.02), 'wood', tre[i * 7 % 4]!, { p: [(i - 8) * 0.385, D - 0.045 + (i % 3) * 0.006, 0], r: [0, 0, (i % 5 - 2) * 0.004] });
    for (const z of [-1.4, 1.4]) b.add(box(6.6, 0.2, 0.22, 0.03), 'wood', '#7a5534', { p: [0, D - 0.19, z] });
    for (const x of [-3.05, 3.05]) for (const z of [-1.7, 1.7]) { b.add(lump(cyl(0.15, 0.17, 2.3, 12), 0.02, 3), 'wood', '#8a6440', { p: [x, 0.35, z] }, { paint: (_x, y, _z, c) => { if (y < 0.25) c.lerp(_kol.set('#3f5a3a'), 0.75); } }); b.add(cyl(0.19, 0.17, 0.1, 12), 'wood', '#fff4da', { p: [x, 1.53, z] }); b.add(tor(0.17, 0.035, 14, 6), 'wood', '#e8d5a4', { p: [x, 1.1, z], r: [Math.PI / 2, 0, 0] }); }
    for (const x of [-1.9, 0.1, 2.0]) b.add(tor(0.3, 0.12, 20, 8), 'wood', '#2c2c33', { p: [x, 0.45, -1.95] });
    // Naust med torvtak
    b.at({ p: [1.55, D, 0.75] }, () => {
      b.add(box(2.6, 1.72, 1.66, 0), 'wood', '#6e1c16', { p: [0, 0.87, 0] }); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.add(box(0.209, 1.75, 0.07, 0), 'wood', i % 3 ? '#c8372b' : '#b92f26', { p: [(i - 5.5) * 0.222, 0.87, s * 0.85] }); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.add(box(0.07, 1.75, 0.2, 0), 'wood', i % 3 ? '#c8372b' : '#b92f26', { p: [s * 1.33, 0.87, (i - 3.5) * 0.212] });
      for (const s of [-1, 1]) b.add(extrude([[-1.36, 0], [1.36, 0], [0, 0.95]], 0.07, 0.005), 'wood', '#c8372b', { p: [0, 1.74, s * 0.85] }); for (const x of [-1.34, 1.34]) for (const z of [-0.87, 0.87]) b.add(box(0.13, 1.8, 0.13, 0.02), 'wood', '#fffaf0', { p: [x, 0.89, z] });
      for (const s of [-1, 1]) { b.add(lump(box(1.85, 0.2, 2.15, 0.08, 3), 0.06, 3, s + 3), 'wood', '#6d9a3c', { p: [s * 0.76, 2.27, 0], r: [0, 0, s * -0.61] }, { paint: (x, y, z, c) => c.lerp(_kol.set('#a4c25a'), sstep(0, 0.4, noise3(x * 4, y * 4, z * 4))) }); b.add(box(1.8, 0.1, 0.07, 0.02), 'wood', '#fffaf0', { p: [s * 0.74, 2.14, -1.08], r: [0, 0, s * -0.61] }); }
      for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, q = 0.25 + (i * 0.37 % 1) * 1.1; b.add(sph(0.05, 7, 6), 'wood', ['#ffe25a', '#fff', '#ff8fb0'][i % 3]!, { p: [s * q, 2.82 - q * 0.7, (i / 8 - 0.5) * 1.6] }); }
      b.add(box(0.34, 0.6, 0.34, 0.03), 'wood', '#a8553f', { p: [0.7, 2.75, 0.35] });
      b.add(box(0.76, 1.42, 0.06, 0.02), 'wood', '#2f7f86', { p: [-0.62, 0.72, -0.9] }); b.add(sph(0.045, 8, 6), 'wood', '#f2c544', { p: [-0.36, 0.7, -0.95] }); for (const s of [-1, 1]) b.add(box(0.08, 1.5, 0.08, 0.01), 'wood', '#fffaf0', { p: [-0.62 + s * 0.42, 0.75, -0.91] }); b.add(box(0.92, 0.09, 0.09, 0.01), 'wood', '#fffaf0', { p: [-0.62, 1.5, -0.91] });
      b.add(lys(box(0.74, 0.62, 0.03, 0)), 'glow', '#ffc766', { p: [0.52, 1.02, -0.895] }, { uv: true, ao: 0 }); for (const [w, h, x, y] of [[0.88, 0.08, 0, 0.35], [0.88, 0.08, 0, -0.35], [0.08, 0.78, -0.4, 0], [0.08, 0.78, 0.4, 0], [0.05, 0.7, 0, 0], [0.8, 0.05, 0, 0]] as const) b.add(box(w, h, 0.06, 0.01), 'wood', '#fffaf0', { p: [0.52 + x, 1.02 + y, -0.915] });
      b.add(lapp('kai', 1.15, 0.72), 'thin', '#ffffff', { p: [0, 2.14, -0.915], r: [0, Math.PI, 0.05] }, { uv: true, ao: 0 });
    });
    // Lyktestolpe og vimpler
    b.add(cyl(0.055, 0.08, 3.1, 10), 'wood', '#22463f', { p: [-2.6, D + 1.55, -0.6] }); b.add(tube([[-2.6, D + 3.05, -0.6], [-2.55, D + 3.35, -0.75], [-2.4, D + 3.35, -1.0]], 0.04, 12, 7), 'wood', '#22463f'); b.add(cone(0.24, 0.2, 8), 'wood', '#22463f', { p: [-2.4, D + 3.22, -1.02] }); b.add(lys(sph(0.17, 14, 10)), 'glow', '#ffe08a', { p: [-2.4, D + 2.98, -1.02], s: [1, 1.15, 1] }, { uv: true, ao: 0 }); b.add(cyl(0.12, 0.09, 0.07, 8), 'wood', '#22463f', { p: [-2.4, D + 2.77, -1.02] });
    const a: V3 = [-2.6, D + 2.9, -0.6], z: V3 = [1.55, D + 2.75, -0.35], L = (u: number): V3 => [mix(a[0], z[0], u), mix(a[1], z[1], u) - Math.sin(u * Math.PI) * 0.55, mix(a[2], z[2], u) - 0.3 * Math.sin(u * Math.PI)]; b.add(tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(L), 0.016, 20, 5), 'wood', '#fff4da'); for (let i = 0; i < 11; i++) { const p = L((i + 0.7) / 12); b.add(extrude([[-0.14, 0], [0.14, 0], [0, -0.32]], 0.012, 0), 'wood', ['#d8342c', '#fffaf0', '#1f4fa0'][i % 3]!, { p, r: [0.1 * (i % 3 - 1), -0.08, 0] }); }
    // Tavla, bordet og kaffen
    b.at({ p: [-1.35, D, -1.35], r: [-0.12, 0.08, 0] }, () => { b.add(box(1.72, 1.2, 0.06, 0.02), 'wood', '#8a5a30', { p: [0, 0.82, 0.03] }); b.add(lapp('gratis', 1.62, 1.08), 'thin', '#ffffff', { p: [0, 0.84, -0.012], r: [0, Math.PI, 0] }, { uv: true, ao: 0 }); for (const s of [-1, 1]) { b.add(box(0.08, 0.5, 0.06, 0.01), 'wood', '#8a5a30', { p: [s * 0.75, 0.15, 0.03] }); b.add(box(0.07, 1.4, 0.05, 0.01), 'wood', '#7a4d28', { p: [s * 0.7, 0.66, 0.32], r: [-0.45, 0, 0] }); } });
    b.add(cyl(0.5, 0.5, 0.06, 20), 'wood', '#fffaf0', { p: [-1.5, D + 0.72, 0.65] }); b.add(cyl(0.06, 0.09, 0.7, 10), 'wood', '#22463f', { p: [-1.5, D + 0.35, 0.65] }); b.add(cyl(0.1, 0.11, 0.42, 14), 'wood', '#2f6fc0', { p: [-1.42, D + 0.96, 0.7] }); b.add(cyl(0.08, 0.1, 0.1, 12), 'wood', '#dfe5e8', { p: [-1.42, D + 1.21, 0.7] }); for (const [x, q] of [[-1.72, 0.52], [-1.62, 0.9], [-1.2, 0.45]] as const) { b.add(cyl(0.07, 0.055, 0.12, 12), 'wood', '#f3efe2', { p: [x, D + 0.81, q] }); b.add(cyl(0.058, 0.058, 0.01, 10), 'wood', '#3a2214', { p: [x, D + 0.867, q] }); }
    b.add(lapp('vanlig', 1.45, 0.54), 'thin', '#ffffff', { p: [0.95, D - 0.2, -1.94], r: [0, Math.PI, -0.03] }, { uv: true, ao: 0 });
    // Verten. Helt vanlig mann.
    b.at({ p: [-0.15, D, 0.35] }, () => { b.add(latheS([[0.3, 0], [0.33, 0.25], [0.3, 0.6], [0.22, 0.86], [0.12, 0.95]], 18, 12), 'wood', '#f2bd28', {}); b.add(sph(0.24, 20, 15), 'wood', '#f5b995', { p: [0, 1.15, 0], r: [0, 0, 0.12] }); b.add(latheS([[0.42, -0.02], [0.27, 0.05], [0.22, 0.17], [0.1, 0.25], [0, 0.26]], 18, 10), 'wood', '#f2bd28', { p: [0, 1.25, 0.03], r: [0.15, 0, 0.12] }); for (const [x, y] of [[-0.09, 1.2], [0.11, 1.17]] as const) b.add(sph(0.035, 8, 6), 'wood', '#1a1720', { p: [x, y, -0.22], s: [1, 1.3, 0.5] }); b.add(tube([[-0.16, 1.09, -0.19], [-0.06, 1.0, -0.23], [0.06, 0.99, -0.23], [0.17, 1.09, -0.18]], 0.018, 14, 6), 'wood', '#b3282e'); b.add(cap(0.075, 0.4, 9), 'wood', '#f2bd28', { p: [0.36, 0.6, 0], r: [0, 0, 0.25] }); });
  });
  r.fast(hand, (b) => { // Fingrene. Ikke se på fingrene.
    b.add(lump(sph(1, 22, 14), 0.12, 2), 'skin', kjot, { p: [0, 0.2, 0], s: [1.9, 0.62, 1.25] }, {}); for (const [x, z, q] of [[-2.2, -1.95, 0], [-0.75, -2.0, 0.05], [0.9, -2.0, -0.04], [2.45, -1.95, 0.1]] as const) { b.add(lump(tube([[x * 0.45, 0.15, -0.6], [x * 0.85, 0.1, -1.5], [x, 0.32, z - 0.18], [x + q, 0.86, z - 0.06], [x + q, 0.99, z + 0.42]], 0.2, 22, 10), 0.03, 4), 'skin', kjot, {}, {}); b.add(sph(0.2, 14, 10), 'skin', kjot, { p: [x + q, 0.99, z + 0.42] }); b.add(warp(sph(0.13, 12, 8), (v) => { v.y *= 0.35; }), 'metal', '#f5d9b8', { p: [x + q, 1.14, z + 0.47], s: [1, 1, 1.35] }); }
    b.add(lump(tube([[1.2, 0.1, 0.4], [2.9, 0.15, 0.7], [3.55, 0.6, 0.75], [3.45, 1.02, 0.5]], 0.24, 20, 10), 0.03, 4), 'skin', kjot, {}, {}); b.add(sph(0.24, 14, 10), 'skin', kjot, { p: [3.45, 1.02, 0.5] });
  });
  r.hvile[vink] = placeMatrix({ p: [-0.42, 1.38, 0.35] }); r.bein[vink]!.p = [-0.42, 1.38, 0.35];
  r.fast(vink, (b) => { b.add(cap(0.075, 0.34, 9), 'wood', '#f2bd28', { p: [-0.05, 0.2, 0], r: [0, 0, 0.2] }); b.add(sph(0.1, 10, 8), 'wood', '#f5b995', { p: [-0.1, 0.47, 0] }); for (let i = 0; i < 6; i++) b.add(cap(0.03, 0.1, 6), 'wood', '#f5b995', { p: [-0.1 + (i - 2.5) * 0.042, 0.58 - Math.abs(i - 2.5) * 0.014, 0], r: [0, 0, (i - 2.5) * -0.2] }); });
  return { kropp, over, under, oyne, drov, tunge, stilk, kai, vink, hand };
};
/** hits: øk for å kile den, så blunker og nyser den kjeven opp. */
export function makeLure(): { group: THREE.Group; update(o: { show: number; jaw: number; night: number; t: number; hits?: number }, dt: number): void } {
  const f = reis('lokk', lokkRigg, [0, -1, 4], 27), { b, i: I } = f, blikk = new Blikk(b, I.oyne, 60), h1 = halo('#ffcf73', 5), h2 = halo('#ffb84f', 3.6), dr = draaper(56), B = new Bane(5, 10), kq = new THREE.Vector3(), sx = new Fjaer(14, 2.2), sz = new Fjaer(17, 2.4), kj = new Fjaer(60, 9), op = new Fjaer(26, 6), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); h1.position.set(-2.4, 3.83, -1.05); h2.position.set(2.07, 1.87, -0.35); b[I.kai]!.add(h1, h2); f.group.add(dr.mesh);
  let av = 0, borte = 9, forrige = 0, apen = 0, kos = 0, hN = 0, kil = 0, sO = 0;
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t, show = clamp(o.show, 0, 1), stiger = show >= forrige - 1e-4; forrige = show; if (show > 0.002) borte = 0; else borte += dt; if (show > 0.02) av = 1; else if (borte > 0.6) av = 0;
      if ((o.hits ?? 0) > hN) kil = 1; hN = o.hits ?? 0; kil = Math.max(0, kil - dt * 0.8);
      const s = op.mot(show, dt), jaw = kj.mot(clamp(o.jaw, 0, 1), dt); if (o.jaw > 0.5) apen = 1; if (apen && o.jaw < 0.12) kos = damp(kos, 1, 4, dt); else kos = damp(kos, 0, 6, dt); if (show < 0.05) apen = 0;
      const ty = Math.sin(kos * 1) * Math.sin(t * 5.4) * 0.028 * kos, pust = Math.sin(t * 1.3), opp = jaw * 0.47 + ty + 0.012 * pust + kil * 0.05 * Math.sin(t * 40), ned = -jaw * 0.135 - ty * 0.4 - 0.006 * pust, y = mix(-15.5, 0, s) + 0.1 * pust; const K = b[I.kropp]!; K.position.set(0, y, 0); K.rotation.set((1 - s) * 0.25 - 0.02 * jaw, 0, 0.015 * Math.sin(t * 0.8)); b[I.over]!.rotation.x = opp; b[I.under]!.rotation.x = ned;
      for (const [i, q] of I.oyne.entries()) { const e = b[q.ball]!; e.rotation.x = -opp * 0.92 - 0.1; e.rotation.y = (i ? 1 : -1) * 0.06; const g = 1 + 0.07 * jaw + 0.02 * Math.sin(t * 7 + i); e.scale.setScalar(g); }
      blikk.x = 0.14 * Math.sin(t * 1.3) * (1 - jaw * 0.6) + kil * Math.sin(t * 13) * 0.5; blikk.y = -0.14 - 0.1 * jaw; blikk.skjel = mix(0.05, 0.17, jaw); blikk.lukk = mix(mix(0.3, 0.02, jaw), 0.78, kos); blikk.ned = 0.7 * kos + kil * 0.8; blikk.update(dt);
      b[I.drov]!.rotation.set(-opp + 0.16 * Math.sin(t * 2.7), 0, 0.22 * Math.sin(t * 2.1) + 0.2 * jaw * Math.sin(t * 9));
      const lp = sstep(0.35, 1, jaw); I.tunge.forEach((q, i) => { const u = i / 5; b[q]!.position.set(lp * u * u * 4.4 + 0.25 * u * Math.sin(t * 2.4 - i), -1.75 - 0.6 * jaw * (1 - u) + lp * (Math.max(0, u - 0.5) ** 2 * 11) + 0.14 * u * Math.sin(t * 3 - i * 0.8), 4.2 - i * 2.15 - lp * u * 0.4); }); I.tunge.forEach((q, i) => { Z.copy(b[I.tunge[Math.max(0, i - 1)]!]!.position).sub(b[I.tunge[Math.min(5, i + 1)]!]!.position).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X); b[q]!.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); });
      // Kaia: først ligger den pent i vannskorpa, så er den et serveringsbrett
      const rv = av ? (stiger || s > 0.96 ? sstep(0.08, 0.9, s) : 1) : 0; sO = rv > sO || !av ? rv : Math.max(rv, sO); const k = sO, e = b[I.kai]!, puls = 1 + 0.014 * Math.sin(t * 1.5) + 0.02 * Math.max(0, Math.sin(t * 0.61)) ** 14 * Math.sin(t * 24); kq.set(6.3 * k, 8.4 * sstep(0, 1, k) + 2.2 * Math.sin(k * Math.PI) + y * k + 0.35 * jaw, -5.6 * k); sx.mot(k * 0.16 + 0.05 * k * Math.sin(t * 1.1), dt); sz.mot(k * -0.2 + 0.07 * k * Math.sin(t * 0.9 + 1), dt); e.position.copy(kq); e.rotation.set(0.012 * Math.sin(t * 0.9) + sx.x, -0.28 * k, 0.014 * Math.sin(t * 0.7) + sz.x); e.scale.set(1 + (puls - 1) * 0.4, puls, 1 + (puls - 1) * 0.4);
      // Stilken: rett ned i dypet, eller fra panna og bort
      const co = Math.cos(opp), si = Math.sin(opp), fy = 5.5 - HENGSEL[1], fz = -0.9 - HENGSEL[2], px = 0.6, py = HENGSEL[1] + fy * co - fz * si + y, pz = HENGSEL[2] + fy * si + fz * co; _c.set(0, -0.35, 0).applyQuaternion(e.quaternion).add(e.position); Y.set(0, 1, 0).applyQuaternion(e.quaternion);
      B.n = 0; B.sett(0, px * k, mix(-13, py - 0.8, k), mix(3, pz, k)); B.sett(1, mix(0.3, px + 0.7, k), mix(-9, py + 1.9, k), mix(2.4, pz - 0.7, k)); B.sett(2, mix(-0.3, mix(px, _c.x, 0.7), k), mix(-5, Math.max(py + 1.6, _c.y - 2.9), k), mix(1.4, mix(pz, _c.z, 0.6), k)); B.sett(3, _c.x - Y.x * 1.5, _c.y - Y.y * 1.5, _c.z - Y.z * 1.5); B.sett(4, _c.x, _c.y, _c.z); B.bygg();
      X.set(1, 0, 0); for (let i = 0; i < KN; i++) { const q = b[I.stilk[i]!]!, l = i / (KN - 1) * B.len; B.ved(l, q.position); B.ved(l + 0.2, _c); B.ved(l - 0.2, _d); Y.copy(_c).sub(_d).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); q.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); const g = 1 + 0.09 * Math.max(0, Math.sin(t * 2.3 - i * 0.9)) ** 3; q.scale.set(g, 1, g); }
      { const u = 1 - k, tr = Math.max(0, Math.sin(t * 0.45)) ** 6, q = b[I.hand]!; q.position.set(0, -u * (0.72 - 0.3 * tr) + u * tr * 0.05 * Math.sin(t * 16), 0); q.scale.set(1 - 0.05 * u, 1, 1 - 0.02 * u); }
      b[I.vink]!.rotation.z = 0.5 * Math.sin(t * 3.4) * (1 - 0.0) + (k > 0.5 ? 0.3 * Math.sin(t * 11) : 0) + 0.15; h1.material.opacity = (0.14 + 0.8 * o.night) * (0.92 + 0.08 * Math.sin(t * 9)); h2.material.opacity = 0.08 + 0.55 * o.night;
      const vis = s > 0.003 || av > 0; if (f.m.rubber) f.m.rubber.visible = vis; if (f.m.metal) f.m.metal.visible = true;
      if (vis && show > 0.1) { const r = (stiger && show < 0.999 ? 90 : 0) + 34 * jaw * (o.jaw > 0.3 ? 1 : 0.2); for (let n = 0; n < 3; n++) if (dr.tick(dt, r)) { const a = (Math.random() - 0.5) * 3.6, [x, z] = leppe(a, 6.2, 7.6, 6.9), zz = z - HENGSEL[2], yy = -0.2 - HENGSEL[1]; dr.emit(x, HENGSEL[1] + yy * co - zz * si + y, HENGSEL[2] + yy * si + zz * co, 0, -0.5, 0, 1.2, 0.06 + Math.random() * 0.12); } } dr.update(dt, 9.8, false);
    },
  };
}

/* ------------------------------------------------------------ storhvalen */
const HV0: [number, number, number, number][] = [[-11, -1.7, -2.4, 0.5], [-10.6, -0.95, -3.1, 1.4], [-9.5, -0.25, -3.9, 2.1], [-8, 0.12, -4.5, 2.5], [-6, 0.08, -4.95, 2.74], [-3, 0, -5.05, 2.88], [1, 0, -4.75, 2.78], [4, -0.12, -4.0, 2.32], [7, -0.5, -3.1, 1.55], [9.5, -1.0, -2.35, 0.82], [11.4, -1.35, -1.95, 0.42]];
const hvSnitt = (z: number): [number, number, number] => { let i = 0; while (i < HV0.length - 2 && z > HV0[i + 1]![0]) i++; const a = HV0[i]!, b = HV0[i + 1]!, m = (k: number, j: number) => { const p = HV0[Math.max(0, j - 1)]!, q = HV0[Math.min(HV0.length - 1, j + 1)]!; return (q[k]! - p[k]!) / (q[0] - p[0]); }, h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return [1, 2, 3].map((k) => (2 * t3 - 3 * t2 + 1) * a[k]! + (t3 - 2 * t2 + t) * h * m(k, i) + (3 * t2 - 2 * t3) * b[k]! + (t3 - t2) * h * m(k, i + 1)) as [number, number, number]; };
/** Punkt på hvalen. a = 0 rett opp, PI/2 ut til siden, PI rett ned. ut = meter utenfor huden. */
const hvPunkt = (z: number, a: number, ut = 0): V3 => { const [t, bo, w] = hvSnitt(z), m = mix(t, bo, 0.52), c = Math.cos(a), s = Math.sin(a), f = Math.pow(Math.abs(c), 1.12) * Math.sign(c); return [Math.sign(s) * Math.pow(Math.abs(s), 0.8) * w + s * ut, m + f * (c > 0 ? t - m : m - bo) + c * ut, z]; };
const hvalRigg = (r: Rigg) => {
  const kropp = r.ben([0, 0, 0]), hode = r.ben([0, -1.8, -4.9], kropp), h1 = r.ben([0, -1.8, 4.6], kropp), h2 = r.ben([0, 0.1, 3.2], h1), h3 = r.ben([0, 0.15, 2.9], h2);
  const w: Vekt = (_x, _y, z) => z < -3.4 ? [kropp, hode, sstep(-3.4, -6.6, z)] : z < 6.4 ? [kropp, h1, sstep(2.6, 6.4, z)] : z < 9.4 ? [h1, h2, sstep(6.4, 9.4, z)] : [h2, h3, sstep(9.4, 11.4, z)];
  const top = C('#4a80b0'), dyp = C('#24486e'), buk = C('#dfe9e4'), lysb = C('#8fbfdc'), ros = C('#f0a3a0'), hud = (x: number, y: number, z: number, c: THREE.Color, _nx: number, ny: number) => { const a = noise3(x * 0.6, y * 0.6, z * 0.35), b = noise3(x * 2.1, y * 2.1, z * 1.7), f = noise3(x * 5.2 + 3, y * 5.2, z * 5.2); c.copy(top).lerp(lysb, sstep(0.02, 0.42, a) * 0.55).lerp(dyp, sstep(0.55, 1, ny) * 0.35 + sstep(0.1, 0.42, b) * 0.35); c.lerp(_kol.set('#cfe4ee'), sstep(0.34, 0.5, f) * 0.8); const [t, bo] = hvSnitt(z), k = (y - bo) / Math.max(0.1, t - bo); c.lerp(buk, sstep(0.46, 0.34, k + noise3(z * 0.8, x, 2) * 0.09)); if (k < 0.42 && z < 1) c.multiplyScalar(0.8 + 0.24 * sstep(-0.4, 0.5, Math.sin(Math.atan2(x, 1.5) * 26))); };
  r.myk(w, (b) => {
    const R: V3[][] = []; for (let j = 0; j <= 92; j++) { const z = -11 + 22.4 * j / 92, row: V3[] = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, p = hvPunkt(z, a); row.push(j === 0 ? [p[0] * 0.05, -2.2 + (p[1] + 2.2) * 0.05, z - 0.12] : p); } R.push(row); } b.add(lump(grid(R), 0.045, 0.8), 'rubber', '#fff', {}, { ao: 0.05, paint: hud });
    // Smilet og kinnroser, godt synlige bakfra
    for (const s of [-1, 1]) { const L = [[-10.9, 1.62], [-10.2, 1.66], [-9.2, 1.7], [-8.3, 1.72], [-7.6, 1.62], [-7.2, 1.42], [-7.05, 1.24]].map(([z, a]) => hvPunkt(z!, s * a!, 0.0)); b.add(tube(L, 0.075, 40, 8), 'rubber', '#0f2236'); b.add(sph(0.14, 12, 8), 'rubber', '#0f2236', { p: hvPunkt(-7.02, s * 1.2, 0) }); const q = hvPunkt(-6.75, s * 1.34, -0.04); b.add(warp(sph(0.4, 18, 12), (v) => { v.x *= 0.25; }), 'rubber', '#fff', { p: q }, { ao: 0, paint: (_x, _y, _z, c) => c.copy(ros) }); }
    // Rur, arr og et plaster
    const rn = new Rng(44); for (let i = 0; i < 64; i++) { const kl = [[-8.9, 0.5], [-5.4, -0.9], [4.6, 0.8], [6.8, -0.5], [-2.2, 1.35], [2.8, -1.3]][i % 6]!, z = kl[0]! + rn.range(-0.7, 0.7), a = kl[1]! + rn.range(-0.28, 0.28), q = rn.range(0.07, 0.2), p = hvPunkt(z, a, -0.02), n = Math.atan2(p[0], p[1] + 2.2); b.add(latheS([[0, 0.25], [0.36, 0.3], [0.5, 0.72], [0.62, 0.62], [1, 0], [0.9, -0.2]], 10, 7), 'rubber', i % 4 ? '#ece4d0' : '#c9d6c8', { p, r: [0, 0, -n], s: [q, q * 1.1, q] }, { ao: 0.2 }); }
    for (const [z, a, l] of [[2.4, 0.95, 1.1], [2.75, 0.98, 1.4], [3.1, 0.94, 1.0], [-7.4, -0.5, 0.7]] as const) b.add(tube([-1, -0.4, 0.3, 1].map((q) => hvPunkt(z + q * 0.18, a + q * 0.17 * l, 0.01)), 0.035, 12, 6), 'rubber', '#c3dbe6');
    for (const q of [0.75, -0.8]) b.at({ p: hvPunkt(-2.6, -1.02, 0.03), r: [0, 0, 1.02] }, () => b.at({ r: [0, q, 0] }, () => { b.add(warp(box(0.95, 0.03, 0.27, 0.01, 2), (v) => { v.y -= v.x * v.x * 0.16; }), 'metal', '#efc08e'); b.add(box(0.32, 0.045, 0.28, 0.01), 'metal', '#fdebd0'); }));
    // Tatovering
    const uv0 = lapp('mor', 1, 1).getAttribute('uv'), N = 8, T: V3[][] = []; for (let j = 0; j <= N; j++) { const row: V3[] = []; for (let i = 0; i <= N; i++) row.push(hvPunkt(-1.75 + (i / N) * 1.7, 1.42 - (j / N) * 0.62, 0.05)); T.push(row); } const [X0, Y0, X1, Y1] = [uv0.getX(0), uv0.getY(2), uv0.getX(1), uv0.getY(0)]; b.add(grid(T, true, (i, j) => [mix(X1, X0, i / N), mix(Y0, Y1, j / N)]), 'thin', '#ffffff', {}, { uv: true, ao: 0 });
  });
  const nese = r.ben([0, hvSnitt(-6.1)[0] + 1.8, -1.2], hode), and = r.ben([0, 0.16, 0], nese), dm = '#17324f';
  r.fast(nese, (b) => { for (const s of [-1, 1]) b.add(lump(tor(0.27, 0.13, 22, 10), 0.02, 3), 'rubber', '#6fa0c6', { p: [s * 0.24, 0.02, 0], r: [Math.PI / 2, 0, 0], s: [0.62, 1.35, 1.1] }); for (const s of [-1, 1]) b.add(sph(0.2, 12, 8), 'rubber', '#0a1420', { p: [s * 0.24, -0.02, 0], s: [0.62, 0.35, 1.35] }); });
  r.fast(and, (b) => { b.add(warp(sph(0.36, 22, 16), (v) => { v.z *= 1.25; v.y *= 0.8; if (v.z > 0.1) v.y += (v.z - 0.1) * 0.7; }, true), 'metal', '#ffd21f', { p: [0, 0.28, 0.05] }); b.add(sph(0.25, 20, 14), 'metal', '#ffd21f', { p: [0, 0.68, -0.2] }); b.add(warp(sph(0.13, 14, 10), (v) => { v.y *= 0.4; v.z *= 1.3; }), 'metal', '#ff7a1a', { p: [0, 0.64, -0.46] }); for (const s of [-1, 1]) { b.add(sph(0.05, 10, 8), 'metal', '#17131c', { p: [s * 0.12, 0.76, -0.4] }); b.add(warp(sph(0.2, 14, 10), (v) => { v.x *= 0.35; v.z *= 1.2; }), 'metal', '#f5bd12', { p: [s * 0.34, 0.32, 0.1], r: [0.2, 0, 0] }); } });
  // Øynene sitter høyt og ser bakover på dem som står på ryggen
  const oyne = [-1, 1].map((s) => { const p = hvPunkt(-7.35, s * 0.78, 0.3); return oye(r, hode, { r: 0.7, p: [p[0], p[1] + 1.8, p[2] + 4.9], yaw: s * -2.95, pitch: 0, lokk: '#4a80b0', iris: '#7a4a24', pupill: 0.5 }, 'rubber'); });
  r.myk(() => [hode, hode, 0], (b) => { for (const s of [-1, 1]) { const p = hvPunkt(-7.62, s * 0.78, 0.2); b.add(lump(sph(0.82, 20, 14), 0.05, 2), 'rubber', '#4a80b0', { p, s: [1, 0.86, 1.1] }); b.add(lump(tube([hvPunkt(-6.7, s * 0.42, 0.62), hvPunkt(-6.85, s * 0.58, 1.02), hvPunkt(-7.0, s * 0.84, 1.1)], 0.13, 12, 8), 0.02, 4), 'rubber', '#17324f'); } });
  // Halefinna
  r.myk((x, _y, _z) => { void x; return [h3, h3, 0]; }, (b) => { const P: [number, number][] = [[0, -0.8], [0.7, -0.9], [2.0, -0.35], [3.3, 0.55], [3.95, 1.55], [2.9, 1.25], [1.6, 1.15], [0.55, 1.45], [0, 1.0]]; const g = warp(extrude([...P, ...P.slice(1, -1).reverse().map(([x, z]) => [-x, z] as [number, number])], 0.2, 0.09, true), (v) => { v.z *= 1 - 0.65 * Math.abs(v.x) / 4; v.z += Math.abs(v.x) ** 1.6 * -0.07; }); b.add(g, 'rubber', '#fff', { p: [0, -1.62, 11.6], r: [Math.PI / 2, 0, 0] }, { paint: (x, _y, z, c) => c.copy(top).lerp(dyp, 0.5 * sstep(12.2, 13, z)).lerp(_kol.set('#cfe4ee'), sstep(0.3, 0.5, noise3(x * 3, 1, z * 3))) }); });
  const luffe = [-1, 1].map((s) => { const p = hvPunkt(-2.9, s * 2.0, -0.2), i = r.ben(p, kropp), j = r.ben([s * 2.1, -0.25, 0.8], i); r.myk((x) => { const q = sstep(1.4, 2.9, Math.abs(x - p[0])); return [i, j, q]; }, (b) => { b.add(warp(extrude(([[-0.3, -0.8], [1.6, -0.75], [3.4, -0.1], [4.6, 1.2], [4.3, 1.55], [3.4, 1.35], [2.4, 1.1], [1.2, 0.85], [-0.3, 0.75]] as [number, number][]).map(([x, z]) => [s * x, z] as [number, number]), 0.26, 0.12, true), (v) => { v.z += Math.abs(v.x) ** 1.4 * 0.05; }), 'rubber', '#fff', { p, r: [Math.PI / 2, 0, 0] }, { paint: (x, _y, z, c, _nx, ny) => c.copy(ny > 0 ? top : buk).lerp(_kol.set('#cfe4ee'), sstep(0.2, 0.45, noise3(x * 2.2, 3, z * 2.2)) * 0.8) }); for (let k = 0; k < 7; k++) b.add(sph(0.13, 10, 8), 'rubber', '#2f5a86', { p: [p[0] + s * (0.9 + k * 0.52), p[1], p[2] - 0.75 + (k * 0.52) ** 2 * 0.13] }); }); r.fast(i, (b) => { b.add(tor(0.82, 0.1, 26, 8), 'metal', '#fff', { p: [s * 0.75, 0, 0], r: [0, Math.PI / 2, 0], s: [1.05, 0.34, 1] }, { ao: 0, paint: (_x, y, z, c) => c.set(['#ff5d6e', '#ffd23c', '#48c78e', '#4aa3ff'][Math.abs(Math.round(Math.atan2(y, z) * 5)) % 4]!) }); }); return [i, j] as const; });
  void dm; return { kropp, hode, h1, h2, h3, nese, and, oyne, luffe };
};
export function makeWhale(): ReturnType<BeastModels['makeWhale']> {
  const f = reis('hval', hvalRigg, [0, -2, 0], 14.5), { b, i: I } = f, blikk = new Blikk(b, I.oyne, 50), sky = new Puffs(44, '#f2fbff'), dr = draaper(48), nod = new Fjaer(38, 4.5), pf = new Fjaer(90, 6), H = b[I.hode]!; f.group.add(sky.mesh, dr.mesh); (sky.mesh.material as THREE.MeshStandardMaterial).setValues({ emissive: '#6fa5bd', emissiveIntensity: 0.25 });
  let bN = -1, nys = 0, ay = 0, av = 0, spinn = 0, spinV = 0, pust = 3, sukk = 0, snu = 0, uO = 0; const N = new THREE.Vector3();
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t, up = clamp(o.up, 0, 1), ferd = up - uO > 1e-5; uO = up;
      if (bN >= 0 && o.blow > bN) { nys = 1; av = 9.5; spinV = 13 + Math.random() * 6; nod.v -= 2.4; pf.v += 6; blikk.dytt(5, -6); } bN = o.blow; nys = Math.max(0, nys - dt * 0.75);
      if ((pust -= dt) < 0) { pust = 6 + Math.random() * 4; sukk = 1; if (ay <= 0.001) av = 2.2; } sukk = Math.max(0, sukk - dt * 1.3);
      const sv = Math.sin(t * 0.55), n = nod.mot(0, dt), titt = Math.sin(t * 0.33); snu = damp(snu, (Math.abs(titt) > 0.25 ? Math.sign(titt) : 0) * 0.17, 1.2, dt);
      b[I.kropp]!.scale.setScalar(1 + 0.004 * sv); H.rotation.set(0.17 + 0.03 * sv + n * 0.5, snu, 0.03 * Math.sin(t * 0.7) + nys * 0.02 * Math.sin(t * 38));
      const hl = 0.85 + 0.15 * up; b[I.h1]!.rotation.set(-0.17 * hl + 0.035 * Math.sin(t * 0.8), 0.05 * Math.sin(t * 0.4), 0); b[I.h2]!.rotation.set(-0.27 * hl + 0.08 * Math.sin(t * 0.8 - 0.7) - n * 0.3, 0, 0); b[I.h3]!.rotation.set(-0.2 * hl + 0.2 * Math.sin(t * 0.8 - 1.5) - n * 0.5, 0, 0.1 * Math.sin(t * 0.5));
      const hei = Math.max(0, Math.sin(t * 0.21 + 1)) ** 6; I.luffe.forEach(([p, q], i) => { const s = i ? 1 : -1, v = i ? hei : 0; b[p]!.rotation.set(0.1 * Math.sin(t * 0.7 + i), 0, s * (-0.12 + 0.09 * Math.sin(t * 0.9 + i) + v * 0.85)); b[q]!.rotation.set(0, 0, s * (0.1 * Math.sin(t * 0.9 - 0.8 + i) + v * (0.45 + 0.5 * Math.sin(t * 5)))); });
      const p = 1 + pf.mot(0, dt) + sukk * 0.12 * Math.sin(sukk * 9); b[I.nese]!.scale.set(clamp(p, 0.6, 1.9), 1, clamp(p, 0.6, 1.9));
      // Badeanda på blåsehullet
      if (ay > 0 || av > 0) { av -= 11 * dt; ay += av * dt; spinn += spinV * dt; if (ay <= 0) { ay = 0; av = av < -2.5 ? -av * 0.32 : 0; spinV *= 0.35; if (av === 0) spinV = 0; } } if (spinV === 0) spinn = damp(spinn, Math.round(spinn / TAU) * TAU, 5, dt); const A = b[I.and]!; A.position.y = 0.16 + ay; A.rotation.set(ay > 0.4 ? spinn : 0.05 * Math.sin(t * 1.9), spinn * 0.4 + 0.15 * Math.sin(t * 0.6) + Math.PI, 0.08 * Math.sin(t * 1.4)); A.scale.set(1, 1 + clamp(av * 0.02, -0.15, 0.25), 1);
      const kl = nys > 0.55 ? 1 : 0; blikk.lukk = kl ? 1 : nys > 0 ? 0.0 : 0.46 + 0.1 * Math.sin(t * 0.4); blikk.ned = kl ? 1 : 0.35; blikk.x = 0.16 * Math.sin(t * 0.5); blikk.y = 0.08; blikk.skjel = -0.22; blikk.update(dt);
      N.set(0, hvSnitt(-6.1)[0] + 0.1 + 1.8, -1.2).applyEuler(H.rotation).add(H.position); const jet = nys > 0.42 ? 1 : 0;
      for (let k = 0; k < 3; k++) if (sky.tick(dt, jet * 95 + (sukk > 0.5 ? 26 : 0))) { const v = jet ? 7 + Math.random() * 5 : 2.6 + Math.random(); sky.emit(N.x + (Math.random() - 0.5) * 0.3, N.y, N.z, (Math.random() - 0.5) * (jet ? 1.7 : 0.8), v, (Math.random() - 0.5) * (jet ? 1.7 : 0.8) + 0.5, jet ? 1.2 : 0.8, jet ? 0.26 + Math.random() * 0.3 : 0.14); }
      for (let k = 0; k < 2; k++) if (dr.tick(dt, jet * 60 + (ferd ? 60 : 0))) { if (jet) dr.emit(N.x, N.y, N.z, (Math.random() - 0.5) * 5, 5 + Math.random() * 5, (Math.random() - 0.3) * 5, 1.5, 0.05 + Math.random() * 0.07); else { const q = hvPunkt(-9 + Math.random() * 18, (Math.random() - 0.5) * 2.4, 0.05); dr.emit(q[0], q[1], q[2], q[0] * 0.8, 0.6, 0, 1, 0.05 + Math.random() * 0.08); } }
      sky.update(dt, 4.5); dr.update(dt, 9.8, false);
    },
  };
}

/* ------------------------------------------------------------ telefonkiosken */
const tlfRigg = (r: Rigg) => {
  const boye = r.ben([0, 0, 0]), hus = r.ben([0, 0.52, 0], boye), ror = r.ben([0.3, 1.18, 0.14], hus), dor = r.ben([-0.46, 0.05, -0.5], hus), merke = r.ben([0, 2.05, 0], hus), lampe = r.ben([0, 0, 0], hus), RD = '#d8281e', MR = '#a81a18';
  r.fast(boye, (b) => {
    b.add(lump(tor(0.86, 0.36, 40, 14), 0.02, 2), 'gloss', '#fff', { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.92] }, { ao: 0.25, paint: (x, y, z, c) => { c.set(Math.sin(Math.atan2(z, x) * 4) > 0 ? '#ff7a1f' : '#fff6e2'); if (y < 0.02) c.lerp(_kol.set('#3e6b45'), sstep(0.04, -0.12, y + noise3(x * 5, y, z * 5) * 0.1) * 0.9); } });
    b.add(cyl(0.8, 0.84, 0.42, 28), 'wood', '#8a6440', { p: [0, 0.22, 0] }); for (let i = 0; i < 9; i++) b.add(box(0.19, 0.06, 1.62 * Math.sqrt(Math.max(0.1, 1 - ((i - 4) / 5) ** 2)), 0.015), 'wood', i % 2 ? '#c79a63' : '#b98a54', { p: [(i - 4) * 0.2, 0.47, 0] });
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; b.add(tor(0.09, 0.024, 12, 6), 'metal', '#9aa8ae', { p: [Math.cos(a) * 1.02, 0.4, Math.sin(a) * 1.02], r: [0, -a, 0] }); } b.add(tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return [Math.cos(a) * 1.1, 0.34 - 0.07 * Math.sin(a * 4) ** 2, Math.sin(a) * 1.1] as V3; }), 0.03, 80, 6), 'wood', '#f0dca8');
    for (let i = 0; i < 12; i++) b.add(tor(0.09, 0.032, 10, 6), 'metal', '#6d6258', { p: [0.1 * Math.sin(i), -0.3 - i * 0.14, 0.05 * Math.cos(i * 1.3)], r: [0, i % 2 ? 0 : Math.PI / 2, 0], s: [0.8, 1.2, 1] });
    for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(warp(cap(0.05, 0.5 + (i % 3) * 0.16, 6), (v) => { v.x *= 1.6; v.z = v.z * 0.3 + Math.sin(v.y * 9 + i) * 0.05; }), 'gloss', i % 2 ? '#3f7a3a' : '#5c8f3a', { p: [Math.cos(a) * 1.08, -0.32, Math.sin(a) * 1.08], r: [0, -a + 1.57, 0] }); }
    b.add(extrude(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, q = i % 2 ? 0.075 : 0.2; return [Math.cos(a) * q, Math.sin(a) * q] as [number, number]; }), 0.04, 0.025, true), 'gloss', '#ff9d5c', { p: [-0.62, 0.36, -0.98], r: [-0.75, 0.5, 0.2] });
  });
  r.fast(hus, (b) => {
    b.add(box(1.12, 0.14, 1.12, 0.03), 'gloss', MR, { p: [0, 0.05, 0] }); for (const x of [-0.48, 0.48]) for (const z of [-0.48, 0.48]) b.add(box(0.12, 2.0, 0.12, 0.025), 'gloss', RD, { p: [x, 1.05, z] });
    b.add(box(1.14, 0.3, 1.14, 0.04), 'gloss', RD, { p: [0, 2.12, 0] }); b.add(lump(warp(box(1.28, 0.2, 1.28, 0.09, 3), (v) => { if (v.y > 0) v.y += 0.16 * (1 - (v.x * v.x + v.z * v.z) * 1.1); }), 0.006, 3), 'gloss', RD, { p: [0, 2.34, 0] }); b.add(sph(0.07, 12, 8), 'gloss', '#fff6dc', { p: [0.3, 2.5, 0.2], s: [1.5, 0.25, 1.2] }); b.add(sph(0.045, 10, 8), 'gloss', '#fff6dc', { p: [0.16, 2.51, 0.32], s: [1.5, 0.25, 1.1] });
    // Sprosser på sidene, tett bak
    for (const s of [-1, 1]) { b.add(box(0.05, 0.46, 0.86, 0.01), 'gloss', RD, { p: [s * 0.49, 0.32, 0] }); for (const y of [0.92, 1.32, 1.72]) b.add(box(0.05, 0.045, 0.86, 0.01), 'gloss', RD, { p: [s * 0.49, y, 0] }); b.add(box(0.05, 1.5, 0.045, 0.01), 'gloss', RD, { p: [s * 0.49, 1.25, 0] }); }
    b.add(box(0.9, 1.9, 0.05, 0.01), 'gloss', '#f0e2bd', { p: [0, 1.02, 0.49] }); b.add(box(0.96, 1.9, 0.04, 0.01), 'gloss', RD, { p: [0, 1.02, 0.53] });
    for (const [s, z] of [[0, -0.578], [Math.PI, 0.578]] as const) b.add(lapp('telefon', 0.98, 0.21), 'glow', '#ffffff', { p: [0, 2.12, z], r: [0, Math.PI + s, 0] }, { uv: true, ao: 0 }); for (const s of [-1, 1]) b.add(lapp('telefon', 0.98, 0.21), 'glow', '#ffffff', { p: [s * 0.578, 2.12, 0], r: [0, s * Math.PI / 2, 0] }, { uv: true, ao: 0 });
    for (const y of [0.55, 1.05, 1.55]) b.add(box(0.9, 0.05, 0.03, 0.01), 'gloss', MR, { p: [0, y, 0.555] }); b.add(lapp('purring', 0.42, 0.42), 'thin', '#ffffff', { p: [0.12, 1.32, 0.575], r: [0, 0, -0.14] }, { uv: true, ao: 0 });
    // Apparatet
    b.add(box(0.46, 0.62, 0.2, 0.03), 'metal', '#3b444c', { p: [0.02, 1.28, 0.37] }); b.add(box(0.36, 0.1, 0.06, 0.01), 'metal', '#c9d3d8', { p: [0.02, 1.5, 0.26] }); b.add(cyl(0.125, 0.125, 0.04, 22), 'metal', '#c9d3d8', { p: [-0.02, 1.27, 0.26], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 10; i++) { const a = i * 0.55 - 0.4; b.add(cyl(0.02, 0.02, 0.05, 8), 'metal', '#1b1d22', { p: [-0.02 + Math.cos(a) * 0.088, 1.27 + Math.sin(a) * 0.088, 0.255], r: [Math.PI / 2, 0, 0] }); } b.add(box(0.12, 0.05, 0.05, 0.01), 'metal', '#f2c544', { p: [0.02, 1.06, 0.25] }); for (const y of [1.08, 1.3]) b.add(box(0.05, 0.03, 0.12, 0.01), 'metal', '#c9d3d8', { p: [0.3, y, 0.24] }); b.add(box(0.7, 0.04, 0.22, 0.01), 'wood', '#a9774a', { p: [0, 0.82, 0.36] }); b.add(box(0.3, 0.07, 0.2, 0.01), 'gloss', '#f7d33c', { p: [-0.2, 0.88, 0.36], r: [0, 0.2, 0] });
  });
  r.fast(lampe, (b) => b.add(lys(box(0.8, 0.05, 0.8, 0)), 'glow', '#ffe9a8', { p: [0, 1.95, 0] }, { uv: true, ao: 0 }));
  r.fast(dor, (b) => { b.add(box(0.09, 1.86, 0.06, 0.015), 'gloss', RD, { p: [0.04, 0.95, 0] }); b.add(box(0.09, 1.86, 0.06, 0.015), 'gloss', RD, { p: [0.88, 0.95, 0] }); b.add(box(0.9, 0.4, 0.05, 0.015), 'gloss', RD, { p: [0.46, 0.22, 0] }); for (const y of [0.8, 1.2, 1.6, 1.86]) b.add(box(0.86, 0.05, 0.05, 0.01), 'gloss', RD, { p: [0.46, y, 0] }); b.add(box(0.045, 1.5, 0.05, 0.01), 'gloss', RD, { p: [0.46, 1.12, 0] }); b.add(cap(0.02, 0.2, 7), 'metal', '#dfe5e8', { p: [0.8, 0.98, -0.07] }); b.add(lapp('drift', 0.36, 0.46), 'thin', '#ffffff', { p: [0.27, 1.22, -0.04], r: [0, Math.PI, 0.09] }, { uv: true, ao: 0 }); });
  r.fast(ror, (b) => { b.add(tube([[0, -0.13, -0.01], [0.0, -0.06, 0.035], [0, 0.06, 0.035], [0, 0.13, -0.01]], 0.028, 14, 9), 'metal', '#17181d'); for (const s of [-1, 1]) { b.add(cyl(0.052, 0.045, 0.05, 14), 'metal', '#17181d', { p: [0, s * 0.135, -0.03], r: [Math.PI / 2, 0, 0] }); b.add(cyl(0.035, 0.035, 0.006, 12), 'metal', '#8b949b', { p: [0, s * 0.135, -0.056], r: [Math.PI / 2, 0, 0] }); } });
  { const a: V3 = [0.12, 1.5, 0.24], e: V3 = [0.3, 1.55, 0.16], n = 13, P: V3[] = Array.from({ length: 60 }, (_, i) => { const u = i / 59, q = u * TAU * n; return [mix(a[0], e[0], u) + Math.cos(q) * 0.02, 0.52 - 0.52 + mix(a[1], e[1], u) - Math.sin(u * Math.PI) * 0.34, mix(a[2], e[2], u) + Math.sin(q) * 0.02]; }); r.myk((x) => { const u = clamp((x - 0.1) / 0.2, 0, 1); return [hus, ror, sstep(0.05, 0.95, u)]; }, (b) => b.at({ p: [0, 0.0, 0] }, () => b.add(tube(P, 0.0075, 220, 5), 'metal', '#17181d'))); }
  r.fast(merke, (b) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = 0.26 + i * 0.2, L = Array.from({ length: 7 }, (_, k) => { const a = (k / 6 - 0.5) * 1.25; return [s * (0.62 + Math.cos(a) * q), 0.35 + Math.sin(a) * q, 0] as V3; }); b.add(lys(tube(L, 0.032, 16, 6)), 'glow', i === 1 ? '#fff3b0' : '#ffd21f', {}, { uv: true, ao: 0 }); } });
  return { boye, hus, ror, dor, merke, lampe };
};
export function makePhone(): ReturnType<BeastModels['makePhone']> {
  const gl = new THREE.MeshBasicMaterial({ vertexColors: true, map: ark() }), f = reis('tlf', tlfRigg, [0, 1, 0], 3.2, { glow: gl }), { b, i: I } = f, sx = new Fjaer(70, 4), sz = new Fjaer(80, 4), hopp = new Fjaer(260, 9), rh = new Fjaer(120, 6), g1 = halo('#ffdf95', 3.2), g2 = halo('#ff6a4a', 4.6); g1.position.set(0, 1.55, 0); g2.position.set(0, 2.15, 0); b[I.hus]!.add(g1, g2); let forrige = 0;
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t, syk = t % 2.6, ring = o.ring && (syk < 0.75 || (syk > 1.0 && syk < 1.75)) ? 1 : 0; // ring-ring ... ring-ring
      if (ring && !forrige) { hopp.v += 3.4; rh.v += 3; sx.v += (Math.random() - 0.5) * 3; sz.v += (Math.random() - 0.5) * 4; } forrige = ring; const sk = ring * Math.sin(t * 96), s2 = ring * Math.sin(t * 83 + 1), H = b[I.hus]!, h = Math.max(-0.05, hopp.mot(ring * 0.05, dt));
      b[I.boye]!.rotation.set(0.05 * Math.sin(t * 1.1), t * 0.16, 0.06 * Math.sin(t * 0.9 + 1)); H.position.set(sk * 0.014, 0.52 + Math.max(0, h), s2 * 0.014); H.rotation.set(sx.mot(0, dt) + s2 * 0.022, sk * 0.02, sz.mot(0, dt) + sk * 0.03); H.scale.set(1 - h * 0.35, 1 + h * 0.6, 1 - h * 0.35);
      const l = Math.max(0, rh.mot(ring * 0.5, dt)), R = b[I.ror]!; R.position.set(0.3 + l * 0.05 + sk * 0.03 * l, 1.18 + l * 0.42 + 0.03 * s2 * l, 0.14 - l * 0.3); R.rotation.set(l * 0.8 + 0.4 * l * Math.sin(t * 31), sk * 0.3 * l, l * Math.sin(t * 23) * 0.9);
      b[I.dor]!.rotation.y = 0.32 + 0.14 * Math.sin(t * 0.9) + ring * 0.12 * Math.sin(t * 44); const m = b[I.merke]!, p = ring ? 0.85 + 0.25 * Math.abs(Math.sin(t * 16)) : 0.001; m.scale.setScalar(damp(m.scale.x, p, 24, dt)); m.rotation.z = sk * 0.05;
      const bl = o.night * (Math.sin(t * 13) * Math.sin(t * 7.3) > 0.72 ? 0.45 : 1); gl.color.setScalar(0.92 + 0.35 * bl); g1.material.opacity = 0.05 + 0.6 * bl; g2.material.opacity = ring * (0.1 + 0.32 * o.night) * (0.6 + 0.4 * Math.sin(t * 40));
    },
  };
}

/* ------------------------------------------------------------ inkassomannen */
const IH = 0.4, IN = 0.96, ISK = 0.8;
const inkRigg = (r: Rigg) => {
  const kropp = r.ben([0, 0, 0]), over = r.ben([0, 0.4, 0], kropp), hode = r.ben([0, IN - 0.4, 0], over), DR = '#3f4a63', DR2 = '#2b3347', HUD = '#f3b08c', HA = '#5a3522';
  const bein = [-1, 1].map((s) => { const i = r.ben([s * 0.125, IH, 0], kropp); r.fast(i, (b) => { b.add(lump(cyl(0.12, 0.108, 0.3, 16), 0.008, 12), 'oil', DR2, { p: [0, -0.13, 0] }); b.add(warp(sph(0.115, 18, 12), (v) => { v.z *= 1.7; v.y *= v.y < 0 ? 0.5 : 0.85; if (v.y > 0 && v.z < -0.03) v.y *= 0.6; }, true), 'gloss', '#17161b', { p: [0, -0.335, -0.055] }); b.add(cyl(0.1, 0.1, 0.06, 14), 'gloss', '#d8483c', { p: [0, -0.285, 0] }); }); return i; });
  r.fast(over, (b) => {
    b.add(warp(latheS([[0.1, 0.56], [0.2, 0.52], [0.275, 0.42], [0.33, 0.26], [0.372, 0.1], [0.345, -0.04], [0.27, -0.1], [0.12, -0.125], [0.0, -0.128]], 34, 26), (v) => { if (v.z < 0) v.z *= 1.16 + 0.16 * Math.exp(-(((v.y - 0.1) / 0.16) ** 2)); else v.z *= 0.92; }, true), 'oil', DR, {}, { paint: (_x, y, _z, c) => { if (y < -0.03) c.set(DR2); } });
    for (let i = 0; i < 22; i++) { const a = 0.62 + i / 21 * (TAU - 1.24), P: V3[] = [[0.34, 0.0], [0.374, 0.1], [0.332, 0.26], [0.277, 0.42], [0.21, 0.515]].map(([R, y]) => { const x = Math.sin(a) * R! * 1.004, z = -Math.cos(a) * R! * 1.004; return [x, y!, z < 0 ? z * (1.16 + 0.16 * Math.exp(-(((y! - 0.1) / 0.16) ** 2))) : z * 0.92]; }); b.add(tube(P, 0.0028, 12, 4), 'oil', '#8593b5', {}, { ao: 0 }); }
    const F = (y: number) => { const q = Math.exp(-(((y - 0.1) / 0.16) ** 2)), R = y > 0.42 ? mix(0.275, 0.2, (y - 0.42) / 0.1) : y > 0.26 ? mix(0.33, 0.275, (y - 0.26) / 0.16) : y > 0.1 ? mix(0.372, 0.33, (y - 0.1) / 0.16) : mix(0.345, 0.372, (y + 0.04) / 0.14); return -R * (1.16 + 0.16 * q); };
    { const R: V3[][] = []; for (let j = 0; j <= 14; j++) { const y = 0.06 + j / 14 * 0.45, w = 0.012 + 0.082 * (j / 14) ** 0.8, z = F(y); R.push([-1, -0.5, 0, 0.5, 1].map((q) => [q * w, y, z * (1 - 0.35 * (q * w) ** 2 / 0.1) - 0.012] as V3)); } b.add(grid(R), 'gloss', '#fffaf0', {}, { ao: 0.1 }); b.add(grid(R, true), 'gloss', '#fffaf0', {}, { ao: 0.1 }); }
    for (const s of [-1, 1]) { b.add(warp(box(0.085, 0.4, 0.03, 0.012, 2), (v) => { const y = v.y + 0.3; v.x += s * (0.02 + 0.17 * (y - 0.1)); v.y = y; v.z += F(y) * (1 - 0.5 * v.x * v.x / 0.1) - 0.012; if (v.y > 0.42) v.x += s * 0.03; }), 'oil', DR2); b.add(box(0.13, 0.035, 0.03, 0.01), 'oil', DR2, { p: [s * 0.23, 0.13, -0.355], r: [0.05, s * -0.6, 0] }); }
    for (const y of [0.02, 0.12]) b.add(cyl(0.02, 0.02, 0.02, 12), 'gloss', '#e8c05a', { p: [0.0, y - 0.03, F(y - 0.03) - 0.008], r: [Math.PI / 2, 0, 0] }); b.add(box(0.11, 0.05, 0.02, 0.005), 'gloss', '#ff5a4c', { p: [-0.19, 0.36, -0.28], r: [0.35, 0.55, 0.15] });
    b.add(tor(0.135, 0.04, 26, 10), 'gloss', '#fffaf0', { p: [0, 0.535, 0], r: [Math.PI / 2 - 0.1, 0, 0], s: [1.05, 1.05, 1.1] }); b.add(lump(sph(0.055, 12, 10), 0.008, 20), 'gloss', '#d8281e', { p: [0, 0.49, -0.285], s: [1.05, 0.9, 0.8] });
  });
  const slips = r.ben([0, 0.475, -0.315], over); r.fast(slips, (b) => b.add(warp(extrude([[-0.032, 0], [0.032, 0], [0.066, -0.36], [0, -0.45], [-0.066, -0.36]], 0.02, 0.008), (v) => { v.z -= 0.235 * Math.min(1, Math.pow(Math.max(0, -v.y) / 0.4, 0.85)); }), 'gloss', '#d8281e', {}, { ao: 0.1 }));
  r.fast(slips, (b) => { for (let i = 0; i < 7; i++) { const y = -0.07 - i * 0.05; b.add(sph(0.013, 9, 6), 'gloss', '#ffd257', { p: [(i % 2 ? 1 : -1) * (0.012 + i * 0.0035), y, -0.235 * Math.pow(-y / 0.4, 0.85) - 0.018], s: [1, 1, 0.35], r: [-0.45, 0, 0] }); } });
  // Hodet: rødt, blankt og dypt skuffet
  r.fast(hode, (b) => {
    b.add(lump(warp(sph(0.25, 36, 28), (v) => { const u = v.y / 0.25; v.y *= 1.12; const w = u < 0 ? 1.2 + 0.09 * Math.sin(-u * 3) : 1 - u * u * 0.03; v.x *= w; v.z *= w * 0.95; if (u < -0.35 && v.z < 0) v.z *= 1.05; }, true), 0.008, 7, 9), 'skin', HUD, { p: [0, 0.25, 0.01] }, { paint: (x, y, z, c) => { for (const s of [-1, 1]) c.lerp(_kol.set('#f2604c'), 0.75 * (1 - sstep(0.02, 0.13, Math.hypot(x - s * 0.18, (y - 0.2) * 1.1, z + 0.18)))); c.lerp(_kol.set('#ffd9bd'), sstep(0.4, 0.52, y) * 0.5); } });
    b.add(lump(sph(0.075, 20, 15), 0.012, 18, 3), 'skin', '#ee6650', { p: [0, 0.25, -0.275], s: [1.35, 1.1, 1.1] }); for (const s of [-1, 1]) { b.add(warp(sph(0.07, 14, 12), (v) => { v.x *= 0.45; }), 'skin', '#ee8f76', { p: [s * 0.275, 0.25, 0.03], r: [0, s * -0.3, 0] }); b.add(lump(sph(0.075, 14, 10), 0.006, 20), 'skin', '#e59a7c', { p: [s * 0.1, 0.245, -0.215], s: [1.05, 0.45, 0.7], r: [0, 0, s * -0.15] }); }
    b.add(tube([[-0.1, 0.075, -0.225], [-0.04, 0.095, -0.26], [0.04, 0.095, -0.26], [0.1, 0.075, -0.225]], 0.02, 14, 8), 'skin', '#b9473f');
    // Kransen av hår rundt ørene
    for (let i = 0; i < 15; i++) { const a = -0.2 + i / 14 * (Math.PI + 0.4); b.add(warp(sph(0.062, 10, 8), (v) => { v.y *= 1.5; }), 'skin', i % 2 ? HA : '#6b4130', { p: [Math.cos(a) * 0.262, 0.3 + 0.02 * Math.sin(i * 2.3), Math.sin(a) * 0.235 + 0.02], r: [0, 0, 0.1] }); }
  });
  const bart = r.ben([0, 0.175, -0.285], hode); r.fast(bart, (b) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(warp(cap(0.045 - i * 0.007, 0.12, 9), (v) => { const k = 0.5 + v.y / 0.2; v.x *= 1.2 - 0.6 * k; v.z *= 1.1 - 0.5 * k; }), 'skin', i % 2 ? '#6b4130' : HA, { p: [s * (0.06 + i * 0.035), -0.008 - i * 0.02, 0.01 + i * 0.014], r: [0, 0, s * -(1.95 + i * 0.22)] }); });
  // Overgredd: fem lange hår med eget liv, hengslet over venstre øre
  const lugg = r.ben([-0.245, 0.37, 0.0], hode); r.fast(lugg, (b) => { for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.046, k = 1 - Math.abs(i - 2.5) * 0.05; b.add(tube([[0, 0, z], [0.03, 0.09 * k, z * 0.95], [0.13, 0.175 * k, z * 0.9 - 0.01], [0.27, 0.195 * k, z * 0.85 - 0.015], [0.4, 0.13 * k, z * 0.9], [0.475, 0.03, z * 1.05]], 0.016, 22, 6), 'skin', i % 2 ? HA : '#7a4a35'); } });
  const oyne = [-1, 1].map((s) => oye(r, hode, { r: 0.093, p: [s * 0.1, 0.33, -0.205], yaw: s * -0.1, lokk: '#eda182', pupill: 0.46 })), bryn = [-1, 1].map((s) => { const i = r.ben([s * 0.105, 0.44, -0.245], hode); r.fast(i, (b) => b.add(lump(cap(0.026, 0.1, 9), 0.008, 30), 'skin', HA, { r: [0, 0, Math.PI / 2 + s * 0.12] })); return i; });
  const arm = [-1, 1].map((s) => { const u = r.ben([s * 0.27, ISK - 0.4, 0], over), f = r.ben([0, -0.2, 0], u), h = r.ben([0, -0.215, 0], f);
    r.fast(u, (b) => { b.add(lump(cap(0.088, 0.17, 14), 0.007, 13), 'oil', DR, { p: [0, -0.09, 0] }); b.add(lump(tor(0.098, 0.062, 26, 12), 0.008, 9), 'gloss', '#ff7a1f', { p: [0, -0.11, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.35] }, { ao: 0.15 }); b.add(cyl(0.012, 0.016, 0.03, 8), 'gloss', '#fffaf0', { p: [s * 0.165, -0.11, 0], r: [0, 0, s * -Math.PI / 2] }); b.add(lys(sph(0.001, 3, 2)), 'gloss', '#fff'); });
    r.fast(f, (b) => { b.add(latheS([[0, 0.08], [0.07, 0.06], [0.082, 0], [0.078, -0.12], [0.086, -0.16], [0.06, -0.165]], 16, 14), 'oil', DR); b.add(cyl(0.07, 0.07, 0.05, 16), 'gloss', '#fffaf0', { p: [0, -0.175, 0] }); }); r.fast(h, (b) => { b.add(warp(sph(0.07, 16, 12), (v) => { v.z *= 1.1; }), 'skin', HUD); b.add(cap(0.026, 0.05, 8), 'skin', HUD, { p: [s * -0.055, 0.0, -0.035], r: [-0.9, 0, s * -0.5] }); for (let i = 0; i < 3; i++) b.add(cap(0.025, 0.04, 8), 'skin', '#eda182', { p: [(i - 1) * 0.036, -0.062, -0.012], r: [0.25, 0, (i - 1) * 0.12] }); }); return [u, f, h] as const; });
  const koff = r.ben([0, -0.07, 0], arm[0]![2]), tavle = r.ben([0.02, -0.04, -0.06], arm[1]![2]);
  r.fast(koff, (b) => { b.add(box(0.13, 0.32, 0.48, 0.03, 2), 'oil', '#7a4a28', { p: [0, -0.24, 0] }); b.add(tube([[0, -0.08, -0.08], [0, 0.0, -0.07], [0, 0.0, 0.07], [0, -0.08, 0.08]], 0.016, 16, 7), 'oil', '#3b2414'); for (const s of [-1, 1]) { b.add(box(0.015, 0.05, 0.05, 0.005), 'gloss', '#e8c05a', { p: [-0.068, -0.12, s * 0.15] }); b.add(lapp('inkasso', 0.36, 0.18), 'thin', '#ffffff', { p: [s * 0.0665, -0.26, 0], r: [0, s * Math.PI / 2, 0] }, { uv: true, ao: 0 }); } b.add(warp(box(0.02, 0.16, 0.2, 0, 1), () => {}), 'gloss', '#fffdf4', { p: [0.0, -0.075, 0.08], r: [0.1, 0, 0.05] }); });
  r.fast(tavle, (b) => { b.add(box(0.27, 0.36, 0.016, 0.006), 'oil', '#9a6a3c', { p: [0, 0.06, 0] }); b.add(lapp('skylder', 0.235, 0.3), 'thin', '#ffffff', { p: [0, 0.045, -0.011], r: [0, Math.PI, 0] }, { uv: true, ao: 0 }); b.add(lapp('skylder', 0.235, 0.3), 'thin', '#ffffff', { p: [0, 0.045, 0.011] }, { uv: true, ao: 0 }); b.add(box(0.1, 0.04, 0.035, 0.01), 'gloss', '#c3cdd3', { p: [0, 0.225, 0] }); b.add(lapp('purring', 0.09, 0.09), 'thin', '#ffffff', { p: [0.08, -0.07, -0.013], r: [0, Math.PI, 0.2] }, { uv: true, ao: 0 }); });
  return { kropp, over, hode, bein, slips, bart, lugg, oyne, bryn, arm, koff, tavle };
};
export function makeInkasso(): ReturnType<BeastModels['makeInkasso']> {
  const f = reis('ink', inkRigg, [0, 0.7, 0], 2.2), { b, i: I } = f, blikk = new Blikk(b, I.oyne, 110), g = (i: number) => b[i]!, dr = draaper(24), K = g(I.kropp), O = g(I.over), HO = g(I.hode); f.group.add(dr.mesh);
  const fall = new Fjaer(70, 7), hopp = new Fjaer(240, 12), sl = new Fjaer(70, 5), lu = new Fjaer(95, 4.5), vip = new Fjaer(120, 10), uti = new Fjaer(40, 9), A = I.arm.map(() => [new Fjaer(150, 15), new Fjaer(150, 15), new Fjaer(150, 15), new Fjaer(150, 14)]); let gang = 0, dO = 0, sp = 0, stT = 0, vis = 0, ny = true; const last = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const arm = (i: number, x: number, y: number, z: number, al: number, dt: number) => { const F = A[i]!, [u, fo] = I.arm[i]!; if (ny) { F[0]!.x = x; F[1]!.x = y; F[2]!.x = z; F[3]!.x = al; } g(u!).rotation.set(F[0]!.mot(x, dt), F[1]!.mot(y, dt), F[2]!.mot(z, dt), 'YXZ'); g(fo!).rotation.set(F[3]!.mot(al, dt), 0, 0); };
  return {
    group: f.group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.05); const t = o.t, D = o.down > 0 ? 1 : 0, S = o.mode === 'uti' ? 1 : 0; f.group.updateWorldMatrix(true, false); v.setFromMatrixPosition(f.group.matrixWorld); const dy = ny ? 0 : clamp((v.y - last.y) / dt, -6, 6), fart = ny ? 0 : Math.min(8, Math.hypot(v.x - last.x, v.z - last.z) / dt); last.copy(v); sp = damp(sp, D ? 0 : o.speed, 9, dt);
      if (D && !dO) { lu.v += 13; hopp.v += 3; sl.v -= 9; blikk.dytt(9, 7); } if (!D && dO) { hopp.v += 1.6; lu.v += 4; } dO = D;
      const d = clamp(fall.mot(D, dt), 0, 1.12), su = clamp(uti.mot(S && !D ? 1 : 0, dt), 0, 1), gr = o.grab && !D ? 1 : 0; gang += dt * (sp * 5.2 + gr * 7 + 1e-3); const ga = Math.sin(gang), st = clamp(sp / 1.2, 0, 1) * (1 - su) + gr * 0.7, h = hopp.mot(0, dt), pust = Math.sin(t * 1.9);
      stT += dt; if (stT > 3.4) { stT = 0; vis = Math.random() < 0.5 ? 1 : 2; } if (stT > 2.1) vis = 0; const ro = (1 - st) * (1 - d) * (1 - su), tapp = ro * Math.max(0, Math.sin(t * 9)) * (Math.sin(t * 0.8) > -0.3 ? 1 : 0);
      // Kroppen: vagger som en som egentlig har kontorjobb
      K.position.set(0, d * 0.32 + Math.abs(ga) * 0.055 * st + Math.max(0, h) * 0.14 + su * (0.12 + 0.06 * Math.sin(t * 5.6)), d * 0.42 + su * 0.12); K.rotation.set(d * 1.5 - su * 0.42 - gr * 0.12, ga * 0.1 * st, ga * 0.13 * st + su * 0.16 * Math.sin(t * 5.6)); const kl = 1 + 0.01 * pust - clamp(h, -0.4, 0.4) * 0.25; O.scale.set(1 / Math.sqrt(kl), kl, 1 / Math.sqrt(kl)); O.rotation.set(-0.02 + 0.05 * ro * (vis === 1 ? 1 : 0), 0.09 * ga * st, 0);
      I.bein.forEach((l, i) => { const s = i ? 1 : -1, a = Math.sin(gang + (i ? 0 : Math.PI)); g(l).rotation.set(a * 0.72 * st + d * (0.55 + 0.35 * Math.sin(t * 11 + i * 2.4)) * (D ? 1 : 0.5) + su * (0.9 * Math.sin(t * 9 + i * Math.PI) - 0.3) + (i ? tapp * 0.32 : 0), 0, s * (0.06 + 0.24 * d)); g(l).position.set(s * 0.125, IH + Math.max(0, Math.cos(gang + (i ? 0 : Math.PI))) * 0.07 * st, 0); });
      HO.rotation.set(-0.03 + 0.04 * pust * ro + (vis === 1 ? 0.34 * ro : 0) - d * 0.35 + su * 0.5 - gr * 0.1, ro * 0.14 * Math.sin(t * 0.7) + (vis === 1 ? 0.18 * ro : 0), -ga * 0.08 * st + ro * 0.07 * Math.sin(t * 0.53) - su * 0.1 * Math.sin(t * 5.6));
      const vind = clamp(fart * 0.09 - dy * 0.12, -0.3, 1.1); g(I.lugg).rotation.set(0, 0, clamp(lu.mot(0.03 * Math.sin(t * 3) + vind * 0.55 + Math.abs(ga) * 0.1 * st + d * 0.75, dt), -0.02, 2.1)); g(I.slips).rotation.set(clamp(sl.mot(0.04 + vind * 0.5 + 0.14 * ga * st - d * 0.5 + su * 0.3, dt), -0.015, 0.7), 0, clamp(sl.v * 0.02, -0.3, 0.3) + 0.12 * ga * st); g(I.bart).rotation.set(0, 0, 0.05 * Math.sin(t * 17) * (gr + su + 0.25 * tapp)); const bs = 1 + 0.12 * Math.max(0, Math.sin(t * 6)) * (su + gr); g(I.bart).scale.set(bs, bs, bs);
      // Venstre: kofferten. Høyre: gjeldsbeviset
      const uk = su * Math.sin(t * 5.6);
      if (d > 0.5) { arm(0, -1.1 + 0.5 * Math.sin(t * 13), 0, -1.35, 0.3 + 0.3 * Math.sin(t * 9), dt); arm(1, -1.0 + 0.5 * Math.sin(t * 12 + 2), 0, 1.4, 0.35, dt); }
      else if (gr) { arm(0, 1.35 + 0.1 * Math.sin(t * 9), -0.35, 0.1, 0.65, dt); arm(1, 1.35 + 0.1 * Math.sin(t * 9 + 1), 0.35, -0.1, 0.65, dt); }
      else if (su > 0.4) { arm(0, 3.42 + 0.14 * uk, 0, -0.34, 0.1, dt); const c = t * 6.4; arm(1, 1.7 + 1.35 * Math.sin(c), 0, 0.25 + 0.3 * Math.cos(c), 0.45 + 0.4 * Math.cos(c), dt); }
      else { arm(0, -0.42 * ga * st + 0.04 * Math.sin(t * 1.3), 0, -0.2 - 0.05 * st, 0.12 + 0.2 * st, dt); const pek = vis === 2 ? ro : 0; arm(1, mix(0.55, 1.3, pek) + 0.16 * ga * st, mix(0.35, -0.02, pek), 0.16, mix(1.35, 0.22 + 0.1 * Math.sin(t * 14), pek), dt); }
      const holde = (gr || d > 0.5) ? 0.001 : 1; g(I.koff).scale.setScalar(gr ? 0.001 : 1); g(I.koff).position.y = -0.07 - 0.45 * su; g(I.koff).rotation.set(su > 0.4 ? Math.PI * 0.98 + 0.1 * uk : -0.15 * ga * st + vip.mot(0, dt), 0, d * 0.6); g(I.tavle).scale.setScalar(S ? 0.001 : Math.max(holde, d > 0.5 ? 1 : 0.001)); g(I.tavle).rotation.set(-1.75 - (vis === 2 ? 0.05 : 0.18) * 1, 0, 0);
      { const [u, fo] = I.arm[1]!; q.copy(g(u!).quaternion).multiply(g(fo!).quaternion).invert(); _e.set(vis === 2 && ro > 0.4 ? 0.05 : -0.55, vis === 2 && ro > 0.4 ? 0 : -0.25, 0); if (d < 0.5) g(I.tavle).quaternion.copy(q).multiply(_q.setFromEuler(_e)); }
      const sint = clamp(su + gr * 0.4 + st * 0.5 + (vis === 2 ? 0.7 : 0.25), 0, 1); I.bryn.forEach((e, i) => { const s = i ? 1 : -1; g(e).rotation.z = s * (d > 0.5 ? -0.5 : mix(0.05, 0.5, sint)) ; g(e).position.y = 0.44 + (d > 0.5 ? 0.035 : -0.014 * sint) + (vis === 2 && i ? 0.022 * ro : 0); });
      blikk.x = d > 0.5 ? 0.8 * Math.cos(t * 9) : vis === 1 ? 0.45 * ro : 0; blikk.y = d > 0.5 ? 0.8 * Math.sin(t * 9) : vis === 1 ? -0.7 * ro : 0; blikk.skjel = d > 0.5 ? 0.3 : 0.06; blikk.lukk = d > 0.5 ? -0.05 : gr ? 0.02 : su > 0.4 ? 0.2 : mix(0.52, 0.34, sint); blikk.ned = d > 0.5 ? 0 : 0.5; blikk.update(dt);
      if (dr.tick(dt, su > 0.4 ? 26 : 5)) { if (su > 0.4) dr.emit(0.35 + (Math.random() - 0.5) * 0.3, 0.95, -0.35, (Math.random() - 0.2) * 1.6, 1.4 + Math.random() * 1.2, -0.6 - Math.random(), 0.6, 0.02 + Math.random() * 0.02); else dr.emit((Math.random() - 0.5) * 0.55, 0.35 + Math.random() * 0.2, (Math.random() - 0.5) * 0.4, 0, 0, 0, 0.3, 0.011); } dr.update(dt, 9.8, false); ny = false;
    },
  };
}

export const beasts: BeastModels = { makeArm, makeLure, makeWhale, makeSerpent, makePhone, makeInkasso };

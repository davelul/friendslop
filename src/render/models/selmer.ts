// Selmer: sel, fiskekjøper, havnesjef og eier av leiebåten. Tørr, grisk og litt fornærmet.
// Ett skjelett med ferdig sammenslåtte deler, og hud som skvulper i skyggeleggeren. Origo i basen, -z er fram.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../sim/math';
import type { SelmerModel, SelmerPose } from '../api';
import { hudBump, vaat } from './fish';
import { Build, Puffs, box, canvasTex, cap, clamp, cone, cyl, damp, extrude, grid, lathe, latheS, lump, matClone, mix, noise3, once, placeMatrix, sph, sstep, tor, tube, warp, TAU, type Col, type MatKey, type V3 } from './kit';

/** Sekunder fra telleren øker til det skjer: fisken forlater luffen, halen treffer, munnen smeller igjen, fisken lander i magen. */
export const SELMER_TID = { kast: 0.28, slag: 0.32, spis: 0.12, svelg: 1.36 } as const;
/** Mål i Selmers eget rom, for den som skal sikte på ham eller spawne noe fra ham. */
export const SELMER_MAAL = { hoyde: 1.74, radius: 0.5, munn: [0, 1.28, -0.4] as V3, oyne: [0, 1.48, -0.25] as V3, haleRekkevidde: 1.35 } as const;

/* ------------------------------------------------------------ papirene hans */
const ARK = { kontrakt: [0, 0, 480, 640], regnskap: [480, 0, 480, 640], navn: [0, 640, 320, 128], sjef: [320, 640, 128, 128], lapp: [448, 640, 256, 128], slips0: [704, 640, 128, 128], slips1: [832, 640, 128, 128], hvit: [960, 0, 64, 64] } as const;
type Lapp = keyof typeof ARK;
const ark = () => once('selmer:ark', () => canvasTex(1024, 768, (g) => {
  const F = (px: number, s = '900') => `${s} ${px}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`, r = new Rng(12);
  const felt = (n: Lapp, bg: string, f: (w: number, h: number) => void) => { const [x, y, w, h] = ARK[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.lineCap = g.lineJoin = 'round'; f(w, h); g.restore(); };
  const tx = (s: string, x: number, y: number, px: number, c: string, o: { rot?: number; w?: string; a?: CanvasTextAlign } = {}) => { g.save(); g.translate(x, y); g.rotate(o.rot ?? 0); g.font = F(px, o.w); g.textAlign = o.a ?? 'left'; g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
  const flekk = (x: number, y: number, q: number, c: string) => { for (let i = 0; i < 7; i++) { g.fillStyle = c; g.beginPath(); g.ellipse(x + r.range(-0.3, 0.3) * q, y + r.range(-0.3, 0.3) * q, q * r.range(0.5, 0.9), q * r.range(0.4, 0.8), r.next() * 3, 0, TAU); g.fill(); } };
  felt('hvit', '#ffffff', () => {});
  felt('kontrakt', '#fbf4df', (w, h) => {
    flekk(390, 560, 60, 'rgba(196,150,60,.10)'); g.strokeStyle = 'rgba(120,70,30,.32)'; g.lineWidth = 8; g.beginPath(); g.arc(88, 548, 52, 0.4, 5.9); g.stroke();
    tx('LEIEKONTRAKT', w / 2, 58, 52, '#1f2f4a', { a: 'center' }); g.strokeStyle = '#1f2f4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 92); g.lineTo(w - 40, 94); g.stroke();
    const L: [string, string][] = [['Vare:', 'båt, 1 stk. (brukt)'], ['Leie:', 'ja'], ['Rente:', 'også ja'], ['§1', 'Selmer har rett.'], ['§2', 'Se §1.'], ['§3', 'Ditt hull er ditt hull.'], ['§4', 'Drukning gir ikke avslag.']];
    L.forEach(([a, b], i) => { tx(a, 34, 134 + i * 46, 29, '#b3271c'); tx(b, i < 3 ? 134 : 88, 134 + i * 46, 29, '#2a2a30', { w: '700' }); });
    tx('Sign.', 34, 560, 28, '#1f2f4a'); g.strokeStyle = '#1f2f4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(112, 576); g.lineTo(440, 576); g.stroke(); tx('X', 124, 548, 48, '#b3271c'); tx('(luffeavtrykk holder)', w / 2, 612, 20, '#6b6458', { a: 'center', w: '700' });
  });
  felt('regnskap', '#f4efd9', (w) => {
    g.strokeStyle = 'rgba(70,120,170,.35)'; g.lineWidth = 2; for (let y = 60; y < 640; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    ['1 torsk  =  12 kr', '÷ kai  =  11 kr', '÷ luft  =  4 kr', '÷ blikk  =  9 kr', 'Du skylder: 12 kr'].forEach((s, i) => tx(s, 36, 78 + i * 80, i === 4 ? 42 : 38, i === 4 ? '#b3271c' : '#26324a', { rot: (i % 2 ? 1 : -1) * 0.015, w: '700' }));
    g.strokeStyle = '#26324a'; g.lineWidth = 5; g.beginPath(); g.ellipse(330, 545, 74, 42, 0, 0, TAU); g.moveTo(400, 545); g.lineTo(442, 512); g.lineTo(442, 578); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(282, 528); g.lineTo(300, 546); g.moveTo(300, 528); g.lineTo(282, 546); g.stroke(); tx('min', 326, 548, 30, '#b3271c', { a: 'center' });
  });
  felt('navn', '#fffdf4', (w, h) => { g.strokeStyle = '#b3271c'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); tx('SELMER', w / 2, 48, 58, '#1f2f4a', { a: 'center' }); tx('sjef for det meste', w / 2, 95, 27, '#b3271c', { a: 'center', w: '700' }); });
  felt('slips0', '#d3271f', () => { g.fillStyle = '#fff3d6'; for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.ellipse(x * 36 + (y % 2) * 18, y * 11 + 4, 9.5, 3.1, 0, 0, TAU); g.fill(); } });
  felt('slips1', '#e9b93a', () => { g.strokeStyle = '#7a4d10'; g.lineWidth = 7; for (let i = -6; i < 9; i++) { g.beginPath(); g.moveTo(-10, i * 24); g.lineTo(138, i * 24 + 74); g.stroke(); } });
  felt('sjef', '#e9b93a', (w, h) => { g.strokeStyle = '#7a4d10'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 30, 13, 0, TAU); g.moveTo(w / 2, 44); g.lineTo(w / 2, h - 16); g.moveTo(w * 0.3, 56); g.lineTo(w * 0.7, 56); g.moveTo(18, h * 0.62); g.quadraticCurveTo(24, h - 14, w / 2, h - 14); g.quadraticCurveTo(w - 24, h - 14, w - 18, h * 0.62); g.stroke(); });
  felt('lapp', '#ffe066', (w, h) => { tx('IKKE', w / 2, 42, 50, '#20242c', { a: 'center' }); tx('TIL SALGS', w / 2, 90, 40, '#b3271c', { a: 'center' }); void h; });
}));
/** Flate med en lapp på, vendt mot +z. */
const lapp = (n: Lapp, w: number, h: number, sx = 1, sy = 1) => paaArk(new THREE.PlaneGeometry(w, h, sx, sy), n);
const paaArk = (g: THREE.BufferGeometry, n: Lapp) => { const uv = g.getAttribute('uv'), [X, Y, W, H] = ARK[n]; for (let i = 0; i < uv.count; i++) uv.setXY(i, (X + 2 + uv.getX(i) * (W - 4)) / 1024, 1 - (Y + 2 + (1 - uv.getY(i)) * (H - 4)) / 768); return g; };
const PAPIR = { uv: true, ao: 0 } as const;

/* ------------------------------------------------------------ hud */
/** Steinkobbe: korte hår, penselstrøk og mørke flekker med lys ring. */
const pels = () => once('selmer:pels', () => canvasTex(512, 512, (g) => {
  const r = new Rng(31), S = 512; g.fillStyle = '#efebe3'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const over = (x: number, y: number, q: number, f: (x: number, y: number) => void) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -q && x + dx < S + q && y + dy > -q && y + dy < S + q) f(x + dx, y + dy); };
  for (let i = 0; i < 170; i++) { const x = r.next() * S, y = r.next() * S, n = r.range(40, 110), lys = r.chance(0.5), al = r.range(0.03, 0.09), w = r.range(8, 22), b = r.range(-10, 10); over(x, y, 120, (px, py) => { g.strokeStyle = lys ? `rgba(255,255,255,${al * 2})` : `rgba(38,44,62,${al})`; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + b, py + n / 2, px, py + n); g.stroke(); }); }
  for (let i = 0; i < 46; i++) { const x = r.next() * S, y = r.next() * S, q = r.range(4, 17), v = r.next() * 3, al = r.range(0.2, 0.46); over(x, y, 34, (px, py) => { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = q * 0.42; g.beginPath(); g.ellipse(px, py, q * 1.3, q * 1.1, v, 0, TAU); g.stroke(); g.fillStyle = `rgba(30,34,48,${al})`; g.beginPath(); g.ellipse(px, py, q, q * 0.8, v, 0, TAU); g.fill(); g.beginPath(); g.ellipse(px + q * 0.5, py + q * 0.35, q * 0.6, q * 0.55, v, 0, TAU); g.fill(); }); }
  for (let i = 0; i < 900; i++) { const x = r.next() * S, y = r.next() * S, n = r.range(5, 13), lys = r.chance(0.55); g.strokeStyle = lys ? `rgba(255,255,255,${r.range(0.1, 0.35)})` : `rgba(30,34,50,${r.range(0.05, 0.16)})`; g.lineWidth = r.range(0.7, 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-2, 2), y + n); g.stroke(); }
}, true));
interface HudU { uB: { value: THREE.Vector4[] }; uR: { value: THREE.Vector2 } }
/** Teksturen legges fra tre kanter i hvilestilling. To buler (svelget og magen) og en ring av skvulp flytter huden ut. */
function hud(u: HudU): THREE.MeshStandardMaterial {
  const m = vaat(new THREE.MeshStandardMaterial({ vertexColors: true, map: pels(), bumpMap: hudBump(), bumpScale: 0.42, roughness: 0.34 }), { rim: 0.85, blank: 1.15, tynn: 0.2 }), f = m.onBeforeCompile; m.customProgramCacheKey = () => 'selmerhud';
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR0; varying vec3 vN0; uniform vec4 uB[2]; uniform vec2 uR;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 nR = objectNormal; float ut = 0.0, bg = smoothstep(1.55, 0.9, position.y) * smoothstep(0.02, 0.2, position.y);
        for (int i = 0; i < 2; i++) { vec3 q = position - uB[i].xyz; float R = i == 0 ? 0.1 : 0.34, e = uB[i].w * exp(-dot(q, q) / (R * R)); ut += e; objectNormal += q * (2.0 * e / (R * R)); }
        float fs = position.y * 34.0 - uR.y; ut += uR.x * sin(fs) * bg; objectNormal.y -= uR.x * 34.0 * cos(fs) * bg * 0.8; objectNormal = normalize(objectNormal);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += nR * ut; vR0 = position * 1.35; vN0 = nR;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR0; varying vec3 vN0; vec3 vekt3() { vec3 w = pow(abs(normalize(vN0)), vec3(5.0)); return w / (w.x + w.y + w.z); }')
      .replace('#include <map_fragment>', '{ vec3 w = vekt3(); vec3 pl = texture2D(map, vR0.zy).rgb * w.x + texture2D(map, vR0.xz).rgb * w.y + texture2D(map, vR0.xy).rgb * w.z; diffuseColor.rgb *= mix(pl, vec3(0.93), smoothstep(0.28, 0.62, dot(vColor.rgb, vec3(0.333))) * 0.78); }')
      .replace('#include <bumpmap_pars_fragment>', `uniform sampler2D bumpMap; uniform float bumpScale;
        float h3(vec3 p, vec3 w) { p *= 2.2; return texture2D(bumpMap, p.zy).x * w.x + texture2D(bumpMap, p.xz).x * w.y + texture2D(bumpMap, p.xy).x * w.z; }
        vec2 dHdxy_fwd() { vec3 w = vekt3(); float h = h3(vR0, w); return vec2(h3(vR0 + dFdx(vR0), w) - h, h3(vR0 + dFdy(vR0), w) - h) * bumpScale; }
        vec3 perturbNormalArb(vec3 p, vec3 n, vec2 d, float fd) { vec3 sx = normalize(dFdx(p.xyz)), sy = normalize(dFdy(p.xyz)), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * fd; return normalize(abs(det) * n - sign(det) * (d.x * r1 + d.y * r2)); }`);
  }; return m;
}
/** Øyne, tenner og papir har litt eget lys, så blikket holder seg hvitt i skygge og om natta. */
function lysne<T extends THREE.Material>(m: T, q: number): T { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}:s${q}`; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${q.toFixed(3)};`); }; return m; }
const mt = (k: MatKey): THREE.Material => once('selmer:m:' + k, () => {
  if (k === 'thin') return lysne(new THREE.MeshStandardMaterial({ vertexColors: true, map: ark(), side: THREE.DoubleSide, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0.12);
  if (k === 'metal') return lysne(vaat(matClone('metal', { roughness: 0.14, metalness: 0 }), { rim: 0.6, blank: 1 }), 0.16);
  if (k === 'gloss') return vaat(matClone('gloss', { roughness: 0.2, metalness: 0 }), { rim: 0.6, blank: 1 });
  if (k === 'matte') return lysne(matClone('matte'), 0.09);
  return matClone(k);
});

/* ------------------------------------------------------------ skjelett */
/** Par av bein og vekt: [bein, vekt, bein, vekt, ...], høyst fire. */
type Vekt = (x: number, y: number, z: number) => number[];
class Rigg {
  bein: { par: number; p: V3 }[] = []; hvile: THREE.Matrix4[] = []; private deler = new Map<MatKey, THREE.BufferGeometry[]>();
  /** Nytt bein med leddet i p, målt i modellens rom. */
  ben(p: V3, par = -1) { const o = par < 0 ? [0, 0, 0] : new THREE.Vector3().setFromMatrixPosition(this.hvile[par]!).toArray(); this.hvile.push(placeMatrix({ p })); return this.bein.push({ par, p: [p[0] - o[0]!, p[1] - o[1]!, p[2] - o[2]!] }) - 1; }
  /** Stive deler i beinets eget rom. */
  fast(i: number, f: (b: Build) => void) { const b = new Build(); b.at({ m: this.hvile[i]! }, () => f(b)); return this.ta(b, () => [i, 1]); }
  /** Deler i modellens rom med vekter per punkt. */
  myk(w: Vekt, f: (b: Build) => void) { const b = new Build(); f(b); return this.ta(b, w); }
  private ta(b: Build, w: Vekt) {
    for (const [k, g] of b.geos()) {
      const p = g.getAttribute('position'), n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const q = w(p.getX(i), p.getY(i), p.getZ(i)); let s = 0; for (let j = 0; j < q.length; j += 2) s += q[j + 1]!; for (let j = 0; j < q.length / 2 && j < 4; j++) { si[i * 4 + j] = q[j * 2]!; sw[i * 4 + j] = q[j * 2 + 1]! / s; } }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); const l = this.deler.get(k); if (l) l.push(g); else this.deler.set(k, [g]);
    } return this;
  }
  ferdig() { return [...this.deler].map(([k, l]) => [k, mergeGeometries(l)!] as const); }
}
const _I = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _k = new THREE.Color();
/** Én fjær: dingler, spretter og roer seg. */
class Fjaer { x = 0; v = 0; constructor(private k = 120, private c = 9) {} mot(t: number, dt: number) { for (let r = dt; r > 0; r -= 0.012) { const h = Math.min(0.012, r); this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

/* ------------------------------------------------------------ kroppen */
/** Høyde, halv bredde, dybde fram, dybde bak. */
const PROF: [number, number, number, number][] = [[0, 0.33, 0.34, 0.33], [0.05, 0.455, 0.475, 0.43], [0.16, 0.515, 0.555, 0.465], [0.36, 0.525, 0.605, 0.46], [0.56, 0.488, 0.555, 0.41], [0.76, 0.412, 0.435, 0.355], [0.94, 0.345, 0.335, 0.31], [1.08, 0.3, 0.285, 0.278], [1.19, 0.276, 0.258, 0.262], [1.3, 0.286, 0.27, 0.268], [1.42, 0.29, 0.272, 0.276], [1.53, 0.262, 0.248, 0.262], [1.62, 0.208, 0.196, 0.214], [1.69, 0.12, 0.114, 0.124], [1.72, 0.012, 0.012, 0.012]];
const profil = (y: number): [number, number, number] => {
  let i = 0; while (i < PROF.length - 2 && y > PROF[i + 1]![0]) i++;
  const a = PROF[Math.max(0, i - 1)]!, b = PROF[i]!, c = PROF[i + 1]!, d = PROF[Math.min(PROF.length - 1, i + 2)]!, h = c[0] - b[0], t = clamp((y - b[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  const f = (k: 1 | 2 | 3) => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * (c[k] - a[k]) / Math.max(1e-4, c[0] - a[0]) * h + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * (d[k] - b[k]) / Math.max(1e-4, d[0] - b[0]) * h;
  const v = (y0: number, w: number, q: number) => q * Math.exp(-(((y - y0) / w) ** 2)), dobb = v(1.1, 0.035, 0.022) + v(1.185, 0.03, 0.016) - v(1.145, 0.016, 0.014) ;
  return [f(1) + dobb, f(2) + dobb * 1.15, f(3) + dobb];
};
/** z på forsida av kroppen i et punkt. */
const front = (x: number, y: number) => { const [rx, f] = profil(y); return -f * Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2)); };
const ANT = [['#8b99a6', '#56646f', '#efe9da'], ['#767d8b', '#434955', '#dcd8cc'], ['#a9b7c0', '#74838e', '#eef1ef']] as const;

const lagSelmer = (r: Rigg, R: 0 | 1 | 2) => {
  const [SK, RY, BU] = ANT[R]!, rygg = new THREE.Color(RY), buk = new THREE.Color(BU), BUK = BU, MORK = '#22262e';
  const rot = r.ben([0, 0, 0]), midt = r.ben([0, 0.34, 0.02], rot), bryst = r.ben([0, 0.74, 0], midt), hals = r.ben([0, 1.08, 0], bryst), hode = r.ben([0, 1.24, 0], hals), vom = r.ben([0, 0.42, -0.3], midt);
  const huden = (x: number, y: number, z: number, c: THREE.Color, _nx: number, _ny: number, nz: number) => { const yc = 0.27 + 0.135 * z / Math.hypot(x, z, 0.01); const n = noise3(x * 5, y * 4, z * 5) * 0.12, fr = sstep(0.12, 0.62, -nz + n * 1.5) * sstep(1.32, 1.16, y + n * 0.3) * sstep(0.36, 0.24, Math.abs(x) + n * 0.4 - 0.02); c.lerp(rygg, sstep(-0.1, 0.8, nz + n * 2) * 0.85); c.lerp(rygg, sstep(1.5, 1.68, y) * 0.5); c.lerp(buk, fr); c.multiplyScalar(1 - 0.22 * Math.exp(-(((y - 1.145) / 0.014) ** 2))); c.multiplyScalar(1 - 0.3 * Math.exp(-(((y - yc) / 0.015) ** 2))); if (y < 0.12) c.multiplyScalar(0.78 + y * 1.8); };
  const vekt: Vekt = (x, y, z) => { const S = [[0.12, rot], [0.42, midt], [0.82, bryst], [1.1, hals], [1.27, hode]] as const; let i = 0; while (i < 3 && y > S[i + 1]![0]) i++; const q = sstep(0, 1, (y - S[i]![0]) / (S[i + 1]![0] - S[i]![0])), m = 0.62 * Math.exp(-(((y - 0.42) / 0.25) ** 2)) * sstep(0.05, 0.42, -z) * sstep(0.46, 0.2, Math.abs(x)); return [S[i]![1], (1 - q) * (1 - m), S[i + 1]![1], q * (1 - m), vom, m]; };
  r.myk(vekt, (b) => { const M = 52, N = 70, rows: V3[][] = [[]]; for (let i = 0; i <= M; i++) rows[0]!.push([0, 0, 0]); for (let j = 0; j <= N; j++) { const y = 1.72 * (j / N < 0.93 ? j / N * 1.02 : 0.9486 + (j / N - 0.93) / 0.07 * 0.0514), [rx, f, k] = profil(y), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU, c = Math.cos(a), si = Math.sin(a), yc = 0.27 - 0.135 * c + 0.012 * Math.sin(a * 5), d1 = (y - yc) / 0.02, d2 = (y - yc - 0.07) / 0.055, y2 = 0.77 - 0.05 * Math.abs(si), d3 = (y - y2) / 0.018, w3 = sstep(0.35, 0.85, Math.abs(si)), ut = 1 - 0.05 * Math.exp(-d1 * d1) + 0.03 * Math.exp(-d2 * d2) - w3 * 0.035 * Math.exp(-d3 * d3) + w3 * 0.025 * Math.exp(-(((y - y2 + 0.05) / 0.035) ** 2)); row.push([si * rx * ut, y, -c * (c > 0 ? f : k) * ut]); } rows.push(row); } b.add(lump(grid(rows), 0.01, 4.5, R), 'skin', SK, {}, { ao: 0.3, paint: huden }); });

  // Halen bakover langs plankene
  const hale = [r.ben([0, 0.24, 0.24], rot)]; hale.push(r.ben([0, 0.16, 0.5], hale[0]!)); hale.push(r.ben([0, 0.1, 0.74], hale[1]!)); const hv: Vekt = (_x, _y, z) => { const S = [0.2, 0.38, 0.62, 0.84], B = [rot, ...hale]; let i = 0; while (i < 2 && z > S[i + 1]!) i++; const q = sstep(0, 1, (z - S[i]!) / (S[i + 1]! - S[i]!)); return [B[i]!, 1 - q, B[i + 1]!, q]; };
  r.myk(hv, (b) => { const M = 28, N = 22, rows: V3[][] = []; for (let j = 0; j <= N; j++) { const u = j / N, z = 0.12 + u * 0.8, rx = mix(0.4, 0.085, u ** 0.85), ry = mix(0.29, 0.055, u ** 0.85), cy = Math.max(ry * 0.94, mix(0.3, 0.06, u ** 0.9)), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU; row.push([Math.cos(a) * rx, cy + Math.sin(a) * ry, z]); } rows.push(row); } b.add(lump(grid(rows, true), 0.01, 5, 4), 'skin', SK, {}, { ao: 0.45, paint: (x, y, z, c, _nx, ny) => { c.lerp(rygg, sstep(-0.1, 0.7, ny) * 0.85); void x; void y; c.multiplyScalar(0.92 + 0.1 * z); } }); });
  const finne = [-1, 1].map((s) => { const i = r.ben([s * 0.03, 0.075, 0.87], hale[2]!); r.fast(i, (b) => b.at({ r: [0, s * 0.42, 0] }, () => { for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.2, L = 0.3 - Math.abs(k - 1.6) * 0.035; b.add(warp(sph(0.5, 14, 9), (v) => { v.x *= 0.085 + 0.05 * (v.z + 0.5); v.y *= 0.05; v.z = (v.z + 0.46) * L; }, true), 'skin', RY, { r: [0, a, 0] }, { ao: 0.2 }); b.add(cap(0.007, 0.018, 6), 'gloss', '#1b1c22', { p: [Math.sin(a) * L * 0.93, 0.012, Math.cos(a) * L * 0.93], r: [Math.PI / 2, 0, 0] }); } })); return i; });

  // Luffene: skulder, albue, hånd, pekefinger og de andre
  const luffe = [-1, 1].map((s) => {
    const X = s * 0.35, Y = 0.96, Z = -0.05, o = r.ben([X, Y, Z], bryst), u = r.ben([X, Y - 0.27, Z], o), h = r.ben([X, Y - 0.5, Z], u), kr = r.ben([X, Y - 0.61, Z], h), pek = r.ben([X, Y - 0.61, Z - 0.072], h), B = [o, u, h, kr], G = [0.1, 0.34, 0.52, 0.66];
    r.myk((_x, y) => { const d = Y - y; let i = 0; if (d < G[0]!) return [bryst, 0.5 * sstep(0.02, -0.08, d), o, 1]; while (i < 2 && d > G[i + 1]!) i++; const q = sstep(0.12, 0.88, (d - G[i]!) / (G[i + 1]! - G[i]!)); return [B[i]!, 1 - q, B[i + 1]!, q]; }, (b) => {
      const M = 22, N = 26, P: [number, number, number][] = [[-0.09, 0.02, 0.02], [-0.06, 0.075, 0.07], [0, 0.098, 0.092], [0.12, 0.092, 0.08], [0.28, 0.082, 0.064], [0.42, 0.09, 0.054], [0.52, 0.116, 0.046], [0.61, 0.13, 0.04], [0.668, 0.115, 0.03], [0.69, 0.01, 0.006]], pr = (d: number) => { let i = 0; while (i < P.length - 2 && d > P[i + 1]![0]) i++; const a = P[i]!, c = P[i + 1]!, q = sstep(0, 1, (d - a[0]) / (c[0] - a[0])); return [mix(a[1], c[1], q), mix(a[2], c[2], q)] as const; }, rows: V3[][] = [];
      for (let j = 0; j <= N; j++) { const d = -0.09 + j / N * 0.77, [w, t] = pr(d), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU; row.push([X + Math.cos(a) * t, Y - d, Z + Math.sin(a) * w]); } rows.push(row); }
      b.add(lump(grid(rows, false), 0.006, 9, s), 'skin', SK, {}, { ao: 0.25, paint: (x, y, _z, c, nx) => { c.lerp(rygg, sstep(-0.2, 0.7, nx * s) * 0.7); c.lerp(rygg, sstep(0.5, 0.34, y) * 0.45); if (nx * s < -0.5) c.lerp(buk, 0.35 * sstep(0.62, 0.4, y)); void x; } });
    });
    const fing = (i: number, z: number, L: number, v: number) => r.fast(i, (b) => { b.add(warp(cap(0.031, L, 10), (q) => { q.x *= 0.78; }), 'skin', SK, { p: [0, -L * 0.36, z], r: [v, 0, 0] }, { ao: 0.2, paint: (_x, _y, _z, c) => c.lerp(rygg, 0.45) }); b.add(cone(0.012, 0.034, 7), 'gloss', '#1b1c22', { p: [s * 0.006, -L * 0.86 - 0.026, z - Math.sin(v) * L * 0.62], r: [Math.PI + v, 0, 0] }); }); [-0.018, 0.034, 0.082].forEach((z, k) => fing(kr, z, 0.08 - k * 0.012, -0.08 - k * 0.14)); fing(pek, -0.01, 0.092, 0.14);
    return [o, u, h, kr, pek] as const;
  });
  // Prislapp rundt høyre luffe
  r.fast(luffe[1]![0], (b) => { b.add(tor(0.09, 0.006, 24, 5), 'gloss', '#d9c79a', { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0], s: [0.86, 1.02, 1] }); b.add(lapp('lapp', 0.12, 0.06), 'thin', '#ffffff', { p: [0.083, -0.245, -0.01], r: [0, Math.PI / 2, 0.12] }, PAPIR); });

  // Hodet: snuteputer, nese, kjeve, tunge
  const hudfast = (i: number, f: (b: Build) => void) => r.myk(() => [i, 1], f);
  hudfast(hode, (b) => {
    b.add(lump(sph(0.14, 24, 18), 0.006, 9, 2), 'skin', SK, { p: [0, 1.388, -0.2], s: [0.92, 0.72, 1.12] }, { ao: 0.1 });
    b.add(lump(sph(0.066, 22, 16), 0.005, 18, 3), 'gloss', '#1f1f26', { p: [0, 1.4, -0.352], s: [1.34, 0.86, 0.72] }, { ao: 0.1 }); for (const s of [-1, 1]) { b.add(sph(0.014, 9, 7), 'matte', '#050507', { p: [s * 0.034, 1.39, -0.394], s: [1.25, 0.8, 0.5], r: [0, 0, s * 0.5] }); }
    b.add(tube([[0, 1.355, -0.375], [0, 1.31, -0.372], [0, 1.262, -0.34]], 0.006, 8, 6), 'matte', '#2b2a31');
    for (const s of [-1, 1]) { b.add(sph(0.104, 22, 16), 'skin', SK, { p: [s * 0.116, 1.472, -0.19], s: [1.06, 1.08, 0.86] }, { ao: 0.1, paint: (_x, y, _z, c) => { c.lerp(rygg, sstep(1.44, 1.56, y) * 0.6); c.lerp(_k.set('#d98f86'), 0.3 * sstep(1.45, 1.39, y)); } }); b.add(warp(cap(0.024, 0.085, 10), (v) => { v.x -= v.y * v.y * 3.4; }), 'skin', SK, { p: [s * 0.122, 1.398, -0.243], r: [0.2, s * -0.36, Math.PI / 2 + s * 0.08] }, { ao: 0, paint: (_x, _y, _z, c) => c.multiplyScalar(0.84) }); }
    for (let i = 0; i < 3; i++) b.add(warp(cap(0.008, 0.16 - i * 0.03, 7), (v) => { v.x -= v.y * v.y * 1.2; }), 'skin', RY, { p: [0, 1.558 + i * 0.022, front(0, 1.558 + i * 0.022) + 0.001], r: [0.2, 0, Math.PI / 2] }, { ao: 0 });
  });
  const flabb = [-1, 1].map((s) => { const i = r.ben([s * 0.07, 1.33, -0.22], hode); hudfast(i, (b) => {
    b.add(lump(warp(sph(0.118, 28, 20), (v) => { if (v.y < 0) v.y *= 0.92; v.y -= Math.abs(v.x) * 0.06; }), 0.005, 11, s), 'skin', BUK, { p: [s * 0.086, 1.312, -0.262], s: [1.14, 0.84, 1.0], r: [0, s * -0.25, s * -0.12] }, { ao: 0.32, paint: (x, y, _z, c) => c.lerp(_k.set(SK), sstep(1.34, 1.41, y) * 0.55 + sstep(0.16, 0.22, Math.abs(x)) * 0.4) });
    b.add(warp(cone(0.0135, 0.062, 9), (v) => { v.z += v.y * v.y * 2; }), 'metal', s > 0 ? '#f7bd2c' : '#fff6dc', { p: [s * 0.055, 1.214, -0.345], r: [Math.PI, 0, s * 0.1] }, { ao: 0 });
  }); return i; });
  const vaer = [-1, 1].map((s, j) => { const i = r.ben([s * 0.12, 1.31, -0.33], flabb[j]!); hudfast(i, (b) => { for (let k = 0; k < 7; k++) { const u = k / 6, y = 1.272 + (k % 4) * 0.023, x = 0.1 + (k % 3) * 0.031, z = -0.262 - 0.118 * Math.sqrt(Math.max(0.05, 1 - ((x - 0.086) / 0.134) ** 2 - ((y - 1.312) / 0.099) ** 2)); b.add(sph(0.0068, 7, 5), 'gloss', '#3a3740', { p: [s * x, y, z] }); const L = 0.2 + 0.1 * Math.sin(k * 2.3 + j), d = (u - 0.5) * 0.24; b.add(tube([[s * x, y, z], [s * (x + L * 0.36), y + d * 0.42 + 0.012, z - 0.03], [s * (x + L * 0.72), y + d * 0.8, z - 0.014], [s * (x + L), y + d - 0.05, z + 0.03]], 0.0034, 16, 4), 'metal', k % 3 ? '#fbf7ea' : '#cfc8b6', {}, { ao: 0 }); } }); return i; });
  const kjeve = r.ben([0, 1.275, -0.05], hode), tunge = r.ben([0, 1.258, -0.12], kjeve);
  hudfast(kjeve, (b) => { b.add(lump(warp(sph(1, 28, 20), (v) => { if (v.y > 0) v.y *= 0.1 + 0.25 * sstep(0.75, 1, Math.hypot(v.x, v.z)); }), 0.02, 3, 2), 'skin', BUK, { p: [0, 1.252, -0.192], s: [0.13, 0.082, 0.152] }, { ao: 0.35, paint: (x, _y, z, c, _nx, ny) => { if (ny > 0.3 && Math.hypot(x / 0.13, (z + 0.192) / 0.152) < 0.9) c.set('#8a2432'); } }); for (const s of [-1, 1]) b.add(cone(0.009, 0.026, 7), 'metal', '#fff2d2', { p: [s * 0.045, 1.272, -0.31] }, { ao: 0 }); });
  r.myk((_x, y) => { const q = sstep(1.225, 1.29, y); return [kjeve, 1 - q, hode, q]; }, (b) => b.add(sph(1, 24, 18), 'gloss', '#5a141c', { p: [0, 1.258, -0.198], s: [0.12, 0.052, 0.134] }, { ao: 0 }));
  hudfast(tunge, (b) => b.add(warp(sph(1, 20, 14), (v) => { if (Math.abs(v.x) < 0.22 && v.y > 0) v.y -= 0.35; }), 'gloss', '#ee6b7d', { p: [0, 1.263, -0.215], s: [0.072, 0.02, 0.105] }, { ao: 0.1 }));
  const vik = [-1, 1].map((s) => { const i = r.ben([s * 0.135, 1.268, -0.236], hode); hudfast(i, (b) => { b.add(tube([[s * 0.12, 1.266, -0.252], [s * 0.175, 1.268, front(s * 0.175, 1.268) - 0.007], [s * 0.225, 1.276, front(s * 0.225, 1.276) - 0.008]], 0.0095, 12, 7), 'gloss', '#3b2f38', {}, { ao: 0 }); b.add(sph(0.014, 9, 7), 'gloss', '#3b2f38', { p: [s * 0.226, 1.277, front(s * 0.226, 1.277) - 0.006] }, { ao: 0 }); }); return i; });
  // Øynene: hvitt, brun iris, tunge lokk
  const O = 0.086, oye = [-1, 1].map((s) => {
    const ball = r.ben([s * 0.114, 1.474, -0.216], hode), pup = r.ben([s * 0.114, 1.474, -0.216], ball), lokk = r.ben([s * 0.114, 1.474, -0.216], ball), ned = r.ben([s * 0.114, 1.474, -0.216], ball), hette = (q: number, th: number, seg = 22) => { const g = new THREE.SphereGeometry(q, seg, 6, 0, TAU, 0, th); g.rotateX(-Math.PI / 2); return g; };
    r.fast(ball, (b) => b.add(sph(O, 26, 18), 'metal', '#fffbea', {}, { ao: 0.12, paint: (x, y, z, c) => c.lerp(_k.set('#e98d80'), sstep(-0.4, 0.4, z / O) * sstep(0.1, 0.4, noise3(x / O * 5, y / O * 5, z / O * 2)) * 0.6) }));
    r.fast(pup, (b) => { b.add(hette(O * 1.012, 0.72), 'metal', '#8a5526', {}, { ao: 0, paint: (x, y, _z, c) => c.multiplyScalar(0.7 + 0.42 * Math.abs(Math.sin(Math.atan2(y, x) * 7))) }); b.add(hette(O * 1.028, 0.5), 'metal', '#0d0b12', {}, { ao: 0 }); b.add(hette(O * 1.044, 0.16, 12), 'metal', '#ffffff', { r: [0.27, 0.24, 0] }, { ao: 0 }); b.add(hette(O * 1.04, 0.075, 10), 'metal', '#cfe6f2', { r: [-0.22, -0.2, 0] }, { ao: 0 }); });
    for (const [i, d] of [[lokk, 1], [ned, -1]] as const) r.fast(i, (b) => { b.add(new THREE.SphereGeometry(O * (d > 0 ? 1.085 : 1.065), 26, 9, 0, TAU, 0, Math.PI / 2), 'skin', SK, { r: d < 0 ? [Math.PI, 0, 0] : [0, 0, 0] }, { ao: 0, paint: (_x, _y, _z, c) => c.lerp(rygg, d > 0 ? 0.45 : 0.15) }); b.add(tor(O * 1.055, O * 0.062, 30, 7), 'skin', RY, { r: [Math.PI / 2, 0, 0] }, { ao: 0, paint: (_x, _y, _z, c) => c.multiplyScalar(0.75) }); });
    return { ball, pup, lokk, ned };
  });
  const BH = R === 2 ? '#f4f1e6' : R === 1 ? '#23242a' : '#3c444e', bryn = [-1, 1].map((s) => { const i = r.ben([s * 0.118, 1.583, -0.24], hode); r.fast(i, (b) => { b.add(lump(warp(cap(0.021, 0.095, 10), (v) => { v.x += v.y * v.y * 2.6 * s * s; }), 0.007, 26, s), 'matte', BH, { r: [0, s * -0.3, Math.PI / 2 + s * 0.1] }); for (let k = 0; k < 6; k++) b.add(cone(0.0085, 0.055 + (k % 3) * 0.018, 5), 'matte', BH, { p: [s * (k - 2.2) * 0.022, 0.018, -0.012 + Math.abs(k - 2.5) * 0.004], r: [-0.45, 0, s * -(0.2 + k * 0.2)] }); }); return i; });

  // Fisken i luffen og halen som stikker ut av munnen. Skjult til de trengs.
  const smaafisk = (b: Build) => { b.add(warp(sph(1, 18, 12), (v) => { v.x *= 0.03; v.y *= 0.055 * (1 - 0.35 * Math.max(0, v.z)); v.z *= 0.16; }, true), 'gloss', '#7fa9ba', {}, { paint: (_x, y, _z, c) => { if (y < -0.005) c.set('#eef4f2'); else if (y > 0.03) c.set('#3d6476'); } }); b.add(extrude([[0.13, 0.01], [0.22, 0.075], [0.2, 0], [0.22, -0.07], [0.13, -0.01]], 0.01, 0.003), 'gloss', '#3d6476', { r: [0, -Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(sph(0.022, 10, 8), 'metal', '#fffbea', { p: [s * 0.022, 0.016, -0.11] }); b.add(sph(0.012, 8, 6), 'metal', '#0d0b12', { p: [s * 0.036, 0.016, -0.118] }); } };
  const ifisk = r.ben([0.35, 0.29, -0.05], luffe[1]![2]); r.fast(ifisk, (b) => b.at({ r: [0.2, 0, 0], p: [0, -0.02, 0] }, () => smaafisk(b)));
  const mfisk = r.ben([0, 1.262, -0.3], hode); r.fast(mfisk, (b) => b.at({ r: [0, Math.PI, 0], p: [0, 0, 0.02], s: 1.25 }, () => smaafisk(b)));

  // Klærne
  const slips = r.ben([0, 1.055, front(0, 1.055) - 0.02], bryst), lue = r.ben([0, 1.6, 0], hode), sigar = r.ben([-0.075, 1.245, -0.35], flabb[0]!);
  if (R < 2) {
    const T = R ? '#e9b93a' : '#d3271f'; r.myk(vekt, (b) => { b.add(tor(1, 0.085, 40, 9), 'matte', '#fffdf6', { p: [0, 1.068, -0.004], r: [Math.PI / 2 - 0.05, 0, 0], s: [0.315, 0.3, 0.32] }); for (const s of [-1, 1]) b.add(extrude([[0, 0], [s * 0.115, 0.02], [s * 0.075, -0.075]], 0.012, 0.005), 'matte', '#fffdf6', { p: [s * 0.012, 1.078, front(0.05, 1.05) - 0.03], r: [0.32, s * -0.2, 0] }); });
    r.myk((x, y, z) => { const q = sstep(0.86, 1.03, y), v = vekt(x, y, z); return [slips, 1 - q, v[0]!, v[1]! * q, v[2]!, v[3]! * q]; }, (b) => { b.add(lump(sph(0.036, 14, 10), 0.005, 24), 'gloss', T, { p: [0, 1.05, front(0, 1.05) - 0.034], s: [1.05, 0.95, 0.75] }); const N = 16, L = 0.44, rows: V3[][] = []; for (let j = 0; j <= N; j++) { const u = j / N, y = 1.04 - u * L, w = u < 0.86 ? mix(0.024, 0.066, (u / 0.86) ** 0.8) : 0.066 * (1 - (u - 0.86) / 0.14) + 0.001; rows.push([-1, -0.5, 0, 0.5, 1].map((q) => [q * w, y, front(q * w, y) - 0.034 + Math.abs(q) * 0.006] as V3)); } b.add(paaArk(grid(rows, false, (i, j) => [0.5 + rows[j]![i]![0] / 0.14, 1 - j / N]), R ? 'slips1' : 'slips0'), 'thin', '#ffffff', {}, PAPIR); });
    r.myk(vekt, (b) => { const yy = 0.94, xx = -0.17; b.add(warp(lapp('navn', 0.15, 0.06, 5, 1), (v) => { v.z -= v.x * v.x * 0.9; }), 'thin', '#ffffff', { p: [xx, yy, front(xx, yy) - 0.012], r: [-0.42, Math.PI - Math.atan2(-xx, 0.26) * -0.95, 0.06, ] }, PAPIR); });
  } else {
    r.myk(vekt, (b) => { const N = 26, M = 44, rows: V3[][] = []; for (let j = 0; j <= N; j++) { const y = mix(0.34, 1.13, j / N), [rx, f, k] = profil(y), ut = 0.02 + 0.012 * Math.sin(j * 0.9) * (j < 3 ? 2 : 0.3) + (j === 0 ? -0.012 : 0) + 0.02 * sstep(0.8, 1, j / N), row: V3[] = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU, c = Math.cos(a); row.push([Math.sin(a) * (rx + ut), y, -c * ((c > 0 ? f : k) + ut)]); } rows.push(row); } b.add(grid(rows, false, (i, j) => [i / M * 12, j / N * 3.1]), 'selbu', '#dfe4ea', {}, { ao: 0.25, uv: true, paint: (x, y, z, c) => { if (y < 0.41 || y > 1.09) c.set('#8c3a34'); else if (noise3(x * 5, y * 5, z * 5) > 0.45) c.multiplyScalar(0.8); } }); b.add(tor(1, 0.13, 40, 9), 'knit', '#a83a30', { p: [0, 1.14, 0], r: [Math.PI / 2, 0, 0], s: [0.3, 0.29, 0.27] }); b.add(warp(new THREE.PlaneGeometry(0.13, 0.11, 6, 5), (v) => { const x = -v.x - 0.2, y = v.y + 0.66; v.set(x, y, front(x, y) - 0.03); }), 'knit', '#c08a45'); });
    r.fast(luffe[0]![0], (b) => b.add(lump(cyl(0.112, 0.105, 0.2, 18), 0.006, 14), 'selbu', '#dfe4ea', { p: [0, -0.07, 0], s: [0.96, 1, 1.02] })); r.fast(luffe[1]![0], (b) => b.add(lump(cyl(0.112, 0.105, 0.2, 18), 0.006, 14), 'selbu', '#dfe4ea', { p: [0, -0.07, 0], s: [0.96, 1, 1.02] }));
  }
  r.fast(lue, (b) => {
    if (R === 0) b.at({ p: [0.016, 0.07, 0.028], r: [0.2, 0, -0.11], s: 0.95 }, () => { b.add(cyl(0.232, 0.236, 0.075, 34), 'matte', '#1f3552', { p: [0, 0.02, 0] }); b.add(lathe([[0.232, 0.05], [0.262, 0.062], [0.312, 0.1], [0.305, 0.128], [0.24, 0.142], [0, 0.15]], 36), 'matte', '#fbf8ee', {}, { paint: (x, _y, z, c) => { if (noise3(x * 9, 2, z * 9) > 0.5) c.multiplyScalar(0.88); } }); for (const q of [-0.004, 0.008]) b.add(tor(0.236, 0.0055, 40, 6), 'gloss', '#e9b93a', { p: [0, q, 0], r: [Math.PI / 2, 0, 0] });
      const rows: V3[][] = []; for (let j = 0; j <= 8; j++) { const row: V3[] = [], u = j / 8; for (let i = 0; i <= 20; i++) { const a = (i / 20 - 0.5) * 2.5, q = 0.228 + u * 0.125 * Math.cos(a * 0.62); row.push([Math.sin(a) * q, -0.012 - u * u * 0.045 - 0.02 * Math.sin(a) ** 2 * u, -Math.cos(a) * q]); } rows.push(row); } b.add(grid(rows, false), 'gloss', '#15171c', {}, { ao: 0 }); b.add(warp(grid(rows, true), (v) => { v.y -= 0.007; }), 'gloss', '#15171c', {}, { ao: 0 });
      b.add(cyl(0.041, 0.041, 0.014, 22), 'gloss', '#c8921f', { p: [0, 0.066, -0.25], r: [Math.PI / 2 - 0.35, 0, 0] }); b.add(warp(lapp('sjef', 0.075, 0.075, 8, 8), (v) => { const q = Math.max(Math.abs(v.x), Math.abs(v.y)), h = Math.hypot(v.x, v.y); if (h > 0) { v.x *= q / h; v.y *= q / h; } }), 'thin', '#ffffff', { p: [0, 0.069, -0.259], r: [0.35, Math.PI, 0] }, PAPIR); });
    else if (R === 1) b.at({ p: [0.02, 0.055, 0.01], r: [0.06, 0, -0.14] }, () => { b.add(warp(latheS([[0.2, 0.0], [0.3, -0.004], [0.35, 0.014], [0.345, 0.028], [0.27, 0.012], [0.21, 0.018]], 40, 14), (v) => { v.y += v.x * v.x * 0.35; }), 'matte', '#202127'); b.add(lathe([[0.205, 0], [0.195, 0.12], [0.215, 0.335], [0.205, 0.35], [0, 0.345]], 36), 'matte', '#202127'); b.add(cyl(0.206, 0.211, 0.062, 36), 'gloss', '#c23a24', { p: [0, 0.045, 0] }); b.add(box(0.05, 0.07, 0.02, 0.008), 'gloss', '#e9b93a', { p: [0.2, 0.05, -0.06], r: [0, -1.2, 0] }); b.add(lapp('lapp', 0.13, 0.065), 'thin', '#ffffff', { p: [0.225, 0.1, -0.03], r: [0, 1.75, 0.3] }, PAPIR); });
    else b.at({ p: [0, -0.02, 0.012], r: [-0.12, 0, 0.06] }, () => { b.add(lump(lathe([[0.246, 0], [0.265, 0.045], [0.25, 0.09], [0.228, 0.17], [0.15, 0.235], [0.04, 0.262], [0, 0.262]], 34), 0.008, 12), 'knit', '#8c2f2a', {}, { paint: (x, y, z, c) => { if (y < 0.085) c.set('#e8e2d0'); if (Math.hypot(x - 0.13, y - 0.16, z + 0.17) < 0.045) c.set('#45566a'); } }); b.add(lump(sph(0.062, 16, 12), 0.022, 40), 'knit', '#f0ead8', { p: [0.02, 0.29, 0.02] }); });
  });
  if (R === 1) { hudfast(sigar, (b) => { b.at({ p: [-0.08, 1.232, -0.345], r: [0.1, 0.35, 0] }, () => { b.add(cyl(0.017, 0.0145, 0.15, 14), 'matte', '#6b4426', { p: [0, 0, -0.07], r: [Math.PI / 2, 0, 0] }); b.add(cyl(0.0178, 0.0178, 0.018, 14), 'gloss', '#c23a24', { p: [0, 0, -0.045], r: [Math.PI / 2, 0, 0] }); b.add(lump(cyl(0.017, 0.017, 0.03, 12), 0.003, 40), 'matte', '#b9b4ab', { p: [0, 0, -0.158], r: [Math.PI / 2, 0, 0] }); }); }); hudfast(hode, (b) => { b.add(tor(0.092, 0.0085, 30, 7), 'metal', '#e9b93a', { p: [0.122, 1.47, -0.3], r: [0, -0.3, 0] }); b.add(tube([[0.2, 1.43, -0.27], [0.27, 1.3, -0.2], [0.25, 1.16, -0.2]], 0.004, 14, 5), 'metal', '#e9b93a'); }); }

  // Kontrakten på klemmebrettet, med regnskapet hans på baksida
  const brett = r.ben([-0.35, 0.36, -0.05], luffe[0]![2]);
  r.fast(brett, (b) => b.at({ p: [0.02, 0.17, 0] }, () => { b.add(box(0.27, 0.37, 0.012, 0.005), 'matte', '#9a6a3c', {}, { paint: (x, y, _z, c) => { if (Math.sin(y * 60 + Math.sin(x * 20)) > 0.6) c.multiplyScalar(0.86); } }); for (const [n, s] of [['kontrakt', -1], ['regnskap', 1]] as const) b.add(warp(lapp(n, 0.243, 0.324, 2, 6), (v) => { v.z += 0.012 * Math.max(0, -v.y - 0.08) * 9 * (v.x > 0 ? 1 : 0.4); }), 'thin', '#ffffff', { p: [0, -0.008, s * 0.0075], r: [0, s < 0 ? Math.PI : 0, 0] }, PAPIR); b.add(box(0.11, 0.035, 0.034, 0.008), 'metal', '#b9c3ca', { p: [0, 0.174, 0] }); b.add(tor(0.018, 0.005, 12, 6), 'metal', '#b9c3ca', { p: [0, 0.2, 0] }); b.add(cyl(0.006, 0.006, 0.13, 7), 'gloss', '#f2b41c', { p: [0.15, 0.03, -0.012], r: [0, 0, 0.12] }); b.add(cone(0.006, 0.018, 7), 'gloss', '#22232a', { p: [0.158, -0.044, -0.012], r: [Math.PI, 0, 0.12] }); b.add(tube([[0.143, 0.09, -0.012], [0.17, 0.13, -0.02], [0.12, 0.17, -0.02], [0.05, 0.18, -0.016]], 0.0025, 14, 4), 'gloss', '#e9e2cf'); }));
  void MORK; return { rot, midt, bryst, hals, hode, vom, hale, finne, luffe, flabb, vaer, kjeve, tunge, vik, oye, bryn, ifisk, mfisk, slips, lue, sigar, brett };
};

/* ------------------------------------------------------------ spill */
/** Håndleddet [ut fra midten, opp, fram som minus z], hvor høyt albuen løftes, håndleddets bøy og håndflatas vri. Speiles for venstre luffe. */
type Arm = readonly [number, number, number, number, number, number];
interface Grep { h: Arm; v: Arm; brett: number; hode?: number; roll?: number; bryn?: number; pek?: number; slag?: number }
const HVIL: Arm = [0.3, 0.72, -0.44, 0.45, 0.55, 0.5], BRETT: Arm = [0.31, 0.74, -0.47, 0.2, 0.05, 1.5], HOFTE: Arm = [0.51, 0.68, -0.13, 1, 0.7, 0], OPP: Arm = [0.66, 1.16, -0.3, 0.1, -0.35, 0.2], UT: Arm = [0.7, 0.9, -0.34, 0, -0.45, 1.5];
/** Håndbevegelser mens han snakker. brett er hvor loddrett klemmebrettet holdes, 1 = kontrakten mot deg. */
const GREP: readonly Grep[] = [
  { h: [0.4, 0.96, -0.5, 0.3, 0.1, 0.2], v: BRETT, brett: 0.2, slag: 0.7 },                                            // hogger setningen i biter
  { h: UT, v: [0.52, 0.86, -0.42, 0, 0, 1.5], brett: 0, hode: 0.08, roll: 0.22, bryn: 0.7, slag: 0.12 },               // skuldertrekk
  { h: HVIL, v: [0.26, 0.86, -0.52, 0.3, 0.1, 1.5], brett: 1, hode: -0.06, pek: 1 },                                    // se her, paragraf 1
  { h: [0.13, 0.93, -0.47, 0.75, 0.35, 0.9], v: BRETT, brett: 0.1, hode: 0.16, roll: -0.12, bryn: 0.4, slag: 0.1 },       // luffa på hjertet
  { h: [0.62, 1.1, -0.36, 0.3, -0.3, 0.9], v: BRETT, brett: 0.2, roll: 0.1, slag: 1 },                                  // vifter det bort
  { h: [0.3, 1.0, -0.45, 0.2, 0.3, 0.9], v: BRETT, brett: 0.4, hode: -0.05, pek: 0.6, slag: 0.4 },                      // teller penger
];
const KLO: Arm = [0.26, 0.62, -0.5, 0.6, 0.4, 0.6], SKYGGE: Arm = [0.33, 1.37, -0.27, 0.9, 0.5, 0.9], LES: Arm = [0.27, 0.8, -0.5, 0.2, 0.05, 1.5], VIND: Arm = [0.76, 0.8, 0.16, 0.2, 0.1, 0], SLIPP: Arm = [0.24, 1.18, -0.5, 0, -0.1, 0.9], SPINN: Arm = [0.8, 1.02, -0.05, 0.4, -0.2, 0.3];
/** Nøkkelverdier [t, v, t, v, ...] med myk overgang. */
function nk(t: number, k: readonly number[]) { if (t <= k[0]!) return k[1]!; for (let i = 2; i < k.length; i += 2) if (t < k[i]!) return mix(k[i - 1]!, k[i + 1]!, sstep(k[i - 2]!, k[i]!, t)); return k[k.length - 1]!; }
const vri = (a: number) => a - TAU * Math.round(a / TAU);
const K = {
  vind: [0, 0, 0.13, 1, 0.28, -1, 0.55, -0.55, 0.95, 0], snurr: [0, 0, 0.13, -0.13, 0.225, 0.13, 0.32, 0.5, 0.42, 0.8, 0.6, 1.05, 0.78, 1], loft: [0, 0, 0.16, 0.5, 0.3, 1, 0.42, 0.85, 0.7, 0], strekk: [0, 1, 0.16, 0.85, 0.32, 1.55, 0.44, 1.35, 0.7, 1],
  gap: [0, 0.82, 0.07, 0.82, 0.13, 0], utfall: [0, 0.6, 0.05, 1, 0.14, 0.75, 0.4, 0], slurp: [0, 0, 0.3, 0.1, 0.42, 0.1, 0.5, 0.42, 0.62, 0.42, 0.72, 1], tilbake: [0, 0, 0.3, 0, 0.6, 1, 1.15, 0.9, 1.6, 0], kul: [0.7, 0, 0.84, 1, 1.4, 1, 1.56, 0],
} as const;
const HUMOR = {
  //        øvre lokk, nedre, bryn, sinne, smil, lening, hake, kjeve
  rolig: [0.5, 0.12, 0.05, 0.1, -0.1, 0, 0.07, 0], glad: [0.26, 0.5, 0.75, -0.25, 1, 0.07, 0.1, 0.42], sur: [0.46, 0.3, -0.3, 1, -1, -0.17, -0.1, 0], sjokk: [-0.12, 0, 1.15, -0.45, -0.35, 0.13, 0.05, 0.55],
} as const;
const skin = (key: string, lag: (r: Rigg) => ReturnType<typeof lagSelmer>) => once('selmer:rigg' + key, () => { const r = new Rigg(), i = lag(r); return { i, bein: r.bein, geo: r.ferdig(), inv: r.hvile.map((m) => m.clone().invert()) }; });

/** Lager Selmer for en havn. sperr er [retning, halv bredde] i gruppas rom der halen ikke har plass, så den bøyer seg unna. */
export function makeSelmer(region: number, sperr?: readonly [number, number]): SelmerModel {
  const R = clamp(Math.round(region), 0, 2) as 0 | 1 | 2, k = skin(String(R), (r) => lagSelmer(r, R)), I = k.i, group = new THREE.Group(), B = k.bein.map((d) => { const o = new THREE.Bone(); o.position.set(...d.p); return o; }); k.bein.forEach((d, i) => (d.par < 0 ? group : B[d.par]!).add(B[i]!));
  const u: HudU = { uB: { value: [new THREE.Vector4(0, 1.1, -0.2, 0), new THREE.Vector4(0, 0.5, -0.4, 0)] }, uR: { value: new THREE.Vector2() } }, sk = new THREE.Skeleton(B, k.inv);
  for (const [n, g] of k.geo) { const m = new THREE.SkinnedMesh(g, n === 'skin' ? hud(u) : mt(n)); m.bind(sk, _I); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.75); m.castShadow = n !== 'thin'; m.receiveShadow = true; m.name = 'selmer-' + n; group.add(m); }
  const b = (i: number) => B[i]!, rot = b(I.rot), midt = b(I.midt), bryst = b(I.bryst), hals = b(I.hals), hode = b(I.hode), vom = b(I.vom), kjeve = b(I.kjeve), tunge = b(I.tunge), lue = b(I.lue), slips = b(I.slips), ifisk = b(I.ifisk), mfisk = b(I.mfisk), brett = b(I.brett), lueY = lue.position.y, slipsZ = slips.position.z;
  const puffs = R === 1 ? new Puffs(9, '#d9d6cf') : null; if (puffs) group.add(puffs.mesh);
  // Fjærer: klem, vom, kinn, værhår, lue, slips
  const fKlem = new Fjaer(210, 11), fVom = new Fjaer(120, 6.5), fKx = new Fjaer(170, 8), fKy = new Fjaer(210, 8), fV = new Fjaer(260, 9), fLue = new Fjaer(130, 9), fLr = new Fjaer(90, 7), fSl = new Fjaer(70, 5), fHale = new Fjaer(60, 9), fx = [new Fjaer(170, 17), new Fjaer(150, 15)], fy = [new Fjaer(170, 17), new Fjaer(150, 15)];
  const N = { hit: -1, kast: -1, slag: -1, spis: -1 }, T = { hit: 99, kast: 99, slag: 99, spis: 99 };
  const hum: number[] = [...HUMOR.rolig], aH: number[] = [...HVIL], aV: number[] = [...BRETT], aK: number[] = [0, 0, 0, 0, 0, 0];
  let kropp = 0, hopp = 1, hFra = 0, hTil = 0, yaw = 0, nikk = 0, roll = 0, sYaw = 0, yv = 0, skvulp = 0, fase = 0, tale = 0, tStille = 9, gT = 0, grep = 0, slagF = 0, brettV = 0, pekV = 0, venstre = false, sV = 0, sikt = 0, pT = 0, bT = 2, lukk = 0.5, tom = 0, tomN = 4, tomT = 2, tomL = 0, tomK = 0, sx = 0, sy = 0, sT = 1, snSign = 1, side = 1, sjokk = 0, sure = 0, gjesp = 0, forste = true, r0 = 0.37;
  const rnd = () => (r0 = (r0 * 16807.13 + 0.317) % 1); // egen tilfeldighet, så scenen ikke forstyrrer spillets
  const lokal = (v: V3 | readonly number[], out: THREE.Vector3) => group.worldToLocal(out.set(v[0]!, v[1]!, v[2]!)), mot = (a: number[], til: readonly number[], q: number, dt: number) => { for (let i = 0; i < a.length; i++) a[i] = damp(a[i]!, til[i]!, q, dt); };
  const _p = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(0, 1, -5), NED = new THREE.Vector3(0, -1, 0), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _M = new THREE.Matrix4(), aT: number[] = [0, 0, 0, 0, 0, 0], vT: number[] = [0, 0, 0, 0, 0, 0], hT: number[] = [...HUMOR.rolig];

  function update(o: SelmerPose, dt0: number, t: number) {
    const dt = Math.min(dt0, 0.06); if (dt <= 0) return; group.updateWorldMatrix(true, false);
    // Tellere: første bilde setter dem bare, og et hopp nedover er en ny runde
    for (const [n, v] of [['hit', o.hitN], ['kast', o.kastN], ['slag', o.slagN], ['spis', o.spisN]] as const) {
      T[n] += dt0; if (N[n] >= 0 && v > N[n]) { T[n] = 0;
        if (n === 'hit') { fKlem.v += 5.2; fVom.v += 2.4; fKx.v += (rnd() - 0.5) * 7; fKy.v -= 3.6; fV.v += 9; fLue.v += 2.7; fLr.v += (rnd() - 0.5) * 9; fSl.v += 5; skvulp = 0.021; gT = 0; }
        if (n === 'slag') { snSign = 1; if (o.look) { const p = lokal(o.look, _p); group.getWorldDirection(_w); const dz = o.look[2]! - group.matrixWorld.elements[14]!; snSign = dz > 0 ? -1 : 1; void p; } }
        if (n === 'spis') { fKy.v += 2; fV.v += 6; fLue.v += 0.9; }
      } N[n] = v;
    }
    const tS = T.slag, slaar = tS < 0.78, sn = slaar ? nk(tS, K.snurr) : 0, spiser = T.spis < 1.7, truffet = T.hit < 0.42;

    // Humør. Et slag gjør ham sjokkert, så fornærmet
    sjokk = damp(sjokk, truffet ? 1 : 0, truffet ? 40 : 9, dt); sure = damp(sure, T.hit > 0.4 && T.hit < 2.6 ? 1 : 0, 7, dt);
    const hm = HUMOR[o.mood], hs = HUMOR.sur, hj = HUMOR.sjokk; for (let i = 0; i < 8; i++) hT[i] = mix(mix(hm[i]!, hs[i]!, sure * 0.9), hj[i]!, truffet ? 1 : 0); mot(hum, hT, truffet ? 30 : 9, dt);
    const [hL, hN, hB, hSint, hSmil, hLen, hHake, hKj] = hum as [number, number, number, number, number, number, number, number], skremt = Math.max(sjokk, o.mood === 'sjokk' ? sstep(0.5, 1.1, hB) : 0);

    // Prat: rekker han å tie en liten stund, senker han luffene
    if (o.talk > 0.03) tStille = 0; else tStille += dt; tale = damp(tale, tStille < 0.4 ? 1 : 0, tStille < 0.4 ? 9 : 5, dt); const prater = tStille < 0.4;
    if (prater && (gT -= dt) <= 0) { const v = o.mood === 'sjokk' ? [1, 4, 0] : o.mood === 'glad' ? [3, 5, 2, 1] : o.mood === 'sur' ? [2, 0, 4, 0] : [0, 1, 2, 3, 4, 5]; let q = v[Math.floor(rnd() * v.length)]!; if (q === grep) q = v[(v.indexOf(q) + 1) % v.length]!; grep = q; gT = 1.3 + rnd() * 1.3; } if (!prater && tStille > 0.9) gT = 0;

    // Hvor ser han
    let th = 0, ph = 0, idle = 0; if (o.look) { const p = lokal(o.look, _p), d = Math.hypot(p.x, p.z); if (d > 0.05) th = Math.atan2(-p.x, -p.z); ph = clamp(Math.atan2(p.y - 1.47, Math.max(0.35, d)), -0.75, 0.7); tom = -1; }
    else {
      if (tom < 0 || (tomT -= dt) <= 0) { tomN = (tomN + 1 + (rnd() < 0.3 ? 1 : 0)) % 5; tom = [1, 4, 2, 5, 3][tomN]!; tomL = tomT = tom === 1 ? 4.5 : tom === 3 ? 2.8 : 3.4; tomK = (rnd() - 0.5) * 2.2; if (tom === 4) tomK = 0.1; } const s = tomL - tomT, inn = sstep(0, 0.45, s) * sstep(0, 0.4, tomT);
      idle = tom * (inn > 0.02 ? 1 : 0); th = tom === 1 ? tomK * (s < tomL * 0.55 ? 1 : -0.7) : tom === 2 ? 0.32 : tomK * 0.25; ph = tom === 2 ? -0.6 : tom === 1 ? 0.05 : tom === 3 ? 0.35 * inn : tom === 5 ? 0.3 : 0;
    }
    gjesp = damp(gjesp, idle === 3 ? sstep(0.5, 1.1, tomL - tomT) * sstep(0.35, 0.9, tomT) : 0, 9, dt);
    const vei = th; let py = 0; if (o.point) { const p = lokal(o.point, _w); py = Math.atan2(-p.x, -p.z); pT += dt; if (pT < 0.85 || (pT % 4.2) > 3.5) { th = py; ph = clamp(Math.atan2(p.y - 1.47, Math.hypot(p.x, p.z)), -0.7, 0.4); } } else pT = 0;

    // Kroppen hopper etter når hodet må for langt rundt
    const pr = o.point ? vri(py - vei) : 0, mk = vei + (pr > 1.7 ? pr - 1.5 : pr < -1.7 ? pr + 1.5 : 0), av = vri(mk - kropp); if (hopp >= 1 && !slaar && !truffet && Math.abs(av) > (o.look || o.point ? 0.58 : 0.95)) { hopp = 0; hFra = kropp; hTil = kropp + clamp(av, -0.95, 0.95) * 0.94; }
    const kvK = sstep(0, 0.1, T.kast) * sstep(0.95, 0.5, T.kast); let hY = 0; if (hopp < 1) { const f = hopp; hopp = Math.min(1, hopp + dt / 0.3); kropp = mix(hFra, hTil, sstep(0.12, 0.92, hopp)); hY = Math.sin(Math.PI * clamp((hopp - 0.1) / 0.8, 0, 1)) * 0.085; if (f < 0.9 && hopp >= 0.9) { fKlem.v += 1.7; fVom.v += 1.5; fKy.v -= 1.6; fLue.v += 0.7; fSl.v += 1.4; skvulp = Math.max(skvulp, 0.008); } if (hopp >= 1) kropp = vri(kropp); }
    const kY = kropp * (1 - kvK * 0.85) + sn * TAU * snSign; let mY = clamp(vri(th - kY), -1.45, 1.45); if (slaar && tS < 0.1) mY = clamp(vri(th - kropp), -1, 1);
    const fY = yaw; yaw = damp(yaw, mY, slaar ? 22 : 7.5, dt); nikk = damp(nikk, ph, 7, dt); const nv = clamp((yaw - fY) / dt, -9, 9) + (hopp < 1 ? (hTil - hFra) / 0.3 * 0.5 : 0) + (slaar ? snSign * 9 : 0); fKx.v += (nv - yv) * 0.07; fV.v += Math.abs(nv - yv) * 0.05; fLr.v += (nv - yv) * 0.05; yv = nv; sYaw = damp(sYaw, clamp(nv * 0.06, -0.4, 0.4), 6, dt);

    // Engangsgreiene
    const kast = T.kast < 0.95 ? nk(T.kast, K.vind) : 0, kv = sstep(0, 0.05, T.kast) * sstep(0.74, 0.4, T.kast), til = spiser ? nk(T.spis, K.tilbake) : 0, utf = T.spis < 0.4 ? nk(T.spis, K.utfall) : 0, loft = slaar ? nk(tS, K.loft) : 0;
    if (spiser && T.spis > 1.36 && T.spis - dt0 <= 1.36) { fVom.v += 2.6; fKlem.v += 1.4; skvulp = Math.max(skvulp, 0.012); }
    if (idle === 4) { const s = tomL - tomT; for (const q of [0.9, 1.35, 1.8]) if (s > q && s - dt <= q) { fVom.v += 1.5; skvulp = Math.max(skvulp, 0.007); } }

    // Pust og klem
    const pu = Math.sin(t * 1.55) * 0.5 + 0.5, kl = clamp(fKlem.mot(0, dt) + kv * Math.max(0, kast) * 0.05 + (hopp < 0.2 ? 0.07 : 0), -0.22, 0.26), vo = fVom.mot(0, dt), glad = o.mood === 'glad' ? sstep(0.3, 1, hSmil) : 0, dupp = glad * Math.abs(Math.sin(t * 4.2)) * 0.012;
    rot.position.y = hY + dupp + loft * 0.05; rot.scale.set(1 + kl * 0.62, 1 - kl + pu * 0.006, 1 + kl * 0.62); rot.rotation.set(0, kY, 0); skvulp = damp(skvulp, 0, 3.4, dt); fase += dt * 24; u.uR.value.set(skvulp, fase);
    midt.rotation.set(-loft * 0.42 + kast * 0.1 * kv, yaw * 0.06 - kast * kv * 0.22, Math.sin(t * 0.8) * 0.012 + glad * Math.sin(t * 2.1) * 0.035); bryst.rotation.set(hLen * 0.75 - loft * 0.2 + til * 0.1 - utf * 0.14 + kast * kv * 0.12 - skremt * 0.02 + gjesp * 0.1, yaw * 0.14 - kast * kv * 0.3, glad * Math.sin(t * 2.1 + 0.5) * 0.03); bryst.scale.set(1 + pu * 0.018 + gjesp * 0.03, 1 + skremt * 0.02, 1 + pu * 0.022 + gjesp * 0.03);
    vom.position.y = 0.08 + vo * 0.22 - kl * 0.1; vom.position.z = -0.32 - Math.abs(vo) * 0.1 - pu * 0.008; vom.rotation.x = vo * 0.6;
    const g = GREP[grep]!, gv = prater || tale > 0.3 ? tale : 0, takt = Math.sin(t * 8.4), slagT = gv * (g.slag ?? 0) * takt; slagF = damp(slagF, slagT, 26, dt);
    roll = damp(roll, gv * (g.roll ?? 0) + (truffet ? 0.2 : 0) + (o.mood === 'sur' ? -0.06 : 0) + (idle === 2 ? 0.1 : 0), 7, dt); const hk = hHake + gv * (g.hode ?? 0) + o.talk * 0.055 + til * 0.5 + utf * 0.3 + gjesp * 0.35 + (idle === 2 ? Math.sin(t * 5) * 0.03 : 0) - kv * kast * 0.12;
    hals.rotation.set(nikk * 0.35 + hk * 0.35, yaw * 0.32, roll * 0.4); hode.rotation.set(nikk * 0.65 + hk * 0.65, yaw * 0.48, roll * 0.6 - sYaw * 0.3); hals.position.z = -utf * 0.1 - (o.mood === 'sur' || sure > 0.5 ? 0.035 : 0) * Math.max(0, hSint); hals.position.y = 0.34 + utf * 0.03 - sjokk * 0.035 + (o.mood === 'sjokk' ? 0.02 * skremt : 0); hode.position.y = 0.16 - sjokk * 0.03; hode.scale.set(1 + sjokk * 0.07, 1 - sjokk * 0.09, 1 + sjokk * 0.05);

    // Munn og kinn
    const gap = T.spis < 0.13 ? nk(T.spis, K.gap) : 0, tygg = spiser && T.spis > 0.12 && T.spis < 0.75 ? 0.16 + 0.1 * Math.sin(T.spis * 34) : 0, aap = clamp(Math.max(o.talk * 0.62 + hKj * 0.5 * (o.talk > 0.03 ? 0.4 : 1), gap, tygg, gjesp, truffet ? 0.35 : 0), 0, 1), kx = clamp(fKx.mot(0, dt), -0.5, 0.5), ky = clamp(fKy.mot(o.talk * 0.12 + aap * 0.1, dt), -0.5, 0.5), vh = fV.mot(0, dt);
    kjeve.rotation.x = -aap * 0.62; kjeve.position.y = 0.035 - aap * 0.018; tunge.rotation.x = aap * 0.2 + (gjesp > 0.5 ? 0.25 : 0) + (glad ? 0.04 : 0); tunge.position.z = -0.07 - gjesp * 0.03;
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1, f = b(I.flabb[j]!); f.position.set(s * 0.07 + kx * 0.05, 0.09 + ky * 0.05 + aap * 0.012 + hSmil * 0.006 * (hSmil > 0 ? 1.6 : 1), -0.22 - utf * 0.015); f.rotation.set(ky * 0.5 + aap * 0.12, kx * 0.5, kx * 0.35 + s * (hSmil * (hSmil > 0 ? 0.3 : 0.2) + aap * 0.08)); const pf = 1 + (spiser && T.spis > 0.12 && T.spis < 0.8 ? 0.13 + 0.05 * Math.sin(T.spis * 34 + j * 2) : 0) + Math.max(0, hSmil) * 0.05; f.scale.set(pf, pf * (1 - Math.abs(kx) * 0.1), pf);
      b(I.vaer[j]!).rotation.set(ky * 0.4 + Math.sin(t * 2.1 + j) * 0.03, kx * 0.6 + Math.sin(t * 27 + j * 2) * clamp(vh, -1, 1) * 0.14 + s * hSmil * -0.12, s * (vh * 0.12 + hSmil * 0.16 + skremt * 0.35 + Math.sin(t * 31 + j) * 0.03 * o.talk - hSint * 0.05));
      const m = b(I.vik[j]!); m.position.set(s * (0.135 + aap * -0.006), 0.028 + hSmil * 0.017 - aap * 0.014 + ky * 0.03, -0.236); m.rotation.z = s * (hSmil * 0.62 - aap * 0.25);
      const br = b(I.bryn[j]!), tv = o.mood === 'rolig' && j ? 0.35 + 0.3 * Math.sin(t * 0.6) * tale : 0; br.position.y = 0.343 + (hB + gv * (g.bryn ?? 0) + tv + gjesp * 0.5) * 0.036 - Math.max(0, hSint) * 0.03 + o.talk * 0.006; br.position.z = -0.24 - Math.max(0, hSint) * 0.02; br.rotation.set(0, 0, s * (hSint * 0.42 + (gjesp - 0.1) * -0.15));
    }

    // Øynene tar resten av veien
    if ((bT -= dt) < -0.13) bT = 1.4 + rnd() * 3.6; if ((sT -= dt) < 0) { sT = 0.5 + rnd() * 1.6; sx = (rnd() - 0.5) * (o.look ? 0.12 : 0.7); sy = (rnd() - 0.5) * (o.look ? 0.08 : 0.3); }
    const blunk = bT < 0 && !skremt ? 1 : 0, kniip = spiser && T.spis > 0.55 && T.spis < 1.45 ? 1 : 0; lukk = damp(lukk, Math.max(blunk, kniip, gjesp, truffet && T.hit < 0.09 ? 1 : 0, idle === 4 ? 0.8 : 0) || clamp(hL - Math.max(0, nikk) * 0.2 + (idle === 2 ? 0.2 : 0), -0.15, 0.9), blunk ? 32 : 18, dt);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, e = I.oye[i]!, X = clamp(vri(th - kY) - yaw, -0.62, 0.62) + sx - s * -(0.055 + sjokk * 0.5), Y = clamp(ph - nikk, -0.4, 0.4) - hk * 0.6 + sy + sjokk * 0.1; b(e.pup).rotation.set(clamp(fy[i]!.mot(Y, dt), -0.6, 0.6), clamp(fx[i]!.mot(X, dt), -0.78, 0.78), 0, 'YXZ'); const p = skremt * 0.2; b(e.pup).scale.set(1 - p, 1 - p, 1 + p * 0.5); b(e.ball).scale.setScalar(1 + skremt * 0.13); b(e.lokk).rotation.set(mix(1.2, -0.5, lukk), 0, s * (hSint * 0.2 - 0.03)); b(e.ned).rotation.x = mix(-1.35, -0.42, Math.max(hN + glad * 0.1, sstep(0.55, 1, lukk) * 0.9)); }

    // Luffene
    const sur = o.mood === 'sur' || sure > 0.5, sjo = skremt > 0.4, grunnH = sjo ? OPP : idle === 1 && Math.abs(tomK) > 0.5 ? SKYGGE : idle === 4 || idle === 5 ? KLO : sur ? HOFTE : HVIL, grunnV = sjo ? OPP : idle === 2 ? LES : BRETT; for (let i = 0; i < 6; i++) { aT[i] = mix(grunnH[i]!, g.h[i]!, gv); vT[i] = mix(grunnV[i]!, g.v[i]!, gv); }
    if (idle === 4) aT[2]! -= Math.max(0, Math.sin(clamp(tomL - tomT - 0.6, 0, 1.4) * 14)) * 0.1; if (idle === 5) { aT[0]! += Math.sin(t * 13) * 0.05; aT[1]! += Math.cos(t * 13) * 0.04; } if (skremt > 0.4) { aT[0]! += Math.sin(t * 31) * 0.025 * skremt; vT[0]! += Math.cos(t * 29) * 0.02 * skremt; }
    aT[1]! += slagF * 0.1; aT[4]! += slagF * 0.6; if (grep === 4) aT[0]! += slagF * 0.12; if (grep === 1) { aT[1]! += gv * 0.05 * (1 + takt * 0.4); vT[1]! += gv * 0.05; } if (slaar) for (let i = 0; i < 6; i++) aT[i] = SPINN[i]!; mot(aH, aT, slaar ? 24 : 10, dt); mot(aV, vT, 9, dt);
    brettV = damp(brettV, mix(idle === 2 ? 0 : 0.16, g.brett, gv), 8, dt); pekV = damp(pekV, Math.max(o.point && !venstre ? 1 : 0, gv * (g.pek ?? 0), idle === 2 ? 1 : 0), 11, dt);
    const papir = !o.point && ((gv > 0.5 && grep === 2) || idle === 2); if (o.point) _s.set(o.point[0], o.point[1], o.point[2]); else if (papir) { brett.updateWorldMatrix(true, false); brett.localToWorld(_s.set(0.05 + Math.sin(t * 2.6) * 0.04, 0.2 + Math.sin(t * 1.7) * 0.06, -0.02)); } sikt = damp(sikt, (o.point || papir) && !kv && !slaar ? 1 : 0, 9, dt); if (o.point) { const px = bryst.worldToLocal(_w.copy(_s)).x; if (Math.abs(px) > 0.12) venstre = px < 0; } sV = damp(sV, venstre && !papir ? 1 : 0, 9, dt); // peker med den luffa som er nærmest, om så med kontrakten i
    bryst.updateWorldMatrix(true, false);
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1, [io, iu, ih, ikr, ip] = I.luffe[j]!, O = b(io), a = j ? aH : aV; O.position.y = 0.22 + (gv * (grep === 1 ? 0.035 : 0) + skremt * 0.03 + pu * 0.004); let q = a as readonly number[]; if (j && kv > 0) { const w = kast > 0 ? VIND : SLIPP, m = Math.abs(kast) * kv; for (let i = 0; i < 6; i++) aK[i] = mix(a[i]!, w[i]!, m); q = aK; }
      // Fra skulder til håndledd, målt i brystets rom
      _d.set(s * q[0]!, q[1]! - 0.74, q[2]!).sub(O.position); const sj = sikt * (j ? 1 - sV : sV); if (sj > 0.01) { bryst.worldToLocal(_w.copy(_s)).sub(O.position); if (o.point && _w.z > 0) _w.x = s * Math.max(Math.abs(_w.x), _w.z * 1.1); _w.setLength(clamp(_w.length() - 0.17, 0.2, 0.485)); if (o.point) { _w.y = clamp(_w.y, -0.03, 0.3); if (_w.x * s < 0.15) _w.z = Math.min(_w.z, -0.36 + Math.max(0, _w.x * s)); } _d.lerp(_w, sj); }
      const L1 = 0.27, L2 = 0.23, len = clamp(_d.length(), 0.12, 0.492); _d.setLength(len); const x = (len * len + L1 * L1 - L2 * L2) / (2 * len), hh = Math.sqrt(Math.max(1e-6, L1 * L1 - x * x)), lo = q[3]!; _w.copy(_d).divideScalar(len); _x.set(s * (0.45 + lo * 0.6), -0.85 + lo * 0.95, mix(-0.35, 0.45, clamp((q[0]! - 0.1) / 0.18, 0, 1))).addScaledVector(_w, -_x.dot(_w)); _x.normalize();
      _y.copy(_w).multiplyScalar(x).addScaledVector(_x, hh); _z.copy(_d).sub(_y).normalize(); _y.normalize(); const el = Math.acos(clamp(_y.dot(_z), -1, 1)); _x.crossVectors(_y, _z).normalize(); _y.negate(); _z.crossVectors(_x, _y); O.quaternion.setFromRotationMatrix(_M.makeBasis(_x, _y, _z)); b(iu).rotation.x = el;
      const tw = mix(q[5]!, 0.2, j ? sj * 0.7 : 0), wr = mix(q[4]!, 0.05, j ? sj : 0); b(iu).rotation.y = -s * tw * 0.45; b(ih).rotation.set(wr * Math.cos(tw), -s * tw * 0.55, -s * wr * Math.sin(tw), 'YXZ'); const holdt = j && T.kast < 0.28 ? 1.1 : 0; b(ikr).rotation.z = -s * (j ? Math.max(pekV * 1.7, holdt, 0.12) : 1.25); b(ip).rotation.z = -s * (j ? Math.max(0.12 - pekV * 0.12, holdt) : 1.15);
      if (!j) { b(ih).updateWorldMatrix(true, false); b(ih).matrixWorld.decompose(_w, _q2, _d); bryst.matrixWorld.decompose(_d, _q, _p); _q.multiply(_q3.setFromEuler(_e.set(mix(0.55, 0.14, brettV) - bryst.rotation.x, mix(-0.42, -0.2, brettV), 0.06, 'YXZ'))); brett.quaternion.copy(_q2.invert().multiply(_q)); brett.position.set(0.05, -0.085, 0); }
    }
    const holder = T.kast < 0.28; ifisk.scale.setScalar(holder ? sstep(0, 0.05, T.kast) * 1.25 + 0.001 : 0.0001); ifisk.rotation.set(0.4, 0, Math.sin(t * 40) * 0.4);

    // Fisken i kjeften, og kulen nedover halsen
    const sl = spiser ? nk(T.spis, K.slurp) : 1; mfisk.scale.setScalar(sl < 0.98 ? 1 : 0.0001); mfisk.position.z = -0.25 + sl * 0.27; mfisk.rotation.set(Math.sin(T.spis * 30) * 0.22 * (1 - sl), Math.sin(T.spis * 37) * 0.45 * (1 - sl), 1.15 + Math.sin(T.spis * 22) * 0.3); const kq = spiser ? nk(T.spis, K.kul) : 0, kd = clamp((T.spis - 0.78) / 0.62, 0, 1), kyY = mix(1.22, 0.62, kd * kd * 0.5 + kd * 0.5); u.uB.value[0]!.set(0, kyY, front(0, kyY) * 0.93, kq * mix(0.03, 0.085, sstep(1.04, 1.14, kyY))); u.uB.value[1]!.set(0, 0.46, -0.42, Math.max(0, vo) * 0.05 + (T.spis < 4 ? sstep(1.36, 1.55, T.spis) * sstep(4, 2.5, T.spis) * 0.035 : 0));

    // Halen ligger igjen når kroppen snur, og holder seg unna kassa
    if (sperr) { const d = kropp - sperr[0], ny = Math.abs(vri(d - side * 0.8)); if (ny > Math.abs(vri(d + side * 0.8)) + 0.25) side = -side; } const bo = side * 1.25 - sYaw * 1.6; const hb = slaar ? -snSign * 0.5 * (1 - loft * 0.6) : fHale.mot(clamp(bo, -1.7, 1.7), dt), hs2 = slaar ? nk(tS, K.strekk) : 1, dask = idle || !prater ? Math.max(0, Math.sin(t * 1.9)) ** 8 * (sur ? 0.75 : 0.28) : 0;
    for (let i = 0; i < 3; i++) { const h = b(I.hale[i]!); h.rotation.set(-loft * [0.72, 0.42, 0.1][i]! - (i === 2 ? dask * 0.5 : 0), hb * [0.42, 0.34, 0.24][i]! + Math.sin(t * 1.1 + i) * 0.02, 0); if (i === 0) h.scale.set(1 + loft * 0.12, 1 + loft * 0.1, hs2); } I.finne.forEach((f, i) => { b(f).scale.setScalar(1 + loft * 0.55); b(f).rotation.set(-dask * 0.5 - loft * 0.35, (i ? 1 : -1) * (0.05 + loft * 0.25 + Math.sin(t * 1.3 + i) * 0.04), (i ? 1 : -1) * loft * 0.5); });

    // Lua letter, slipset slår, sigaren ryker
    const lh = fLue.mot(skremt * 0.05, dt); lue.position.y = lueY + Math.max(-0.006, lh * (lh > 0 ? 1.15 : 0.2)); lue.rotation.set(clamp(fLr.x * 0.4, -0.3, 0.3) + (lh > 0.02 ? lh * 0.8 : 0), 0, clamp(fLr.mot(0, dt), -0.4, 0.4)); if (lh < 0) { fLue.x = 0; fLue.v = Math.abs(fLue.v) * 0.3; }
    slips.position.z = slipsZ - skvulp - kq * 0.028 - utf * 0.05; slips.rotation.x = Math.max(-0.01, Math.abs(fSl.mot(-(hLen * 0.6), dt)) * 0.7 + (loft + utf) * 0.4 - hLen * 0.3); slips.rotation.z = clamp(-sYaw * 0.7 + fSl.x * 0.1, -0.4, 0.4);
    if (R === 1) { b(I.sigar).rotation.set(-aap * 0.25 + ky * 0.4 + Math.sin(t * 2.3) * 0.03, kx * 0.3, 0); if (puffs!.tick(dt, 1.4)) { hode.updateWorldMatrix(true, false); const p = group.worldToLocal(hode.localToWorld(_p.set(-0.2, -0.03, -0.52))); puffs!.emit(p.x, p.y, p.z, 0.05, 0.24, 0.04, 1.7, 0.03); } puffs!.update(dt); }
    if (forste) { forste = false; kropp = 0; }
  }
  update({ talk: 0, mood: 'rolig', look: null, point: null, hitN: 0, kastN: 0, slagN: 0, spisN: 0 }, 0.016, 0); N.hit = N.kast = N.slag = N.spis = -1;
  return { group, update };
}

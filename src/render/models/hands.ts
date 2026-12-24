// Førstepersons-hendene. Egen scene og eget kamera, alltid på skjermen, så her er det spandert ekstra strikk.
// Alt som beveger seg går gjennom fjærer (Fj) eller nøkkelbaner (Bane) med kjent posisjon og fart, så ingenting hopper mellom tilstander.
import * as THREE from 'three';
import type { FishModel, HandsModel } from '../api';
import { FISH, type FishId } from '../../sim/content';
import { cutLine, N as KUTT, type GutView } from '../../sim/sloy';
import { box, cap, clamp, cyl, damp, lathe, latheS, mix, noise3, once, placeMatrix, sph, sstep, tor, tube, warp, TAU, type Col, type Place, type V3 } from './kit';
import { makeFish } from './fish';
import { resolveColor } from './player';

type Inn = Parameters<HandsModel['update']>[0] & { turn?: number /* rad/s kameraet dreier, + = venstre */; pitch?: number /* rad, + = ser opp */ };
type P6 = [x: number, y: number, z: number, opp: number, sving: number, rull: number];
type Modus = 'stang' | 'oese' | 'klubbe' | 'ratt' | 'rorkult' | 'baere' | 'sloy';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion();
const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), _f = v3(), _q = qt(), _q2 = qt(), _q3 = qt(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _col = new THREE.Color(), _col2 = new THREE.Color();
const NED = v3(0, -1, 0), X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);

/* ---------------------------------------------------------------- teksturer */
const dataTex = (d: Uint8Array<ArrayBuffer>, w: number, h: number, farge: boolean) => { const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (farge) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const normalkart = (h: Float32Array, W: number, H: number, k: number) => {
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W, nx = (h[o + (x + W - 1) % W]! - h[o + (x + 1) % W]!) * k, ny = (h[((y + H - 1) % H) * W + x]! - h[((y + 1) % H) * W + x]!) * k, l = 127 / Math.sqrt(nx * nx + ny * ny + 1), i = (o + x) * 4;
    d[i] = 128 + nx * l; d[i + 1] = 128 + ny * l; d[i + 2] = 128 + l; d[i + 3] = 255;
  }
  return dataTex(d, W, H, false);
};
/** Hel selbuvott utbrettet, 48 masker rundt og 64 høy. Alfa 0 = garnet har spillerens farge. */
const ullTex = () => once('fp:ull', () => {
  const C = 48, R = 64, q = 12, W = C * q, H = R * q, kode = new Uint8Array(C * R), h = new Float32Array(W * H), d = new Uint8Array(W * H * 4);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    let k = 0;
    if (r < 18) k = r === 12 || r === 15 ? 0 : r === 13 || r === 14 ? (c >> 1) % 2 === r % 2 ? 1 : 0 : 2; // mansjett
    else if (r === 18 || r === 20) k = 1; else if (r === 19) k = c % 2;
    else if (c < 24) { // håndbak: åttebladrose, to i høyden
      const y = (r - 22 + 22) % 22, x = c - 2;
      if (c === 0 || c === 23) k = 1; else if (c === 1 || c === 22) k = 0; else if (y >= 20) k = y === 20 ? (c % 4 < 2 ? 1 : 0) : (c % 4 < 2 ? 0 : 1);
      else { const cx = Math.abs(x - 9.5) - 0.5, cy = Math.abs(y - 9.5) - 0.5, a = Math.max(cx, cy), b = Math.min(cx, cy); k = (a - b >= 1 && a - b <= 4 && b <= 4 && a <= 7) || (a === b && a >= 6 && a < 9) || (a === 9 && b >= 6) ? 1 : 0; }
    } else { const x = c - 24; k = x === 0 || x === 23 ? 1 : (x + r) % 6 === 0 || (x - r + 600) % 6 === 0 || ((x + r) % 6 === 3 && (x - r + 600) % 6 === 3) ? 1 : 0; } // håndflate: rutenett
    kode[r * C + c] = k;
  }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const fx = px / q, fy = py / q, c = Math.floor(fx), u = (fx - c) * 2 - 1, r0 = Math.floor(fy); let best = -1, br = r0, bs = 1, bl = 0;
    for (let dr = -1; dr <= 1; dr++) { const ly = fy - r0 - dr; if (ly < -0.2 || ly > 1.35) continue; for (let s = -1; s <= 1; s += 2) { const e = (u - s * (0.14 + 0.46 * ly)) / 0.45; if (e * e >= 1) continue; const p = Math.sqrt(1 - e * e) * sstep(-0.2, 0.12, ly) * (1 - sstep(1.05, 1.35, ly)) - 0.3 * ly; if (p > best) { best = p; br = r0 + dr; bs = s; bl = e; } } }
    const o = py * W + px, k = kode[((br + R) % R) * C + c]!, tr = Math.sin((fy * 7 + bl * bs * 1.6) * 2.4), hh = best < 0 ? 0 : best + 0.045 * tr, i = o * 4, j = 1 + 0.05 * Math.sin(c * 12.9 + br * 78.2 + bs * 3.1), sh = (0.44 + 0.6 * Math.pow(clamp(hh, 0, 1), 0.65)) * j;
    h[o] = hh; const [cr, cg, cb] = k === 1 ? [46, 42, 53] : [250, 244, 230]; d[i] = Math.min(255, cr * sh); d[i + 1] = Math.min(255, cg * sh); d[i + 2] = Math.min(255, cb * sh); d[i + 3] = k === 2 ? 0 : 255;
  }
  return { map: dataTex(d, W, H, true), nrm: normalkart(h, W, H, 2.1) };
});
/** Oljeerme: folder, slitasje og vanndråper. Alfa = ruhet (128 = som oppgitt). */
const oljeTex = () => once('fp:olje', () => {
  const W = 320, H = 512, h = new Float32Array(W * H), d = new Uint8Array(W * H * 4), rnd = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x / W * TAU, v = y / H, cx = Math.cos(a), cz = Math.sin(a), n = noise3(cx * 1.3 + 5, v * 17 + cz * 1.1, cz * 1.3), fold = Math.pow(1 - Math.abs(n), 5), g = noise3(cx * 7, v * 40, cz * 7 + 9), s = noise3(cx * 2.4 + 20, v * 9, cz * 2.4), o = y * W + x, i = o * 4;
    h[o] = fold * 1.5 * (0.35 + 0.65 * sstep(0.1, 0.4, v)) + g * 0.05; const t = 1 - 0.13 * Math.max(0, s) - 0.1 * (1 - fold) * 0.4 + 0.05 * fold - (g > 0.62 ? 0.12 : 0); d[i] = 252 * Math.min(1, t); d[i + 1] = 250 * Math.min(1, t); d[i + 2] = 244 * Math.min(1, t * 0.985); d[i + 3] = 118 + 60 * s + 40 * g;
  }
  for (let k = 0; k < 420; k++) { const bx = rnd(k) * W, by = rnd(k + 900) * H, r = 1.3 + 2.3 * rnd(k + 77) ** 3; for (let y = Math.floor(by - r); y <= by + r * 1.25; y++) for (let x = Math.floor(bx - r); x <= bx + r; x++) { const e = 1 - ((x - bx) ** 2 + ((y - by) / 1.2) ** 2) / (r * r); if (e <= 0) continue; const o = ((y + H) % H) * W + (x + W) % W; h[o] = Math.max(h[o]!, 0) + Math.sqrt(e) * 0.5; d[o * 4 + 3] = 12; for (let c = 0; c < 3; c++) d[o * 4 + c] = Math.min(255, d[o * 4 + c]! * (e > 0.55 ? 1.05 : 0.86)); } }
  return { map: dataTex(d, W, H, true), nrm: normalkart(h, W, H, 1.5) };
});
/** Alt redskap deler ett kart. Ruter à 256: 0 slitt, 1 kork, 2 børstet metall, 3 riflet gummi, 4 tre (dobbel), 6 surring, 7 etikett, 8 klubbe (dobbel), 10 fjøl (dobbel). */
const ruteTex = () => once('fp:ruter', () => {
  const W = 1024, H = 768, lag = (bg: string) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = bg; g.fillRect(0, 0, W, H); return g; }, F = lag('#ffffff'), G = lag('#808000'); // G: rød = høyde, grønn = ruhet
  let sd = 7; const r = (a = 0, b = 1) => { sd = Math.imul(sd ^ (sd >>> 15), 2246822519) + 0x9e3779b9 | 0; const u = ((sd ^ (sd >>> 13)) >>> 0) / 4294967296; return a + (b - a) * u; };
  const hg = (h: number, ru: number, a = 1) => `rgba(${Math.round(h * 255)},${Math.round(ru * 255)},0,${a})`, rute = (x: number, y: number, w: number, f: () => void) => { for (const g of [F, G]) { g.save(); g.beginPath(); g.rect(x, y, w, 256); g.clip(); g.translate(x, y); } f(); for (const g of [F, G]) g.restore(); };
  const strek = (g: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); }, prikk = (g: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, c: string, v = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, v, 0, TAU); g.fill(); };
  const riper = (n: number, w: number) => { for (let i = 0; i < n; i++) { const x = r(0, w), y = r(0, 256), dx = r(-26, 26), dy = r(-9, 9), b = r(0.4, 1.3); strek(F, x, y, dx, dy, b, `rgba(60,54,48,${r(0.06, 0.26)})`); strek(G, x, y, dx, dy, b, hg(0.38, 0.72, 0.8)); } };
  const tre = (w: number, kn: number) => {
    for (let i = 0; i < 150; i++) { const y0 = r(0, 256), am = r(1, 5), ph = r(0, 6), c = r(0.05, 0.24), b = r(0.6, 2.4); for (const [g, s] of [[F, `rgba(70,38,14,${c})`], [G, hg(0.36, 0.62, c * 2)]] as const) { g.strokeStyle = s; g.lineWidth = b; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x / w * TAU + ph) * am + Math.sin(x * 0.03 + ph * 3) * 1.4); g.stroke(); } }
    for (let i = 0; i < kn; i++) { const x = r(30, w - 30), y = r(30, 226); for (let k = 6; k > 0; k--) { F.strokeStyle = `rgba(56,28,10,${0.5 - k * 0.055})`; F.lineWidth = 1.6; F.beginPath(); F.ellipse(x, y, k * 4.2, k * 2.1, 0.1, 0, TAU); F.stroke(); } prikk(G, x, y, 9, 5, hg(0.3, 0.4, 0.8)); }
  };
  const brent = (t: string, x: number, y: number, px: number, vri = 0, hoy = 1) => { const f = `900 ${px}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; for (const [g, a, b] of [[F, 'rgba(120,58,18,.55)', 'rgba(38,16,6,.92)'], [G, hg(0.42, 0.75, 0.8), hg(0.12, 0.95)]] as const) { g.save(); g.translate(x, y); g.rotate(vri); g.scale(1, hoy); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = a; g.lineWidth = px * 0.16; g.strokeText(t, 0, 0); g.fillStyle = b; g.fillText(t, 0, 0); g.restore(); } };
  rute(0, 0, 256, () => { for (let i = 0; i < 90; i++) { const s = r(5, 26); prikk(F, r(0, 256), r(0, 256), s, s * 0.7, `rgba(80,72,60,${r(0.01, 0.05)})`, r(0, 3)); prikk(G, r(0, 256), r(0, 256), s, s * 0.6, hg(0.5, r(0.35, 0.68), 0.35), r(0, 3)); } riper(70, 256); });
  rute(256, 0, 256, () => { for (let i = 0; i < 520; i++) { const x = r(0, 256), y = r(0, 256), a = r(1, 5.5) * r(0.5, 1), b = a * r(0.3, 0.9), v = r(0, 3); prikk(F, x, y, a, b, `rgba(${r(70, 120) | 0},${r(38, 60) | 0},18,${r(0.16, 0.62)})`, v); prikk(G, x, y, a, b, hg(0.24, 0.8, 0.7), v); } for (let i = 0; i < 200; i++) prikk(F, r(0, 256), r(0, 256), r(2, 9), r(2, 6), `rgba(255,236,200,${r(0.05, 0.22)})`, r(0, 3)); });
  rute(512, 0, 256, () => { for (let i = 0; i < 400; i++) { const y = r(0, 256), b = r(0.4, 1.8), l = r() < 0.5; strek(F, 0, y, 256, r(-1, 1), b, l ? `rgba(255,255,255,${r(0.05, 0.3)})` : `rgba(52,58,66,${r(0.03, 0.17)})`); strek(G, 0, y, 256, 0, b, hg(l ? 0.56 : 0.44, r(0.3, 0.8), 0.5)); } for (let i = 0; i < 16; i++) { const x = r(0, 256), y = r(0, 256), a = r(3, 12); prikk(F, x, y, a, a * 0.7, `rgba(120,70,36,${r(0.08, 0.22)})`); prikk(G, x, y, a, a * 0.7, hg(0.5, 0.95, 0.5)); } });
  rute(768, 0, 256, () => { G.fillStyle = hg(0.3, 0.55); G.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const cx = x * 16 + 8, cy = y * 16 + 8; F.fillStyle = 'rgba(0,0,0,.35)'; F.fillRect(cx - 8, cy - 8, 16, 1.5); F.fillRect(cx - 8, cy - 8, 1.5, 16); for (let k = 0; k < 4; k++) { G.fillStyle = hg(0.42 + k * 0.17, 0.5); const s = 6.5 - k * 1.4; G.beginPath(); G.moveTo(cx - s, cy); G.lineTo(cx, cy - s); G.lineTo(cx + s, cy); G.lineTo(cx, cy + s); G.fill(); } } });
  rute(0, 256, 512, () => { tre(512, 3); riper(40, 512); });
  rute(512, 256, 256, () => { for (let y = 0; y < 256; y += 4) { strek(F, 0, y, 256, 2, 1.6, 'rgba(0,0,0,.34)'); strek(G, 0, y, 256, 2, 1.8, hg(0.2, 0.6)); strek(G, 0, y + 2, 256, 2, 1.4, hg(0.85, 0.4)); } });
  rute(768, 256, 256, () => { F.fillStyle = '#fbf0cf'; F.fillRect(0, 0, 256, 256); F.strokeStyle = '#c8382a'; F.lineWidth = 9; F.strokeRect(11, 11, 234, 234); F.textAlign = 'center'; F.save(); F.translate(64, 0); F.scale(0.5, 1); F.fillStyle = '#c8382a'; F.font = '900 104px "Arial Rounded MT Bold","Trebuchet MS",sans-serif'; F.fillText('SUPPE', 128, 116); F.fillStyle = '#25262d'; F.font = '900 56px "Trebuchet MS",sans-serif'; F.fillText('IKKE SUPPE', 128, 178); F.font = '700 32px "Trebuchet MS",sans-serif'; F.fillText('5 liter sjøvann og anger', 128, 222); F.restore(); strek(F, 34, 82, 188, -8, 6, 'rgba(30,30,60,.85)'); F.strokeStyle = 'rgba(120,70,30,.3)'; F.lineWidth = 6; F.beginPath(); F.ellipse(212, 214, 15, 30, 0, 0.4, 5.6); F.stroke(); riper(26, 256); });
  rute(0, 512, 512, () => { tre(512, 4); F.fillStyle = 'rgba(70,30,20,.16)'; F.fillRect(390, 0, 122, 256); brent('BEDØVELSE', 243, 158, 12.5, 0, 4); for (let i = 0; i < 26; i++) { const x = r(330, 505), y = r(0, 256), a = r(3, 11); prikk(F, x, y, a, a * 0.7, 'rgba(60,30,14,.36)', r(0, 3)); prikk(G, x, y, a, a * 0.7, hg(0.22, 0.75, 0.8), 0); } riper(60, 512); });
  rute(512, 512, 512, () => { tre(512, 3); for (let i = 0; i < 80; i++) { const x = r(30, 480), y = r(20, 200), dx = r(-34, 34), dy = r(-26, 26); strek(F, x, y, dx, dy, r(0.8, 2), `rgba(58,30,14,${r(0.25, 0.6)})`); strek(G, x, y, dx, dy, 2, hg(0.16, 0.85)); } for (let i = 0; i < 9; i++) prikk(F, r(60, 450), r(30, 190), r(12, 40), r(9, 26), 'rgba(96,60,44,.14)', r(0, 3)); brent('FISK HER, FINGRE DER', 256, 233, 21); });
  const f = F.getImageData(0, 0, W, H).data, g = G.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H * 4), h = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const o = i * 4; d[o] = f[o]!; d[o + 1] = f[o + 1]!; d[o + 2] = f[o + 2]!; d[o + 3] = g[o + 1]!; h[i] = g[o]! / 255; }
  return { map: dataTex(d, W, H, true), nrm: normalkart(h, W, H, 2.4) };
});

/* ---------------------------------------------------------------- materialer */
interface Lys { uHi: { value: THREE.Color }; uHo: { value: THREE.Color }; uSj: { value: THREE.Color }; uTint: { value: THREE.Color } }
/** Alt på hendene bruker samme oppskrift: ruhet, metall og farge per hjørne (aM), og en tegnet himmel som speiles i vått og blankt. */
const fpMat = (ull: boolean, t: { map: THREE.Texture; nrm: THREE.Texture }, L: Lys, nk: number) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, normalMap: t.nrm, roughness: 1, metalness: 1 }); m.normalScale.setScalar(nk);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, L); s.vertexShader = 'attribute vec3 aM; varying vec3 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
    s.fragmentShader = `varying vec3 vM; uniform vec3 uHi, uHo, uSj, uTint;
vec3 speil(vec3 r, float ro) { float w = mix(0.03, 0.8, ro); vec3 c = mix(uHo * 1.25, uHi, smoothstep(0.0, 0.7 + ro, r.y)); c *= 1.0 + (1.0 - ro) * 0.16 * sin(r.x * 9.0 + 3.0 * sin(r.y * 11.0)); return mix(uSj, c, smoothstep(-w, w, r.y + 0.05)); }
` + s.fragmentShader
      .replace('#include <color_fragment>', ull ? 'diffuseColor.rgb = mix(diffuseColor.rgb * mix(uTint, vec3(1.0), sampledDiffuseColor.a), vec3(1.0), vM.z) * vColor.rgb;' : 'diffuseColor.rgb *= vColor.rgb * mix(vec3(1.0), uTint, vM.z);')
      .replace('#include <roughnessmap_fragment>', ull ? 'float roughnessFactor = vM.x;' : 'float roughnessFactor = clamp(vM.x * (0.4 + 1.2 * sampledDiffuseColor.a), 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale${ull ? ' * (1.0 - 0.9 * vM.z)' : ''}; normal = normalize(tbn * mapN);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 V = normalize(vViewPosition); float nv = saturate(dot(normal, V)), fr = pow(1.0 - nv, 5.0), ro = roughnessFactor; vec3 f0 = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor), F = f0 + (max(vec3(1.0 - ro), f0) - f0) * fr;
reflectedLight.indirectSpecular += speil(reflect(-V, normal), ro) * F * (1.0 - 0.55 * ro); reflectedLight.indirectDiffuse *= 1.0 + ${ull ? '1.15' : '0.6'} * pow(1.0 - nv, ${ull ? '2.4' : '3.0'}); }`);
  };
  m.customProgramCacheKey = () => (ull ? 'fp-ull' : 'fp-ting'); return m;
};

/* ---------------------------------------------------------------- geometribygger med bein */
type Bein = number | ((x: number, y: number, z: number) => [number, number, number]);
interface Del { t?: number; su?: number; sv?: number; snu?: boolean; fu?: boolean; fv?: boolean; tint?: number; ao?: number; mal?: (x: number, y: number, z: number, c: THREE.Color) => void }
const rute = (n: number): V3 => [(n % 4) * 0.25, Math.floor(n / 4) / 3, n === 4 || n === 8 || n === 10 ? 0.5 : 0.25];
/** Samler alt til én mesh: ett tegnekall per redskap, uansett hvor mange materialer det ser ut som. */
class Rigg {
  private p: number[] = []; private n: number[] = []; private uv: number[] = []; private c: number[] = []; private am: number[] = []; private si: number[] = []; private sw: number[] = []; private ix: number[] = []; private base = new THREE.Matrix4();
  inni(pl: Place, f: () => void): this { const o = this.base.clone(); this.base.multiply(placeMatrix(pl)); f(); this.base.copy(o); return this; }
  add(g: THREE.BufferGeometry, bein: Bein, farge: Col, ru: number, me: number, pl: Place = {}, o: Del = {}): this {
    const m = _m.copy(this.base).multiply(placeMatrix(pl, _m2)), snudd = m.determinant() < 0; _n3.getNormalMatrix(m); if (!g.getAttribute('normal')) g.computeVertexNormals();
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv'), n0 = this.p.length / 3, [tx, ty, tw] = rute(o.t ?? 0), i0 = 3 / 1024, j0 = 3 / 768; _col.set(farge);
    for (let i = 0; i < P.count; i++) {
      _a.fromBufferAttribute(P, i).applyMatrix4(m); _b.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); let u = clamp(U ? U.getX(i) : 0.5, 0, 1), v = clamp(U ? U.getY(i) : 0.5, 0, 1); if (o.fu) u = 1 - u; if (o.fv) v = 1 - v; if (o.snu) [u, v] = [v, u]; u *= o.su ?? 1; v *= o.sv ?? 1;
      this.p.push(_a.x, _a.y, _a.z); this.n.push(_b.x, _b.y, _b.z); this.uv.push(tx + i0 + u * (tw - 2 * i0), ty + j0 + v * (1 / 3 - 2 * j0)); _col2.copy(_col); o.mal?.(_a.x, _a.y, _a.z, _col2); const sh = 1 - (o.ao ?? 0.16) * (0.5 - 0.5 * _b.y); this.c.push(_col2.r * sh, _col2.g * sh, _col2.b * sh); this.am.push(ru, me, o.tint ?? 0);
      if (typeof bein === 'number') { this.si.push(bein, 0, 0, 0); this.sw.push(1, 0, 0, 0); } else { const [a, b, w] = bein(_a.x, _a.y, _a.z); this.si.push(a, b, 0, 0); this.sw.push(1 - w, w, 0, 0); }
    }
    const I = g.index, k = I ? I.count : P.count; for (let i = 0; i < k; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; if (snudd) this.ix.push(n0 + b, n0 + a, n0 + c); else this.ix.push(n0 + a, n0 + b, n0 + c); }
    return this;
  }
  /** Sting: en rad små trådstubber rundt en ring på langs av y. */
  sting(r: number, y: number, n: number, bein: Bein, farge: Col, sz = 1) { const g = cap(0.0011, 0.0045, 5); for (let i = 0; i < n; i++) { const a = i / n * TAU; this.add(g, bein, farge, 0.8, 0, { p: [Math.cos(a) * r, y, Math.sin(a) * r * sz], r: [Math.PI / 2, 0, a] }); } return this; }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(), f = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.uv, 2); f('color', this.c, 3); f('aM', this.am, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); g.setIndex(this.ix); return g; }
}
const skinn = (geo: THREE.BufferGeometry, mat: THREE.Material, rot: THREE.Object3D, bein: THREE.Bone[]) => { rot.updateMatrixWorld(true); const s = new THREE.SkinnedMesh(geo, mat); s.bind(new THREE.Skeleton(bein), new THREE.Matrix4()); s.frustumCulled = false; rot.add(s); return s; };

/** Glatter normalene over sømmer uten å sveise bort uv. */
const glatt = (g: THREE.BufferGeometry) => { g.computeVertexNormals(); const Q = g.getAttribute('position'), N = g.getAttribute('normal'), sum = new Map<string, number[]>(), key = (i: number) => `${Math.round(Q.getX(i) * 2e4)},${Math.round(Q.getY(i) * 2e4)},${Math.round(Q.getZ(i) * 2e4)}`; for (let i = 0; i < Q.count; i++) { const s = sum.get(key(i)); if (s) { s[0]! += N.getX(i); s[1]! += N.getY(i); s[2]! += N.getZ(i); } else sum.set(key(i), [N.getX(i), N.getY(i), N.getZ(i)]); } for (let i = 0; i < Q.count; i++) { const s = sum.get(key(i))!; _a.set(s[0]!, s[1]!, s[2]!).normalize(); N.setXYZ(i, _a.x, _a.y, _a.z); } return g; };
/** Håndlaget og litt skjevt, men beholder uv. */
const bulk = (g: THREE.BufferGeometry, amp: number, fr: number) => { glatt(g); const P = g.getAttribute('position'), N = g.getAttribute('normal'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = noise3(x * fr, y * fr + 3.1, z * fr) * amp; P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); } return glatt(g); };

/* ---------------------------------------------------------------- votten */
interface St { c: THREE.Vector3; w: THREE.Vector3; a: number; b: number }
/** Håndleddet og hvilende retning mot albuen, i håndens rom. Skaftet går langs z gjennom origo, pekefingeren mot -z, håndbaken mot +x (høyre). */
const LEDD = v3(0.046, 0.04, 0.082), UNDER = v3(0.2, 0.3, 0.93).normalize(), GA = v3(0, 0.866, -0.5);
/** Vottens form ved krøll k: 0 flat hånd, 1 neve rundt et skaft. */
const vott = (k: number): { h: St[]; t: St[] } => {
  const w0 = GA.clone().addScaledVector(UNDER, -GA.dot(UNDER)).normalize(), W = GA.clone().lerp(v3(0, 0, -1), k).normalize(), h: St[] = [
    { c: LEDD.clone().addScaledVector(UNDER, 0.115), w: w0, a: 0.05, b: 0.046 }, { c: LEDD.clone().addScaledVector(UNDER, 0.06), w: w0, a: 0.046, b: 0.041 }, { c: LEDD.clone(), w: w0.clone().lerp(GA, 0.5).normalize(), a: 0.043, b: 0.034 },
    { c: v3(mix(0.05, 0.055, k), 0.019, 0.038), w: GA.clone().lerp(W, 0.35).normalize(), a: 0.05, b: 0.03 }];
  const p = v3(mix(0.05, 0.0475, k), mix(-0.004, -0.004, k), mix(-0.004, 0.002, k)), t = v3(0, -0.5, -0.866).lerp(v3(-0.1, -1, 0), k), krum = mix(2.2, 1 / 0.047, k), n = 6, ds = 0.028;
  t.addScaledVector(W, -t.dot(W)).normalize(); for (let i = 0; i <= n; i++) { h.push({ c: p.clone(), w: W, a: mix(0.05, 0.041, i / n), b: mix(0.027, 0.021, i / n) }); for (let j = 0; j < 4; j++) { p.addScaledVector(t, ds / 4); t.applyAxisAngle(W, krum * ds / 4); } }
  const A: V3[] = [[0.044, 0.03, 0.06], [0.034, 0.054, 0.028], [0.012, 0.06, -0.002], [-0.012, 0.051, -0.024], [-0.026, 0.039, -0.04]], B: V3[] = [[0.044, 0.034, 0.056], [0.036, 0.066, 0.032], [0.03, 0.09, 0.01], [0.023, 0.109, -0.014], [0.016, 0.122, -0.036]];
  return { h, t: A.map((q, i) => ({ c: v3(...B[i]!).lerp(v3(...q), k), w: v3(1, 0, 0), a: [0.03, 0.028, 0.025, 0.024, 0.021][i]!, b: [0.03, 0.028, 0.025, 0.024, 0.021][i]! })) };
};
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const paa = (st: St[], f: number, ut: St) => { const n = st.length - 1, i = Math.min(n - 1, Math.floor(f)), t = f - i, g = (j: number) => st[clamp(j, 0, n)]!, A = g(i - 1), B = g(i), C = g(i + 1), D = g(i + 2); for (const k of ['x', 'y', 'z'] as const) { ut.c[k] = cr(A.c[k], B.c[k], C.c[k], D.c[k], t); ut.w[k] = mix(B.w[k], C.w[k], t); } ut.a = mix(B.a, C.a, t); ut.b = mix(B.b, C.b, t); return ut; };
/** Trekker en pølse langs stasjonene. Lik buelengde per ring, så maskene blir jevne. fra..til er andel av lengden, blås gjør den litt tykkere (plaster). */
const loft = (st: St[], n: number, m: number, uv: [number, number, number, number], o: { fra?: number; til?: number; tak?: number; blaas?: number; finger?: boolean; ledd?: boolean }) => {
  const F = 160, L = [0], u: St = { c: v3(), w: v3(), a: 0, b: 0 }, e: St = { c: v3(), w: v3(), a: 0, b: 0 }, sl = st.length - 1; for (let i = 1; i <= F; i++) { paa(st, (i - 1) / F * sl, u); paa(st, i / F * sl, e); L.push(L[i - 1]! + u.c.distanceTo(e.c)); }
  const tot = L[F]!, ved = (s: number) => { let i = 1; while (i < F && L[i]! < s) i++; return (i - 1 + clamp((s - L[i - 1]!) / Math.max(1e-6, L[i]! - L[i - 1]!), 0, 1)) / F * sl; }, p: number[] = [], q: number[] = [], fw: number[] = [], sh: number[] = [], ix: number[] = [], tg = v3(), nn = v3(), fra = o.fra ?? 0, til = o.til ?? 1, tak = o.tak ?? 0.13;
  const bue = [0]; for (let i = 1; i <= m; i++) { const s = (j: number) => { const a = j / m * TAU, c = Math.cos(a), z = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.82 * 0.05, Math.sign(z) * Math.abs(z) ** 0.82 * 0.026]; }, [x0, y0] = s(i - 1), [x1, y1] = s(i); bue.push(bue[i - 1]! + Math.hypot(x1! - x0!, y1! - y0!)); }
  for (let j = 0; j <= n; j++) {
    let s = j / n; if (til === 1) s = 1 - (1 - s) ** 1.25; const v = mix(fra, til, s), f = ved(v * tot); paa(st, f, u); paa(st, Math.min(sl, f + 0.02), e); paa(st, Math.max(0, f - 0.02), { c: tg, w: nn, a: 0, b: 0 }); tg.subVectors(e.c, tg).normalize(); u.w.addScaledVector(tg, -u.w.dot(tg)).normalize(); nn.crossVectors(tg, u.w);
    const kp = v > 1 - tak ? Math.sqrt(Math.max(0, 1 - ((v - 1 + tak) / tak) ** 2)) : 1, a = Math.max(0.0004, u.a * kp) * (o.blaas ?? 1), b = Math.max(0.0004, u.b * kp) * (o.blaas ?? 1);
    for (let i = 0; i <= m; i++) {
      const an = i / m * TAU, c = Math.cos(an), z = Math.sin(an), C = Math.sign(c) * Math.abs(c) ** 0.82, S = Math.sign(z) * Math.abs(z) ** 0.82, fi = o.finger ? sstep(0.56, 0.7, v) * (1 - sstep(0.94, 1, v)) : 0, bu = b * S + fi * 0.0022 * Math.abs(Math.sin((C + 1) * TAU)) * S + 0.0012 * noise3(C * 3 + 4, v * 16, S * 2) * kp;
      p.push(u.c.x + u.w.x * a * C + nn.x * bu, u.c.y + u.w.y * a * C + nn.y * bu, u.c.z + u.w.z * a * C + nn.z * bu); q.push(mix(uv[0], uv[1], bue[i]! / bue[m]!), mix(uv[2], uv[3], v)); fw.push(o.ledd ? 1 - sstep(0.24, 0.42, v) : 0); sh.push(o.finger ? 1 - 0.34 * sstep(0.1, -0.8, S) * sstep(0.4, 0.62, v) : 1);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + 1, c = a + m + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  return { p, q, fw, sh, ix };
};
const haandGeo = (side: 1 | -1) => once('fp:vott' + side, () => {
  const ut = [1, 0.5, 0].map((k) => { const { h, t } = vott(k); return [loft(h, 50, 32, [0, 1, 0, 1], { finger: true, ledd: true }), loft(t, 22, 18, [0.55, 0.95, 0.45, 0.8], { tak: 0.2 }), loft(t, 5, 18, [0, 1, 0, 1], { fra: 0.6, til: 0.78, tak: 0.001, blaas: 1.07 }), loft(h, 4, 32, [0, 1, 0, 1], { fra: 0.79, til: 0.855, tak: 0.001, blaas: 1.05 }), loft(h, 4, 32, [0, 1, 0, 1], { fra: 0.45, til: 0.51, tak: 0.001, blaas: 1.04 })]; });
  const P = ut.map((d) => d.flatMap((x) => x.p)), ix: number[] = [], uv: number[] = [], si: number[] = [], sw: number[] = [], am: number[] = [], co: number[] = []; let n0 = 0; const lp = new THREE.Color('#eeb98f'), pute = new THREE.Color('#f8dcc0');
  ut[0]!.forEach((d, k) => { const m = k === 1 || k === 2 ? 18 : 32; for (let i = 0; i < d.p.length / 3; i++) { uv.push(d.q[i * 2]!, d.q[i * 2 + 1]!); const w = d.fw[i]!, pl = k > 1; si.push(pl ? k : 0, 1, 0, 0); sw.push(1 - w, w, 0, 0); am.push(pl ? 0.55 : 0.94, 0, pl ? 1 : 0); const u = (i % (m + 1)) / m, c = pl ? (u > 0.13 && u < 0.37 ? pute : lp) : null, s = d.sh[i]!, vaat = k === 0 ? 1 - 0.16 * sstep(0.8, 0.97, d.q[i * 2 + 1]!) : 1; co.push((c ? c.r : 1) * s * vaat, (c ? c.g : 1) * s * vaat, (c ? c.b : 1) * s * vaat); } for (let i = 0; i < d.ix.length; i += 3) ix.push(n0 + d.ix[i]!, n0 + d.ix[i + (side > 0 ? 1 : 2)]!, n0 + d.ix[i + (side > 0 ? 2 : 1)]!); n0 += d.p.length / 3; });
  const lag = (p: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(side > 0 ? p : p.map((v, i) => i % 3 ? v : -v), 3)); g.setIndex(ix); return glatt(g); };
  const [g, h, o] = P.map(lag) as [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]; g.morphAttributes.position = [h.getAttribute('position'), o.getAttribute('position')]; g.morphAttributes.normal = [h.getAttribute('normal'), o.getAttribute('normal')];
  const f = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('uv', uv, 2); f('color', co, 3); f('aM', am, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); f('skinWeight', sw, 4); return g;
});
/** Oljeermet, fra håndleddet og nedover -y. Bretta kant, sting, knapp og refleks. Bruker sitt eget kart, så uv settes rett på til slutt. */
const ermeGeo = () => once('fp:erme', () => {
  const b = new Rigg(), H = '#ffffff', T = { tint: 1, ao: 0.1 };
  b.add(bulk(latheS([[0.054, -0.058], [0.0585, -0.05], [0.0628, -0.052], [0.0642, -0.064], [0.0628, -0.094], [0.0608, -0.1], [0.0628, -0.14], [0.068, -0.24], [0.074, -0.33], [0.085, -0.45], [0.1, -0.72]], 40, 60), 0.0042, 17), 0, H, 0.36, 0, {}, T);
  b.add(cyl(0.0552, 0.0572, 0.05, 32, true), 0, '#5a5148', 0.9, 0, { p: [0, -0.078, 0], s: [-1, 1, 1] }, { ao: 0 }); // fôret inni kanten
  b.sting(0.0648, -0.0915, 38, 0, '#f6ecd2').sting(0.065, -0.0685, 38, 0, '#f6ecd2'); b.add(warp(cyl(0.0702, 0.068, 0.034, 40, true), () => {}), 0, '#eef3f2', 0.2, 0.55, { p: [0, -0.192, 0] }, { ao: 0.05 }); b.sting(0.0702, -0.1785, 34, 0, '#8d9793').sting(0.0716, -0.2055, 34, 0, '#8d9793');
  b.inni({ r: [0, 0.35, 0] }, () => { b.add(warp(box(0.075, 0.03, 0.006, 0.0025, 3), (v) => { v.z -= v.x * v.x * 7.2; }), 0, H, 0.4, 0, { p: [0, -0.123, -0.0655], r: [-0.04, Math.PI, 0] }, T); b.add(cyl(0.0098, 0.0104, 0.007, 18), 0, '#3a2c20', 0.25, 0, { p: [0.016, -0.123, -0.0695], r: [Math.PI / 2, 0, 0] }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.add(sph(0.0012, 6, 5), 0, '#0c0907', 0.9, 0, { p: [0.016 + x * 0.0028, -0.123 + y * 0.0028, -0.0733] }); });
  const g = b.geo(), p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, (uv.getX(i) - 3 / 1024) / (0.25 - 6 / 1024), -p.getY(i) / 0.72); return g;
});

/* ---------------------------------------------------------------- fjærer og baner */
/** Eksakt løst fjær for n tall. w = egenfrekvens (rad/s), z = demping (1 = ingen oversving). Lik på 30 og 144 bilder i sekundet. */
class Fj {
  x: Float64Array; v: Float64Array;
  constructor(n: number, x0: ArrayLike<number> = []) { this.x = new Float64Array(n); this.v = new Float64Array(n); for (let i = 0; i < x0.length; i++) this.x[i] = x0[i]!; }
  til(m: ArrayLike<number>, w: number, z: number, dt: number, fra = 0, til = this.x.length) {
    z = Math.min(z, 0.999); const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt) / wd;
    for (let i = fra; i < til; i++) { const y = this.x[i]! - m[i]!, v = this.v[i]!; this.x[i] = m[i]! + e * (y * (c + z * w * s) + v * s); this.v[i] = e * (v * (c - z * w * s) - y * w * w * s); }
  }
  en(m: number, w: number, z: number, dt: number) { T1[0] = m; this.til(T1, w, z, dt); return this.x[0]!; }
}
const T1 = [0];
/** Nøkkelbane for slag, kast og tilslag. Starter i den posen og farten fjæra har akkurat nå, og gir begge tilbake når den er ferdig. */
class Bane {
  t = 0; n = 0; private T = new Float64Array(8); private P = new Float64Array(48); private V = new Float64Array(48);
  get paa() { return this.n > 1 && this.t < this.T[this.n - 1]!; }
  start(f: Fj) { this.P.set(f.x); this.V.set(f.v); this.n = 1; this.t = 0; return this; }
  /** g = fart ut av nøkkelen: 0 stopp, 1 jevn, 2 ren akselerasjon inn i treffet */
  til(dt: number, p: ArrayLike<number>, g = 0) { const i = this.n++; this.T[i] = this.T[i - 1]! + dt; for (let k = 0; k < 6; k++) { this.P[i * 6 + k] = p[k]!; this.V[i * 6 + k] = g * (p[k]! - this.P[i * 6 - 6 + k]!) / dt; } return this; }
  les(t: number, x: Float64Array, v: Float64Array) {
    let i = 1; while (i < this.n - 1 && t > this.T[i]!) i++; const h = this.T[i]! - this.T[i - 1]!, u = clamp((t - this.T[i - 1]!) / h, 0, 1), a = (i - 1) * 6, b = i * 6, u2 = u * u, u3 = u2 * u;
    for (let k = 0; k < 6; k++) { const p0 = this.P[a + k]!, p1 = this.P[b + k]!, m0 = this.V[a + k]! * h, m1 = this.V[b + k]! * h; x[k] = (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * m1; v[k] = ((6 * u2 - 6 * u) * (p0 - p1) + (3 * u2 - 4 * u + 1) * m0 + (3 * u2 - 2 * u) * m1) / h; }
  }
  stopp() { this.n = 0; }
}

/* ---------------------------------------------------------------- armen */
const hvil = qt().setFromUnitVectors(NED, UNDER);
class Arm {
  readonly group = new THREE.Group(); readonly hand = new THREE.Bone(); private fore = new THREE.Bone(); readonly pl = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()]; private m: THREE.SkinnedMesh; private el = new Fj(3); private kr = new Fj(1, [1]); private ny = true;
  private W: THREE.Vector3; private U: THREE.Vector3; private H: THREE.Quaternion; readonly p = v3(); readonly q = qt();
  constructor(readonly side: 1 | -1, ull: THREE.Material, olje: THREE.Material) {
    this.W = v3(LEDD.x * side, LEDD.y, LEDD.z); this.U = v3(UNDER.x * side, UNDER.y, UNDER.z); this.H = side > 0 ? hvil : qt().setFromUnitVectors(NED, this.U);
    this.group.add(this.hand, this.fore); this.hand.add(...this.pl); this.fore.position.copy(this.W); this.fore.quaternion.copy(this.H); this.m = skinn(haandGeo(side), ull, this.group, [this.hand, this.fore, ...this.pl]); for (const b of this.pl) b.scale.setScalar(1e-4);
    const e = new THREE.Mesh(ermeGeo(), olje); e.frustumCulled = false; this.fore.add(e);
  }
  /** Setter hånda, løser albuen som to ledd fra skulderen og lar den henge litt etter. albue = hvor høyt ute albuen løftes, 0..1. */
  legg(k: number, dt: number, sx: number, sy: number, sz: number, albue = 0) {
    const { p, q, side } = this; this.hand.position.copy(p); this.hand.quaternion.copy(q); _a.copy(this.W).applyQuaternion(q).add(p); // håndledd
    _b.set(side * 0.2 + sx, -0.32 + sy, -0.02 + sz); _c.subVectors(_a, _b); let d = _c.length(); _c.divideScalar(d); const s = Math.max(1, d / 0.7), A = 0.36 * s, B = 0.36 * s, x = (d * d + A * A - B * B) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x));
    _d.set(side * (0.5 + 0.8 * albue), -1 + 1.1 * albue, 0.15); _d.addScaledVector(_c, -_d.dot(_c)).normalize(); _e.copy(_b).addScaledVector(_c, x).addScaledVector(_d, h); T3[0] = _e.x; T3[1] = _e.y; T3[2] = _e.z;
    if (this.ny) { this.ny = false; this.el.x.set(T3); } this.el.til(T3, 21, 0.6, dt); _d.set(this.el.x[0]!, this.el.x[1]!, this.el.x[2]!).sub(_a).normalize();
    _e.copy(this.U).applyQuaternion(q); this.fore.quaternion.setFromUnitVectors(_e, _d).multiply(q).multiply(this.H); this.fore.position.copy(_a);
    const c = clamp(this.kr.en(k, 24, 0.8, dt), 0, 1.06), i = this.m.morphTargetInfluences!; i[0] = c > 0.5 ? (1 - c) * 2 : c * 2; i[1] = c > 0.5 ? 0 : 1 - c * 2;
  }
}
const T3 = [0, 0, 0];
/** Vinkel for en hånd ut fra hvor pekefingersiden (skaftet) og håndbaken peker. */
const grep = (q: THREE.Quaternion, side: number, ix: number, iy: number, iz: number, bx: number, by: number, bz: number) => { _d.set(-ix, -iy, -iz).normalize(); _e.set(bx, by, bz).multiplyScalar(side); _e.addScaledVector(_d, -_e.dot(_d)).normalize(); _f.crossVectors(_d, _e); return q.setFromRotationMatrix(_m.makeBasis(_e, _f, _d)); };
/** Vinkel for åpen hånd: fingrene mot f, håndbaken mot b. */
const flat = (q: THREE.Quaternion, side: number, fx: number, fy: number, fz: number, bx: number, by: number, bz: number) => { _d.set(fx, fy, fz).normalize(); _e.set(bx, by, bz); _e.addScaledVector(_d, -_e.dot(_d)).normalize(); _f.crossVectors(_e, _d).multiplyScalar(side); /* tommelsiden */ const zx = -(0.866 * _d.x + 0.5 * _f.x), zy = -(0.866 * _d.y + 0.5 * _f.y), zz = -(0.866 * _d.z + 0.5 * _f.z), yx = 0.866 * _f.x - 0.5 * _d.x, yy = 0.866 * _f.y - 0.5 * _d.y, yz = 0.866 * _f.z - 0.5 * _d.z; return q.setFromRotationMatrix(_m.makeBasis(_e.multiplyScalar(side), _f.set(yx, yy, yz), _d.set(zx, zy, zz))); };

/* ---------------------------------------------------------------- redskapen */
const LEDDN = 14, Z0 = -0.335, LB = 1.42, DS = LB / LEDDN, radius = (s: number) => mix(0.0107, 0.0026, s ** 0.85), SPOLE: V3 = [0, 0.064, -0.128], KN = 0.05;
const stangbein = (_x: number, _y: number, z: number): V3 => { const q = (Z0 - z) / DS - 0.5, i = clamp(Math.floor(q), -1, LEDDN - 2); return [1 + i, 2 + i, clamp(q - i, 0, 1)]; };
const stangGeo = () => once('fp:stang', () => {
  const b = new Rigg(), R: V3 = [-Math.PI / 2, 0, 0], GULL = '#d9a53a', ROD = '#c5301f', BLAA = '#1d3768';
  // håndtak: gummiknott, kork, snellefeste, kork
  b.add(latheS([[0, -0.206], [0.016, -0.205], [0.0245, -0.196], [0.025, -0.18], [0.0215, -0.172], [0.021, -0.166]], 24, 16), 0, '#26262b', 0.7, 0, { r: [Math.PI / 2, 0, 0] }, { t: 3 });
  b.add(latheS([[0.0205, -0.168], [0.0225, -0.14], [0.0195, -0.08], [0.0185, -0.02], [0.0205, 0.035], [0.0215, 0.05]], 26, 40), 0, '#d8a86c', 0.86, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }, { t: 1, mal: (_x, _y, z, c) => { c.multiplyScalar(1 - 0.36 * Math.exp(-((z / 0.06) ** 2))); } });
  b.add(cyl(0.0165, 0.0165, 0.17, 20), 0, '#30343c', 0.35, 0.3, { p: [0, 0, -0.13], r: R }, { t: 2 }); for (const z of [-0.055, -0.21]) b.add(latheS([[0.0165, -0.011], [0.0225, -0.009], [0.0235, 0], [0.0225, 0.009], [0.0165, 0.011]], 24, 14), 0, GULL, 0.24, 0.92, { p: [0, 0, z], r: R }, { t: 2 }); b.add(cyl(0.0205, 0.0205, 0.012, 12), 0, '#8d99a3', 0.3, 0.9, { p: [0, 0, -0.198], r: R }, { t: 2 });
  b.add(latheS([[0.02, -0.06], [0.0225, -0.045], [0.0205, 0], [0.017, 0.045], [0.0125, 0.058]], 24, 26), 0, '#d8a86c', 0.86, 0, { p: [0, 0, -0.277], r: R }, { t: 1 }); b.add(latheS([[0.0105, -0.006], [0.0148, -0.004], [0.0142, 0.004], [0.0105, 0.007]], 20, 10), 0, GULL, 0.22, 0.92, { p: [0, 0, -0.34], r: R }, { t: 2 });
  // klingen
  { const n = 60, m = 14, p: number[] = [], nn: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const a = i / m * TAU, s = j / n, r = radius(s); p.push(Math.cos(a) * r, Math.sin(a) * r, Z0 - s * LB); nn.push(Math.cos(a), Math.sin(a), 0); uv.push(i / m, (s * 5) % 1); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, c = a + m + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const kr = new THREE.Color('#fff0cc'), gu = new THREE.Color(GULL); b.add(g, stangbein, ROD, 0.2, 0.05, {}, { su: 0.4, mal: (_x, _y, z, c) => { const s = (Z0 - z) / LB; if (s > 0.8) c.copy(kr); else if ((s > 0.03 && s < 0.05) || (s > 0.785 && s <= 0.8)) c.copy(gu); } }); }
  // ringer oppå stanga, med surring, og snøret som faktisk går gjennom dem
  const RS = [0.085, 0.24, 0.39, 0.53, 0.66, 0.78, 0.89, 0.985], sn: V3[] = [[0, SPOLE[1] + 0.029, SPOLE[2] - 0.01]];
  RS.forEach((s, i) => {
    const z = Z0 - s * LB, r = radius(s), R0 = mix(0.0165, 0.0052, (i / 7) ** 0.7), hy = r + R0 + mix(0.012, 0.002, i / 7), be = stangbein(0, 0, z), B: Bein = () => be, w = mix(0.024, 0.012, i / 7); sn.push([0, hy - R0 * 0.55, z]);
    b.add(tor(R0, Math.max(0.0013, R0 * 0.13), 22, 8), B, '#cfd6da', 0.18, 0.95, { p: [0, hy, z] }, { t: 2 }); b.add(tor(R0 * 0.86, R0 * 0.09, 20, 6), B, '#1b1c22', 0.12, 0, { p: [0, hy, z] });
    if (i < 7) for (const d of [-1, 1]) for (const x of [-1, 1]) b.add(tube([[x * R0 * 0.72, hy - R0 * 0.72, z], [x * r * 0.7, r * 1.05, z + d * w * 0.8], [0, r * 1.05, z + d * w * 1.5]], mix(0.0013, 0.0008, i / 7), 8, 5), B, '#cfd6da', 0.22, 0.95, {}, { t: 2 });
    for (const d of i < 7 ? [-1, 1] : [1]) { b.add(cyl(r * 1.16 + 0.0007, r * 1.16 + 0.0007, w * 1.25, 14, true), B, BLAA, 0.22, 0, { p: [0, 0, z + d * w * 1.25], r: R }, { t: 6, sv: 0.4 }); for (const e of [-0.62, 0.62]) b.add(tor(r * 1.16 + 0.0006, 0.0008, 14, 5), B, GULL, 0.25, 0.8, { p: [0, 0, z + d * w * 1.25 + e * w] }); }
  });
  { const p: number[] = [], ix: number[] = [], m = 5, r = 0.00085; sn.forEach(([x, y, z], j) => { for (let i = 0; i < m; i++) { const a = i / m * TAU; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z); if (j < sn.length - 1) { const q = j * m + i, k = j * m + (i + 1) % m; ix.push(q, k, q + m, k, k + m, q + m); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); b.add(g, stangbein, '#fbf7e6', 0.35, 0, {}, { ao: 0 }); }
  // snella: multiplikator oppå, med håndsveiv til venstre
  b.inni({ p: SPOLE }, () => {
    b.add(box(0.034, 0.012, 0.075, 0.004), 0, '#30343c', 0.35, 0.6, { p: [0, -0.044, 0] }, { t: 2 }); b.add(box(0.05, 0.02, 0.02, 0.005), 0, '#30343c', 0.35, 0.6, { p: [0, -0.034, 0] }, { t: 2 });
    for (const s of [-1, 1]) { b.add(latheS([[0, 0.008], [0.03, 0.0085], [0.042, 0.005], [0.0445, 0], [0.043, -0.005], [0, -0.006]], 34, 22), 0, ROD, 0.2, 0.45, { p: [s * 0.036, 0, 0], r: [0, 0, s * -Math.PI / 2] }, { t: 2 }); b.add(tor(0.0432, 0.0022, 34, 8), 0, GULL, 0.2, 0.95, { p: [s * 0.036, 0, 0], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.add(cyl(0.003, 0.003, 0.003, 10), 0, '#d5dbde', 0.25, 0.95, { p: [s * 0.0445, Math.sin(a) * 0.033, Math.cos(a) * 0.033], r: [0, 0, Math.PI / 2] }); } }
    for (let i = 0; i < 5; i++) { const a = [0.35, 2.0, 2.8, 3.9, 5.4][i]!; b.add(cyl(0.0035, 0.0035, 0.07, 8), 0, '#d5dbde', 0.22, 0.95, { p: [0, Math.sin(a) * 0.0385, -Math.cos(a) * 0.0385], r: [0, 0, Math.PI / 2] }, { t: 2 }); }
    b.add(cyl(0.017, 0.02, 0.012, 20), 0, GULL, 0.24, 0.9, { p: [-0.047, 0, 0], r: [0, 0, Math.PI / 2] }, { t: 2 });
    const SP = LEDDN + 1, SV = LEDDN + 2; // spole og sveiv er egne bein
    b.add(cyl(0.0285, 0.0285, 0.05, 28), SP, '#e8e6c4', 0.5, 0, { r: [0, 0, Math.PI / 2] }, { t: 6, snu: true, mal: (_x, y, z, c) => { const a = Math.atan2(y - SPOLE[1], z - SPOLE[2]); if (Math.abs(a) < 0.16) c.set('#d8402c'); else if (Math.abs(a - 2.1) < 0.1) c.multiplyScalar(0.7); } }); for (const s of [-1, 1]) { b.add(cyl(0.037, 0.037, 0.0025, 30), SP, '#c9d0d4', 0.22, 0.95, { p: [s * 0.0265, 0, 0], r: [0, 0, Math.PI / 2] }, { t: 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(cyl(0.0032, 0.0032, 0.0032, 8), SP, '#15161a', 0.6, 0, { p: [s * 0.0268, Math.sin(a) * 0.0328, Math.cos(a) * 0.0328], r: [0, 0, Math.PI / 2] }); } }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; b.add(cap(0.0032, 0.013, 7), SV, GULL, 0.24, 0.92, { p: [-0.055, Math.sin(a) * 0.014, Math.cos(a) * 0.014], r: [Math.PI / 2 - a, 0, 0] }); } b.add(cyl(0.009, 0.009, 0.02, 14), SV, '#d5dbde', 0.2, 0.95, { p: [-0.06, 0, 0], r: [0, 0, Math.PI / 2] }, { t: 2 });
    b.add(warp(box(0.0055, 0.013, 0.078, 0.0025, 2), (v) => { v.x -= 0.004 * Math.sin((v.z / 0.039) * 1.5); }), SV, '#d5dbde', 0.22, 0.95, { p: [-0.066, 0, 0.018] }, { t: 2 }); b.add(sph(0.0095, 12, 10), SV, '#d5dbde', 0.22, 0.95, { p: [-0.066, 0, -0.022] }); b.add(cyl(0.004, 0.004, 0.02, 10), SV, '#d5dbde', 0.2, 0.95, { p: [-0.075, 0, KN], r: [0, 0, Math.PI / 2] });
    b.add(latheS([[0, -0.021], [0.012, -0.02], [0.0165, -0.01], [0.0155, 0.006], [0.0175, 0.018], [0.0125, 0.027], [0, 0.028]], 20, 22), SV, '#f2b51d', 0.22, 0, { p: [-0.1, 0, KN], r: [0, 0, Math.PI / 2] });
  });
  return b.geo();
});
const duppGeo = () => once('fp:dupp', () => { const b = new Rigg(); b.add(cyl(0.0008, 0.0008, 0.125, 5), 0, '#fbf7e6', 0.4, 0, { p: [0, -0.062, 0] }); b.add(latheS([[0, -0.03], [0.004, -0.026], [0.016, -0.012], [0.0195, 0.004], [0.014, 0.018], [0.004, 0.027], [0, 0.03]], 22, 26), 0, '#d8321f', 0.16, 0, { p: [0, -0.145, 0] }, { mal: (_x, y, _z, c) => { if (y < -0.146) c.set('#fff8e6'); else if (y < -0.143) c.set('#1d1d24'); } }); b.add(tor(0.0035, 0.001, 12, 5), 0, '#cfd6da', 0.2, 0.95, { p: [0, -0.115, 0] }); b.add(tube([[0, -0.174, 0], [0, -0.196, 0], [0.004, -0.209, 0], [0.011, -0.208, 0], [0.0135, -0.199, 0]], 0.0011, 14, 5), 0, '#cfd6da', 0.2, 0.95); return b.geo(); });
/** Klubba: skaftet i bein 0, resten i fire ledd så den kan dirre som en gummistrikk. */
const klubbein = (_x: number, _y: number, z: number): V3 => { const q = clamp((-0.02 - z) / 0.135, 0, 3.999), i = Math.floor(q); return [i, i + 1, sstep(0, 1, q - i)]; };
const klubbeGeo = () => once('fp:klubbe', () => {
  const b = new Rigg(), R: V3 = [Math.PI / 2, 0, 0];
  b.add(bulk(latheS([[0, 0.172], [0.02, 0.17], [0.0295, 0.155], [0.0275, 0.136], [0.021, 0.118], [0.0215, 0], [0.024, -0.1], [0.039, -0.24], [0.061, -0.37], [0.073, -0.47], [0.0735, -0.54], [0.06, -0.59], [0.03, -0.612], [0, -0.615]], 34, 80), 0.0042, 14), klubbein, '#d29a5c', 0.62, 0, { r: R }, { t: 8, snu: true, mal: (_x, _y, z, c) => { if (z < -0.56) c.multiplyScalar(0.72); } });
  b.add(latheS([[0.0212, 0.085], [0.0238, 0.08], [0.0232, 0.02], [0.0236, -0.04], [0.0252, -0.085], [0.0232, -0.09]], 26, 30), klubbein, '#3a3c45', 0.75, 0, { r: R }, { t: 6, sv: 0.32 }); // friksjonsteip
  for (const [z, r, w] of [[-0.335, 0.0575, 0.013], [-0.5, 0.0755, 0.016]] as const) { b.add(cyl(r + 0.002, r - 0.001, w, 34, true), klubbein, '#9aa5ad', 0.32, 0.9, { p: [0, 0, z], r: R }, { t: 2 }); for (const e of [-1, 1]) b.add(tor(r + 0.0005, 0.0016, 34, 6), klubbein, '#7d8890', 0.35, 0.9, { p: [0, 0, z + e * w * 0.5] }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + z * 9; b.add(sph(0.0036, 8, 6), klubbein, '#d5dbde', 0.25, 0.95, { p: [Math.cos(a) * (r + 0.002), Math.sin(a) * (r + 0.002), z], s: [1, 1, 1] }); } }
  for (const [a, z, k] of [[0.5, -0.41, 0.35], [2.4, -0.445, -0.2], [3.8, -0.4, 0.2], [5.3, -0.55, 0.1], [1.4, -0.555, -0.3]] as const) b.inni({ p: [Math.cos(a) * 0.066, Math.sin(a) * 0.066, z], r: [k * 0.6, 0, a - Math.PI / 2] }, () => { b.add(cyl(0.0032, 0.0032, 0.034, 8), klubbein, '#aab4ba', 0.3, 0.95, { p: [0, 0.017, 0] }, { t: 2 }); b.add(cyl(0.0085, 0.0075, 0.0035, 12), klubbein, '#d5dbde', 0.25, 0.95, { p: [0, 0.035, 0], r: [k, 0, 0.1] }, { t: 2 }); });
  b.inni({ p: [0.046, 0.034, -0.4], r: [0.13, 0, -0.93] }, () => { for (const e of [0.5, -0.45]) b.add(warp(box(0.062, 0.0022, 0.019, 0.001, 4), (v) => { v.y -= v.x * v.x * 7; }), klubbein, '#edbb92', 0.6, 0, { p: [0, 0.0108, 0], r: [0, e, 0] }); b.add(box(0.018, 0.003, 0.019, 0.001), klubbein, '#f8dcc0', 0.7, 0, { p: [0, 0.012, 0] }); }); // klubba har også hatt en dårlig dag
  b.add(tube([[0, 0, 0.15], [0.02, -0.022, 0.166], [0.022, -0.06, 0.18], [0, -0.085, 0.186], [-0.02, -0.06, 0.18], [-0.018, -0.022, 0.166], [0, 0, 0.15]], 0.0028, 30, 6), 0, '#c9b78c', 0.9, 0, {}, { t: 6 });
  return b.geo();
});
/** Øsekar: avskåret plastkanne. bein 1 = vannet oppi. */
const oeseGeo = () => once('fp:oese', () => {
  const b = new Rigg(), P = '#2b7bd0', M = '#1c5fae';
  b.add(tube([[0, 0.004, 0.1], [0, 0.004, 0.0], [0, 0.0, -0.09], [0, -0.03, -0.135]], 0.0205, 26, 16), 0, M, 0.3, 0); b.add(tube([[0, 0.004, 0.095], [0, -0.024, 0.122], [0, -0.075, 0.06], [0, -0.1, -0.05]], 0.0175, 26, 14), 0, M, 0.3, 0); for (let i = 0; i < 6; i++) b.add(tor(0.0205, 0.0022, 18, 6), 0, M, 0.35, 0, { p: [0, 0.004, 0.055 - i * 0.022] });
  b.inni({ p: [0, -0.1, -0.2], r: [-1.2, 0, 0] }, () => {
    const form = (v: THREE.Vector3) => { v.x *= 1.14; if (v.y > 0) v.y += v.z * -0.5; }; b.add(warp(lathe([[0, -0.13], [0.084, -0.13], [0.096, -0.124], [0.103, -0.11], [0.106, -0.075], [0.109, -0.07], [0.109, -0.062], [0.1075, -0.056], [0.112, 0.02], [0.115, 0.026], [0.1155, 0.034], [0.1135, 0.04], [0.124, 0.128], [0.13, 0.134], [0.1315, 0.141], [0.128, 0.147], [0.121, 0.144], [0.1185, 0.135], [0.101, -0.1], [0.09, -0.115], [0, -0.115]], 44), form), 0, P, 0.34, 0);
    for (let i = 0; i < 4; i++) b.add(warp(new THREE.CylinderGeometry(0.1245, 0.1168, 0.092, 14, 1, true, i * Math.PI / 2 + 0.6, Math.PI / 2), (v) => { v.x *= 1.12; }), 0, '#ffffff', 0.55, 0, { p: [0, -0.012, 0] }, { t: 7, fv: true, ao: 0 });
    b.add(warp(cyl(0.1165, 0.104, 0.05, 30), form), 1, '#a9e4e6', 0.06, 0, { p: [0, 0.055, 0] }, { ao: 0 });
  });
  return b.geo();
});
/** Rorkult med gasshåndtak (bein 1 vris). Fargene på kragen viser gasspådraget. */
const kultGeo = () => once('fp:kult', () => {
  const b = new Rigg(), R: V3 = [Math.PI / 2, 0, 0], ST = '#8f9ba4'; b.inni({ p: [0, 0, -0.05] }, () => {
    b.add(latheS([[0, -0.106], [0.018, -0.105], [0.0255, -0.098], [0.0265, -0.082], [0.0225, -0.074], [0.0228, 0.07], [0.0262, 0.078], [0.0268, 0.09], [0.022, 0.095]], 28, 44), 1, '#25262c', 0.62, 0, { r: R }, { t: 3 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add(cap(0.0028, 0.12, 6), 1, '#303239', 0.6, 0, { p: [Math.cos(a) * 0.0232, Math.sin(a) * 0.0232, 0], r: R }); } b.add(box(0.007, 0.006, 0.03, 0.002), 1, '#fff6dd', 0.4, 0, { p: [0, 0.0275, 0.078] });
    for (let i = 0; i < 15; i++) { const a = Math.PI / 2 + (i - 7) * 0.2; b.add(box(0.0062, 0.004, 0.014, 0.001), 0, ['#ce3423', '#e5862a', '#ecc53a', '#6cae4e'][Math.min(3, Math.floor(Math.abs(i - 7) < 1 ? 3 : 3.4 - Math.abs(i - 7) * 0.48))]!, 0.35, 0, { p: [Math.cos(a) * 0.0285, Math.sin(a) * 0.0285, 0.108], r: [0, 0, a - Math.PI / 2] }); }
    b.add(cyl(0.0275, 0.0275, 0.026, 26), 0, ST, 0.32, 0.85, { p: [0, 0, 0.112], r: R }, { t: 2 }); b.add(tube([[0, 0, 0.11], [0, 0, 0.3], [0, -0.03, 0.55], [0, -0.09, 0.85]], 0.0195, 26, 14), 0, ST, 0.36, 0.8, {}, { t: 2 }); b.add(box(0.052, 0.052, 0.1, 0.01), 0, '#57626a', 0.36, 0.7, { p: [0, 0, 0.2] }, { t: 2 });
    b.add(cyl(0.0125, 0.0125, 0.018, 16), 0, '#d8321f', 0.22, 0, { p: [0, 0.034, 0.2] }); { const p: V3[] = []; for (let i = 0; i <= 34; i++) { const a = i * 1.05, s = i / 34; p.push([-0.02 - 0.05 * Math.sin(s * 3.1) + Math.cos(a) * 0.0075, 0.03 - s * 0.075 - 0.03 * Math.sin(s * 3.1) + Math.sin(a) * 0.0075, 0.2 + s * 0.3]); } b.add(tube(p, 0.0022, 150, 5), 0, '#e23b26', 0.3, 0); }
  });
  return b.geo();
});
/** Rattet (bein 0) og gasspaken (bein 1) på sjarken. Boksen er bein 2. */
const LV: V3 = [0.4, -0.5, -0.78];
const rattGeo = () => once('fp:ratt', () => {
  const b = new Rigg(), T = { t: 4, su: 1, snu: true }; b.add(tor(0.33, 0.025, 72, 16), 0, '#8f542c', 0.42, 0, {}, { ...T, sv: 0.4 }); b.add(tor(0.33, 0.0275, 14, 14, 0.34), 0, '#d9a53a', 0.26, 0.92, { r: [0, 0, 1.4] }, { t: 2 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; b.add(latheS([[0.014, -0.15], [0.019, -0.09], [0.0125, -0.04], [0.02, 0.02], [0.0135, 0.08], [0.0155, 0.15]], 16, 30), 0, '#a8693a', 0.42, 0, { p: [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0], r: [0, 0, a - Math.PI / 2] }, T); b.add(latheS([[0, 0], [0.018, 0.004], [0.015, 0.03], [0.0245, 0.068], [0.018, 0.1], [0, 0.106]], 18, 24), 0, '#a8693a', 0.4, 0, { p: [Math.cos(a) * 0.345, Math.sin(a) * 0.345, 0], r: [0, 0, a - Math.PI / 2] }, T); }
  b.add(latheS([[0, 0.03], [0.03, 0.028], [0.055, 0.018], [0.066, 0.0], [0.055, -0.02], [0, -0.022]], 30, 24), 0, '#d9a53a', 0.24, 0.92, { r: [Math.PI / 2, 0, 0] }, { t: 2 });
  b.inni({ p: LV }, () => { b.add(box(0.11, 0.12, 0.17, 0.02, 3), 2, '#3f4a52', 0.4, 0.5, { p: [0, -0.08, 0] }, { t: 2 }); b.add(box(0.02, 0.006, 0.14, 0.002), 2, '#0d0e11', 0.8, 0, { p: [0, -0.019, 0] }); for (const [z, c] of [[-0.06, '#ce3423'], [0, '#ecc53a'], [0.055, '#6cae4e']] as const) b.add(box(0.022, 0.004, 0.014, 0.001), 2, c, 0.35, 0, { p: [-0.032, -0.0185, z] }); b.add(cyl(0.0075, 0.009, 0.15, 14), 1, '#d5dbde', 0.2, 0.95, { p: [0, 0.03, 0] }, { t: 2 }); b.add(sph(0.027, 24, 18), 1, '#ce2f1f', 0.14, 0, { p: [0, 0.115, 0] }); });
  return b.geo();
});
/** Fjøla (bein 0) og fileteringskniven (bein 1, grepet i origo, bladet mot -z, eggen ned). */
const FB = 0.86, FD = 0.42;
const sloyGeo = () => once('fp:sloy', () => {
  const b = new Rigg(); b.add(bulk(box(FB, 0.034, FD, 0.012, 6), 0.0022, 9), 0, '#c99a66', 0.7, 0, { p: [0, -0.017, 0] });
  { const g = new THREE.PlaneGeometry(FB - 0.026, FD - 0.026, 1, 1); g.rotateX(-Math.PI / 2); b.add(g, 0, '#d3a570', 0.62, 0, { p: [0, 0.0022, 0] }, { t: 10, fv: true, ao: 0 }); } for (const s of [-1, 1]) { b.add(box(0.045, 0.012, FD + 0.012, 0.004), 0, '#a8713f', 0.6, 0, { p: [s * (FB / 2 - 0.028), -0.03, 0] }, { t: 4, snu: true }); for (const z of [-0.16, 0.16]) b.add(cyl(0.006, 0.006, 0.004, 14), 0, '#b7a06a', 0.3, 0.9, { p: [s * (FB / 2 - 0.028), 0.003, z] }, { t: 2 }); }
  b.add(latheS([[0, 0.094], [0.012, 0.092], [0.0178, 0.078], [0.016, 0.045], [0.0185, 0.0], [0.0165, -0.045], [0.0125, -0.062], [0, -0.064]], 22, 34), 1, '#cf9a58', 0.38, 0, { r: [Math.PI / 2, 0, 0], s: [0.86, 1.22, 1] }, { t: 4, snu: true }); b.add(latheS([[0.012, -0.006], [0.0155, -0.004], [0.0155, 0.004], [0.012, 0.006]], 20, 10), 1, '#d9a53a', 0.22, 0.92, { p: [0, 0, -0.058], r: [Math.PI / 2, 0, 0], s: [0.86, 1.22, 1] }); b.add(cyl(0.0112, 0.0125, 0.012, 18), 1, '#ce2f1f', 0.3, 0, { p: [0, 0, 0.09], r: [Math.PI / 2, 0, 0], s: [0.86, 1.22, 1] });
  { const n = 26, p: number[] = [], ix: number[] = [], uv: number[] = []; for (let j = 0; j <= n; j++) { const s = j / n, z = -0.062 - s * 0.185, rygg = 0.0115 - 0.02 * s ** 3, egg = -0.0115 + 0.0018 * Math.sin(s * 6) + 0.002 * s - 0.008 * s ** 5 * -1, t = 0.0013 * (1 - s * 0.7), E = s === 1 ? rygg - 0.0004 : Math.min(egg, rygg - 0.0004), fas = mix(E, rygg, 0.34); for (const [x, y] of [[0, rygg], [t, rygg - 0.001], [t * 0.95, fas], [0, E], [-t * 0.95, fas], [-t, rygg - 0.001]] as const) { p.push(x, y, z); uv.push(y * 30 + 0.5, s); } } const m = 6; for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * m + i, c = j * m + (i + 1) % m; ix.push(a, a + m, c, c, a + m, c + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); b.add(f, 1, '#e3e9ec', 0.13, 0.96, {}, { t: 2, su: 0.5 }); }
  return b.geo();
});
/** Innvollene: ei pølselenke av gummi, og helt innerst en badeand. */
const PN = 13, PL = 0.062;
const poelseGeo = () => once('fp:poelse', () => {
  const b = new Rigg(), p: [number, number][] = [], n = (PN - 2) * 14, F = ['#ff8ea6', '#f7738f', '#ffb09c', '#ff86c0'].map((c) => new THREE.Color(c)); for (let i = 0; i <= n; i++) { const s = i / 14, k = Math.abs(Math.sin(s * Math.PI)) ** 0.55; p.push([0.0055 + 0.0185 * k * (0.85 + 0.25 * Math.sin(Math.floor(s) * 2.4)), -s * PL]); } p.unshift([0, 0.001]); p.push([0, -(PN - 2) * PL]);
  const be = (_x: number, _y: number, z: number): V3 => { const q = clamp(-z / PL, 0, PN - 1.001), i = Math.floor(q); return [i, i + 1, q - i]; }; b.add(lathe(p, 16), be, '#ffffff', 0.13, 0, { r: [Math.PI / 2, 0, 0] }, { ao: 0.25, mal: (_x, _y, z, c) => { c.copy(F[Math.floor(clamp(-z / PL, 0, 99)) % 4]!); } });
  b.inni({ p: [0, 0, -(PN - 2) * PL - 0.045] }, () => { const A = PN - 1, G = '#ffcf1c'; b.add(warp(sph(0.043, 24, 18), (v) => { v.y *= 0.78; if (v.z > 0) v.y += v.z * 0.35; }), A, G, 0.16, 0); b.add(sph(0.029, 20, 16), A, G, 0.16, 0, { p: [0, 0.045, -0.022] }); b.add(warp(sph(0.015, 14, 10), (v) => { v.y *= 0.5; v.x *= 1.2; }), A, '#ff7a1a', 0.18, 0, { p: [0, 0.041, -0.052] }); for (const s of [-1, 1]) { b.add(sph(0.0062, 12, 10), A, '#ffffff', 0.15, 0, { p: [s * 0.0135, 0.054, -0.0425] }); b.add(sph(0.0035, 10, 8), A, '#101014', 0.12, 0, { p: [s * 0.014, 0.0545, -0.0475] }); b.add(warp(sph(0.02, 12, 10), (v) => { v.x *= 0.35; v.z *= 1.3; }), A, '#f6bb0c', 0.18, 0, { p: [s * 0.039, 0.004, 0.006] }); } });
  return b.geo();
});

/* ---------------------------------------------------------------- poser og konstanter */
/** Klubba: klar over høyre skulder, over venstre skulder, og tohånds over hodet. Så treffpunkt, og hvor den havner om man bommer. */
const KLAR: P6[] = [[0.4, -0.3, -0.58, 1.72, -0.34, -0.3], [-0.2, -0.27, -0.6, 1.5, 0.55, 0.85], [0.13, -0.13, -0.5, 2.2, 0.05, 0.02]];
const TREFF: P6[] = [[0.17, -0.31, -0.78, 0.0, 0.14, 0.3], [0.2, -0.31, -0.78, 0.0, 0.02, -0.4], [0.12, -0.33, -0.8, -0.1, 0.04, 0]];
const BOM: P6[] = [[-0.14, -0.56, -0.66, -0.95, 0.85, 1.0], [0.46, -0.56, -0.64, -0.9, -0.95, -1.0], [0.08, -0.68, -0.6, -1.3, 0.12, 0.05]];
const HVILE: P6 = [0.38, -0.33, -0.63, 1.22, -0.02, -0.16];
/** Myk stanga er i hvert ledd, delt på (radius^3), slik at 1 enhet kraft gir 1 m utslag i tuppen så lenge bøyen er liten. */
const MYK = (() => { const c = Array.from({ length: LEDDN }, (_, i) => 1 / radius((i + 0.5) / LEDDN) ** 3); let s = 0; c.forEach((v, i) => { s += v * (LB - i * DS) ** 2; }); return c.map((v) => v / s); })();
const SPN = 24, STN = 96, FX = 26, FS = 13, DRN = 36, SJN = 7;

export function makeHands(): HandsModel {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 20), rig = new THREE.Group(), rodTip = new THREE.Object3D(); scene.add(camera, rig); camera.updateMatrixWorld();
  const hemi = new THREE.HemisphereLight('#dcecff', '#6b6253', 1.6), sun = new THREE.DirectionalLight('#ffedcf', 2.6), warm = new THREE.PointLight('#ffae5a', 0, 6, 1.6); sun.position.set(-1.4, 2.2, 1.1); warm.position.set(-0.7, 0.5, -0.2); scene.add(hemi, sun, warm);
  const C = (c: string) => new THREE.Color(c), cD = C('#ffedcf'), cN = C('#8fb0ff'), hD = C('#dcecff'), hNatt = C('#5a78b8'), sD = [C('#a9cbe6'), C('#eef4f2'), C('#3c5a5c')] as const, sN = [C('#16233f'), C('#2c3f5e'), C('#0b1420')] as const;
  const L: Lys = { uHi: { value: C('#fff') }, uHo: { value: C('#fff') }, uSj: { value: C('#000') }, uTint: { value: C('#fff') } }, ull = fpMat(true, ullTex(), L, 1), olje = fpMat(false, oljeTex(), L, 0.9), ting = fpMat(false, ruteTex(), L, 0.7);
  const H = new Arm(1, ull, olje), V = new Arm(-1, ull, olje); rig.add(H.group, V.group);

  /* redskap */
  const G = () => { const g = new THREE.Group(); g.visible = false; rig.add(g); return g; }, bein = (g: THREE.Object3D, n: number, p: (i: number) => V3 = () => [0, 0, 0]) => Array.from({ length: n }, (_, i) => { const b = new THREE.Bone(); b.position.set(...p(i)); g.add(b); return b; });
  const verk: Record<Modus, THREE.Group> = { stang: G(), oese: G(), klubbe: G(), ratt: G(), rorkult: G(), baere: G(), sloy: G() };
  const sb = [new THREE.Bone()]; verk.stang.add(sb[0]!); for (let i = 0; i < LEDDN; i++) { const b = new THREE.Bone(); b.position.z = i ? -DS : Z0; sb[i]!.add(b); sb.push(b); } rodTip.position.z = -DS; sb[LEDDN]!.add(rodTip); const spole = bein(sb[0]!, 1, () => SPOLE)[0]!, sveiv = bein(sb[0]!, 1, () => SPOLE)[0]!; skinn(stangGeo(), ting, verk.stang, [...sb, spole, sveiv]);
  const dupp = new THREE.Mesh(duppGeo(), ting); dupp.frustumCulled = false; dupp.visible = false; rig.add(dupp);
  const kb = [new THREE.Bone()]; verk.klubbe.add(kb[0]!); for (let i = 1; i < 5; i++) { const b = new THREE.Bone(); b.position.z = i === 1 ? -0.0875 : -0.135; kb[i - 1]!.add(b); kb.push(b); } skinn(klubbeGeo(), ting, verk.klubbe, kb);
  const ob = bein(verk.oese, 2); { _a.set(0, 0.055, 0).applyAxisAngle(X, -1.2).add(_b.set(0, -0.1, -0.2)); ob[1]!.position.copy(_a); ob[1]!.rotation.x = -1.2; } skinn(oeseGeo(), ting, verk.oese, ob);
  const tb = bein(verk.rorkult, 2); skinn(kultGeo(), ting, verk.rorkult, tb); const rb = bein(verk.ratt, 3, (i) => i === 1 ? [LV[0], LV[1] - 0.045, LV[2]] : [0, 0, 0]); skinn(rattGeo(), ting, verk.ratt, rb);
  const fj = bein(verk.sloy, 2); skinn(sloyGeo(), ting, verk.sloy, fj); const paaFjoel = new THREE.Group(), pg = new THREE.Group(), pb = bein(pg, PN, (i) => [0, 0, -i * PL]); skinn(poelseGeo(), ting, pg, pb); pg.visible = false; verk.sloy.add(paaFjoel, pg);
  const fang = new THREE.Object3D(); fang.name = 'fang'; verk.baere.add(fang); fang.position.set(0.02, 0.09, -0.12); // hit kan klienten feste fisken man bærer

  /* effekter: fartsstrek etter klubba, stjerner, dråper, streken på buken */
  const spor = new Float32Array(SPN * 6), alder = new Float32Array(SPN).fill(9), sg = new THREE.BufferGeometry(), sp = new Float32Array(SPN * 6), sc = new Float32Array(SPN * 8); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 4)); { const ix: number[] = []; for (let i = 0; i < SPN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); sg.setIndex(ix); }
  const klar = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), fart = new THREE.Mesh(sg, klar); fart.frustumCulled = false; fart.renderOrder = 3; rig.add(fart);
  const sj = new THREE.InstancedMesh(once('fp:stjerne', () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.44 : 1; s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }); }), new THREE.MeshBasicMaterial({ color: '#ffcf2e' }), SJN), sjA = new Float32Array(SJN * 8); sj.frustumCulled = false; rig.add(sj);
  const dr = new THREE.InstancedMesh(once('fp:drope', () => new THREE.SphereGeometry(1, 10, 7)), new THREE.MeshStandardMaterial({ color: '#bfeef0', roughness: 0.06 }), DRN), drA = new Float32Array(DRN * 8); let drI = 0; dr.frustumCulled = false; rig.add(dr);
  const lg = new THREE.BufferGeometry(), lp = new Float32Array(STN * 9 * 3), lc = new Float32Array(STN * 9 * 4); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 4)); { const ix: number[] = []; for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [7, 8]] as const) for (let i = 0; i < STN - 1; i++) { const p = i * 9 + a, q = i * 9 + b; ix.push(p, q, p + 9, q, q + 9, p + 9); } lg.setIndex(ix); } const merke = klar.clone(); merke.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nQ = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.016, 0.0)); gl_Position.z = nQ.z / nQ.w * gl_Position.w;'); }; const strek = new THREE.Mesh(lg, merke); strek.frustumCulled = false; strek.renderOrder = 2; paaFjoel.add(strek);

  const sprut = (x: number, y: number, z: number, vx: number, vy: number, vz: number, liv: number, st: number) => { const o = drI * 8; drI = (drI + 1) % DRN; drA[o] = x; drA[o + 1] = y; drA[o + 2] = z; drA[o + 3] = vx; drA[o + 4] = vy; drA[o + 5] = vz; drA[o + 6] = liv; drA[o + 7] = st; };
  const stjerner = (p: THREE.Vector3, n: number, k: number) => { for (let i = 0; i < n; i++) { const o = i * 8, a = (i + 0.5 * Math.random()) / n * TAU; sjA[o] = p.x; sjA[o + 1] = p.y; sjA[o + 2] = p.z; sjA[o + 3] = Math.cos(a) * k * (0.8 + 0.5 * Math.random()); sjA[o + 4] = Math.sin(a) * k * 0.8 + 0.3 * k; sjA[o + 5] = 0.3 * k; sjA[o + 6] = 0.42; sjA[o + 7] = 0.026 + 0.016 * Math.random(); } };

  /* tilstand */
  const T = new Float64Array(6), mykT = new Fj(6, HVILE), A = new Fj(6, [0.3, -0.34, -0.66, 0.6, 0.14, 0]), bane = new Bane(), F = new Float64Array(6), kropp = new Fj(6), nedF = new Fj(1, [1]), sett = (x: number, y: number, z: number, o: number, s: number, r: number) => { T[0] = x; T[1] = y; T[2] = z; T[3] = o; T[4] = s; T[5] = r; };
  let vis: Modus = 'stang', bytt = 0, swN = -1, hN = -1, ph = 0, gaa = 0, nr = 0, w = 12, z = 0.82, forste = true;
  // stang
  let ln: Inn['line'] = null, lnT = 9, sveivV = 0, fase = 0, spV = 0, sliten = 0, tapp = 2, napp = 0, rykkF = 0, kraft = 0, jigg = 3; const S = new Fj(3), tupp = new Fj(2), pend = new Fj(3), plass = new Fj(4), dir = v3(0, -0.4, -1), svai = new Fj(2), stiv = v3(), stq = qt(), delta = new Float64Array(LEDDN);
  // klubbe
  let ks: 'klar' | 'ned' | 'stopp' | 'gjennom' | 'sjangle' = 'klar', kv = 0, neste = 0, kt = 9, ro = 0, traff = false; const dirr = new Fj(2), skvis = new Fj(1), vS = new Float64Array(6), xS = new Float64Array(6);
  // øse, kast, tauing, ror
  let oeT = 9, fyll = 0, kastT = 9, dragT = 9, gassT = 9, gassF = 0; const gass = new Fj(1), paaSpak = new Fj(1);
  // sløying
  let gv: GutView | null = null, gId: FishId | null = null, gSlip = 0, glipp = 9, utT = 0, plN = 0, gt = 0; const fisker = new Map<FishId, FishModel>(), felt = new Float64Array(FX * FS), bredde = new Float64Array(FX), kniv = new Fj(6), glir = new Fj(2), vg = new Fj(3), vq = qt(), pp = new Float64Array(PN * 3), pf = new Float64Array(PN * 3), ps = new Float64Array(PN), plS = [new Fj(1), new Fj(1), new Fj(1)], hodeP = v3(-0.36, 0.1, 0), pB = v3(0, 0.7, 0.7), pT = v3(0, 0.7, -0.7), akse = v3(); let xV = 0.2, xH = -0.2, sS = 0.07, fisk: FishModel | null = null;
  // venstre hånd: fri fjær i blikkets rom, eller festet til redskapen. fest glir mykt mellom dem
  const lF = new Fj(3, [-0.34, -0.9, -0.62]), lM = [0, 0, 0], lQ = qt(), lq1 = qt(), lq2 = qt(), fest = new Fj(1), aP = v3(), aQ = qt(), sP = v3(); let festM = 0, lK = 0.8, lw = 14, hK = 1, albue = 0; let hvilT = 0;
  const pq = (g: THREE.Object3D, p: THREE.Vector3, q: THREE.Quaternion) => { p.applyQuaternion(g.quaternion).add(g.position); q.premultiply(g.quaternion); };

  /* stanga som ekte bøyd bjelke: finner vinkelen i tuppen som gir riktig retning i håndtaket når kraften står i tuppen. Bøyen vandrer fra tupp til håndtak når det drar hardt. */
  const rund = (a: number, P: number, lagre: boolean) => { let y = 0; for (let i = LEDDN - 1; i >= 0; i--) { y += DS * Math.sin(a); const d = Math.min(0.5, MYK[i]! * P * y); if (lagre) delta[i] = d; a += d; } return a; };
  const boey = (f: THREE.Vector3) => {
    const P = f.length(), hy = Math.hypot(f.x, f.y); if (P < 1e-6 || hy < 1e-6) { delta.fill(0); _f.set(1, 0, 0); } else { const be = Math.min(2.6, Math.acos(clamp(-f.z / P, -1, 1))); let lo = 0, hi = be; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (rund(m, P, false) > be) hi = m; else lo = m; } rund((lo + hi) / 2, P, true); _f.set(f.y / hy, -f.x / hy, 0); }
    for (let i = 0; i < LEDDN; i++) { const s = (i + 0.5) / LEDDN, k = s > 0.5 ? (s - 0.5) * 0.5 : -0.12 * Math.sin(s * TAU); sb[i + 1]!.quaternion.setFromAxisAngle(_f, delta[i]!).multiply(_q3.setFromEuler(_eu.set(tupp.x[1]! * k, tupp.x[0]! * k, 0))); }
  };

  /* fisken på fjøla: måler buken en gang per art, så streken alltid ligger oppå skinnet */
  const leggFisk = (id: FishId) => {
    if (fisk) paaFjoel.remove(fisk.group); let m = fisker.get(id); if (!m) fisker.set(id, m = makeFish(id, null)); fisk = m; const g = m.group; g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1); for (let i = 0; i < 24; i++) m.update({ alive: false, stun: false, carried: false, t: 0 }, 0.05); g.updateMatrixWorld(true);
    let k: THREE.Mesh | null = null, mx = 0; const bb = new THREE.Box3(), b1 = new THREE.Box3(); g.traverse((o) => { const e = o as THREE.Mesh; if (!e.isMesh || !e.visible) return; const n = e.geometry.getAttribute('position').count; e.geometry.computeBoundingBox(); bb.union(b1.copy(e.geometry.boundingBox!).applyMatrix4(e.matrixWorld)); const v = (e.material as THREE.MeshStandardMaterial).map ? n * (e.geometry.getAttribute('aDel') ? 0.01 : 1) : n * 1e-5; if (v > mx) { mx = v; k = e; } /* kroppen, ikke finnene */ }); const kp = k! as THREE.Mesh, P = kp.geometry.getAttribute('position'), I = kp.geometry.index!, kb = new THREE.Box3().setFromBufferAttribute(P as THREE.BufferAttribute), z0 = kb.min.z, bl = kb.max.z - z0;
    let hw = 0.001, bu = 0.001; for (let i = 0; i < P.count; i++) { const zz = (P.getZ(i) - z0) / bl; if (zz > 0.2 && zz < 0.65) { hw = Math.max(hw, Math.abs(P.getX(i))); bu = Math.max(bu, -P.getY(i)); } }
    const sz = Math.min(0.94 / (bb.max.z - bb.min.z), 0.8 / bl), sx = clamp(hw * sz, 0.088, 0.15) / hw, sy = clamp(bu * sz, 0.07, 0.11) / bu, ro = mix(0.86, 1.32, sstep(1.1, 1.9, (hw * sx) / (bu * sy))), c = Math.cos(ro), s = Math.sin(ro);
    // legg den på plass, la den falle til ro, og mål buken slik den faktisk ligger (samme bøy som i fiskens egen shader)
    const xo = -0.4 - z0 * sz, len = FISH[id].shape.len, W = kp.matrixWorld, D = new Float32Array(P.count * 3), fr = new THREE.Matrix4(), R = verk.sloy; pB.set(0, s, c); pT.set(0, c, -s); g.position.set(xo, 0.1, 0); g.quaternion.setFromRotationMatrix(_m.makeBasis(_a.set(0, -c, s), _b.set(0, -s, -c), _c.set(1, 0, 0))); g.scale.set(sx, sy, sz); paaFjoel.add(g); paaFjoel.position.set(0, 0, 0); R.rotation.set(0.66, 0, 0); R.updateWorldMatrix(true, false);
    for (let i = 0; i < 50; i++) m.update({ alive: false, stun: false, carried: false, t: 0 }, 0.05); g.updateMatrixWorld(true); fr.copy(paaFjoel.matrixWorld).invert().multiply(W); let lav = 9; const K = 0.25 / len;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = K * z, q = Math.cos(h); _a.set(x, y * q - (1 - q) / K, Math.sin(h) / K + y * Math.sin(h)).applyMatrix4(fr); D[i * 3] = _a.x; D[i * 3 + 1] = _a.y; D[i * 3 + 2] = _a.z; lav = Math.min(lav, _a.y); }
    akse.set(0, 0.1 - lav, 0.03 - c * bu * sy); g.position.set(xo, akse.y, akse.z); xV = xo + (z0 + 0.7 * bl) * sz; xH = xo + (z0 + 0.19 * bl) * sz; sS = Math.min(0.075, hw * sx * 0.8); felt.fill(-9);
    const px = (i: number) => ((D[i * 3]! - xV) / (xH - xV)) * (FX - 1), ps2 = (i: number) => (((D[i * 3 + 1]! - 0.1) * pT.y + D[i * 3 + 2]! * pT.z) / (sS * 1.3) * 0.5 + 0.5) * (FS - 1), ph2 = (i: number) => (D[i * 3 + 1]! - 0.1) * pB.y + D[i * 3 + 2]! * pB.z;
    for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), d = I.getX(i + 2), ax = px(a), bx = px(b), dx = px(d), ay = ps2(a), by = ps2(b), dy = ps2(d), dt = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy); if (Math.abs(dt) < 1e-9) continue; for (let y = Math.max(0, Math.ceil(Math.min(ay, by, dy))); y <= Math.min(FS - 1, Math.max(ay, by, dy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, dx))); x <= Math.min(FX - 1, Math.max(ax, bx, dx)); x++) { const u = ((by - dy) * (x - dx) + (dx - bx) * (y - dy)) / dt, v = ((dy - ay) * (x - dx) + (ax - dx) * (y - dy)) / dt; if (u < -0.02 || v < -0.02 || u + v > 1.02) continue; const o = y * FX + x; felt[o] = Math.max(felt[o]!, u * ph2(a) + v * ph2(b) + (1 - u - v) * ph2(d)); } }
    for (let x = 0; x < FX; x++) { const m0 = (FS - 1) / 2; let br = 0; while (br < m0 && felt[(m0 + br + 1) * FX + x]! > -5 && felt[(m0 - br - 1) * FX + x]! > -5) br++; bredde[x] = clamp((br / m0) * 1.3 / 0.85, 0.42, 1); if (felt[m0 * FX + x]! < -5) felt[m0 * FX + x] = bu * sy * 0.8; for (const e of [-1, 1]) for (let y = m0 + e; y >= 0 && y < FS; y += e) if (felt[y * FX + x]! < -5) felt[y * FX + x] = felt[(y - e) * FX + x]! - 0.012; }
    for (let k = 0; k < 4; k++) for (let x = 1; x < FX - 1; x++) bredde[x] = (bredde[x - 1]! + 2 * bredde[x]! + bredde[x + 1]!) / 4;
    hodeP.set(-0.335, akse.y + 0.055, akse.z - 0.02);
  };
  /** Punkt på buken i fjølas rom. u 0..1 fra gatt til hode, y -1..1 på tvers. */
  const buk = (u: number, y: number, loft: number, ut: THREE.Vector3) => { const fx = clamp(u, 0, 1) * (FX - 1), i = Math.min(FX - 2, Math.floor(fx)), a = fx - i; y *= mix(bredde[i]!, bredde[i + 1]!, a); const fy = clamp((y / 1.3) * 0.5 + 0.5, 0, 1) * (FS - 1), j = Math.min(FS - 2, Math.floor(fy)), b = fy - j, o = j * FX + i, h = mix(mix(felt[o]!, felt[o + 1]!, a), mix(felt[o + FX]!, felt[o + FX + 1]!, a), b) + loft; return ut.set(mix(xV, xH, u), akse.y, akse.z).addScaledVector(pT, y * sS).addScaledVector(pB, h); };
  const snitt = (v: GutView, u: number) => { const f = u * KUTT, i = Math.floor(f), n = v.trail.length; if (!n) return v.y; const a = v.trail[Math.min(i, n - 1)]!, b = i + 1 < n ? v.trail[i + 1]! : v.y; return mix(a, b, clamp(f - i, 0, 1)); };
  const rgba = (o: number, c: THREE.Color, a: number, l: number) => { lc[o * 4] = c.r * l; lc[o * 4 + 1] = c.g * l; lc[o * 4 + 2] = c.b * l; lc[o * 4 + 3] = a; }, KR = C('#fffbe2'), KA = C('#141c2c'), K0 = C('#58d47a'), K1 = C('#ffc62e'), K2 = C('#f0412a'), KI = C('#f0708c'), KD = C('#7d1736'), kf = C('#fff');
  const pkt = (k: number, u: number, yy: number, lo: number) => { buk(u, yy, lo, _a); lp[k * 3] = _a.x; lp[k * 3 + 1] = _a.y; lp[k * 3 + 2] = _a.z; };
  const tegnStrek = (v: GutView, night: number) => {
    const l = mix(1, 0.62, night); for (let i = 0; i < STN; i++) {
      const u = i / (STN - 1), o = i * 9, y = cutLine(v.seed, u), kuttet = u <= v.x, d = i % 6 < 4 ? 1 : 0, al = kuttet ? 0.3 : 1, hb = 0.0066 / sS, hk = 0.0038 / sS;
      pkt(o + 0, u, y - hb, 0.0016); pkt(o + 1, u, y + hb, 0.0016); pkt(o + 2, u, y - hk, 0.0024); pkt(o + 3, u, y + hk, 0.0024); rgba(o, KA, 0.7 * al, l); rgba(o + 1, KA, 0.7 * al, l); rgba(o + 2, KR, d * al, l); rgba(o + 3, KR, d * al, l);
      const ys = kuttet ? snitt(v, u) : v.y, aa = kuttet ? 1 : 0, aapen = kuttet ? sstep(0, 0.1, v.x - u) * sstep(0, 0.05, u) : 0, gap = (0.0014 + 0.0115 * aapen + (v.stage === 'dra' ? 0.012 * sstep(0, 0.12, v.pull) * Math.exp(-(((u - 0.45) / 0.16) ** 2)) : 0)) / sS, e = Math.abs(ys - y); kf.copy(K0).lerp(K1, sstep(0.07, 0.17, e)).lerp(K2, sstep(0.17, 0.36, e));
      const lb = gap + (0.0034 + 0.0016 * aapen) / sS; pkt(o + 4, u, ys - lb, 0.003); pkt(o + 5, u, ys + lb, 0.003); pkt(o + 6, u, ys - gap, 0.0042); pkt(o + 7, u, ys, 0.0036); pkt(o + 8, u, ys + gap, 0.0042); rgba(o + 4, kf, aa, l); rgba(o + 5, kf, aa, l); rgba(o + 6, KI, aa, l); rgba(o + 7, KD, aa, l); rgba(o + 8, KI, aa, l);
    }
    lg.getAttribute('position').needsUpdate = true; lg.getAttribute('color').needsUpdate = true;
  };

  /* hendelser */
  const startSlag = () => { kv = ro > 1.2 ? 0 : neste; neste = (kv + 1) % 3; ro = 0; traff = false; const K = KLAR[kv]!; bane.start(A); if (A.x[3]! < K[3] - 0.62) { for (let i = 0; i < 6; i++) T[i] = mix(A.x[i]!, K[i]!, 0.72); bane.til(0.04, T, 0.9).til(0.052, TREFF[kv]!, 1.9); } else bane.til(0.072, TREFF[kv]!, 1.9); ks = 'ned'; kt = 0; };
  const treff = () => { ks = 'stopp'; kt = 0; vS.set(A.v); xS.set(A.x); bane.stopp(); dirr.v[0] = -30; dirr.v[1] = (kv === 0 ? 9 : kv === 1 ? -9 : 0); skvis.v[0] = 22; kropp.v[1]! -= 0.16; kropp.v[3]! -= 0.5; kropp.v[5]! += kv === 0 ? 0.35 : kv === 1 ? -0.35 : 0; _a.set(0, 0, -0.55).applyQuaternion(verk.klubbe.quaternion).add(verk.klubbe.position); stjerner(_a, SJN, 0.95); for (let i = 0; i < 9; i++) { const a = i * 2.4; sprut(_a.x, _a.y, _a.z, Math.cos(a) * 0.75, 0.75 + 0.55 * Math.sin(a * 1.7), 0.35 + 0.45 * Math.sin(a), 0.5, 0.005 + 0.004 * (i % 3)); } };
  const oes = () => { oeT = 0; fyll = Math.max(fyll, 0); bane.start(A).til(0.12, [0.16, -0.5, -0.72, -0.62, 0.42, 0.3], 0.8).til(0.09, [0.13, -0.47, -0.84, -0.12, 0.3, 0.05], 1).til(0.11, [0.42, -0.16, -0.82, 0.62, -0.7, -0.95], 0.7); };
  const kast = () => { kastT = 0; nedF.v[0] = Math.min(0, nedF.v[0]!); bane.start(A).til(0.085, [0.03, -0.11, -0.99, 0.6, 0, 0], 0.55).til(0.09, [0.02, -0.07, -1.02, 0.85, 0, 0], 0); kropp.v[2]! -= 0.4; kropp.v[3]! -= 0.4; };

  const model: HandsModel = {
    scene, camera, rodTip,
    setLook(c) { L.uTint.value.set(resolveColor(c).col); },
    update(o: Inn, dt, t) {
      dt = clamp(dt, 1e-4, 0.05); rig.visible = !o.hidden; nr++;
      const n = clamp(o.night, 0, 1); hemi.intensity = mix(1.5, 0.42, n); hemi.color.copy(hD).lerp(hNatt, n); sun.intensity = mix(2.5, 0.5, n); sun.color.copy(cD).lerp(cN, n); warm.intensity = n * 1.5 * (0.93 + 0.07 * Math.sin(t * 13)); L.uHi.value.copy(sD[0]).lerp(sN[0], n); L.uHo.value.copy(sD[1]).lerp(sN[1], n); L.uSj.value.copy(sD[2]).lerp(sN[2], n);

      /* ---- hva skjer nå */
      const c = clamp(o.charge, 0, 1), f = clamp(o.tension, 0, 1.25), f0 = ln, lnFoer = lnT; lnT += dt; let l = o.line;
      if (l === undefined) l = c > 0.02 ? 'lader' : ln === 'lader' ? 'flyr' : f > 0.001 ? 'kamp' : ln === 'flyr' && lnFoer < 0.7 ? 'flyr' : null; // uten line: gjett ut fra de gamle feltene
      if (l !== ln) { ln = l; lnT = 0; } const nyLn = ln !== f0;
      sveivV = o.reelV === undefined ? damp(sveivV, o.reeling ? 1 : 0, 10, dt) : clamp(o.reelV, 0, 1); const sur = clamp(o.surge ?? 0, 0, 1), si = clamp(o.side ?? Math.sin(t * 0.8) * 0.35 * f, -1, 1), lf = clamp(o.lift ?? 0, 0, 1), hv = o.kg === undefined ? 0.35 : 1 - Math.exp(-o.kg / 30);
      if (swN < 0) swN = o.swing; const slo = o.swing !== swN; swN = o.swing; if (hN < 0 && o.hitN !== undefined) hN = o.hitN; const nyttTreff = o.hitN !== undefined && o.hitN !== hN; if (o.hitN !== undefined) hN = o.hitN;
      const g = o.gut ?? null; if (g) { if (!gv || gt < 0) { gSlip = g.slip; gt = 0; glipp = 9; utT = 0; pf.fill(0); ps.fill(0); } gv = g; gt += dt; } else if (gt >= 0 && gv) { if (gv.stage === 'dra' && gv.pull > 0.85) utT = UT; gt = -1; } utT = Math.max(0, utT - dt); kastT += dt; dragT += dt;

      /* ---- bytte av redskap: ned, bytt mens den er utenfor bildet, opp igjen */
      if (slo) { if (vis === 'klubbe') startSlag(); else if (vis === 'oese') oes(); else if (vis === 'baere') kast(); else if (vis === 'stang') dragT = 0; }
      const vil: Modus = g || utT > 0 ? 'sloy' : o.helm ? (o.boat === 'sjark' ? 'ratt' : 'rorkult') : o.carry || kastT < 0.24 ? 'baere' : o.tool;
      if (vil !== vis) { bytt = 1; if (nedF.x[0]! > 0.93 || forste || o.hidden) { verk[vis].visible = false; vis = vil; bane.stopp(); ks = 'klar'; kt = neste = 0; ro = 0.6; lF.x[0] = V.p.x; lF.x[1] = V.p.y; lF.x[2] = V.p.z; lF.v.fill(0); lq1.copy(V.q); lq2.copy(V.q); fest.x[0] = fest.v[0] = 0; hvilT = 0; } } else bytt = 0;
      nedF.til(bytt ? ET : NULL, bytt ? 27 : vis === 'sloy' ? 11 : 14.5, bytt ? 1 : 0.7, dt); const ned = nedF.x[0]!, v = vis; if (v === 'sloy' && gv && gId !== gv.fish) { gId = gv.fish; leggFisk(gId); }

      /* ---- mål for redskapen */
      const pust = Math.sin(t * 1.7), lang = Math.sin(t * 0.63 + 1) * 0.6 + Math.sin(t * 1.07) * 0.4; w = 11; z = 0.85; festM = 0; lK = 0.75; lw = 13; hK = 1; albue = 0; let rist = 0, bx = 0, by = 0;
      lM[0] = -0.34; lM[1] = -0.52; lM[2] = -0.6; grep(lQ, -1, 0.35, 0.3, -0.9, -0.9, 0.25, 0.1);
      if (v === 'stang') {
        if (nyLn) {
          if (ln === 'flyr' && f0 === 'lader') { bane.start(A).til(0.115, [0.27, -0.29, -0.86, 0.16, 0.13, 0.02], 1.5).til(0.1, [0.265, -0.35, -0.9, -0.03, 0.15, -0.02], 0); spV = -95; tupp.v[1]! -= 14; for (let i = 0; i < 4; i++) sprut(0.2, 0.3, -1.3, -0.2 + i * 0.1, 0.4 - i * 0.15, -2 - i * 0.4, 0.45, 0.005); }
          else if (ln === 'kamp') { bane.start(A).til(0.045, [0.29, -0.365, -0.76, 0.3, 0.12, 0], 0.5).til(0.105, [0.25, -0.2, -0.54, 1.34, 0.14, 0.1], 0.35); kropp.v[2]! += 0.35; }
          else if (f0 === 'kamp' && ln !== 'inn') { A.v[2]! += 0.8; A.v[3]! += 4.5; kropp.v[2]! += 0.5; kropp.v[3]! += 0.7; } // snøret røk eller fisken slapp: man ramler bakover
          if (ln === 'napp') napp = 0;
        }
        const skj = 0.05 * lang; if (ln === 'lader') { const e = sstep(0, 1, 0.1 + 0.9 * c); sett(mix(0.3, 0.33, e), mix(-0.33, -0.13, e), mix(-0.63, -0.5, e), mix(0.86, 2.22, e), mix(0.12, -0.14, e), mix(-0.04, 0.3, e)); w = 15; rist = 0.0016 * sstep(0.85, 1, c); lM[0] = mix(-0.2, -0.05, e); lM[1] = -0.3; lM[2] = mix(-0.6, -0.66, e); grep(lQ, -1, 0.2, 0.75, -0.6, -0.85, 0.35, 0.3); lK = 0.85; }
        else if (ln === 'flyr') { sett(0.285, -0.34, -0.78, 0.36 + skj * 0.4, 0.14, -0.04); w = 8.5; if (lnT < 0.42) { lM[0] = -0.27; lM[1] = -0.22; lM[2] = -0.62; flat(lQ, -1, 0.25, 0.75, -0.6, -0.5, 0.2, 0.85); lK = 0; lw = 22; } else festM = 1; }
        else if (ln === 'venter') { jigg -= dt; if (jigg < 0) jigg = 3.5 + 2 * Math.abs(Math.sin(t * 7)); const j = sstep(0.55, 0.3, jigg) * sstep(0, 0.2, jigg); sett(0.295, -0.345 + 0.02 * j, -0.69, 0.5 + 0.16 * j + skj, 0.16 + 0.05 * skj, -0.06); w = 9; festM = 1; }
        else if (ln === 'napp') { sett(0.29, -0.365, -0.75, 0.42, 0.14, 0); w = 14; festM = 1; }
        else if (ln === 'kamp') { const mot = 1 - sur; sett(0.255 + 0.035 * si * sur, -0.29 - 0.03 * f - 0.035 * sliten - 0.03 * sur, -0.6 - 0.14 * sur, 1.05 - 0.1 * f - 0.4 * sur - 0.08 * sliten, 0.1 + si * (0.24 * mot - 0.34 * sur), -0.05 - si * 0.16); w = mix(9, 16, sur); z = 0.72; festM = 1; }
        else if (ln === 'inn') { const e = sstep(0, 0.85, lf), h = sstep(0.45, 1, lf); sett(mix(0.26, 0.24, e), mix(-0.3, -0.15, e), mix(-0.61, -0.55, e), mix(1.02, 1.4, e), mix(0.1, 0.5, h), mix(-0.05, 0.14, h)); w = 9; z = 0.7; festM = 1; }
        else if (ln === 'hjem') { sett(0.29, -0.335, -0.655, 0.68 + skj * 0.5, 0.15, -0.05); festM = 1; }
        else { sett(0.3, -0.335, -0.66, 0.66 + skj, 0.15 + skj * 0.4, -0.07); w = 9; festM = 1; }
        const naer = sstep(0.68, 1, f); sliten = clamp(sliten + dt * (ln === 'kamp' ? (f - 0.42) * 0.42 : -0.3), 0, 1); rist += naer * 0.0042 + sliten * 0.0022 * f;
        if (dragT < 0.5) { festM = 0; lw = 30; lK = 1; if (dragT < 0.13) { lM[0] = -0.02; lM[1] = -0.31; lM[2] = -0.74; } else { lM[0] = -0.33; lM[1] = -0.2; lM[2] = -0.3; } grep(lQ, -1, 0.75, 0.6, -0.2, -0.4, 0.6, 0.6); }
      } else if (v === 'klubbe') {
        ro = ks === 'klar' ? ro + dt : 0; kt += dt; if (nyttTreff) traff = true; const p = ro > 1.2 || (ks === 'klar' && neste === 0 && ro > 0.5) ? HVILE : KLAR[neste]!; sett(...p); w = ro > 1.2 ? 7 : 15; z = ro > 1.2 ? 0.85 : 0.62; T[3]! += 0.04 * lang; T[1]! += 0.004 * pust;
        if (ks === 'ned' && !bane.paa) { if (traff || o.hitN === undefined) treff(); else { ks = 'gjennom'; kt = 0; bane.start(A).til(0.12, BOM[kv]!, 0.3); kropp.v[3]! -= 0.9; kropp.v[5]! += kv === 0 ? 1.5 : kv === 1 ? -1.5 : 0.3; kropp.v[2]! -= 0.5; } }
        else if ((ks === 'gjennom' || (ks === 'sjangle' && kt < 0.12)) && traff) treff(); // treffet kom sent over nettet
        else if (ks === 'stopp' && kt > 0.05) { ks = 'klar'; ro = 0; for (let i = 0; i < 6; i++) A.v[i] = clamp(-0.36 * vS[i]!, i < 3 ? -2 : -11, i < 3 ? 2 : 11); mykT.x.set(A.x); }
        else if (ks === 'gjennom' && !bane.paa) { ks = 'sjangle'; kt = 0; }
        if (ks === 'gjennom' || ks === 'sjangle') { const e = ks === 'sjangle' ? kt : 0, k = sstep(0.12, 0.75, e), B = BOM[kv]!; for (let i = 0; i < 6; i++) T[i] = mix(B[i]!, HVILE[i]!, k); T[0]! += 0.05 * Math.sin(e * 11) * (1 - k); T[5]! += 0.35 * Math.sin(e * 13) * (1 - k); w = 9; z = 0.45; if (ks === 'sjangle' && kt > 0.8) { ks = 'klar'; neste = 0; ro = 0; }
          const a = e * 15; lM[0] = -0.27 + 0.1 * Math.cos(a); lM[1] = -0.2 + 0.12 * Math.sin(a); lM[2] = -0.62; flat(lQ, -1, -0.1 + 0.3 * Math.cos(a), 0.85, -0.35, -0.25, 0.1, 0.9); lK = 0.05; lw = 20; }
        else if (ks === 'ned' || ks === 'stopp') { if (kv === 2) festM = 1; else { lM[0] = -0.4; lM[1] = -0.42; lM[2] = -0.5; lw = 20; } }
        else if (neste === 2 && ro < 1.2) { festM = 1; lw = 18; }
        else if (ro > 3.4 && o.speed < 0.6) { const e = (ro - 3.4) % 8; if (e < 2.5) { const u = e / 0.5, h = Math.abs(Math.sin(Math.PI * u)), i0 = sstep(0, 0.4, e) * (1 - sstep(2.1, 2.5, e)); T[0] = mix(T[0]!, 0.22, i0); T[1] = mix(T[1]!, -0.3, i0); T[2] = mix(T[2]!, -0.6, i0); T[3] = mix(T[3]!, 0.02 + 0.5 * h, i0); T[4] = mix(T[4]!, 0.98, i0); T[5] = mix(T[5]!, 0.3, i0); w = 17; lM[0] = -0.16; lM[1] = -0.385 - 0.02 * (1 - h) ** 4; lM[2] = -0.8; flat(lQ, -1, 0.55, 0.12, -0.8, 0.1, -1, -0.1); lK = 0.12; } } // klask, klask i håndflata
      } else if (v === 'oese') { sett(0.33, -0.3, -0.68, 0.02 + 0.03 * lang, 0.3, 0.05); w = 13; z = 0.72; oeT += dt; if (oeT < 0.5) { lM[0] = -0.38; lM[1] = -0.4; lM[2] = -0.52; } }
      else if (v === 'rorkult') { const th = gass.en(clamp(o.throttle ?? 0, -1, 1), 16, 0.75, dt), pa = Math.abs(gass.v[0]!); sett(0.29 + 0.012 * lang, -0.33 - 0.012 * Math.min(1, pa * 0.2), -0.72, 0.28 + 0.02 * pust, 0.95 + 0.03 * lang, 0); rist = 0.0009 + 0.0016 * Math.abs(th); w = 10; lM[0] = -0.42; lM[1] = -0.62; }
      else if (v === 'baere') { const vb = Math.sin(t * 7.3) * Math.sin(t * 2.1); sett(0.05 + 0.012 * vb, -0.3 + 0.006 * vb + 0.004 * pust, -0.83, 0.02 * vb, 0, 0.03 * vb + 0.03 * lang); w = 12; z = 0.7; festM = 1; hK = lK = kastT < 0.35 ? 0 : 0.3; albue = 0.2; }
      else if (v === 'ratt') { sett(0, 0, 0, 0, 0, 0); festM = 1; }
      else { const sh = clamp(gv?.shove ?? 0, -1, 1), i = gv?.stage === 'dra' ? gv.pull : 0; sett(0.045 * sh, -0.205 - 0.012 * Math.abs(sh), -0.72, 0.66 + 0.05 * sh, 0.02 * sh, -0.1 * sh + 0.012 * i * Math.sin(t * 31)); w = 9; z = 0.42; }

      /* ---- fjær eller bane. mykT runder av hjørnene når målet hopper */
      if (forste) { mykT.x.set(T); A.x.set(T); } mykT.til(T, 42, 1, dt); if (v === 'klubbe' && ks === 'stopp') { A.x.set(xS); A.v.fill(0); } else if (bane.paa) { const a = bane.t; bane.t += dt; if (v === 'klubbe') for (let k = 1; k <= 5; k++) { bane.les(a + dt * k / 5, xS, vS); spor.copyWithin(6, 0, (SPN - 1) * 6); alder.copyWithin(1, 0, SPN - 1); _q.setFromEuler(_eu.set(xS[3]!, xS[4]!, xS[5]!)); _a.set(0, 0, -0.27).applyQuaternion(_q); _b.set(0, 0, -0.6).applyQuaternion(_q); for (let i = 0; i < 3; i++) { const q = xS[i]!; spor[i] = q + (i === 0 ? _a.x : i === 1 ? _a.y : _a.z); spor[i + 3] = q + (i === 0 ? _b.x : i === 1 ? _b.y : _b.z); } alder[0] = dt * (1 - k / 5); if (alder[1]! > 0.15) spor.copyWithin(6, 0, 6); /* nytt slag henger ikke sammen med det forrige */ } bane.les(bane.t, A.x, A.v); mykT.x.set(A.x); mykT.v.fill(0); } else A.til(mykT.x, w, z, dt);
      F.set(A.x); if (rist > 0) { F[0]! += rist * (Math.sin(t * 53) + 0.6 * Math.sin(t * 38.7)); F[1]! += rist * (Math.sin(t * 47 + 1) + 0.5 * Math.sin(t * 71)); F[3]! += rist * 3.2 * Math.sin(t * 43 + 2); F[5]! += rist * 3 * Math.sin(t * 37); }
      if (v === 'klubbe' && ks === 'stopp') { const k = 1 - kt / 0.055; F[0]! += 0.007 * k * Math.sin(kt * 330); F[1]! += 0.005 * k * Math.cos(kt * 390); F[5]! += 0.05 * k * Math.sin(kt * 350); }
      if (v === 'stang') { const kk = sveivV * (0.6 + 0.6 * f); F[3]! += 0.011 * kk * Math.sin(fase); F[0]! += 0.0028 * kk * Math.cos(fase); F[5]! += 0.02 * kk * Math.cos(fase); }
      if (v !== 'ratt') { F[0]! += ned * 0.05; F[1]! -= ned * (v === 'sloy' ? 0.75 : 0.56); F[2]! += ned * 0.1; F[3]! -= ned * (v === 'baere' ? 0.2 : v === 'sloy' ? -0.7 : v === 'klubbe' ? 0.5 : 0.85); }

      /* ---- kroppen: gange, pust, sjø, skubb */
      gaa = damp(gaa, clamp(o.speed / 2.4, 0, 1.4), 8, dt); ph += dt * (2 + Math.min(o.speed, 5) * 3.6); bx = Math.sin(ph) * 0.016 * gaa; by = (0.5 - Math.abs(Math.cos(ph))) * 0.022 * gaa + pust * 0.0028; const tu = clamp(o.turn ?? 0, -4, 4); KT[0] = -tu * 0.012; KT[4] = tu * -0.018; KT[5] = -0.012 * tu + 0.008 * lang; KT[1] = clamp(-(o.pitch ?? 0) * 0.02, -0.03, 0.03); kropp.til(KT, 9.5, 0.5, dt); const K = kropp.x;
      rig.position.set(K[0]! + bx, K[1]! + by, K[2]!); rig.rotation.set(K[3]!, K[4]!, K[5]! + bx * 0.5, 'YXZ');
      const gr = verk[v]; gr.visible = ned < 0.995 || nr < 3; gr.position.set(F[0]!, F[1]!, F[2]!); gr.quaternion.setFromEuler(_eu.set(F[3]!, F[4]!, F[5]!)); if (nr < 3) for (const k in verk) verk[k as Modus].visible = true; else if (nr === 3) for (const k in verk) verk[k as Modus].visible = k === v; // de to første bildene tegnes alt, så ingenting må kompileres midt i et slag
      H.p.set(0, 0, 0); H.q.identity(); aP.set(0, 0, 0); aQ.identity();

      /* ---- stang: snelle, last i tuppen, bøy, venstre hånd */
      if (v === 'stang') {
        fase += dt * sveivV * 16.5; sveiv.rotation.x = -fase; const vil2 = ln === 'flyr' ? -55 * Math.exp(-lnT * 1.6) : sur > 0.04 ? -78 * sur : sveivV * 27; spV = damp(spV, vil2, ln === 'flyr' ? 5 : 11, dt); spole.rotation.x -= spV * dt; if (sur > 0.4 && Math.random() < dt * 34 * sur) { _a.set(0.01, 0.1, -0.14).applyQuaternion(gr.quaternion).add(gr.position); sprut(_a.x, _a.y, _a.z, (Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.7, 0.25, 0.4, 0.0028 + Math.random() * 0.002); }
        // kraften i tuppen: mot fisken, rett ned når den løftes
        const vink = si * 0.95; _d.set(Math.sin(vink), -0.42, -Math.cos(vink)); if (o.pitch) _d.applyAxisAngle(X, -o.pitch); let P = 0.012; if (ln === 'venter') P = 0.05; else if (ln === 'hjem') P = 0.1 + 0.1 * sveivV; else if (ln === 'flyr') P = 0.03; else if (ln === 'napp') { napp += dt; P = 0.18 + 1.5 * Math.max(0, Math.sin(napp * 21)) ** 3 * (0.6 + 0.4 * Math.sin(napp * 5)); } else if (ln === 'kamp') P = (0.4 + 3.6 * f) * (0.62 + 0.66 * hv) + 1.7 * sur + 0.3 * f * Math.sin(t * 13) + 0.2 * f * Math.sin(t * 21.7); else if (ln === 'inn') P = (0.8 + 2.5 * hv) * (1 + 0.16 * Math.sin(t * 9) * (1 - lf));
        if (ln === 'inn') { svai.til(NULL2, 4.6, 0.1, dt); if (nyLn) { svai.v[0] = -1.6; svai.v[1] = 1.1; } _d.lerp(_e.set(svai.x[0]!, -1, svai.x[1]! * 0.6), sstep(0, 0.25, lf + lnT * 0.8)); } else if (nyLn) svai.x.fill(0); _d.normalize(); if (forste) dir.copy(_d); dir.lerp(_d, 1 - Math.exp(-10 * dt)); kraft = damp(kraft, P, ln === 'napp' ? 40 : 17, dt); _d.copy(dir).normalize().multiplyScalar(kraft); _d.y -= 0.02;
        stiv.set(0, 0, Z0 - LB).applyQuaternion(gr.quaternion).add(gr.position); for (let i = 0; i < 3; i++) T3[i] = (i === 0 ? stiv.x + bx : i === 1 ? stiv.y + by : stiv.z) + (i === 0 ? _d.x : i === 1 ? _d.y : _d.z); if (hvilT === 0) { S.x.set(T3); S.v.fill(0); } hvilT += dt; S.til(T3, 25 + 4 * Math.min(3, kraft), 0.27 + 0.06 * Math.min(3, kraft), dt);
        if (ln === 'venter') { tapp -= dt; if (tapp < 0) { rykkF = rykkF > 0 ? rykkF - 1 : 1 + Math.floor(Math.abs(Math.sin(t * 91)) * 3); tapp = rykkF > 0 ? 0.13 : 1.1 + 2.2 * Math.abs(Math.sin(t * 57)); tupp.v[1]! -= 5 + 5 * Math.abs(Math.sin(t * 33)); tupp.v[0]! += 2.5 * Math.sin(t * 77); } } tupp.til(NULL2, 58, 0.13, dt);
        stq.copy(gr.quaternion).invert(); _a.set(S.x[0]! - stiv.x - bx, S.x[1]! - stiv.y - by, S.x[2]! - stiv.z).applyQuaternion(stq); boey(_a); gr.updateMatrixWorld(true);
        // dupp på krok fra tuppen når snøret er inne
        const inne = ln === null || ln === 'lader'; dupp.visible = inne && ned < 0.99; rodTip.getWorldPosition(_b); rig.worldToLocal(_b); if (inne) { // ekte pendel: tyngde og fast lengde
          const l = 0.15, ox = _b.x + bx, oy = _b.y + by, P = pend.x, W = pend.v; if ((nyLn && f0 !== 'lader') || hvilT <= dt * 1.5) { P[0] = ox; P[1] = oy - l; P[2] = _b.z; W[0] = 0.6; W[1] = 0; W[2] = 0.9; } const st = Math.ceil(dt / 0.009), h = dt / st, dm = Math.exp(-1.5 * h); if (st) for (let i = 0; i < st; i++) { const px = P[0]!, py = P[1]!, pz = P[2]!; W[1]! -= 9.8 * h; let x = px + W[0]! * h * dm, y = py + W[1]! * h * dm, zz = pz + W[2]! * h * dm; const dx = x - ox, dy = Math.min(y - oy, -0.3 * l), dz = zz - _b.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = l / d; x = ox + dx * k; y = oy + dy * k; zz = _b.z + dz * k; W[0] = clamp((x - px) / h, -2.4, 2.4); W[1] = clamp((y - py) / h, -2.4, 2.4); W[2] = clamp((zz - pz) / h, -2.4, 2.4); P[0] = x; P[1] = y; P[2] = zz; }
          _c.set(P[0]! - ox, P[1]! - oy, P[2]! - _b.z).normalize(); dupp.position.copy(_b); dupp.quaternion.setFromUnitVectors(NED, _c); dupp.scale.setScalar(ln === null ? sstep(0, 0.12, lnT) : 1); }
        // venstre hånd: framkork, sveivknott eller begge på korken når det rykker
        const paaKnott = ln === 'kamp' ? (sur < 0.55 || sveivV > 0.1) : ln === 'napp' || ln === 'hjem' || (ln === 'inn' && lf < 0.9) || sveivV > 0.03; T4[0] = paaKnott ? -0.1 : -0.004; T4[1] = paaKnott ? SPOLE[1] : -0.006; T4[2] = paaKnott ? SPOLE[2] : -0.28; T4[3] = paaKnott ? 1 : 0; if (hvilT <= dt * 1.5) { plass.x.set(T4); plass.v.fill(0); } plass.til(T4, 19, 0.95, dt); const kw = clamp(plass.x[3]!, 0, 1), kn = sstep(0.55, 0.97, kw), bu = Math.sin(Math.PI * kw);
        aP.set(plass.x[0]! - 0.035 * bu, plass.x[1]! + 0.012 * bu + Math.sin(fase) * KN * kn, plass.x[2]! + Math.cos(fase) * KN * kn); grep(aQ, -1, 0, 0, -1, -0.72, -0.69, 0); grep(_q, -1, 1, 0.05, 0.12, 0.05, 1, 0.25); aQ.slerp(_q, sstep(0, 1, kw)); _q.setFromAxisAngle(X, 0.16 * kn * Math.sin(fase + 0.6)); aQ.premultiply(_q); lK = festM ? mix(1, 0.93, kn) : lK; pq(gr, aP, aQ); H.p.copy(gr.position); H.q.copy(gr.quaternion);
      } else { dupp.visible = false; }
      if (v === 'klubbe') {
        T2[0] = ks === 'ned' ? clamp(-A.v[3]! * 0.013, -0.42, 0.42) : 0; T2[1] = ks === 'ned' ? clamp(-A.v[4]! * 0.012, -0.3, 0.3) : 0; dirr.til(T2, 60, ks === 'ned' ? 0.6 : 0.075, dt); skvis.en(0, 48, 0.16, dt); for (let i = 1; i < 5; i++) kb[i]!.rotation.set(dirr.x[0]! * W4[i - 1]!, dirr.x[1]! * W4[i - 1]!, 0); const q = clamp(skvis.x[0]!, -0.35, 0.35); kb[4]!.scale.set(1 + q * 0.5, 1 + q * 0.5, 1 - q * 0.6); kb[3]!.scale.set(1 + q * 0.3, 1 + q * 0.3, 1); H.p.copy(gr.position); H.q.copy(gr.quaternion);
        aP.set(0, 0, 0.092); pq(gr, aP, aQ); if (festM) lK = 1;
      } else if (v === 'oese') {
        if (oeT < 0.5) { if (oeT > 0.13 && oeT < 0.27) fyll = 1; else if (fyll > 0.5 && oeT >= 0.27) { fyll = 0; for (let i = 0; i < 20; i++) { const a = i * 2.4; _a.set(0.05 * Math.cos(a), -0.05 + 0.04 * Math.sin(a), -0.3).applyQuaternion(gr.quaternion).add(gr.position); sprut(_a.x, _a.y, _a.z, 1.2 + (i % 5) * 0.36, 0.7 + 0.8 * Math.sin(a) + 0.3, -0.4 - (i % 3) * 0.3, 0.62, 0.008 + (i % 4) * 0.0055); } } } else fyll = 0;
        const k = damp(ob[1]!.scale.x, fyll > 0.5 ? 1 : 1e-3, 40, dt); ob[1]!.scale.set(k, 0.4 + 0.6 * k, k); H.p.copy(gr.position); H.q.copy(gr.quaternion);
      } else if (v === 'rorkult') { const th = gass.x[0]!; tb[1]!.rotation.z = -th * 1.15; H.q.setFromAxisAngle(Z, -th * 0.72 - 0.1); H.p.set(0, 0, -0.05); pq(gr, H.p, H.q); }
      else if (v === 'baere') { for (const a of [H, V]) { const s = a.side, p = a === H ? H.p : aP, q = a === H ? H.q : aQ; p.set(s * 0.17, s < 0 ? -0.035 : 0.005, s < 0 ? 0.03 : -0.02); flat(q, s, -0.45 * s, 0.42, -0.8, 0.45 * s, -0.8, -0.35); pq(gr, p, q); } }
      else if (v === 'ratt') {
        const y = -0.62 * ned, vri = 0.1 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 2.3) + K[5]! * 0.6, W = rb[0]!; gr.position.set(0, 0, 0); gr.quaternion.identity(); W.position.set(0, -0.69 + y, -0.86); W.rotation.set(-0.35, 0, vri); const mg = clamp(o.throttle ?? 0, -1, 1); if (Math.abs(mg - gassF) > 0.004) gassT = 0; gassF = mg; gassT += dt; const th = gass.en(mg, 13, 0.7, dt); rb[2]!.position.y = y; rb[1]!.position.set(LV[0], LV[1] - 0.045 + y, LV[2]); rb[1]!.rotation.x = -th * 0.62; const ps1 = sstep(0, 1, paaSpak.en(o.throttle !== undefined && gassT < 1.3 ? 1 : 0, 9, 1, dt));
        for (const a of [H, V]) { const s = a.side, an = Math.PI / 2 - s * 0.74 + vri, p = a === H ? H.p : aP, q = a === H ? H.q : aQ; _q2.setFromEuler(_eu.set(-0.35, 0, 0)); p.set(Math.cos(an) * 0.33, Math.sin(an) * 0.33, 0).applyQuaternion(_q2).add(W.position); _a.set(-Math.sin(an) * s, Math.cos(an) * s, 0).applyQuaternion(_q2); _b.set(Math.cos(an) * 0.75, Math.sin(an) * 0.75, 0.66).applyQuaternion(_q2); grep(q, s, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z); }
        _a.set(0, 0.16, 0).applyAxisAngle(X, rb[1]!.rotation.x).add(rb[1]!.position); H.p.lerp(_a, ps1); H.p.y += 0.09 * Math.sin(Math.PI * ps1); grep(_q, 1, -0.95, 0.12, 0.2, 0.1, 1, 0.1); H.q.slerp(_q, ps1); hK = mix(1, 0.82, ps1);
      } else if (v === 'sloy' && gv) {
        const g0 = gv, B = verk.sloy, sh = clamp(g0.shove, -1, 1); if (g0.slip !== gSlip) { if (g0.slip > gSlip) { glipp = 0; kropp.v[1]! += 0.34; kropp.v[3]! += 0.9; kropp.v[5]! -= 0.8; } gSlip = g0.slip; } const gl = glipp; glipp += dt; if (gl < 0.17 && glipp >= 0.17) plN = Math.min(3, plN + 1); T2[0] = 0.035 * sh; T2[1] = -0.02 * sh; glir.til(T2, 7, 0.35, dt); paaFjoel.position.set(glir.x[0]!, 0, glir.x[1]!); paaFjoel.rotation.z = g0.stage === 'dra' && gt >= 0 ? 0.014 * g0.pull * Math.sin(t * 44) : 0; tegnStrek(g0, n);
        // kniven
        const dra = g0.stage === 'dra' || utT > 0, pr = g0.press; buk(g0.x, g0.y, 0.001 - 0.016 * pr, _a).add(paaFjoel.position); _b.set(0.8 - 0.1 * pr, 0.56 - 0.1 * pr + 0.12 * sh, 0.2 - 0.3 * sh).normalize(); if (dra) { _a.set(0.36, 0.05, 0.1); _b.set(0.62, 0.7, 0.05).normalize(); } else if (gl < 0.55) { const k = sstep(0, 0.05, gl), h = Math.sin(Math.PI * clamp((gl - 0.04) / 0.5, 0, 1)); _a.x -= 0.13 * k * (1 - sstep(0.12, 0.5, gl)); _a.y += 0.03 * k + 0.13 * h; _a.z -= 0.12 * h; _b.x += 0.9 * h * Math.sin(gl * 26); _b.normalize(); }
        const sag = 0.007 * pr * Math.sin(t * 27); T[0] = _a.x + _b.x * (0.235 + sag); T[1] = _a.y + _b.y * (0.235 + sag); T[2] = _a.z + _b.z * (0.235 + sag); T[3] = _b.x; T[4] = _b.y; T[5] = _b.z; if (hvilT === 0) { kniv.x.set(T); kniv.v.fill(0); } hvilT += dt; kniv.til(T, dra ? 11 : gl < 0.6 ? 34 : 38, 0.8, dt); const kq = fj[1]!; _c.set(kniv.x[3]!, kniv.x[4]!, kniv.x[5]!).normalize(); _d.set(-0.2, 0.7, -0.45 + 0.4 * sh).addScaledVector(_c, -_c.dot(_d)).normalize(); _e.crossVectors(_d, _c); kq.quaternion.setFromRotationMatrix(_m.makeBasis(_e, _d, _c)); kq.position.set(kniv.x[0]!, kniv.x[1]!, kniv.x[2]!); H.p.copy(kq.position); H.q.copy(kq.quaternion).multiply(_q.setFromAxisAngle(Z, -1.95)); pq(B, H.p, H.q);
        // venstre: holder hodet, rister på en vond tommel, eller drar ut pølser
        festM = 1; const u0 = 0.4; buk(u0, snitt(g0, u0), 0.004, sP).add(paaFjoel.position); if (dra) { const p = utT > 0 ? 1 : g0.pull, e = p ** 0.8; _a.set(-0.24, 0.37, -0.09); if (utT > 0) _a.set(-0.2 - 0.12 * Math.sin((UT - utT) * 9), 0.6 - 0.5 * (UT - utT), -0.06); albue = 0.95; aP.copy(sP).lerp(_a, 0.1 + 0.9 * e); aP.x += 0.0055 * Math.sin(t * 44) * (0.3 + p); aP.y += 0.02 + 0.012 * Math.sin(t * 7.3) * p; grep(aQ, -1, -0.15, 0.85, -0.45, -0.6, 0.3, 0.75); lK = 1; } /* hånda glir mellom hode, snitt og kast */
        else { aP.copy(hodeP).add(paaFjoel.position); aP.x += 0.006 * Math.sin(t * 2.1) + 0.03 * g0.x; flat(aQ, -1, 0.7, -0.42, -0.4, -0.28, 0.9, 0.25); lK = 0.52; } T3[0] = aP.x; T3[1] = aP.y; T3[2] = aP.z; if (hvilT <= dt * 1.5) { vg.x.set(T3); vg.v.fill(0); vq.copy(aQ); } vg.til(T3, utT > 0 ? 17 : 21, 0.72, dt); vq.slerp(aQ, 1 - Math.exp(-15 * dt)); aP.set(vg.x[0]!, vg.x[1]!, vg.x[2]!); aQ.copy(vq); pq(B, aP, aQ);
        if (gl > 0.05 && gl < 0.95 && !dra) { festM = 0; lM[0] = -0.17 + 0.05 * Math.sin(gl * 40) * (1 - gl); lM[1] = -0.09; lM[2] = -0.48; flat(lQ, -1, 0.3 + 0.35 * Math.sin(gl * 40), 0.9, -0.1, -0.25, 0.1, 0.95); lK = 0.12; lw = 24; if (gl - dt <= 0.05) { _a.copy(V.p); _a.y += 0.05; stjerner(_a, 5, 0.6); } }
        // pølselenka: tau med faste ledd. Det som ikke er dratt ut, sitter fast i buken
        pg.visible = dra && (g0.pull > 0.02 || utT > 0 || gt < 0); if (dra) { _q.copy(B.quaternion).invert(); _a.copy(V.p).sub(B.position).applyQuaternion(_q); _a.y -= 0.03; const ute = utT > 0 || gt < 0 ? 99 : 1.5 + Math.min(g0.pull * (PN - 4.2), _a.distanceTo(sP) / (PL * 0.9) + 1.6); _b.copy(sP).addScaledVector(pB, -0.016); if (pf[0] === 0 && pf[1] === 0) for (let i = 0; i < PN; i++) { pp[i * 3] = pf[i * 3] = _b.x; pp[i * 3 + 1] = pf[i * 3 + 1] = _b.y; pp[i * 3 + 2] = pf[i * 3 + 2] = _b.z; }
          const dp = Math.exp(-1.6 * dt); for (let i = 0; i < PN * 3; i++) { const a = pp[i]!, vv = clamp((a - pf[i]!) * dp, -0.09, 0.09); pf[i] = a; pp[i] = a + vv - (i % 3 === 1 ? 7.5 * dt * dt : 0); } for (let r = 0; r < 9; r++) { for (let i = 1; i < PN; i++) { const q = i * 3, d = (pp[q]! - sP.x) * pB.x + (pp[q + 1]! - sP.y) * pB.y + (pp[q + 2]! - sP.z) * pB.z - 0.016; if (d < 0 && i <= ute) { pp[q + 1]! -= d * pB.y; pp[q + 2]! -= d * pB.z; } } /* lenka henger utenpå buken */ pp[0] = _a.x; pp[1] = _a.y; pp[2] = _a.z; for (let i = 0; i < PN; i++) if (i > ute) { pp[i * 3] = _b.x; pp[i * 3 + 1] = _b.y; pp[i * 3 + 2] = _b.z; } for (let i = 1; i < PN; i++) { const p = i * 3 - 3, q = i * 3, dx = pp[q]! - pp[p]!, dy = pp[q + 1]! - pp[p + 1]!, dz = pp[q + 2]! - pp[p + 2]!, d = Math.hypot(dx, dy, dz) || 1e-6, k = i > ute + 1 ? 0 : (d - PL * 0.9) / d * 0.5; if (d < PL * 0.9 && i > ute) continue; pp[p]! += dx * k; pp[p + 1]! += dy * k; pp[p + 2]! += dz * k; pp[q]! -= dx * k; pp[q + 1]! -= dy * k; pp[q + 2]! -= dz * k; } }
          pp[0] = _a.x; pp[1] = _a.y; pp[2] = _a.z; for (let i = 0; i < PN; i++) { const q = i * 3, m = i < PN - 1 ? q : q - 3; _c.set(pp[m + 3]! - pp[m]!, pp[m + 4]! - pp[m + 1]!, pp[m + 5]! - pp[m + 2]!); const d = _c.length(), b = pb[i]!; if (d > 1e-5) b.quaternion.setFromUnitVectors(_d.set(0, 0, -1), _c.divideScalar(d)); b.position.set(pp[q]!, pp[q + 1]!, pp[q + 2]!); ps[i] = damp(ps[i]!, i <= ute ? 1 : 0.12, 16, dt); const s = ps[i]! / Math.sqrt(clamp(d / PL, 0.7, 2.6)); b.scale.set(s, s, ps[i]!); } }
      }

      /* ---- venstre hånd: fri fjær og feste blandes, begge med kjent fart */
      fest.en(festM, festM ? 15 : 24, 1, dt); const fa = clamp(fest.x[0]!, 0, 1); T3[0] = lM[0]!; T3[1] = lM[1]! - ned * 0.45; T3[2] = lM[2]!; if (forste) { lF.x.set(T3); lq1.copy(lQ); lq2.copy(lQ); }
      if (fa > 0.985) { lF.v[0] = clamp((aP.x - lF.x[0]!) / dt, -3, 3); lF.v[1] = clamp((aP.y - lF.x[1]!) / dt, -3, 3); lF.v[2] = clamp((aP.z - lF.x[2]!) / dt, -3, 3); lF.x[0] = aP.x; lF.x[1] = aP.y; lF.x[2] = aP.z; lq1.copy(aQ); lq2.copy(aQ); V.p.copy(aP); V.q.copy(aQ); }
      else { lF.til(T3, lw, 0.75, dt); lq1.slerp(lQ, 1 - Math.exp(-lw * 1.4 * dt)); lq2.slerp(lq1, 1 - Math.exp(-lw * 1.8 * dt)); V.p.set(lF.x[0]!, lF.x[1]!, lF.x[2]!).lerp(aP, sstep(0, 1, fa)); V.q.copy(lq2).slerp(aQ, sstep(0, 1, fa)); }
      H.legg(hK, dt, 0, 0, 0, v === 'baere' ? 0.25 : ln === 'lader' && v === 'stang' ? 0.5 * c : 0); V.legg(lK, dt, 0, 0, 0, albue); for (let i = 0; i < 3; i++) { const s = Math.max(1e-4, plS[i]!.en(plN > i ? 1 : 0, 19, 0.4, dt)); V.pl[i]!.scale.setScalar(s); }

      /* ---- effekter */
      let ny = false; for (let i = 0; i < SPN; i++) { alder[i]! += dt; const u = clamp(1 - alder[i]! / 0.105, 0, 1), a = u ** 1.4; if (u > 0) ny = true; for (let k = 0; k < 6; k++) sp[i * 6 + k] = spor[i * 6 + k]!; for (let k = 0; k < 2; k++) { const q = i * 8 + k * 4; sc[q] = 1; sc[q + 1] = 0.96; sc[q + 2] = 0.84; sc[q + 3] = a * (k ? 0.85 : 0.12); } } fart.visible = (ny && v === 'klubbe') || nr < 3; if (ny) { sg.getAttribute('position').needsUpdate = true; sg.getAttribute('color').needsUpdate = true; }
      ny = false; for (let i = 0; i < DRN; i++) { const q = i * 8, u = drA[q + 6]!; if (u > 0) { ny = true; drA[q + 6]! -= dt; drA[q + 4]! -= 4.2 * dt; for (let k = 0; k < 3; k++) drA[q + k]! += drA[q + 3 + k]! * dt; } const s = u > 0 ? drA[q + 7]! * sstep(0, 0.22, u) : 0; _a.set(drA[q + 3]!, drA[q + 4]!, drA[q + 5]!); const fv = _a.length() + 1e-6; _m.compose(_b.set(drA[q]!, drA[q + 1]!, drA[q + 2]!), _q.setFromUnitVectors(Y, _a.divideScalar(fv)), _c.set(s * 0.85, s * (1 + Math.min(1.8, fv * 0.6)), s * 0.85)); dr.setMatrixAt(i, _m); } dr.visible = ny || nr < 3; if (ny) dr.instanceMatrix.needsUpdate = true;
      ny = false; const br = Math.exp(-7 * dt); for (let i = 0; i < SJN; i++) { const q = i * 8, u = sjA[q + 6]!; if (u > 0) { ny = true; sjA[q + 6]! -= dt; for (let k = 0; k < 3; k++) { sjA[q + k]! += sjA[q + 3 + k]! * dt; sjA[q + 3 + k]! *= br; } } const s = u > 0 ? sjA[q + 7]! * sstep(0, 0.2, u) * (1 + 0.5 * sstep(0.34, 0.42, u)) : 0; _m.makeRotationFromEuler(_eu.set(0.2, 0, i + u * 9)).scale(_a.setScalar(s)).setPosition(sjA[q]!, sjA[q + 1]!, sjA[q + 2]!); sj.setMatrixAt(i, _m); } sj.visible = ny || nr < 3; if (ny) sj.instanceMatrix.needsUpdate = true;
      forste = false;
    },
  };
  model.setLook(0); return model;
}
const UT = 0.62, W4 = [0.1, 0.22, 0.34, 0.34], ET = [1], NULL = [0], NULL2 = [0, 0], T2 = [0, 0], T4 = [0, 0, 0, 0], KT = [0, 0, 0, 0, 0, 0];

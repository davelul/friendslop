// Fiskeren og Draugen. Samme rigg, så Draugen virkelig ligner helt til den ikke gjør det lenger.
import * as THREE from 'three';
import { PLAYER_COLORS, type HatId } from '../../sim/content';
import type { Tool } from '../../sim/types';
import type { DraugModel, PlayerModel, PlayerPose } from '../api';
import {
  Build, Eyes, Puffs, bake, box, cap, canvasTex, clamp, cone, cyl, damp, grid, latheS, lump, mat, matClone, meshes, mix, once, put, reach, sph, sstep, tor, tube, warp, TAU, type Baked, type Col, type V3,
} from './kit';
import { makeHat } from './hats';

const HIP = 0.4, TOR = 0.36, NECK = 0.58; // m over dekk, og nakken over TOR
const SKIN = ['#f2b48c', '#eda07c', '#ffc9a3', '#d99468'] as const;

/* ------------------------------------------------------------ redskap (deles med førsteperson) */
/** Stang med grepet i origo, peker mot -z, 1.6 m til tuppen. */
export const rodModel = () => bake('rod3', (b) => {
  b.add(cyl(0.024, 0.027, 0.3, 12), 'matte', '#c99a62', { p: [0, 0, 0.08], r: [Math.PI / 2, 0, 0] }, { paint: (x, y, z, c) => { if (Math.sin(x * 300 + z * 170) * Math.sin(y * 260 + z * 90) > 0.6) c.set('#8c6236'); } });
  b.add(sph(0.032, 12, 8), 'rubber', '#2a2a30', { p: [0, 0, 0.24] });
  b.add(cyl(0.005, 0.017, 1.55, 8), 'gloss', '#d8402c', { p: [0, 0, -0.84], r: [-Math.PI / 2, 0, 0] }, { paint: (_x, _y, z, c) => { if (z < -1.3) c.set('#fff3d8'); else if (Math.sin(z * 34) > 0.86) c.set('#fff3d8'); } });
  for (const [z, r] of [[-0.45, 0.022], [-0.85, 0.017], [-1.2, 0.013], [-1.5, 0.011], [-1.6, 0.01]] as const) b.add(tor(r, 0.0035, 12, 5), 'metal', '#dfe5e8', { p: [0, -r - 0.004, z] });
  b.add(cyl(0.05, 0.05, 0.055, 16), 'metal', '#5b6b78', { p: [0, -0.075, -0.1], r: [0, 0, Math.PI / 2] });
  b.add(cyl(0.04, 0.04, 0.062, 14), 'matte', '#e8e2c8', { p: [0, -0.075, -0.1], r: [0, 0, Math.PI / 2] });
  b.add(cap(0.007, 0.07, 6), 'metal', '#dfe5e8', { p: [0.05, -0.09, -0.1] }); b.add(sph(0.018, 10, 8), 'gloss', '#d8402c', { p: [0.066, -0.125, -0.1] });
});
/** Øsekar: avskåret plastkanne. Grepet i origo, åpningen mot -z. */
export const bailerModel = () => bake('bailer', (b) => {
  b.add(warp(cyl(0.115, 0.095, 0.24, 22, true), (v) => { v.x *= 1.12; v.z *= 0.92; if (v.y > 0) v.y += v.z * -0.45; }, false), 'thin', '#2f7fd0', { p: [0, -0.03, -0.2], r: [-1.15, 0, 0] });
  b.add(cyl(0.105, 0.105, 0.012, 22), 'gloss', '#2468ad', { p: [0, -0.08, -0.09], r: [-1.15, 0, 0], s: [1.05, 1, 0.9] });
  b.add(tube([[0, 0.055, -0.24], [0, 0.085, -0.14], [0, 0.05, -0.02], [0, 0.0, 0.03], [0, -0.05, -0.05]], 0.017, 20, 8), 'gloss', '#2468ad');
  b.add(box(0.14, 0.1, 0.004, 0.002), 'matte', '#fff6da', { p: [0, 0.062, -0.215], r: [0.42 - Math.PI / 2, 0, 0], s: [1, 0.8, 1] });
});
/** Klubbe med for mange spiker og en altfor stolt eier. Grepet i origo, hodet mot -z. */
export const clubModel = () => bake('club', (b) => {
  b.add(lump(latheS([[0, 0.17], [0.026, 0.165], [0.03, 0.13], [0.023, 0.06], [0.027, -0.1], [0.05, -0.28], [0.076, -0.43], [0.08, -0.52], [0.055, -0.585], [0, -0.6]], 20, 30), 0.007, 11), 'wood', '#c98d4e', { r: [Math.PI / 2, 0, 0] }, { uvScale: 0.35, paint: (_x, _y, z, c) => { if (z < -0.5) c.multiplyScalar(0.72); } });
  for (let i = 0; i < 5; i++) b.add(tor(0.028, 0.0075, 16, 6), 'matte', i % 2 ? '#3a3b42' : '#4a4b54', { p: [0, 0, 0.08 - i * 0.026] });
  b.add(tor(0.063, 0.011, 20, 8), 'metal', '#8d9aa2', { p: [0, 0, -0.35] }); b.add(tor(0.08, 0.011, 20, 8), 'metal', '#8d9aa2', { p: [0, 0, -0.5] });
  for (const [a, z] of [[0.4, -0.42], [2.2, -0.44], [3.9, -0.41], [5.2, -0.45]] as const) { b.add(cyl(0.006, 0.006, 0.05, 6), 'metal', '#b9c2c7', { p: [Math.cos(a) * 0.092, Math.sin(a) * 0.092, z], r: [0, 0, a - Math.PI / 2] }); b.add(cyl(0.015, 0.015, 0.006, 8), 'metal', '#dfe5e8', { p: [Math.cos(a) * 0.117, Math.sin(a) * 0.117, z], r: [0, 0, a - Math.PI / 2] }); }
});

/* ------------------------------------------------------------ kroppsdeler */
const COAT: [number, number][] = [[0.2, 0.02], [0.3, -0.03], [0.325, 0.0], [0.328, 0.1], [0.322, 0.24], [0.292, 0.4], [0.235, 0.53], [0.19, 0.6], [0.15, 0.62]];
/** Hvor langt ut frakken går rett foran, ved høyden y over TOR. */
const coatFront = (y: number) => {
  let r = 0.3; for (let i = 2; i < COAT.length - 1; i++) { const a = COAT[i]!, b = COAT[i + 1]!; if (y >= a[1] && y <= b[1]) r = mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); }
  return -r * (1.1 + 0.12 * Math.max(0, 1 - Math.abs(y - 0.17) / 0.22));
};
const P = {
  coat: (): Baked => once('pl:coat', () => {
    const b = new Build(), W = '#ffffff';
    b.add(warp(latheS(COAT, 30, 26), (v) => { if (v.z < 0) v.z *= 1.1 + 0.12 * Math.max(0, 1 - Math.abs(v.y - 0.17) / 0.22); else v.z *= 0.93; const a = Math.atan2(v.x, v.z); if (v.y < 0.1) { const k = (0.1 - v.y) * 0.14 * Math.sin(a * 7); v.x += Math.sin(a) * k; v.z += Math.cos(a) * k; } }, true), 'oil', W, {}, { paint: (_x, y, _z, c) => { if (y < 0.03) c.multiplyScalar(0.8); } });
    b.add(warp(tor(0.185, 0.043, 30, 10), (v) => { v.z += v.y * 0; }, false), 'oil', W, { p: [0, 0.6, 0.005], r: [Math.PI / 2 - 0.08, 0, 0], s: [1.04, 1, 1] }, { ao: 0.35 });
    // Hetta henger bak som en trist fallskjerm.
    b.add(warp(sph(0.17, 18, 12), (v) => { v.y *= 0.75; v.z *= 0.6; if (v.y < 0) v.z += -v.y * 0.35; }, true), 'oil', W, { p: [0, 0.545, 0.2], r: [0.25, 0, 0] });
    b.add(warp(sph(0.27, 20, 12), (v) => { v.y *= 0.4; }, true), 'oil', '#30363f', { p: [0, 0.07, 0] });
    { const rows: V3[][] = []; for (let j = 0; j <= 14; j++) { const y = 0.005 + j / 14 * 0.565, z = coatFront(y); rows.push([[-0.034, y, z + 0.012], [-0.03, y, z - 0.012], [0.055, y, z - 0.013], [0.062, y, z + 0.012]]); } b.add(grid(rows), 'oil', W, {}, { ao: 0.4 }); }
    return b.geos();
  }),
  trim: (): Baked => once('pl:trim', () => {
    const b = new Build();
    for (const y of [0.09, 0.21, 0.33, 0.45]) b.add(cyl(0.021, 0.021, 0.02, 14), 'gloss', '#3c2f24', { p: [0.012, y, coatFront(y) - 0.018], r: [Math.PI / 2 - (y > 0.3 ? 0.3 : 0), 0, 0] });
    // Refleksbånd
    b.add(warp(tor(0.327, 0.012, 40, 6), (v) => { v.z *= 1; }, false), 'metal', '#eef3f2', { p: [0, 0.03, -0.012], r: [Math.PI / 2, 0, 0], s: [1, 1.1, 1.7] });
    for (const s of [-1, 1]) b.add(box(0.14, 0.035, 0.02, 0.008), 'gloss', '#e9e4d4', { p: [s * 0.19, 0.16, -0.305], r: [0.03, s * -0.58, 0] });
    b.add(box(0.05, 0.09, 0.012, 0.004), 'metal', '#dfe5e8', { p: [0.21, 0.13, -0.302], r: [0.3, -0.62, 0.3] }); // kniven han aldri finner
    return b.geos();
  }),
  leg: (): Baked => once('pl:leg', () => {
    const b = new Build(), B = '#38533f', D = '#e8dcb4';
    b.add(lump(cyl(0.115, 0.112, 0.2, 18), 0.008, 12), 'oil', '#2c3f55', { p: [0, -0.06, 0] });
    b.add(latheS([[0.098, 0.015], [0.128, 0.012], [0.124, -0.02], [0.116, -0.12], [0.12, -0.2], [0.1, -0.24]], 20, 12), 'rubber', B, { p: [0, -0.13, 0] });
    b.add(tor(0.121, 0.013, 22, 8), 'rubber', D, { p: [0, -0.125, 0], r: [Math.PI / 2, 0, 0] });
    b.add(warp(sph(0.125, 20, 14), (v) => { v.z *= 1.62; v.y *= v.y < 0 ? 0.55 : 0.98; if (v.z < -0.05) { v.x *= 1.14; v.y *= 0.94; } if (v.y > 0 && v.z < -0.02) v.y *= 1 - Math.min(0.4, (-v.z - 0.02) * 1.2); }, true), 'rubber', B, { p: [0, -0.32, -0.065] });
    b.add(warp(cyl(0.128, 0.132, 0.042, 26), (v) => { v.z *= 1.6; if (v.z < -0.05) v.x *= 1.12; }, true), 'rubber', D, { p: [0, -0.378, -0.065] });
    b.add(box(0.1, 0.02, 0.05, 0.006), 'rubber', D, { p: [0, -0.375, 0.115] });
    return b.geos();
  }),
  upper: (): Baked => once('pl:upper', () => { const b = new Build(); b.add(lump(cap(0.088, 0.17, 16), 0.008, 13), 'oil', '#ffffff', { p: [0, -0.09, 0] }); return b.geos(); }),
  fore: (): Baked => once('pl:fore', () => { const b = new Build(); b.add(latheS([[0, 0.085], [0.06, 0.07], [0.084, 0.02], [0.086, -0.08], [0.1, -0.165], [0.103, -0.18], [0.09, -0.182], [0.07, -0.15]], 18, 20), 'oil', '#ffffff'); b.add(sph(0.083, 14, 10), 'knit', '#5d5a66', { p: [0, -0.115, 0], s: [1, 0.55, 1] }); return b.geos(); }),
  mitt: (): Baked => once('pl:mitt', () => {
    const b = new Build();
    b.add(warp(sph(0.075, 18, 14), (v) => { v.z *= 1.18; v.y *= 0.88; }, true), 'selbu', '#ffffff', { p: [0, 0, 0] }, { uvOff: 0.5 });
    b.add(cap(0.028, 0.045, 10), 'selbu', '#ffffff', { p: [-0.062, 0.03, -0.012], r: [-0.7, 0, 0.55] });
    return b.geos();
  }),
  head: (i: number): Baked => once('pl:head' + i, () => {
    const b = new Build(), W = '#ffffff', red = new THREE.Color('#ff7d62'), nose = new THREE.Color('#f8604c'), stub = new THREE.Color('#5d5550');
    b.add(lump(warp(sph(0.25, 34, 26), (v) => { const u = v.y / 0.25; v.y *= 1.17; const w = u < 0 ? 1.1 + 0.05 * Math.sin(-u * 3) : 1 - u * u * 0.05; v.x *= w; v.z *= w * 0.95; }, true), 0.009, 7, i), 'skin', W, { p: [0, 0.265, 0.012] }, {
      paint: (x, y, z, c) => { for (const s of [-1, 1]) { const d = Math.hypot(x - s * 0.17, (y - 0.235) * 1.1, z + 0.17); c.lerp(red, 0.72 * (1 - sstep(0.02, 0.12, d))); } if (y < 0.08) c.multiplyScalar(0.94); if (i === 3) { const q = (1 - sstep(0.1, 0.235, y + Math.abs(x) * -0.25)) * (1 - sstep(-0.12, 0.02, z)); c.lerp(stub, q * 0.55); } },
    });
    b.add(lump(sph(0.066, 18, 14), 0.012, 20, i), 'skin', W, { p: [0, 0.292, -0.262], s: [[1.15, 0.95, 1.2], [1.4, 1.05, 1], [0.85, 0.8, 1.7], [1.2, 1.35, 1.15]][i] as V3 }, { paint: (_x, _y, z, c) => { c.lerp(nose, sstep(-0.22, -0.32, z) * 0.85); } });
    for (const s of [-1, 1]) b.add(warp(sph(0.062, 14, 12), (v) => { v.x *= 0.5; v.y *= 1.2; }, true), 'skin', W, { p: [s * (0.262), 0.285, 0.03], r: [0, s * 0.5, s * -0.2], s: i === 2 ? 1.45 : 1 }, { paint: (_x, _y, _z, c) => { c.lerp(red, 0.4); } });
    return b.geos();
  }),
  // Ansiktspryd per farge: hvalrossbart, skipperskjegg, fregner og ei tann, monobryn.
  face: (i: number): Baked => once('pl:face' + i, () => {
    const b = new Build(), H = ['#f3ead8', '#c8581f', '#7a3f1c', '#2a211d'][i]!;
    const brow = (s: number, y: number, tilt: number, w = 0.115, th = 0.021) => b.add(lump(cap(th, w - th, 10), 0.007, 30, s), 'matte', H, { p: [s * 0.108, y - 0.018, -0.216], r: [0, s * -0.3, Math.PI / 2 + s * tilt] });
    if (i === 0) {
      for (const s of [-1, 1]) b.add(lump(warp(sph(0.07, 16, 12), (v) => { v.x *= 1.65; v.y *= 0.72; v.y -= Math.max(0, v.x * s) * 0.55; }, true), 0.012, 24, s), 'matte', H, { p: [s * 0.078, 0.218, -0.262], r: [0, s * -0.35, 0] });
      brow(-1, 0.532, -0.18); brow(1, 0.532, -0.18);
    } else if (i === 1) {
      b.add(lump(warp(tor(0.215, 0.066, 30, 12, Math.PI * 1.16), (v) => { v.y *= 0.82; v.z *= 1; }, true), 0.02, 17), 'matte', H, { p: [0, 0.225, -0.015], r: [0.95, 0, Math.PI * 0.92 + 0.0], s: [1.08, 1, 1.1] });
      b.add(lump(warp(sph(0.13, 18, 14), (v) => { v.y *= 0.95; v.z *= 0.62; v.x *= 1.2 + v.y * 1.5; }, true), 0.02, 18), 'matte', H, { p: [0, -0.015, -0.215], r: [0.25, 0, 0] });
      brow(-1, 0.528, 0.3, 0.13, 0.026); brow(1, 0.528, 0.3, 0.13, 0.026);
    } else if (i === 2) {
      for (const s of [-1, 1]) {
        for (const [x, y] of [[0.13, 0.25], [0.17, 0.265], [0.155, 0.225], [0.195, 0.235]] as const) b.add(sph(0.009, 8, 6), 'skin', '#b8683e', { p: [s * x, y, -Math.sqrt(Math.max(0, 0.076 - x * x)) * 0.985 + 0.004], s: [1, 1, 0.6] });
        // Fletter
        b.add(tube([[s * 0.25, 0.3, 0.06], [s * 0.31, 0.2, 0.03], [s * 0.32, 0.08, -0.02], [s * 0.31, -0.02, -0.05]], 0.036, 16, 10), 'knit', H, {}, { uvScale: 0.13 });
        b.add(tor(0.034, 0.013, 14, 8), 'gloss', '#ef5a3c', { p: [s * 0.31, -0.02, -0.05], r: [Math.PI / 2 - 0.4, 0, 0] }); b.add(lump(cone(0.042, 0.08, 10), 0.01, 30), 'matte', H, { p: [s * 0.308, -0.065, -0.06], r: [0.3, 0, 0] });
      }
      brow(-1, 0.535, -0.05, 0.09, 0.013); brow(1, 0.535, -0.05, 0.09, 0.013);
    } else {
      b.add(lump(cap(0.028, 0.27, 12), 0.012, 26), 'matte', H, { p: [0, 0.507, -0.226], r: [0, 0, Math.PI / 2 + 0.05] });
      b.add(cap(0.012, 0.1, 8), 'matte', '#fff7e6', { p: [0.1, 0.16, -0.3], r: [Math.PI / 2 - 0.2, 0, 0.5] }, { paint: (_x, _y, z, c) => { if (z < -0.345) c.set('#ff7a2a'); } }); // snadda
    }
    return b.geos();
  }),
  mouthIn: (): Baked => once('pl:mouth', () => {
    const b = new Build();
    b.add(sph(1, 22, 14), 'gloss', '#3a0d14', { s: [0.1, 0.052, 0.03] }, { ao: 0 });
    b.add(sph(1, 16, 10), 'gloss', '#ef6a78', { p: [0.008, -0.026, -0.012], s: [0.06, 0.026, 0.028] });
    for (const [x, w, h, r] of [[-0.024, 0.036, 0.034, 0.08], [0.02, 0.032, 0.044, -0.06]] as const) b.add(box(w, h, 0.014, 0.005), 'gloss', '#fff3cf', { p: [x, 0.03, -0.026], r: [0, 0, r] });
    return b.geos();
  }),
  lip: (): Baked => once('pl:lip', () => { const b = new Build(); b.add(tor(1, 0.13, 28, 8), 'skin', '#ffffff', { s: [0.105, 0.057, 0.09] }, { paint: (_x, _y, _z, c) => { c.multiply(once('lipc', () => new THREE.Color('#e88a7c'))); } }); return b.geos(); }),
  bump: (): Baked => once('pl:bump', () => { const b = new Build(); b.add(sph(0.05, 14, 12), 'skin', '#ff5f58', { p: [0.13, 0.5, -0.06], s: [1, 1.25, 1] }); b.add(box(0.11, 0.035, 0.012, 0.005), 'matte', '#f5d9b0', { p: [-0.19, 0.17, -0.19], r: [0, 0.85, 0.5] }); return b.geos(); }),
};

const coatMat = (c: Col) => once('coat:' + c, () => matClone('oil', { color: c }));
const skinMat = (i: number) => once('skin:' + i, () => matClone('skin', { color: SKIN[i] }));
export const resolveColor = (c: number): { col: string; i: number } => c >= 0 && c < PLAYER_COLORS.length ? { col: PLAYER_COLORS[c | 0]!, i: c | 0 } : { col: '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6), i: c % 4 };

/* ------------------------------------------------------------ navneskilt */
class NameTag {
  readonly sprite: THREE.Sprite; private m: THREE.SpriteMaterial; private name = '';
  constructor() {
    this.m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }); this.sprite = new THREE.Sprite(this.m); this.sprite.renderOrder = 12;
    const wp = new THREE.Vector3();
    this.sprite.onBeforeRender = (_r, _s, cam) => {
      const s = this.sprite; wp.setFromMatrixPosition(s.matrixWorld); const d = wp.distanceTo(_cam.setFromMatrixPosition(cam.matrixWorld)), k = clamp(d / 5.5, 0.62, 3.5) * 0.2, e = s.matrixWorld.elements;
      e[0] = k * 5; e[5] = k; e[1] = e[2] = e[3] = e[4] = e[6] = e[7] = e[8] = e[9] = 0; e[10] = 1;
      this.m.opacity = clamp((d - 0.7) / 0.5, 0, 1);
    };
  }
  set(name: string, tint: Col = '#ffffff') {
    const key = name + tint; if (key === this.name) return; this.name = key; this.m.map?.dispose();
    this.m.map = canvasTex(640, 128, (g) => {
      let f = 78; const font = () => `900 ${f}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; g.font = font(); const w = g.measureText(name).width; if (w > 600) { f *= 600 / w; g.font = font(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = 'rgba(18,24,34,.92)'; g.strokeText(name, 320, 66); g.fillStyle = new THREE.Color(tint).lerp(new THREE.Color('#fff'), 0.55).getStyle(); g.fillText(name, 320, 66);
    }); this.m.needsUpdate = true;
  }
}
const _cam = new THREE.Vector3(), _tR = new THREE.Vector3(), _tL = new THREE.Vector3(), _drip = new THREE.Vector3();

/* ------------------------------------------------------------ poser: høyre hånd, venstre hånd, redskapsvinkel */
interface Pose { r: V3; l: V3; e: V3; lOn?: boolean }
const POSE = {
  stang: { r: [0.17, 0.3, -0.4], l: [0.03, 0.4, -0.5], e: [0.78, 0.1, 0] },
  oese: { r: [0.3, 0.24, -0.33], l: [-0.4, 0.2, -0.1], e: [-0.1, 0.25, 0.1] },
  klubbe: { r: [0.36, 0.38, -0.24], l: [-0.37, 0.16, -0.14], e: [1.75, -0.35, 0] },
  baere: { r: [0.19, 0.32, -0.45], l: [-0.19, 0.32, -0.45], e: [0, 0, 0] },
  ror: { r: [0.21, 0.5, -0.42], l: [-0.21, 0.5, -0.42], e: [0, 0, 0] },
} satisfies Record<string, Pose>;

class Rig implements PlayerModel {
  readonly group = new THREE.Group(); readonly hand = new THREE.Object3D(); readonly rodTip = new THREE.Object3D();
  protected root = new THREE.Group(); protected torso = new THREE.Group(); protected head = new THREE.Group(); protected eyes: Eyes; protected tag = new NameTag();
  protected coat: THREE.Object3D; protected headMesh?: THREE.Object3D; private face?: THREE.Object3D; private hat?: THREE.Object3D; protected mouth = new THREE.Group(); private lip: THREE.Object3D;
  protected legs: THREE.Group[] = []; protected up: THREE.Group[] = []; protected fo: THREE.Group[] = []; protected mitts: THREE.Group[] = [];
  private tools: Record<Tool, THREE.Object3D>; protected toolG = new THREE.Group(); private bump: THREE.Object3D; private drips = new Puffs(14, '#bfe6f2', 1);
  private ph = Math.random() * 6; private fall = 0; private fallV = 0; private side = 1; private swing = -1; private swT = 9; private wet = 0; private look = ''; protected mouthOpen = 0.35; private stagger = 0; private lastYaw = 0; private turn = 0; private isDown = false;
  protected pr = new THREE.Vector3(0.2, 0.3, -0.3); protected pl = new THREE.Vector3(-0.3, 0.2, -0.1); private pe = new THREE.Vector3();
  protected reveal = 0; protected color: string = PLAYER_COLORS[0]; protected ci = 0; protected name = '';

  constructor(protected draug: boolean) {
    this.group.add(this.root); this.root.add(this.torso); this.torso.position.y = TOR; this.torso.add(this.head); this.head.position.y = NECK;
    this.coat = meshes(P.coat(), true, { oil: coatMat(PLAYER_COLORS[0]) }); this.torso.add(this.coat, meshes(P.trim()));
    for (const s of [-1, 1]) {
      const l = meshes(P.leg()); l.position.set(s * 0.135, HIP, 0); this.root.add(l); this.legs.push(l);
      const u = meshes(P.upper(), true, { oil: coatMat(PLAYER_COLORS[0]) }), f = meshes(P.fore(), true, { oil: coatMat(PLAYER_COLORS[0]) }), m = meshes(P.mitt());
      if (s > 0) m.scale.x = -1; this.torso.add(u, f, m); this.up.push(u); this.fo.push(f); this.mitts.push(m);
    }
    this.eyes = new Eyes([{ r: 0.108, p: [-0.108, 0.412, -0.16], yaw: 0.12, lid: draug ? undefined : '#e79d78', lidRest: 0.05 }, { r: 0.099, p: [0.108, 0.405, -0.16], yaw: -0.12, lid: draug ? undefined : '#e79d78', lidRest: 0.1 }]);
    this.head.add(this.eyes.group);
    this.lip = meshes(P.lip(), false, { skin: skinMat(0) }); this.mouth.add(meshes(P.mouthIn(), false), this.lip); this.mouth.position.set(0, 0.165, -0.247); this.mouth.rotation.x = 0.12; this.head.add(this.mouth);
    this.bump = meshes(P.bump()); this.bump.visible = false; this.head.add(this.bump);
    this.tools = { stang: rodModel(), oese: bailerModel(), klubbe: clubModel() }; this.toolG.rotation.order = 'YXZ'; this.torso.add(this.toolG);
    for (const k of ['stang', 'oese', 'klubbe'] as Tool[]) { this.toolG.add(this.tools[k]); this.tools[k].visible = k === 'stang'; }
    this.rodTip.position.set(0, 0, -1.6); this.toolG.add(this.rodTip);
    this.hand.position.set(0, 0.36, -0.46); this.torso.add(this.hand);
    this.tag.sprite.position.y = 1.86; this.group.add(this.tag.sprite, this.drips.mesh);
    this.setLook(0, 'ingen', '');
  }
  protected mats(i: number, col: string): { oil: THREE.Material; skin: THREE.Material } { return { oil: coatMat(col), skin: skinMat(i) }; }
  setLook(color: number, hat: HatId, name: string) {
    const key = `${color}|${hat}|${name}`; if (key === this.look) return; this.look = key;
    const { col, i } = resolveColor(color); this.color = col; this.ci = i; this.name = name; const m = this.mats(i, col);
    for (const o of [this.coat, ...this.up, ...this.fo]) o.traverse((x) => { if (x instanceof THREE.Mesh && x.name === 'oil') x.material = m.oil; });
    if (this.headMesh) this.head.remove(this.headMesh); if (this.face) this.head.remove(this.face); if (this.hat) this.head.remove(this.hat);
    this.headMesh = meshes(P.head(i), true, { skin: m.skin }); this.face = meshes(P.face(i)); this.hat = makeHat(hat, col === PLAYER_COLORS[0] ? '#e8a91a' : col); this.hat.position.set(0, 0.545, 0.01);
    if (hat === 'ingen') this.hat.position.y = 0.555; if (hat === 'sydvest' || hat === 'krone' || hat === 'trakt' || hat === 'bøtte') { this.hat.position.set(0, 0.52, 0.045); this.hat.rotation.x = 0.16; }
    this.lip.traverse((x) => { if (x instanceof THREE.Mesh) x.material = m.skin; });
    this.mouth.position.y = i === 0 ? 0.13 : 0.165;
    this.head.add(this.headMesh, this.face, this.hat); this.tag.set(name || ' ', col); this.tag.sprite.visible = name !== '';
    this.tag.sprite.position.y = { ingen: 1.76, sydvest: 1.78, bøtte: 1.9, måke: 2.08, badeand: 2.12, krone: 1.86, trakt: 2.0 }[hat];
  }
  update(p: PlayerPose, dt: number, t: number) {
    dt = Math.min(dt, 0.1); const dr = this.draug, rv = this.reveal, uti = p.mode === 'uti', dead = !!p.dead, down = p.down > 0 || dead, sp = down ? 0 : p.speed, wk = clamp(sp / 2, 0, 1.3);
    this.ph += dt * (uti ? 13 : 2.5 + sp * 4.6) * (sp > 0.1 || uti ? 1 : 0); const ph = this.ph, s1 = Math.sin(ph), c1 = Math.cos(ph);
    // Fall: fjær som bikker over ende og spretter litt.
    if (down && !this.isDown) { this.side = Math.sin(t * 91) > 0 ? 1 : -1; this.fallV = 2.5; this.stagger = 1; } this.isDown = down;
    this.fallV += ((down ? 1 : 0) - this.fall) * (down ? 46 : 60) * dt; this.fallV *= Math.exp(-(down ? 5 : 10) * dt); this.fall += this.fallV * dt; if (this.fall > 1.0 && down) { this.fall = 1.0; this.fallV *= -0.42; } if (this.fall < 0) { this.fall = 0; this.fallV = 0; }
    this.stagger = damp(this.stagger, 0, 1.6, dt); const f = this.fall, fl = f * this.stagger;
    let dy = p.yaw - this.lastYaw; this.lastYaw = p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.turn = damp(this.turn, clamp(dt > 0 ? dy / dt : 0, -6, 6), 9, dt);

    const br = Math.sin(t * 2.1 + this.ci * 1.7), R = this.root;
    if (uti) { R.position.set(0, Math.sin(t * 5.2) * 0.05, 0); R.rotation.set(-0.12 + Math.sin(t * 4) * 0.1, Math.sin(t * 3.1) * 0.16, Math.sin(t * 6.3) * 0.16); }
    else {
      R.position.set(0, Math.abs(c1) * 0.055 * wk + f * 0.3 + Math.abs(Math.sin(t * 19)) * 0.05 * fl, -0.55 * f);
      R.rotation.set(f * 1.48 - wk * 0.07 * (1 - f), f * this.side * 0.3, s1 * 0.15 * wk * (1 - f) + f * this.side * 0.12 - this.turn * 0.03);
    }
    const T = this.torso, sq = 1 + br * 0.012 + (uti ? 0 : Math.abs(s1) * 0.05 * wk);
    T.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); T.rotation.set(br * 0.012 + (p.helm ? 0.06 : 0) + (p.carry ? 0.1 : 0), s1 * 0.1 * wk, 0); T.position.y = TOR;
    // Bein: bittesmå, veldig travle
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = this.legs[i]!, a = s * s1;
      if (uti) L.rotation.set(Math.sin(ph + i * Math.PI) * 0.9, 0, s * 0.18);
      else L.rotation.set(a * 0.75 * wk * (1 - f) + f * (-0.55 + 0.35 * Math.sin(t * 2.3 + i * 2) * (dead ? 0 : 1) - fl * 0.9 * Math.abs(Math.sin(t * 15 + i * 1.7))), s * -(0.16 + f * 0.35), s * f * 0.22);
      L.position.y = HIP + Math.max(0, s * c1) * 0.075 * wk * (1 - f);
    }
    // Slag
    if (this.swing < 0) this.swing = p.swing; if (p.swing !== this.swing) { this.swing = p.swing; this.swT = 0; } this.swT += dt;
    const carry = p.carry !== 0, busy = uti || down, k = busy ? null : p.helm ? POSE.ror : carry ? POSE.baere : POSE[p.tool], tr = _tR, tl = _tL; let ex = 0, ey = 0, ez = 0;
    if (k) {
      tr.set(...k.r); tl.set(...k.l); ex = k.e[0]; ey = k.e[1]; ez = k.e[2];
      const sw = s1 * wk;
      if (p.helm) { const w = Math.sin(t * 1.7) * 0.05; tr.y += w; tl.y -= w; }
      else if (!carry) { if (p.tool !== 'stang') { tl.z += sw * 0.17; tl.y += Math.abs(sw) * 0.04; } tr.y += br * 0.012 + Math.abs(c1) * 0.03 * wk; tr.z -= sw * 0.03; ex += clamp(p.pitch, -0.6, 0.6) * 0.4; }
      else { tr.y += br * 0.01 + c1 * 0.02 * wk; tl.y += br * 0.01 - c1 * 0.02 * wk; }
      const u = this.swT / 0.46;
      if (u < 1 && !carry && !p.helm) {
        const w = sstep(0, 0.24, u) * (1 - sstep(0.24, 0.42, u)), h = sstep(0.24, 0.42, u) * (1 - sstep(0.62, 1, u));
        if (p.tool === 'klubbe') { tr.x += -0.1 * h + 0.03 * w; tr.y += 0.3 * w - 0.12 * h; tr.z += 0.22 * w - 0.32 * h; ex += 1.0 * w - 2.15 * h; T.rotation.x += -0.2 * w + 0.42 * h; T.rotation.y += -0.45 * w + 0.35 * h; }
        else if (p.tool === 'oese') { tr.y += -0.28 * w + 0.42 * h; tr.z += -0.1 * w + 0.1 * h; tr.x += 0.2 * h; ex += -0.5 * w + 1.2 * h; ez -= 1.1 * h; T.rotation.x += 0.35 * w - 0.12 * h; T.rotation.y += 0.25 * w - 0.6 * h; }
        else { ex += 0.6 * w - 1.0 * h; T.rotation.x += -0.12 * w + 0.2 * h; }
      }
      if (p.tool === 'stang' && !carry && !p.helm) { const cx = Math.cos(ex), sx = Math.sin(ex); tl.set(tr.x - 0.03 - Math.sin(ey) * 0.16, tr.y + sx * 0.16 - 0.01, tr.z - cx * 0.16); }
      const q = u < 1 ? 60 : 14; this.pr.lerp(tr, 1 - Math.exp(-q * dt)); this.pl.lerp(tl, 1 - Math.exp(-q * dt)); this.pe.x = damp(this.pe.x, ex, q, dt); this.pe.y = damp(this.pe.y, ey, q, dt); this.pe.z = damp(this.pe.z, ez, q, dt);
    } else {
      if (uti) { const a = t * 11; tr.set(0.38 + Math.sin(a * 0.7) * 0.1, 0.72 + Math.sin(a) * 0.2, -0.2 + Math.cos(a) * 0.14); tl.set(-0.38 - Math.sin(a * 0.6) * 0.1, 0.72 + Math.sin(a + 2.6) * 0.2, -0.2 + Math.cos(a + 2.6) * 0.14); }
      else { const a = t * 17, g = fl * 1.0, tw = dead ? 0 : 0.03 * Math.sin(t * 3); tr.set(0.5 + g * 0.08 * Math.sin(a), 0.56 + g * 0.3 * Math.sin(a * 0.8 + 1) + tw, 0.14 - g * 0.4 * Math.abs(Math.sin(a * 0.6))); tl.set(-0.52 - g * 0.08 * Math.cos(a), 0.3 + g * 0.3 * Math.sin(a * 0.9) - tw, 0.14 - g * 0.4 * Math.abs(Math.cos(a * 0.6))); }
      this.pr.lerp(tr, 1 - Math.exp(-18 * dt)); this.pl.lerp(tl, 1 - Math.exp(-18 * dt));
    }
    if (dr && rv > 0) this.pose(rv, t, dt);
    const showTool = !busy && !carry && !p.helm && rv < 0.55; this.toolG.visible = showTool; for (const q in this.tools) this.tools[q as Tool].visible = p.tool === q;
    this.toolG.position.copy(this.pr); this.toolG.rotation.set(this.pe.x, this.pe.y, this.pe.z);
    const la = 1 + rv * 1.05;
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, h = i ? this.pr : this.pl; reach(this.up[i]!, this.fo[i]!, s * 0.262, 0.44, -0.01, h, 0.2 * la, 0.23 * la, s * 0.9, -0.6, 0.35); this.up[i]!.scale.y *= la; this.fo[i]!.scale.y *= la; this.mitts[i]!.position.copy(h); this.mitts[i]!.quaternion.copy(this.fo[i]!.quaternion); this.mitts[i]!.rotateX(-Math.PI / 2); if (showTool && (i || p.tool === 'stang')) this.mitts[i]!.rotation.set(this.pe.x, this.pe.y, this.pe.z + s * 0.3); }
    // Hode
    const H = this.head, pit = clamp(p.pitch, -1, 0.9);
    H.rotation.set(pit * 0.55 * (1 - f) + (uti ? 0.32 : 0) - f * 0.25 + Math.abs(c1) * 0.06 * wk, clamp(this.turn * 0.07, -0.4, 0.4) + f * 0.35 * Math.sin(t * 1.3) * (dead ? 0 : 1), -s1 * 0.12 * wk + (dr ? 0 : Math.sin(t * 0.7 + this.ci * 2) * 0.03) + f * this.side * 0.25);
    const E = this.eyes; E.setMode(dead ? 'kryss' : p.down > 0 ? 'spiral' : 'normal'); E.lookY = clamp(pit * 1.1, -1, 1); E.lookX = dr ? 0 : Math.sin(t * 0.43 + this.ci) > 0.86 ? 0.8 : Math.sin(t * 0.37 + this.ci * 3) < -0.9 ? -0.8 : 0; E.lid = down ? 0.3 : p.hp < 35 ? 0.35 : uti ? -0.2 : 0; E.update(dt, t);
    const he = this.hat?.userData.eyes as Eyes | undefined ?? this.hat?.children[0]?.userData.eyes as Eyes | undefined; he?.update(dt, t);
    const scream = uti ? 1.5 + Math.sin(t * 17) * 0.25 : p.down > 0 ? 1.15 + Math.sin(t * 23) * 0.3 * this.stagger : this.swT < 0.4 ? 1.35 : dead ? 0.7 : 0.42 + Math.max(0, Math.sin(t * 0.9 + this.ci * 2)) * 0.12; this.mouthOpen = damp(this.mouthOpen, scream, 18, dt);
    this.mouth.scale.set(1.12 - this.mouthOpen * 0.14, this.mouthOpen, 1); this.bump.visible = p.hp < 45 && rv < 0.3;
    // Vått tøy drypper en stund. Draugen drypper alltid.
    this.wet = uti ? 7 : Math.max(0, this.wet - dt);
    if (!uti && (dr || this.wet > 0) && this.drips.tick(dt, dr ? 2.2 + rv * 9 : this.wet * 1.6)) { const a = Math.random() * TAU, hi = Math.random() < 0.3; _drip.set(Math.cos(a) * (hi ? 0.02 : 0.31), hi ? 1.2 : 0.4, hi ? -0.33 : Math.sin(a) * 0.3); this.drips.emit(_drip.x, _drip.y, _drip.z, 0, 0, 0, hi ? 0.5 : 0.28, 0.0145); }
    this.drips.update(dt, 9.8, false);
  }
  protected pose(_r: number, _t: number, _dt: number) { /* bare Draugen */ }
}

/* ------------------------------------------------------------ Draugen */
const D = {
  weed: (): Baked => once('dr:weed', () => {
    const b = new Build(); const cols = ['#3d5a22', '#2c4a24', '#5b6b23', '#23402c'];
    const strand = (x: number, y: number, z: number, l: number, out: number, i: number, w = 0.03) => {
      const a = Math.atan2(x, z), c = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((u) => new THREE.Vector3(x + Math.sin(a) * out * Math.sin(u * 2) + Math.sin(u * 9 + i) * 0.022, y + 0.03 * Math.sin(u * 3) - u * l, z + Math.cos(a) * out * Math.sin(u * 2) + Math.cos(u * 8 + i * 2) * 0.022)));
      const g = new THREE.TubeGeometry(c, 16, w, 5); const p = g.getAttribute('position'), v = new THREE.Vector3(), q = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) { const u = Math.floor(k / 6) / 16; c.getPoint(u, q); v.fromBufferAttribute(p, k).sub(q); v.multiplyScalar((1 + 0.5 * Math.sin(u * 22 + i)) * (1 - u * 0.55)); p.setXYZ(k, q.x + v.x, q.y + v.y, q.z + v.z); } g.computeVertexNormals();
      b.add(g, 'gloss', cols[i % 4]!);
    };
    for (let i = 0; i < 17; i++) { const a = -2.35 + i / 16 * 4.7; strand(Math.sin(a) * 0.17, 0.5 + Math.cos(i * 2) * 0.02, Math.cos(a) * 0.17, 0.32 + (i * 7 % 5) * 0.075, 0.16, i); }
    for (const [x, y, z] of [[0.2, 0.42, 0.14], [-0.22, 0.38, 0.1], [0.245, 0.2, 0.09], [-0.12, 0.49, 0.12]] as const) { b.add(cone(0.05, 0.05, 9), 'matte', '#d9d2bd', { p: [x, y, z], r: [Math.atan2(z, 0.4), 0, -x * 4] }); b.add(cyl(0.016, 0.016, 0.01, 8), 'matte', '#3c3a33', { p: [x * 1.11, y + 0.022, z * 1.11], r: [Math.atan2(z, 0.4), 0, -x * 4] }); }
    return b.geos();
  }),
  bodyWeed: (): Baked => once('dr:bweed', () => {
    const b = new Build(); const cols = ['#3d5a22', '#2c4a24', '#5b6b23'];
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, l = 0.22 + (i * 5 % 4) * 0.09, x = Math.sin(a), z = Math.cos(a); b.add(tube([[x * 0.2, 0.6, z * 0.2], [x * 0.31, 0.5, z * 0.31], [x * 0.35, 0.5 - l * 0.6, z * 0.37], [x * 0.36, 0.48 - l, z * 0.4]], 0.02 + (i % 3) * 0.006, 12, 5), 'gloss', cols[i % 3]!); }
    // En krabbe har flyttet inn.
    b.add(warp(sph(0.06, 14, 10), (v) => { v.x *= 1.3; v.y *= 0.55; }, true), 'gloss', '#e2502c', { p: [-0.27, 0.56, -0.12] }); for (const s of [-1, 1]) { b.add(sph(0.026, 10, 8), 'gloss', '#e2502c', { p: [-0.27 + s * 0.095, 0.585, -0.17], s: [1, 0.8, 1.3] }); b.add(sph(0.014, 8, 6), 'gloss', '#fff', { p: [-0.27 + s * 0.025, 0.61, -0.15] }); b.add(sph(0.007, 8, 6), 'gloss', '#111', { p: [-0.27 + s * 0.025, 0.612, -0.163] }); }
    return b.geos();
  }),
  maw: (): Baked => once('dr:maw', () => {
    const b = new Build(); // En munn som går lenger enn ansiktet
    const bend = (v: THREE.Vector3) => { v.z += v.x * v.x * 1.55; v.y += v.x * v.x * 0.95; };
    b.add(warp(sph(1, 34, 16), (v) => { v.x *= 0.27; v.y *= 0.115; v.z *= 0.05; bend(v); }, true), 'gloss', '#1a0508', {}, { ao: 0 });
    b.add(warp(tor(1, 0.09, 44, 8), (v) => { v.x *= 0.275; v.y *= 0.12; v.z *= 0.24; bend(v); }, true), 'gloss', '#5f7d5a');
    for (let i = 0; i < 15; i++) for (const s of [1, -1]) { const x = -0.235 + i * 0.0336, h = Math.sqrt(1 - (x / 0.27) ** 2) * 0.112, l = 0.05 + (i * 7 % 4) * 0.012; const v = new THREE.Vector3(x, s * (h - l * 0.42), -0.045); bend(v); b.add(cone(0.0155, l, 6), 'gloss', i % 4 === 1 ? '#c9b26a' : '#f3ecc9', { p: [v.x, v.y, v.z], r: [s > 0 ? Math.PI : 0, 0, (i * 13 % 5 - 2) * 0.07] }); }
    b.add(warp(sph(1, 18, 12), (v) => { v.x *= 0.08; v.y *= 0.03; v.z *= 0.13; v.y -= Math.max(0, -v.z - 0.02) ** 2 * 8; }, true), 'gloss', '#7d3a86', { p: [0.02, -0.055, -0.1] });
    return b.geos();
  }),
  claws: (): Baked => once('dr:claws', () => { const b = new Build(); for (let i = 0; i < 4; i++) { const x = -0.055 + i * 0.037; b.add(tube([[x, 0, -0.03], [x * 1.5, 0.015, -0.12], [x * 1.7, -0.02, -0.21]], 0.015, 10, 7), 'gloss', '#6f8f6d'); b.add(cone(0.014, 0.06, 7), 'gloss', '#20251c', { p: [x * 1.72, -0.035, -0.235], r: [-Math.PI / 2 - 0.5, 0, 0] }); } return b.geos(); }),
};
class Draug extends Rig implements DraugModel {
  private coatM = matClone('oil', {}); private skinM = matClone('skin', {}); private weed = meshes(D.weed()); private bw = meshes(D.bodyWeed()); private maw = meshes(D.maw()); private claws = [meshes(D.claws()), meshes(D.claws())];
  private glow: THREE.MeshStandardMaterial; private c0 = new THREE.Color(); private s0 = new THREE.Color(); private target = 0; private hv = [halo(), halo()];
  constructor() {
    super(true); this.head.add(this.weed, this.maw); this.torso.add(this.bw); this.maw.position.set(0, 0.17, -0.262);
    this.claws.forEach((c, i) => this.mitts[i]!.add(c));
    this.glow = (this.eyes.whites[0]!.material as THREE.MeshStandardMaterial).clone(); this.glow.emissive.set('#8dffb0'); this.glow.emissiveIntensity = 0; for (const w of this.eyes.whites) w.material = this.glow;
    this.eyes.jiggle = 0; this.hv.forEach((h, i) => { h.position.set(i ? 0.108 : -0.108, 0.41, -0.3); this.head.add(h); }); this.apply(); this.setLook(1, 'ingen', '');
  }
  protected override mats(i: number, col: string) { if (!this.coatM) return super.mats(i, col); this.c0.set(col); this.s0.set(SKIN[i]!); this.apply(); return { oil: this.coatM, skin: this.skinM }; }
  setReveal(r: number) { this.target = clamp(r, 0, 1); }
  override update(p: PlayerPose, dt: number, t: number) {
    if (Math.abs(this.target - this.reveal) > 1e-3) { this.reveal = damp(this.reveal, this.target, 5, dt); this.apply(); }
    super.update(p, dt, t);
    const r = this.reveal; this.tag.set(r > 0.6 ? 'DRAUGEN' : this.name || ' ', r > 0.6 ? '#7dff9a' : this.color);
    const j = r * r; this.torso.scale.set(1 - 0.2 * j, 1 + 0.34 * j + Math.sin(t * 3) * 0.02 * j, 1 - 0.2 * j); this.torso.rotation.x += 0.24 * j;
    this.head.rotation.z += j * (0.22 * Math.sin(t * 1.1) + (Math.sin(t * 7.3) > 0.93 ? 0.4 : 0)); this.head.rotation.x += 0.18 * j; this.head.scale.set(1 + 0.2 * j, 1 - 0.1 * j, 1 + 0.2 * j);
    this.maw.scale.y = sstep(0.3, 1, r) * (0.85 + 0.3 * Math.sin(t * 5)) + 0.001; this.mouth.visible = r < 0.4;
    this.hv.forEach((h) => { h.material.opacity = j * (0.55 + 0.15 * Math.sin(t * 9)); });
    if (r < 0.05) { this.eyes.balls[1]!.children[1]!.scale.set(0.84, 0.84, 1); } else { const q = mix(0.84, 0.42, j); for (const b of this.eyes.balls) b.children[1]!.scale.set(q, q, 1); }
  }
  private apply() {
    const r = this.reveal, k = sstep(0.1, 0.9, r); this.coatM.color.copy(this.c0).lerp(_g1.set('#4a5a35'), k * 0.8); this.skinM.color.copy(this.s0).lerp(_g1.set('#86a884'), 0.05 + k * 0.95);
    if (!this.glow) return; const e = sstep(0.12, 0.85, r); this.glow.emissiveIntensity = e * 1.5; this.glow.color.set('#fffdf4').lerp(_g1.set('#4fe88a'), e);
    const w = Math.max(0.001, sstep(0.1, 0.8, r)); this.weed.scale.setScalar(w); this.weed.position.y = 0.45 * (1 - w); this.bw.scale.setScalar(w); this.bw.position.y = 0.4 * (1 - w); this.bw.visible = this.weed.visible = r > 0.1; this.maw.visible = r > 0.3; this.maw.scale.x = sstep(0.3, 0.95, r) + 0.001;
    for (const c of this.claws) { c.visible = r > 0.2; c.scale.setScalar(sstep(0.2, 0.9, r) + 0.001); }
  }
  protected override pose(r: number, t: number, dt: number) {
    const j = sstep(0.25, 1, r); if (j <= 0) return; const a = 1 - Math.exp(-20 * dt);
    _g2.set(0.62 + Math.sin(t * 1.9) * 0.1, 0.62 + Math.sin(t * 2.3) * 0.16, -0.7 + Math.sin(t * 1.3) * 0.08); this.pr.lerp(_g2, j * a);
    _g2.set(-0.66 - Math.sin(t * 1.7) * 0.08, -0.08 + Math.sin(t * 2.1 + 2) * 0.06, -0.3 + Math.cos(t * 1.5) * 0.16); this.pl.lerp(_g2, j * a);
  }
}
import { halo as mkHalo } from './kit';
function halo() { return mkHalo('#6dffa0', 0.5); }
const _g1 = new THREE.Color(), _g2 = new THREE.Vector3();

export const makePlayer = (): PlayerModel => new Rig(false);
export const makeDraug = (): DraugModel => new Draug();
void mat; void put;

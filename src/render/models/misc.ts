// Løse ting: vrakgods, miner, måka, duppen og merkene på gode fiskeplasser.
import * as THREE from 'three';
import type { LootId } from '../../sim/content';
import type { Models } from '../api';
import { Build, Eyes, Puffs, bake, box, canvasTex, cap, cone, cyl, damp, extrude, grid, halo, lathe, lump, mat, once, put, sign, sph, tor, tube, warp, TAU, type V3 } from './kit';
import { addGullEyes, gullBody, gullFeet, gullHead, gullTorso, makeHat } from './hats';

/* ------------------------------------------------------------ vrakgods */
const barnacle = (b: Build, p: V3, r: V3, s = 1) => { b.at({ p, r, s }, () => { b.add(cone(0.026, 0.026, 9), 'matte', '#ded7c3', { p: [0, 0.01, 0] }); b.add(cyl(0.0085, 0.0085, 0.006, 7), 'matte', '#3c3a33', { p: [0, 0.0215, 0] }); }); };
const weed = (b: Build, pts: V3[], c = '#4a6b2a', w = 0.016) => { b.add(tube(pts, w, pts.length * 5, 5), 'gloss', c, {}, {}); };
const JUNK: ((b: Build) => void)[] = [
  (b) => { // Skattekiste full av kvitteringer
    b.at({ p: [0, -0.15, 0] }, () => {
      b.add(box(0.5, 0.22, 0.32, 0.015), 'wood', '#8a5a34', { p: [0, 0.11, 0] }, { grain: 'x' }); b.at({ p: [0, 0.22, 0.15], r: [0.42, 0, 0] }, () => { b.add(warp(cyl(0.165, 0.165, 0.5, 20), () => {}), 'wood', '#9a673c', { p: [0, 0.01, -0.155], r: [0, 0, Math.PI / 2], s: [1, 1, 1] }, { grain: 'x' }); for (const x of [-0.19, 0.19]) b.add(tor(0.168, 0.014, 22, 6), 'rust', '#c9a25a', { p: [x, 0.01, -0.155], r: [0, Math.PI / 2, 0] }); });
      for (const x of [-0.19, 0.19]) b.add(box(0.05, 0.228, 0.332, 0.006), 'rust', '#c9a25a', { p: [x, 0.11, 0] }); b.add(box(0.09, 0.1, 0.03, 0.012), 'metal', '#e2b84a', { p: [0, 0.2, -0.165] }); b.add(cyl(0.012, 0.012, 0.01, 8), 'matte', '#1a1512', { p: [0, 0.205, -0.182], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 9; i++) b.add(cyl(0.028, 0.028, 0.009, 12), 'metal', '#ffd24a', { p: [-0.18 + i * 0.045, 0.232 + (i % 3) * 0.008, -0.135 + (i % 2) * 0.02], r: [0.6 + i, i, 0.4] }); for (let i = 0; i < 3; i++) b.add(box(0.05, 0.13, 0.004, 0), 'matte', '#fdfbf0', { p: [-0.1 + i * 0.1, 0.24, -0.172], r: [0.5, 0.2 * i, 0.2 - i * 0.25] });
      for (const [x, y, z, s] of [[-0.25, 0.08, 0.05, 1.3], [-0.252, 0.13, 0.0, 1], [0.1, 0.06, -0.162, 1.2], [0.14, 0.09, -0.162, 0.9], [0.252, 0.15, 0.06, 1.2]] as const) barnacle(b, [x, y, z], Math.abs(x) > 0.24 ? [0, 0, x < 0 ? Math.PI / 2 : -Math.PI / 2] : [-Math.PI / 2, 0, 0], s); weed(b, [[-0.12, 0.4, 0.0], [-0.15, 0.34, -0.17], [-0.13, 0.2, -0.19], [-0.17, 0.06, -0.185]]); weed(b, [[0.24, 0.37, 0.02], [0.28, 0.25, -0.02], [0.27, 0.08, -0.03]], '#5b6b23');
    });
  },
  (b) => { // Hagenisse. Har sett alt.
    b.at({ p: [0, -0.15, 0] }, () => {
      b.add(lump(warp(cyl(0.12, 0.17, 0.26, 20), () => {}, true), 0.01, 9), 'paint', '#4a7fb5', { p: [0, 0.13, 0] }); b.add(tor(0.147, 0.02, 24, 8), 'matte', '#4a2f1c', { p: [0, 0.14, 0], r: [Math.PI / 2, 0, 0] }); b.add(box(0.06, 0.05, 0.02, 0.006), 'metal', '#ffd24a', { p: [0, 0.14, -0.155] });
      b.add(sph(0.115, 20, 16), 'skin', '#f2b48c', { p: [0, 0.33, 0] }); b.add(lump(warp(sph(0.13, 20, 16), (v) => { v.y *= 1.15; v.z *= 0.6; if (v.y < 0) v.x *= 1 + v.y * 3; }, true), 0.018, 16), 'matte', '#fbfaf2', { p: [0, 0.245, -0.085] }); b.add(sph(0.034, 12, 10), 'skin', '#f07a5a', { p: [0, 0.335, -0.125] });
      for (const s of [-1, 1]) { b.add(sph(0.03, 12, 10), 'gloss', '#fffef6', { p: [s * 0.043, 0.375, -0.095] }); b.add(sph(0.014, 10, 8), 'gloss', '#111116', { p: [s * 0.036, 0.377, -0.121] }); b.add(warp(sph(0.075, 14, 12), (v) => { v.z *= 1.5; v.y *= 0.8; }, true), 'gloss', '#3c2a1c', { p: [s * 0.075, 0.03, -0.05] }); b.add(cap(0.042, 0.12, 10), 'paint', '#4a7fb5', { p: [s * 0.165, 0.2, -0.03], r: [0.5, 0, s * 0.35] }); b.add(sph(0.036, 10, 8), 'skin', '#f2b48c', { p: [s * 0.185, 0.12, -0.075] }); }
      b.add(warp(cone(0.128, 0.3, 20), (v) => { if (v.y > 0) { v.x += v.y * v.y * 2.2; } }, true), 'paint', '#d8301f', { p: [0, 0.535, 0.005] }); for (const [x, y, z, rr, s] of [[0.1, 0.44, -0.06, -0.8, 1.2], [0.06, 0.47, -0.085, -1.1, 0.9], [-0.15, 0.06, -0.06, 1.3, 1.2], [-0.04, 0.6, -0.05, 0.3, 1]] as const) barnacle(b, [x, y, z], [-0.9, 0, rr], s); weed(b, [[0.02, 0.62, 0.0], [-0.09, 0.5, -0.07], [-0.13, 0.36, -0.08], [-0.15, 0.2, -0.14]], '#4a6b2a', 0.014);
    });
  },
  (b) => { // Badets stolthet
    b.at({ p: [0, -0.15, 0.03] }, () => {
      const W = '#f3f5f1'; b.add(lathe([[0, 0], [0.11, 0], [0.115, 0.03], [0.075, 0.08], [0.08, 0.13], [0.165, 0.2], [0.18, 0.235], [0.165, 0.25], [0.125, 0.235], [0.09, 0.17], [0, 0.15]], 28), 'gloss', W, { s: [1, 1, 1.18] }); b.add(tor(0.145, 0.026, 28, 8), 'gloss', '#7a4a2a', { p: [0, 0.26, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.2, 0.7] }); b.add(warp(cyl(0.17, 0.17, 0.02, 28), (v) => { v.z *= 1.18; }), 'gloss', '#8a5632', { p: [0, 0.42, 0.13], r: [1.32, 0, 0] });
      b.add(box(0.36, 0.22, 0.13, 0.03, 2), 'gloss', W, { p: [0, 0.36, 0.235] }); b.add(box(0.38, 0.03, 0.15, 0.012), 'gloss', W, { p: [0, 0.48, 0.235] }); b.add(cyl(0.02, 0.02, 0.02, 12), 'metal', '#c9d2d6', { p: [0, 0.505, 0.235] }); b.add(cyl(0.125, 0.115, 0.01, 22), 'gloss', '#3f8f94', { p: [0, 0.205, 0], s: [1, 1, 1.18] });
      b.add(sph(0.05, 14, 10), 'gloss', '#e2502c', { p: [0.02, 0.23, -0.02], s: [1.3, 0.7, 1] }); for (const s of [-1, 1]) { b.add(sph(0.018, 10, 8), 'gloss', '#fff', { p: [0.02 + s * 0.022, 0.275, -0.045] }); b.add(sph(0.009, 8, 6), 'gloss', '#111', { p: [0.02 + s * 0.022, 0.277, -0.061] }); b.add(sph(0.025, 10, 8), 'gloss', '#e2502c', { p: [0.02 + s * 0.085, 0.26, -0.07], s: [1, 0.8, 1.4] }); }
      for (const [x, y, z, s] of [[-0.12, 0.17, -0.1, 1.4], [-0.09, 0.14, -0.1, 1], [0.13, 0.17, -0.09, 1.1]] as const) barnacle(b, [x, y, z], [-1.2, 0, x * -4], s); weed(b, [[-0.14, 0.49, 0.2], [-0.16, 0.42, 0.14], [-0.17, 0.3, 0.15], [-0.15, 0.2, 0.17]]);
    });
  },
  (b) => { // TV med ny eier
    b.at({ p: [0, -0.15, 0] }, () => {
      b.add(box(0.46, 0.34, 0.26, 0.035, 2), 'wood', '#9a6238', { p: [0, 0.2, 0.02] }, { grain: 'x' }); b.add(box(0.31, 0.27, 0.03, 0.03, 2), 'gloss', '#22252c', { p: [-0.055, 0.2, -0.112] }); b.add(warp(box(0.27, 0.23, 0.03, 0.04, 3), (v) => { v.z -= 0.02 * (1 - (v.x / 0.14) ** 2) * (1 - (v.y / 0.12) ** 2); }), 'gloss', '#4fa8b0', { p: [-0.055, 0.2, -0.122] });
      b.add(warp(sph(0.06, 16, 10), (v) => { v.x *= 1.35; v.z *= 0.25; }, true), 'gloss', '#ff8a2a', { p: [-0.05, 0.19, -0.152] }); b.add(extrude([[0, 0], [0.05, 0.045], [0.05, -0.045]], 0.01), 'gloss', '#ff8a2a', { p: [0.015, 0.19, -0.152] }); b.add(sph(0.022, 10, 8), 'gloss', '#fff', { p: [-0.09, 0.205, -0.166] }); b.add(sph(0.011, 8, 6), 'gloss', '#111', { p: [-0.094, 0.205, -0.185] });
      for (const y of [0.29, 0.22]) b.add(cyl(0.026, 0.026, 0.03, 14), 'metal', '#c9d2d6', { p: [0.165, y, -0.12], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 4; i++) b.add(box(0.07, 0.008, 0.01, 0), 'matte', '#22252c', { p: [0.165, 0.09 + i * 0.022, -0.112] }); for (const s of [-1, 1]) { b.add(cyl(0.005, 0.007, 0.32, 6), 'metal', '#c9d2d6', { p: [s * 0.08, 0.5, 0.03], r: [0, 0, s * -0.5] }); b.add(sph(0.014, 8, 6), 'metal', '#c9d2d6', { p: [s * 0.158, 0.64, 0.03] }); for (const z of [-0.07, 0.11]) b.add(cone(0.02, 0.05, 8), 'wood', '#6d4526', { p: [s * 0.18, 0.01, z], r: [Math.PI, 0, 0] }); } b.add(sph(0.03, 12, 8), 'gloss', '#22252c', { p: [0, 0.37, 0.03] });
      for (const [x, y, z, s] of [[0.232, 0.12, 0, 1.3], [0.232, 0.16, 0.04, 1], [-0.232, 0.29, 0.06, 1.2]] as const) barnacle(b, [x, y, z], [0, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2], s); weed(b, [[-0.17, 0.38, 0.0], [-0.19, 0.38, -0.12], [-0.2, 0.28, -0.15], [-0.18, 0.13, -0.15]], '#5b6b23');
    });
  },
];
let junkN = 0;

const minen = () => bake('mine', (b) => {
  b.add(lump(sph(0.2, 26, 20), 0.006, 12), 'rust', '#7d8288', {}, { paint: (x, y, z, c) => { if (Math.abs(y) < 0.014) c.multiplyScalar(0.55); const n = Math.sin(x * 31) * Math.sin(y * 27 + z * 23); if (n > 0.55) c.lerp(once('rustc', () => new THREE.Color('#a8562c')), 0.7); } });
  const d = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0);
  for (const [th, n, o] of [[0.75, 5, 0.31], [1.57, 7, 0], [2.4, 5, 0.6]] as const) for (let i = 0; i < n; i++) { const a = i / n * TAU + o; d.set(Math.sin(th) * Math.sin(a), Math.cos(th), -Math.sin(th) * Math.cos(a)); if (th < 1.6 && th > 1 && Math.abs(Math.sin(a)) < 0.45 && Math.cos(a) > 0) continue; e.setFromQuaternion(q.setFromUnitVectors(up, d)); const r: V3 = [e.x, e.y, e.z]; b.add(cyl(0.02, 0.034, 0.06, 10), 'rust', '#8d9298', { p: [d.x * 0.215, d.y * 0.215, d.z * 0.215], r }); b.add(cap(0.0165, 0.035, 8), 'metal', '#d9b04a', { p: [d.x * 0.262, d.y * 0.262, d.z * 0.262], r }); }
  b.add(cyl(0.05, 0.06, 0.04, 16), 'rust', '#5c6166', { p: [0, 0.2, 0] }); b.add(tor(0.04, 0.012, 16, 8), 'rust', '#8d9298', { p: [0, -0.225, 0] }); b.add(tor(0.028, 0.009, 14, 6), 'rust', '#8d9298', { p: [0.03, -0.24, 0.03], r: [0, 1.2, 0.7] });
  // Bekymret selv
  for (const s of [-1, 1]) { b.add(sph(0.05, 16, 12), 'gloss', '#fffef6', { p: [s * 0.058, 0.055, -0.172] }, { ao: 0 }); b.add(sph(0.021, 12, 10), 'gloss', '#111116', { p: [s * 0.052, 0.047, -0.216] }, { ao: 0 }); b.add(cap(0.0125, 0.05, 8), 'rust', '#3f4246', { p: [s * 0.062, 0.122, -0.186], r: [0, 0, Math.PI / 2 + s * 0.42] }); }
  b.add(tube([[-0.06, -0.066, -0.186], [-0.03, -0.045, -0.198], [0, -0.052, -0.2], [0.03, -0.042, -0.198], [0.06, -0.062, -0.186]], 0.0095, 18, 6), 'matte', '#1f2124'); barnacle(b, [0.13, 0.13, 0.08], [0.5, 0, -0.8], 1.3); barnacle(b, [0.15, 0.1, 0.1], [0.7, 0, -1.0], 1); weed(b, [[-0.08, 0.19, 0.03], [-0.16, 0.13, 0.03], [-0.2, 0.02, 0.05], [-0.2, -0.12, 0.05]], '#4a6b2a', 0.014);
});
export function makeLoot(id: LootId): { group: THREE.Group; update(o: { fuse?: number; t: number }): void } {
  const group = new THREE.Group();
  if (id === 'vrakgods') { const k = junkN++ % JUNK.length; group.add(bake('vrak' + k, JUNK[k]!)); return { group, update() { /* ligger bare der */ } }; }
  const g = minen(), L = new THREE.MeshBasicMaterial({ color: '#ff2a1a' }), lamp = put(new THREE.Mesh(once('minelys', () => new THREE.SphereGeometry(0.036, 14, 10)), L), [0, 0.245, 0]), h = put(halo('#ff3a20', 0.7), [0, 0.25, 0]); h.renderOrder = 1.5; const in1 = new THREE.Group(); in1.add(g, lamp, h); in1.position.y = 0.07; group.add(in1); let ph = 0, last = -1;
  return { group, update(o) { const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, o.t - last)); last = o.t; const f = o.fuse ?? 14, u = 1 - Math.min(1, f / 14); ph += dt * (0.9 + u * u * 11); const on = ph % 1 < 0.38; L.color.set(on ? '#ff5a3a' : '#4a0d08'); if (on) L.color.multiplyScalar(2.4); h.material.opacity = on ? 0.9 : 0; const s = f < 3 ? 1 + 0.05 * Math.sin(o.t * 38) * (3 - f) / 3 : 1; in1.scale.setScalar(s); in1.rotation.z = f < 3 ? Math.sin(o.t * 57) * 0.05 : 0; } };
}

/* ------------------------------------------------------------ måka */
const wingGeo = () => bake('vinge', (b) => { b.add(warp(box(0.3, 0.025, 0.2, 0.01, 2), (v) => { v.z += (v.x + 0.15) * -0.12; v.z *= 1 - (v.x + 0.15) * 0.4; }), 'matte', '#a9b8c4', { p: [0.15, 0, 0] }, { paint: (_x, y, z, c) => { if (y < 0 || z > 0.07) c.set('#fbfbf7'); } }); });
const tipGeo = () => bake('vingespiss', (b) => { b.add(warp(box(0.34, 0.02, 0.17, 0.008, 2), (v) => { const u = (v.x + 0.17) / 0.34; v.z = v.z * (1 - u * 0.72) + u * 0.09; }), 'matte', '#a9b8c4', { p: [0.17, 0, -0.012] }, { paint: (x, y, _z, c) => { if (y < 0) c.set('#fbfbf7'); if (x > 0.24) c.set('#22252c'); } }); });
/** Innbruddsutstyr i måkestørrelse. */
const STR = '#f6f3ea', INK = '#1b1c22';
const thiefShirt = () => bake('tyv:genser', (b) => {
  const N = 27, rows: V3[][] = []; const pt = (z: number): [number, number] => { const q = Math.sqrt(Math.max(0, 1 - ((z + 0.002) / 0.242) ** 2)); return [0.158 * q, 0.147 * q]; };
  for (let i = 0; i < N; i++) { const z0 = -0.236 + i * 0.0128, z1 = z0 + 0.0128, a = pt(z0), c = pt(z1); rows.length = 0; for (const [z, [w, h]] of [[z0, a], [z1, c]] as const) { const r: V3[] = []; for (let k = 0; k <= 26; k++) { const q = k / 26 * TAU; r.push([Math.cos(q) * w, 0.2 + Math.sin(q) * h, 0.02 + z]); } rows.push(r); } b.add(grid(rows, true), 'thin', Math.floor(i / 3) % 2 ? INK : STR); }
  b.add(tor(0.137, 0.013, 28, 8), 'matte', INK, { p: [0, 0.2, 0.125], s: [1.02, 0.95, 1] });
});
/** Brettet vinge. Grå, med svart spiss som peker bakover. */
const foldGeo = () => bake('vinge:brett', (b) => { b.add(warp(sph(1, 26, 18), (v) => { const u = (v.z + 1) / 2; v.x *= 0.03; v.y = v.y * 0.082 * (1 - u * u * 0.72) + u * u * 0.03; v.z = v.z * 0.19 + 0.05; }, true), 'matte', '#a3b3bf', {}, { paint: (_x, y, z, c) => { if (z > 0.165) c.set('#22252c'); else if (y < -0.045 + z * 0.12) c.set('#fbfbf7'); else if (Math.sin(z * 70 + y * 60) > 0.86) c.multiplyScalar(0.8); } }); });
const thiefHead = () => bake('tyv:hode', (b) => {
  b.add(warp(cyl(0.114, 0.114, 0.088, 28, true), () => {}), 'matte', '#17181d', { p: [0, 0.437, -0.15], s: [1, 1, 1.02] }); b.add(tor(0.111, 0.008, 28, 6), 'matte', '#17181d', { p: [0, 0.481, -0.15], r: [Math.PI / 2, 0, 0] }); b.add(tor(0.111, 0.008, 28, 6), 'matte', '#17181d', { p: [0, 0.393, -0.15], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 5; i++) b.add(cyl(0.0835 + i * 0.0072, 0.0907 + i * 0.0072, 0.0225, 24, true), 'thin', i % 2 ? STR : INK, { p: [0, 0.345 - i * 0.0212, -0.116 + i * 0.0066], r: [-0.3, 0, 0] }); b.add(tor(0.081, 0.013, 24, 8), 'matte', INK, { p: [0, 0.356, -0.12], r: [Math.PI / 2 - 0.3, 0, 0] });
  b.add(sph(0.026, 10, 8), 'matte', '#17181d', { p: [0, 0.437, -0.03] }); for (const s of [-1, 1]) b.add(box(0.036, 0.13, 0.01, 0.003), 'matte', '#17181d', { p: [s * 0.035, 0.385, 0.0], r: [-0.5, 0, s * 0.45] });
  b.add(lump(warp(sph(0.113, 22, 14), (v) => { if (v.y < 0) v.y *= 0.2; else v.y *= 0.95; }, true), 0.008, 18), 'knit', '#2a2c36', { p: [0.004, 0.495, -0.14], r: [-0.12, 0, 0.1] }); b.add(tor(0.106, 0.021, 24, 8), 'knit', '#1b1c22', { p: [0, 0.495, -0.143], r: [Math.PI / 2 - 0.12, 0.1, 0] }); b.add(lump(sph(0.03, 12, 10), 0.006, 40), 'knit', '#e4392b', { p: [-0.012, 0.612, -0.128] });
});
export function makeGull(): ReturnType<Models['makeGull']> {
  const group = new THREE.Group(), body = new THREE.Group(), b = new THREE.Group(), hd = new THREE.Group(), feet = gullFeet(), shirt = thiefShirt(), kit = thiefHead(), hat = put(makeHat('sydvest', '#f2b41c'), [0, 0.51, -0.135], [0.05, 0, 0.08], 0.42);
  const HP = 0.29, HZ = -0.08, hi = put(new THREE.Group(), [0, -HP, -HZ]); hd.position.set(0, HP, HZ); hd.rotation.order = 'YXZ'; hd.add(hi); hi.add(gullHead(), hat, kit); const eyes = addGullEyes(hi); shirt.visible = kit.visible = false; b.add(gullTorso(), hd, shirt); body.add(b, feet); group.add(body);
  const brows = [-1, 1].map((s, i) => { const o = bake('tyv:bryn' + s, (q) => { q.add(cap(0.17, 1.15, 10), 'matte', '#17181d', { p: [0, 0.74, -0.8], r: [0, 0, Math.PI / 2 + s * 0.42] }); }); eyes.balls[i]!.add(o); return o; }), folds = [-1, 1].map((s) => { const o = put(foldGeo(), [s * 0.142, 0.232, -0.01]); b.add(o); return o; });
  const W: [THREE.Group, THREE.Group, number][] = []; for (const s of [-1, 1]) { const w = new THREE.Group(), tip = new THREE.Group(); w.scale.x = s; w.rotation.order = 'YZX'; w.add(wingGeo()); tip.add(tipGeo()); w.add(tip); b.add(w); W.push([w, tip, s]); }
  const ph0 = Math.random() * 9; let ph = ph0, tilt = 0, ly = NaN, vy = 0, k = -1, next = 0, hy = 0, hx = 0, hr = 0, th = 0, yaw = 0, pit = 0, rol = 0, thr = 0, thief = false;
  const L = THREE.MathUtils.lerp;
  return { group, setThief(on) { thief = on; shirt.visible = kit.visible = on; hat.visible = !on; }, update(dt, t, speed, pose = 'fly') {
    dt = Math.min(dt, 0.1); if (dt > 0) { if (ly === ly) vy = damp(vy, (group.position.y - ly) / dt, 5, dt); ly = group.position.y; } const sit = pose === 'sitt' ? 1 : 0; k = k < 0 ? sit : damp(k, sit, 11, dt); if (Math.abs(k - sit) < 0.002) k = sit;
    const glide = speed > 3 && Math.sin(t * 0.8 + ph0) > 0.35 && vy < 0.6 && !sit ? 1 : 0; ph += dt * (glide ? 1.5 : 9 + Math.min(6, speed * 0.5) + Math.max(0, vy) * 2.5);
    // Fornærmet liten vingeristing i ny og ne når den sitter
    const f = Math.sin(ph), a = glide ? 0.12 + f * 0.05 : f * 0.75 + 0.12, ruf = sit * Math.max(0, Math.sin(t * 0.9 + ph0) - 0.93) * 14 * Math.sin(t * 38);
    for (const [w, tip, s] of W) { w.visible = k < 0.6; w.position.set(s * 0.1, 0.25, -0.01); w.rotation.set(0, s * -1.2 * k, s * L(a, 0.3, k)); tip.position.x = 0.29; tip.rotation.z = glide ? -0.18 : Math.sin(ph - 0.9) * 0.6 * (1 - k); }
    for (let i = 0; i < 2; i++) { const o = folds[i]!, s = i ? 1 : -1; o.visible = k >= 0.6; o.rotation.set(0.1, s * -0.12, s * (0.14 + Math.abs(ruf) * 0.7)); }
    tilt = damp(tilt, Math.min(0.35, speed * 0.05), 4, dt); body.rotation.set((-0.25 + tilt * 0.9 + Math.max(-0.4, Math.min(0.4, vy * 0.12))) * (1 - k), 0, Math.sin(t * 1.3 + ph0) * 0.06 * (1 - k)); body.position.y = (glide ? 0 : -Math.cos(ph) * 0.04) * (1 - k);
    // Hodet: rykkvise blikk, skakk nakke, og et støt fremover når den regner på avstanden til fisken din
    if (t > next || next > t + 5) { next = t + 0.35 + Math.random() * 1.1; const stare = Math.random() < 0.6; hy = stare ? 0 : (Math.random() - 0.5) * 1.7; hx = stare ? 0.1 : (Math.random() - 0.5) * 0.4; hr = Math.random() < 0.5 ? 0 : (Math.random() - 0.5) * 1.1; th = Math.random() < 0.45 ? 1 : 0; }
    yaw = damp(yaw, hy * k, 22, dt); pit = damp(pit, hx * k, 22, dt); rol = damp(rol, hr * k, 18, dt); thr = damp(thr, th * k, 20, dt); const bob = k * Math.sin(t * 7.5); hd.rotation.set(pit - thr * 0.12 + bob * 0.05, yaw, rol); hd.position.set(0, HP + bob * 0.012 + k * 0.012, HZ - thr * 0.055 - bob * 0.01);
    b.position.y = L(-0.2, 0.012 + bob * 0.004, k); b.rotation.set(L(0.14, 0.1 + thr * 0.16, k), 0, 0); feet.position.set(0, L(-0.2, 0, k), L(0.16, 0.02, k)); feet.rotation.x = (1.25 + Math.sin(t * 7) * 0.15) * (1 - k);
    const mad = Math.max(k * 0.85, thief ? 0.45 : 0); eyes.balls[0]!.scale.setScalar(0.05 * (1 + mad * 0.55)); eyes.balls[1]!.scale.setScalar(0.05 * (1 + mad * 0.28)); brows[0]!.visible = brows[1]!.visible = mad > 0.3; eyes.update(dt, t);
  } };
}

/* ------------------------------------------------------------ forsyningskassa. Origo i vannlinja */
const flagT = { value: 0 }, CR: V3[] = [[0.3, 0.36, 0.26], [0.32, 0.8, 0.27], [0.27, 1.3, 0.24], [0.36, 1.72, 0.2], [0.42, 1.98, 0.16]];
const flagMesh = () => once('kasseflagg', () => {
  const map = canvasTex(256, 168, (g, W, H) => { g.fillStyle = '#ff6a10'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6df'; g.beginPath(); g.arc(W * 0.52, H * 0.5, H * 0.38, 0, TAU); g.fill(); g.fillStyle = '#17181d'; g.beginPath(); g.moveTo(W * 0.46, H * 0.2); g.lineTo(W * 0.58, H * 0.18); g.lineTo(W * 0.545, H * 0.58); g.lineTo(W * 0.495, H * 0.58); g.fill(); g.beginPath(); g.arc(W * 0.52, H * 0.72, H * 0.066, 0, TAU); g.fill(); });
  const geo = new THREE.PlaneGeometry(0.98, 0.64, 16, 6); warp(geo, (v) => { v.x += 0.49; v.y *= 1 - v.x * 0.16; if (v.x > 0.95) v.x -= 0.07 * (0.5 + 0.5 * Math.cos(v.y * 29)); });
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 });
  m.onBeforeCompile = (s) => { s.uniforms.uT = flagT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'float fx = position.x, fw = fx * 7.0 - uT * 8.5 + position.y * 2.0; vec3 objectNormal = normalize(vec3(-cos(fw) * .13 * fx * 7. - sin(fw) * .13, 0., 1.));').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += sin(fw) * .13 * fx; transformed.y -= fx * fx * .13 + sin(uT * 3.1 + fx * 4.) * .03 * fx;'); };
  return { geo, m };
});
export function makeCrate(): ReturnType<Models['makeCrate']> {
  const group = new THREE.Group(), bob = new THREE.Group(); bob.rotation.order = 'YXZ'; group.add(bob);
  bob.add(bake('kasse', (b) => {
    const T = ['#b98a55', '#a87845', '#c4996a', '#9c6d3e', '#b5834c'], r = (i: number) => { const q = Math.sin(i * 127.1) * 43758.5; return q - Math.floor(q); };
    b.add(box(0.86, 0.72, 0.78, 0), 'matte', '#120d0a', { p: [0, 0.0, 0] }); let n = 0;
    const plank = (w: number, h: number, d: number, p: V3, rot: V3, g: 'x' | 'y' | 'z') => { n++; b.add(lump(box(w, h, d, 0.018, 3), 0.014, 9, n), 'wood', T[n % 5]!, { p: [p[0] + (r(n) - 0.5) * 0.02, p[1], p[2] + (r(n + 40) - 0.5) * 0.02], r: [rot[0] + (r(n + 9) - 0.5) * 0.03, rot[1], rot[2] + (r(n + 5) - 0.5) * 0.05] }, { grain: g, paint: (_x, y, _z, c) => { if (y < 0.08) c.multiplyScalar(0.62); if (y < -0.02) c.lerp(new THREE.Color('#3f5a2c'), 0.55); } }); };
    for (let i = 0; i < 4; i++) { const y = -0.29 + i * 0.198; for (const s of [-1, 1]) { plank(0.98, 0.18, 0.055, [0, y, s * 0.43], [0, 0, 0], 'x'); plank(0.055, 0.18, 0.86, [s * 0.47, y, 0], [0, 0, 0], 'z'); } }
    for (let i = 0; i < 4; i++) if (i !== 1) plank(0.23, 0.05, 0.98, [-0.375 + i * 0.25, 0.405, 0], [0, 0, 0], 'z'); plank(0.22, 0.05, 1.0, [-0.13, 0.47, 0.05], [0.14, 0.05, 0.05], 'z');
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(lump(box(0.1, 0.86, 0.1, 0.02, 2), 0.01, 8, x + z * 3), 'wood', '#8d6136', { p: [x * 0.48, 0.01, z * 0.44] }, { grain: 'y' });
    for (const [x, z] of [[-0.4, -0.465], [0.4, -0.465], [-0.4, 0.465], [0.4, 0.465]] as const) for (const y of [0.1, 0.3]) b.add(sph(0.016, 8, 6), 'metal', '#5c666d', { p: [x, y, z] });
    // tau rundt magen og over lokket, med en knute ingen har lært
    const R = '#e0c48a', lp: V3[] = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.max(Math.abs(c) / 0.53, Math.abs(s) / 0.5); lp.push([c * q, 0.17 + Math.sin(a * 3) * 0.022, s * q]); } b.add(tube(lp, 0.026, 120, 8), 'matte', R, {}, { paint: (x, y, z, c) => { if (Math.sin((x - z + y) * 90) > 0.3) c.multiplyScalar(0.72); } });
    b.add(tube([[0.3, 0.17, -0.5], [0.3, 0.41, -0.5], [0.29, 0.46, -0.42], [0.31, 0.45, 0.1], [0.29, 0.455, 0.42], [0.3, 0.4, 0.5], [0.3, 0.17, 0.5]], 0.024, 60, 8), 'matte', R, {}, { paint: (_x, y, z, c) => { if (Math.sin((z + y) * 90) > 0.3) c.multiplyScalar(0.72); } });
    b.add(lump(sph(0.062, 14, 10), 0.02, 30), 'matte', R, { p: [0.3, 0.19, -0.51] }); for (const s of [-1, 1]) b.add(tube([[0.3, 0.17, -0.52], [0.3 + s * 0.07, 0.1, -0.55], [0.3 + s * 0.1, -0.03, -0.53]], 0.017, 14, 6), 'matte', R);
    for (const [x, z, c] of [[-0.56, 0.16, '#ff7a1c'], [-0.57, -0.2, '#f6f3ea'], [0.57, 0.05, '#ff7a1c']] as const) b.add(lump(sph(0.105, 18, 14), 0.008, 12), 'gloss', c, { p: [x, 0.07, z], s: [1, 1.15, 1] });
    // stang, gaffateip og lampefot
    b.add(tube(CR, 0.026, 40, 10), 'wood', '#d8b27a', {}, { grain: 'y' }); for (const y of [0.5, 0.84]) b.add(cyl(0.036, 0.036, 0.07, 12), 'metal', '#b4bdc2', { p: [y < 0.6 ? 0.308 : 0.32, y, y < 0.6 ? 0.264 : 0.27] }); b.add(cyl(0.05, 0.036, 0.05, 14), 'metal', '#5c666d', { p: [0.424, 1.99, 0.158] });
  }));
  const st = { fg: '#1c1410', wobble: 0.5, font: '900 {}px "Stencil", "Arial Black", sans-serif' };
  bob.add(put(sign(['IKKE ÅPNE'], 0.72, 0.17, st), [-0.06, 0.295, -0.472], [0, Math.PI, 0]), put(sign(['IKKE ÅPNE'], 0.8, 0.17, st), [0.0, 0.295, 0.472]), put(sign(['PRØV'], 0.62, 0.17, st), [0.512, 0.295, 0], [0, Math.PI / 2, 0]), put(sign(['PRØV DA'], 0.66, 0.16, st), [-0.512, 0.295, 0], [0, -Math.PI / 2, 0]));
  // Noe der inne følger med
  const eyes = new Eyes([{ r: 0.05, p: [-0.185, 0.405, -0.415], pitch: 0.5, lid: '#2f6b4a', lidRest: 0.3 }, { r: 0.041, p: [-0.085, 0.4, -0.42], pitch: 0.5, lid: '#2f6b4a', lidRest: 0.3 }]); bob.add(eyes.group);
  const F = flagMesh(), flag = put(new THREE.Mesh(F.geo, F.m), [0.352, 1.6, 0.2], [0, -0.55, -0.08]); flag.castShadow = true; flag.frustumCulled = false; bob.add(flag);
  // Ingen ekte lyskilde: nye PointLights midt i spillet får alle materialer til å kompilere på nytt
  const bulb = new THREE.MeshBasicMaterial({ color: '#ff5a2a' }), bm = put(new THREE.Mesh(once('kasse:pære', () => sph(0.062, 16, 12)), bulb), [0.424, 2.055, 0.158]), h = put(halo('#ff7a3a', 4.2), [0.424, 2.055, 0.158]), h2 = put(halo('#ffc890', 0.7), [0.424, 2.055, 0.158]); bob.add(bm, h, h2); const off = Math.random() * 20, c0 = new THREE.Color('#ff5a2a'); let on = 0;
  return { group, update(dt, t) {
    flagT.value = t; t += off; bob.rotation.set(Math.sin(t * 1.15) * 0.1 + Math.sin(t * 2.3) * 0.03, Math.sin(t * 0.33) * 0.16, 0.09 + Math.sin(t * 0.93 + 1) * 0.11); bob.position.y = Math.sin(t * 1.5) * 0.045;
    const u = (t * 0.75) % 1; on = damp(on, u < 0.16 || (u > 0.27 && u < 0.43) ? 1 : 0, 26, dt); bulb.color.copy(c0).multiplyScalar(0.45 + on * 1.7); h.material.opacity = 0.02 + on * 0.6; h2.material.opacity = on * 0.8; eyes.lid = Math.sin(t * 0.5) > 0.75 ? 0.9 : 0; eyes.lookX = Math.sin(t * 0.7); eyes.update(dt, t);
  } };
}

/* ------------------------------------------------------------ dupp */
export function makeBobber(): THREE.Group {
  return bake('dupp', (b) => {
    b.add(sph(0.075, 22, 16), 'gloss', '#ffffff', { p: [0, 0.025, 0] }, { paint: (_x, y, _z, c) => { c.set(y > 0.028 ? '#ef3a24' : '#fbfaf2'); if (Math.abs(y - 0.028) < 0.009) c.set('#22252c'); } }); b.add(cyl(0.012, 0.017, 0.1, 10), 'gloss', '#fbfaf2', { p: [0, 0.135, 0] }); b.add(sph(0.019, 10, 8), 'gloss', '#ffd21f', { p: [0, 0.19, 0] }); b.add(cyl(0.007, 0.004, 0.07, 6), 'metal', '#5c666d', { p: [0, -0.075, 0] });
    for (const s of [-1, 1]) { b.add(sph(0.021, 12, 10), 'gloss', '#fffef6', { p: [s * 0.026, 0.055, -0.066] }, { ao: 0 }); b.add(sph(0.011, 10, 8), 'gloss', '#111116', { p: [s * 0.021, 0.053, -0.083] }, { ao: 0 }); } b.add(sph(0.011, 10, 8), 'gloss', '#3a0d14', { p: [0, 0.018, -0.0725] });
  });
}

/* ------------------------------------------------------------ fiskeplass og vrak, synlig på 150 m */
class Flock {
  readonly group = new THREE.Group(); private b: THREE.InstancedMesh; private w: THREE.InstancedMesh; private o = new THREE.Object3D(); private p = new THREE.Object3D(); private m = new THREE.Matrix4();
  constructor(private n: number, private h0: number, private R: number, private S: number) {
    const body = once('flokk:k', () => { const b = new Build(); b.add(warp(sph(0.13, 12, 9), (v) => { v.z *= 1.9; }, true), 'matte', '#ffffff'); b.add(sph(0.085, 10, 8), 'matte', '#ffffff', { p: [0, 0.07, -0.24] }); b.add(cone(0.035, 0.12, 7), 'matte', '#ffa61f', { p: [0, 0.055, -0.36], r: [-Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) b.add(sph(0.03, 8, 6), 'matte', '#15151a', { p: [s * 0.055, 0.1, -0.3] }); return b.geo(); });
    const wing = once('flokk:v', () => { const b = new Build(); b.add(warp(box(0.72, 0.03, 0.22, 0, 1), () => {}), 'matte', '#e9eef2', { p: [0.36, 0, 0] }, { paint: (x, _y, _z, c) => { if (x > 0.5) c.set('#3a3f48'); } }); const g = b.geo(); warp(g, (v) => { const u = v.x / 0.72; v.z = v.z * (1 - u * 0.75) + u * 0.12; v.y += Math.sin(u * 2.6) * 0.09; }); return g; });
    this.b = new THREE.InstancedMesh(body, mat('matte'), n); this.w = new THREE.InstancedMesh(wing, mat('thin'), n * 2); for (const m of [this.b, this.w]) { m.frustumCulled = false; this.group.add(m); } this.p.rotation.order = 'YXZ';
  }
  update(t: number) {
    for (let i = 0; i < this.n; i++) {
      const d = i % 2 ? -1 : 1, sp = 0.55 + (i % 3) * 0.13, a = d * t * sp + i * 2.4, r = this.R * (0.55 + (i * 7 % 5) * 0.14), dive = Math.max(0, Math.sin(t * 0.31 + i * 1.9) - 0.82) * 5.5, y = this.h0 * (0.6 + (i * 5 % 4) * 0.2) * (1 - dive * 0.8) + Math.sin(t * 1.1 + i) * 0.5 + 0.6, p = this.p;
      p.position.set(Math.cos(a) * r, y, Math.sin(a) * r); p.rotation.set(0, d > 0 ? -a + Math.PI : -a, d * 0.4); p.scale.setScalar(this.S); p.updateMatrix(); this.b.setMatrixAt(i, p.matrix);
      const f = Math.sin(t * 7 + i * 2) * (Math.sin(t * 0.7 + i * 1.3) > 0.2 ? 0.12 : 0.6) + 0.15; for (const s of [0, 1]) { this.o.position.set(s ? 0.07 : -0.07, 0.06, 0); this.o.rotation.set(0, s ? 0 : Math.PI, f); this.o.scale.set(1, 1, s ? 1 : -1); this.o.updateMatrix(); this.w.setMatrixAt(i * 2 + s, this.m.multiplyMatrices(p.matrix, this.o.matrix)); }
    }
    this.b.instanceMatrix.needsUpdate = true; this.w.instanceMatrix.needsUpdate = true;
  }
}
const jumper = () => once('hopper', () => { const b = new Build(); b.add(warp(sph(0.1, 14, 10), (v) => { v.z *= 2.4; v.x *= 0.6; if (v.z > 0) { v.y *= 1 - v.z * 2.6; v.x *= 1 - v.z * 2.6; } }, true), 'gloss', '#8fc3d8', {}, { paint: (_x, y, _z, c) => { if (y < -0.01) c.set('#f4fafa'); } }); b.add(extrude([[0.18, 0.015], [0.36, 0.14], [0.3, 0], [0.36, -0.14], [0.18, -0.015]], 0.015), 'gloss', '#4d7c92', { r: [0, -Math.PI / 2, 0] }); b.add(extrude([[-0.05, 0.08], [0.02, 0.17], [0.08, 0.07]], 0.012), 'gloss', '#4d7c92', { r: [0, -Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(sph(0.036, 10, 8), 'gloss', '#fffef6', { p: [s * 0.045, 0.035, -0.17] }, { ao: 0 }); b.add(sph(0.018, 8, 6), 'gloss', '#111', { p: [s * 0.066, 0.036, -0.192] }, { ao: 0 }); } return b.geo(); });
export function makeSpotMarker(kind: 'fisk' | 'vrak'): { group: THREE.Group; update(dt: number, t: number): void } {
  const group = new THREE.Group(), fl = new Flock(kind === 'fisk' ? 9 : 4, kind === 'fisk' ? 10 : 13, kind === 'fisk' ? 9 : 7, kind === 'fisk' ? 3.1 : 2.6), bub = new Puffs(22, '#f2fbfa'); group.add(fl.group, bub.mesh); const off = Math.random() * 20;
  if (kind === 'fisk') {
    const N = 4, im = new THREE.InstancedMesh(jumper(), mat('gloss'), N), o = new THREE.Object3D(); im.frustumCulled = false; group.add(im); o.rotation.order = 'YXZ';
    return { group, update(dt, t) {
      t += off; fl.update(t); if (bub.tick(dt, 13)) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 3.4; bub.emit(Math.cos(a) * r, -0.05, Math.sin(a) * r, 0, 0.35 + Math.random() * 0.4, 0, 0.7 + Math.random() * 0.5, 0.09 + Math.random() * 0.13); } bub.update(dt, 0.3);
      for (let i = 0; i < N; i++) { const c = t / (1.9 + i * 0.37) + i * 0.31, k = Math.floor(c), u = (c - k) * 1.9, a = k * 2.39 + i * 1.7, r = 1.2 + (k * 7 + i * 3) % 5 * 0.55, d = a + 1.2 + i; if (u > 1) { o.scale.setScalar(0.0001); o.position.set(0, -2, 0); } else { const l = (u - 0.5) * 2.0; o.position.set(Math.cos(a) * r - Math.sin(d) * l, 4 * u * (1 - u) * 1.35 - 0.25, Math.sin(a) * r - Math.cos(d) * l); o.rotation.set((0.5 - u) * 2.5, d, Math.sin(u * 20) * 0.3); o.scale.setScalar(1.9); } o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true;
    } };
  }
  const w = new THREE.Group(); w.add(bake('vrakmast', (b) => {
    b.add(cyl(0.1, 0.17, 8.4, 12), 'wood', '#8a6a4a', { p: [0, 2.6, 0] }, { grain: 'y', uvScale: 1.2 }); b.add(cyl(0.065, 0.085, 3.6, 10), 'wood', '#7d5c3c', { p: [0.05, 4.7, 0.08], r: [0, 0, Math.PI / 2 + 0.14] }, { grain: 'x', uvScale: 1.2 }); b.add(cyl(0.05, 0.07, 1.5, 10), 'wood', '#7d5c3c', { p: [0.5, 2.4, 0.08], r: [0, 0, Math.PI / 2 - 0.35] }, { grain: 'x', uvScale: 1.2 });
    b.add(lathe([[0.32, 0], [0.42, 0.55], [0.47, 0.56], [0.47, 0.5], [0.37, -0.05], [0, -0.05], [0, 0]], 16), 'wood', '#9a7550', { p: [0, 5.5, 0] }, { grain: 'y' }); for (const y of [0.12, 0.45]) b.add(tor(0.375 + y * 0.18, 0.025, 20, 6), 'rust', '#6d5a48', { p: [0, 5.5 + y, 0], r: [Math.PI / 2, 0, 0] });
    for (const [x, z] of [[-1.7, 0.1], [1.75, 0.1], [0.1, -1.3]] as const) b.add(tube([[0, 6.4, 0], [x * 0.6, 3.6, z], [x * 1.25, 0.3, z * 1.4], [x * 1.4, -0.8, z * 1.5]], 0.022, 18, 5), 'matte', '#5a4c38'); for (let i = 0; i < 9; i++) b.add(cyl(0.013, 0.013, 1.35 * (1 - i * 0.088) , 5), 'matte', '#5a4c38', { p: [0.95 - i * 0.086, 0.7 + i * 0.52, 0.1], r: [0, 0, Math.PI / 2 + 0.05] });
    b.add(warp(box(2.6, 0.7, 0.14, 0.02, 1), (v) => { v.y += Math.sin(v.x * 1.4) * 0.2; }), 'wood', '#6d5238', { p: [1.0, -0.02, 1.5], r: [0.3, 0.35, 0.3] }, { grain: 'x', uvScale: 1.2 }); b.add(box(1.7, 0.22, 0.1, 0.02), 'wood', '#7d5c3c', { p: [-1.5, 0.12, -0.9], r: [0, -0.8, 0.45] }, { grain: 'x', uvScale: 1.2 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.1 + i * 0.13; barnacle(b, [Math.cos(a) * 0.16, y, Math.sin(a) * 0.16], [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5], 2.4); } for (let i = 0; i < 6; i++) { const a = i * 1.1; weed(b, [[Math.cos(a) * 0.1, 0.9 + i * 0.12, Math.sin(a) * 0.1], [Math.cos(a) * 0.26, 0.6, Math.sin(a) * 0.26], [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24]], i % 2 ? '#4a6b2a' : '#5b6b23', 0.035); }
  }));
  const flag = put(new THREE.Group(), [0, 6.55, 0]); for (const q of [0, 1]) flag.add(put(sign(['FORSIKRET'], 1.7, 0.62, { bg: '#e8dfc8', fg: '#b3271c', wobble: 0.7 }), [0.87, 0, q ? -0.012 : 0.012], [0, q * Math.PI, 0])); w.add(flag);
  const sit = put(gullBody(), [0, 6.02, 0], [0, 0.6, 0], 1.9); addGullEyes(sit); w.add(sit); group.add(w); w.scale.setScalar(1.6);
  return { group, update(dt, t) { t += off; fl.update(t); w.rotation.set(0.1 + Math.sin(t * 0.7) * 0.035, 0.4, -0.2 + Math.sin(t * 0.53) * 0.04); w.position.y = Math.sin(t * 0.9) * 0.12; flag.rotation.y = Math.sin(t * 2.1) * 0.35 - 0.4; if (bub.tick(dt, 7)) { const a = Math.random() * TAU, r = Math.random() * 1.8; bub.emit(Math.cos(a) * r, -0.05, Math.sin(a) * r, 0, 0.3 + Math.random() * 0.4, 0, 0.8, 0.08 + Math.random() * 0.12); } bub.update(dt, 0.3); } };
}

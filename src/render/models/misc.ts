// Løse ting: vrakgods, miner, måka, duppen og merkene på gode fiskeplasser.
import * as THREE from 'three';
import type { LootId } from '../../sim/content';
import { Build, Puffs, bake, box, cap, cone, cyl, damp, extrude, halo, lathe, lump, mat, once, put, sign, sph, tor, tube, warp, TAU, type V3 } from './kit';
import { addGullEyes, gullBody, gullFeet, makeHat } from './hats';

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
export function makeGull(): { group: THREE.Group; update(dt: number, t: number, speed: number): void } {
  const group = new THREE.Group(), body = new THREE.Group(), b = gullBody(), feet = gullFeet(); b.position.y = -0.2; feet.position.set(0, -0.2, 0.16); feet.rotation.x = 1.25; body.add(b, feet); const eyes = addGullEyes(b), hat = put(makeHat('sydvest', '#f2b41c'), [0, 0.51, -0.135], [0.05, 0, 0.08], 0.42); b.add(hat); group.add(body);
  const W: [THREE.Group, THREE.Group][] = []; for (const s of [-1, 1]) { const w = new THREE.Group(), tip = new THREE.Group(); w.position.set(s * 0.1, 0.05, -0.01); w.scale.x = s; w.add(wingGeo()); tip.position.x = 0.29; tip.add(tipGeo()); w.add(tip); body.add(w); W.push([w, tip]); }
  const ph0 = Math.random() * 9; let ph = ph0, tilt = 0, ly = NaN, vy = 0;
  return { group, update(dt, t, speed) {
    dt = Math.min(dt, 0.1); if (dt > 0) { if (ly === ly) vy = damp(vy, (group.position.y - ly) / dt, 5, dt); ly = group.position.y; } const glide = speed > 3 && Math.sin(t * 0.8 + ph0) > 0.35 && vy < 0.6 ? 1 : 0; ph += dt * (glide ? 1.5 : 9 + Math.min(6, speed * 0.5) + Math.max(0, vy) * 2.5);
    const f = Math.sin(ph), a = glide ? 0.12 + f * 0.05 : f * 0.75 + 0.12; for (const [w, tip] of W) { w.rotation.z = (w.scale.x > 0 ? 1 : -1) * a; tip.rotation.z = glide ? -0.18 : Math.sin(ph - 0.9) * 0.6; }
    tilt = damp(tilt, Math.min(0.35, speed * 0.05), 4, dt); body.rotation.set(-0.25 + tilt * 0.9 - Math.max(-0.4, Math.min(0.4, vy * 0.12)) * -1, 0, Math.sin(t * 1.3 + ph0) * 0.06); body.position.y = glide ? 0 : -Math.cos(ph) * 0.04; b.rotation.x = 0.2; feet.rotation.x = 1.25 + Math.sin(t * 7) * 0.15; eyes.update(dt, t);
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
  const group = new THREE.Group(), fl = new Flock(kind === 'fisk' ? 9 : 4, kind === 'fisk' ? 10 : 13, kind === 'fisk' ? 9 : 7, kind === 'fisk' ? 3.1 : 2.6), bub = new Puffs(22, '#f2fbfa', 1); group.add(fl.group, bub.mesh); const off = Math.random() * 20;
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

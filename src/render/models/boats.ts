// Jolla og Sjarken. Målene kommer fra sim/boats.ts, og alt som er en `box` der står på samme sted her.
import * as THREE from 'three';
import { BOATS, type BoatKind } from '../../sim/boats';
import type { BoatModel } from '../api';
import { Build, Puffs, bake, box, cap, clamp, cone, cyl, damp, extrude, grid, lathe, lump, mat, meshes, noise3, once, put, sign, sph, tor, tube, warp, TAU, type V3 } from './kit';
import { Bilge, Catch, Damage, Hull, Lamp, Outboard, Upgrades, lidMat } from './boatkit';

function lid(h: Hull): THREE.Mesh { const m = new THREE.Mesh(h.plate(h.def.gunwaleY, h.cfg.th * 0.5), lidMat()); m.renderOrder = 2; return m; }

/* =============================================================== JOLLA */
function jolleHull(h: Hull): THREE.Group {
  return bake('jolle', (b) => {
    const d = h.def, th = h.cfg.th, L = d.length / 2, v = new THREE.Vector3();
    // Klinkbygd, hvert bord malt av en ny eier.
    const cols = ['#e9e2cf', '#5fa9a4', '#d9d0b8', '#4f958f', '#e2d8c0'], fs = [0, 0.2, 0.4, 0.6, 0.79, 1];
    for (let i = 0; i < 5; i++) { h.strake(b, fs[i]!, fs[i + 1]!, th, th + (i < 4 ? 0.02 : 0), 'paint', cols[i]!); if (i < 4) h.strake(b, fs[i + 1]! - 0.001, fs[i + 1]! + 0.012, th + 0.02, th - 0.004, 'wood', '#8a6240', false, 1); }
    h.strake(b, 0, 0.98, 0, 0, 'wood', '#b98a5c', true, 8);
    h.rail(b, [[-0.025, 0.018], [-0.015, 0.03], [0.075, 0.03], [0.09, 0.016], [0.09, -0.03], [0.07, -0.042], [-0.02, -0.035]], 'wood', '#a86f3e');
    // Dørk av bord som aldri passet
    b.add(h.plate(d.deckY - 0.03, th * 0.4), 'matte', '#2c2320'); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.178, w = 0.17, ax = Math.abs(x) + w * 0.5; const z0 = Math.max(-1.24, h.front(d.deckY, ax)); let z1 = L - 0.01; while (z1 > 0 && h.at(h.idx(z1, 1), d.deckY, 0).x < ax) z1 -= 0.03; b.add(box(w, 0.028, z1 - z0, 0.006), 'wood', ['#a87c50', '#b98d60', '#9a6f46'][i * 5 % 3]!, { p: [x, d.deckY - 0.014, (z0 + z1) / 2] }); }
    // Spant
    for (const z of [-0.95, -0.4, 0.1, 0.6, 1.25]) for (const s of [-1, 1]) { const p: V3[] = []; for (const y of [0.45, 0.3, 0.12, 0.0]) { h.at(h.idx(z, s), y, -0.008, v); p.push([v.x, y, v.z]); } b.add(tube(p, 0.021, 14, 6), 'wood', '#96683d'); }
    // Tofter
    for (const [n, c] of [['tofte-for', '#5fa9a4'], ['tofte-akter', '#c9a06c']] as const) { const q = d.boxes.find((x) => x.name === n)!, z = (q.min[2] + q.max[2]) / 2, w = h.at(h.idx(z, 1), 0.17, 0).x * 2 - 0.01; b.add(box(w, 0.045, q.max[2] - q.min[2], 0.012), n === 'tofte-for' ? 'paint' : 'wood', c, { p: [0, q.max[1] - 0.0225, z] }, { grain: 'x' }); for (const s of [-1, 1]) b.add(box(0.05, 0.17, 0.19, 0.01), 'wood', '#8f6238', { p: [s * 0.42, 0.075, z] }, { grain: 'y' }); }
    // Fiskestampen fyller hele baugen
    const q = d.boxes.find((x) => x.name === 'stamp')!, zA = q.max[2], yT = q.max[1], B = '#3f7fb8', w = h.at(h.idx(zA, 1), 0.15, 0).x;
    b.add(warp(box(w * 2 - 0.01, yT - d.deckY - 0.02, 0.035, 0.012), (q2) => { const lim = h.at(h.idx(zA - 0.035, 1), q2.y + (yT + d.deckY) / 2 - 0.01, -0.006).x; q2.x = Math.max(-lim, Math.min(lim, q2.x)); }), 'gloss', B, { p: [0, (yT + d.deckY) / 2 - 0.01, zA - 0.0175] }, { paint: (x, y, _z, c) => { const n = noise3(x * 9, y * 14, 2); if (n > 0.35) c.lerp(new THREE.Color('#9cc4dc'), 0.5); if (y < 0.05) c.multiplyScalar(0.7); } });
    for (let i = -2; i <= 2; i++) b.add(box(0.035, 0.27, 0.02, 0.008), 'gloss', '#3772a8', { p: [i * 0.27, 0.14, zA] });
    { const rows: V3[][] = [[], [], [], []], hg = new THREE.Vector3(); for (let i = 0; i <= 24; i++) { const u = i / 24 * 2 - 1, zi = zA + (-L - zA) * (1 - Math.abs(u) ** 1.6), fi = h.idx(zi, u < 0 ? 1 : -1); h.at(fi, yT, 0.01, hg); const ix = hg.x * 0.84, iz = zA - 0.075 + (hg.z - zA + 0.02) * 0.86; rows[0]!.push([hg.x, yT, hg.z]); rows[1]!.push([ix, yT, iz]); rows[2]!.push([ix * 0.985, yT - 0.014, iz + 0.006]); rows[3]!.push([ix * 0.95, 0.205, iz + 0.022]); } b.add(grid(rows, false), 'gloss', B, {}, { ao: 0.1 }); }
    b.add(box(w * 2 - 0.02, 0.03, 0.085, 0.012), 'gloss', '#4f93cc', { p: [0, yT - 0.015, zA - 0.042] }); b.add(box(w * 1.75, 0.2, 0.012, 0), 'gloss', '#2b5c88', { p: [0, 0.21, zA - 0.08] });
    b.add(lump(h.plate(0.235, -0.07, zA - 0.07, -1.45), 0.0, 9), 'matte', '#dcebf2'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.06 + (i % 7) * 0.075, x = Math.cos(a) * r * 1.05, z = -1.43 + Math.sin(a) * r * 0.42; b.add(box(0.05, 0.035, 0.045, 0.008), 'gloss', i % 3 ? '#eef8fc' : '#cfe4ee', { p: [x, 0.245, z], r: [a, a * 1.7, a * 0.6] }); }
    // Gaffateip, viktigste konstruksjonselement
    for (const [z, s, y, r] of [[0.35, 1, 0.33, 0.2], [-1.42, -1, 0.3, -0.35], [1.2, -1, 0.35, 0.5], [-1.25, 1, 0.4, 0.15]] as const) { h.at(h.idx(z, s), y, th + 0.019, v); const v2 = h.at(h.idx(z + 0.1, s), y, th + 0.019); const yaw = Math.atan2(-(v2.z - v.z), v2.x - v.x); b.at({ p: [v.x, v.y, v.z], r: [0, yaw, 0] }, () => { b.add(box(0.3, 0.062, 0.008, 0.002), 'metal', '#b4bdc2', { r: [0, 0, r] }); b.add(box(0.24, 0.062, 0.009, 0.002), 'metal', '#a4aeb4', { r: [0, 0, r + 1.1] }); }); }
    b.add(box(0.27, 0.05, 0.01, 0.003), 'metal', '#aab4ba', { p: [0.2, yT - 0.12, zA + 0.012], r: [0, 0, -0.4] });
    // Bøtte, årer, tau, taperull, kjøl
    b.at({ p: [-0.52, d.deckY, 1.42], r: [0, 0.5, 0.05] }, () => { b.add(lathe([[0, 0.0], [0.095, 0], [0.13, 0.2], [0.14, 0.205], [0.14, 0.215], [0.122, 0.21], [0.088, 0.012], [0, 0.012]], 24), 'gloss', '#d8402c'); b.add(tube([[-0.13, 0.19, 0], [-0.12, 0.26, 0.06], [0, 0.29, 0.1], [0.12, 0.26, 0.06], [0.13, 0.19, 0]], 0.006, 20, 6), 'metal', '#c9d2d6'); });
    b.at({ p: [0.69, 0.245, 0.02], r: [0, 0.015, 0] }, () => { b.add(cyl(0.02, 0.02, 1.7, 10), 'wood', '#cfa26a', { r: [Math.PI / 2, 0, 0] }); b.add(box(0.11, 0.018, 0.42, 0.008), 'paint', '#e4392b', { p: [0, 0, -0.95] }); b.add(box(0.114, 0.021, 0.06, 0.008), 'metal', '#aab4ba', { p: [0, 0, -0.62] }); });
    for (let i = 0; i < 4; i++) b.add(tor(0.1 - i * 0.006, 0.014, 24, 7), 'matte', i % 2 ? '#d8c08a' : '#c9ae74', { p: [0.5 + i * 0.004, d.deckY + 0.014 + i * 0.022, 1.38], r: [Math.PI / 2, 0, 0] });
    b.add(tor(0.045, 0.017, 20, 8), 'metal', '#aab4ba', { p: [0.3, 0.22, 0.86], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.4] });
    h.spine(b, 'wood', '#7d5836', 0.055, 0.075, L - 0.02);
    // Lanternestang av kosteskaft
    const [lx, ly, lz] = d.lights[0]!; b.add(cyl(0.018, 0.022, 0.6, 10), 'wood', '#cfa26a', { p: [lx, 0.6, lz - 0.09], r: [-0.04, 0, 0] }, { grain: 'y' }); b.add(tube([[lx, 0.88, lz - 0.09], [lx, 1.1, lz - 0.09], [lx, 1.13, lz - 0.03], [lx, 1.1, lz]], 0.009, 20, 7), 'metal', '#5c666d'); b.add(box(0.08, 0.05, 0.07, 0.01), 'metal', '#aab4ba', { p: [lx, 0.52, lz - 0.09] });
    b.add(cyl(0.05, 0.062, 0.03, 14), 'metal', '#d8402c', { p: [lx, ly - 0.075, lz] }); b.add(lathe([[0, 0.05], [0.025, 0.045], [0.062, 0.0], [0.062, -0.012], [0, -0.012]], 16), 'metal', '#d8402c', { p: [lx, ly + 0.085, lz] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; b.add(cyl(0.004, 0.004, 0.15, 5), 'metal', '#5c666d', { p: [lx + Math.cos(a) * 0.055, ly, lz + Math.sin(a) * 0.055] }); } b.add(tor(0.03, 0.005, 14, 5), 'metal', '#5c666d', { p: [lx, ly + 0.15, lz] });
  });
}
function makeJolle(): BoatModel {
  const d = BOATS.jolle, group = new THREE.Group(), h = new Hull(d, { sheer: 0.11, sheerPow: 2, stern: 0.03, boxy: 6, rake: 0.1, th: 0.045 }), L = d.length / 2;
  group.add(jolleHull(h)); const lk = lid(h); group.add(lk);
  // Navnet ble malt i grov sjø
  group.add(h.decal(sign(['JOLLa'], 0.95, 0.2, { fg: '#b3271c', wobble: 1.5 }), -1, -1.15, -0.2, (z) => h.top(z) - 0.24, 0.17), h.decal(sign(['JOLLa'], 0.95, 0.2, { fg: '#b3271c', wobble: 1.5 }), 1, -0.2, -1.15, (z) => h.top(z) - 0.24, 0.17));
  group.add(put(sign(['TIL SALGS 500,-', '400,-  GRATIS'], 0.62, 0.2, { bg: '#e9dfc2', fg: '#2b2a33', wobble: 0.8 }), [-0.48, 0.32, L + 0.071], [0, 0, 0.04]));
  group.add(put(sign(['FISK', 'maks 25 kg. Vær realistisk'], 0.5, 0.15, { fg: '#f4f7f2', wobble: 0.35 }), [-0.24, 0.13, -1.162]));
  const bilge = new Bilge(h), dmg = new Damage(h, [[0.45, -1, 0.1], [-0.5, 1, 0.12], [1.05, 1, 0.08], [-0.2, -1, 0.16], [0.9, -1, 0.14]]), motor = new Outboard(L + 0.045), lamp = new Lamp(group, [0, 1.95, -1.45], '#ffd3a0', 2.7, 10, 0.036, 0.1, 0.8, d.lights[0]!);
  const cat = new Catch(d.holdN, (i) => { const a = i * 2.4 + 0.6, r = 0.12 + (i % 4) * 0.085; return { p: [Math.cos(a) * r * 1.25, 0.31, -1.43 + Math.sin(a) * r * 0.55], r: [Math.sin(a) * 0.4, a, Math.cos(a) * -0.45], s: 1.05 + (i % 3) * 0.16 }; });
  const up = new Upgrades(h, { s: [-0.95, -0.55, 0.3, 0.72, 1.15, 1.5], p: [-0.95, -0.55, -0.05, 0.72, 1.15, 1.5] }, { z: 0.4, side: -1 }, 0.1, 0.2);
  group.add(bilge.group, dmg.group, motor.group, cat.group, up.group);
  return { group, update(b, dt, t, night, u) { dt = Math.min(dt, 0.1); lk.visible = !b.capsized && b.water < 0.985; bilge.update(b, dt, t); dmg.update(b, t); motor.update(b, dt, t, u.naboensmotor ?? 0); cat.update(b.capsized ? 0 : b.hold, dt, t); up.update(u, b, dt, t); lamp.update(b.capsized || b.water > 0.97 ? 0 : night, t); } };
}

/* =============================================================== SJARKEN */
const glass = () => once('rute', () => new THREE.MeshStandardMaterial({ color: '#6fa8b8', roughness: 0.06, metalness: 0.35 }));
function sjarkHull(h: Hull): THREE.Group {
  return bake('sjark', (b) => {
    const d = h.def, th = h.cfg.th, v = new THREE.Vector3(), D = d.deckY, W = '#f4f1e6', BL = '#2766a8', bx = (n: string) => d.boxes.find((x) => x.name === n)!;
    h.strake(b, 0, 0.17, th, th, 'paint', BL); h.strake(b, 0.17, 0.44, th, th, 'paint', W, false, 5); h.strake(b, 0.44, 0.5, th, th, 'paint', '#e4e0d2'); h.strake(b, 0.5, 1, th, th, 'paint', '#a8402f', false, 8); h.strake(b, 0, 0.72, 0, 0, 'paint', '#dfe6e2', true, 7);
    h.rail(b, [[-0.05, 0.02], [-0.03, 0.045], [0.12, 0.045], [0.145, 0.02], [0.145, -0.04], [0.12, -0.06], [-0.04, -0.05]], 'wood', '#9a5f34'); const R = (dy: number, c: string, r: number) => h.rail(b, [[th - 0.01, r], [th + r, r * 0.6], [th + r * 1.3, 0], [th + r, -r * 0.6], [th - 0.01, -r]], 'paint', c, (z) => h.top(z) - dy); R(0.31, '#e9b93a', 0.03);
    // Dekk
    b.add(h.plate(D - 0.02, th * 0.4), 'matte', '#33271f'); for (let i = 0; i < 17; i++) { const x = (i - 8) * 0.198, w = 0.187, ax = Math.abs(x) + w * 0.5; const L = d.length / 2; const z0 = h.front(D, ax) - 0.03; let z1 = L - 0.01; while (z1 > 0 && h.at(h.idx(z1, 1), D, 0.03).x < ax) z1 -= 0.04; if (z1 - z0 > 0.2) b.add(box(w, 0.024, z1 - z0, 0.005), 'wood', ['#b58e63', '#c29b70', '#a88058'][i * 5 % 3]!, { p: [x, D - 0.012, (z0 + z1) / 2] }); }
    for (let z = -3.6; z < 4.4; z += 0.8) for (const s of [-1, 1]) { const p: V3[] = []; for (const y of [0.98, 0.7, D]) { h.at(h.idx(z, s), y, -0.01, v); p.push([v.x, y, v.z]); } b.add(tube(p, 0.032, 8, 6), 'paint', '#cfd8d4'); }
    // Spygatt
    for (const z of [-0.2, 2.2, 3.4]) for (const s of [-1, 1]) { h.at(h.idx(z, s), D + 0.07, th + 0.006, v); b.add(box(0.014, 0.07, 0.26, 0.004), 'matte', '#22252c', { p: [v.x, v.y, v.z], r: [0, s * -0.02 * z, 0] }); }
    // Styrhus
    const q = bx('styrhus'), x1 = q.max[0], z0 = q.min[2], z1 = q.max[2], yT = q.max[1], zc = (z0 + z1) / 2, dz = z1 - z0; b.add(box(x1 * 2, yT - D - 0.06, dz, 0.05, 3), 'paint', W, { p: [0, (D + yT - 0.06) / 2, zc] }, { grain: 'y' }); b.add(box(x1 * 2 + 0.012, 0.5, dz + 0.012, 0.03), 'paint', BL, { p: [0, D + 0.25, zc] }); b.add(box(x1 * 2 + 0.03, 0.04, dz + 0.03, 0.01), 'wood', '#9a5f34', { p: [0, D + 0.52, zc] });
    b.add(warp(box(x1 * 2 + 0.24, 0.09, dz + 0.3, 0.035, 4), (p) => { p.y += 0.03 * (1 - (p.x / 0.97) ** 2); }), 'paint', BL, { p: [0, yT - 0.045, zc - 0.03] });
    const fr = (w: number, hh: number, p: V3, r: V3) => b.at({ p, r }, () => { for (const s of [-1, 1]) { b.add(box(0.045, hh + 0.09, 0.05, 0.01), 'wood', '#9a5f34', { p: [s * (w / 2 + 0.02), 0, 0] }); b.add(box(w + 0.09, 0.045, 0.05, 0.01), 'wood', '#9a5f34', { p: [0, s * (hh / 2 + 0.02), 0] }); } });
    for (const x of [-0.5, 0, 0.5]) fr(0.4, 0.55, [x, 2.0, z0], [0, 0, 0]); for (const s of [-1, 1]) for (const z of [-2.05, -1.2]) fr(0.6, 0.55, [s * x1, 2.0, z], [0, Math.PI / 2, 0]); for (const x of [-0.52, 0.52]) fr(0.42, 0.42, [x, 2.12, z1], [0, 0, 0]);
    // Rattet på akterveggen, med instrumenter ingen har kalibrert
    b.add(box(0.5, 0.34, 0.05, 0.02), 'wood', '#8a5a34', { p: [0, 1.72, z1 + 0.015] }, { grain: 'x' }); for (const [x, r] of [[-0.15, 0.07], [0.03, 0.055], [0.17, 0.045]] as const) { b.add(tor(r, 0.012, 20, 8), 'metal', '#d9b04a', { p: [x, 1.74, z1 + 0.045] }); b.add(cyl(r, r, 0.014, 20), 'matte', '#fbf6e2', { p: [x, 1.74, z1 + 0.04], r: [Math.PI / 2, 0, 0] }); b.add(box(0.008, r * 0.85, 0.006, 0), 'gloss', '#c22a1c', { p: [x + r * 0.2, 1.74 + r * 0.2, z1 + 0.05], r: [0, 0, -0.8 + x * 6] }); } b.add(cyl(0.05, 0.06, 0.09, 14), 'metal', '#d9b04a', { p: [0, 1.25, z1 + 0.03], r: [Math.PI / 2, 0, 0] });
    b.add(box(0.1, 0.16, 0.05, 0.015), 'metal', '#5c666d', { p: [0.42, 1.25, z1 + 0.02] }); b.add(cap(0.014, 0.12, 8), 'metal', '#c9d2d6', { p: [0.42, 1.35, z1 + 0.08], r: [0.7, 0, 0] }); b.add(sph(0.032, 12, 10), 'gloss', '#e4392b', { p: [0.42, 1.41, z1 + 0.13] });
    // Periskop, siden noen satte rattet på feil side
    b.add(tube([[-0.42, 1.5, z1 + 0.12], [-0.44, 1.52, z1 + 0.05], [-0.72, 1.62, z1 + 0.05], [-0.78, 1.8, z1 + 0.05], [-0.78, 2.12, z1 + 0.05]], 0.03, 24, 10), 'metal', '#8d9aa2'); b.add(tube([[-0.78, 2.08, z1 + 0.05], [-0.92, 2.2, z1 + 0.03], [-0.92, 2.33, z1 - 0.03], [-0.9, 2.35, z1 - 0.16]], 0.036, 16, 12), 'metal', '#8d9aa2'); b.add(cyl(0.04, 0.05, 0.05, 14), 'rubber', '#22252c', { p: [-0.42, 1.5, z1 + 0.14], r: [Math.PI / 2, 0, 0] });
    // Mast, bom og stag
    // Alt på taket står langs styrbord kant, så rormannen på barkrakken ser rett frem.
    const mx = 0.8, mz = -2.25, my = yT + 0.62; b.add(cyl(0.018, 0.028, 0.86, 12), 'wood', '#d8b27a', { p: [mx, yT + 0.36, mz] }, { grain: 'y' }); b.add(cyl(0.05, 0.06, 0.05, 12), 'metal', '#5c666d', { p: [mx, yT + 0.01, mz] }); b.add(box(0.3, 0.026, 0.026, 0.008), 'wood', '#c99a62', { p: [mx, yT + 0.45, mz] }, { grain: 'x' }); b.add(cyl(0.038, 0.032, 0.035, 14), 'metal', '#5c666d', { p: [mx, my - 0.055, mz] }); b.add(cone(0.045, 0.05, 14), 'metal', '#d8402c', { p: [mx, my + 0.065, mz] });
    b.add(tube([[mx, my - 0.05, mz], [mx * 0.62, (my + h.top(-4.5)) / 2 - 0.03, (mz - 4.5) / 2], [0.06, h.top(-4.5) + 0.05, -4.52]], 0.004, 12, 4), 'matte', '#3c3a33');
    for (const [x, l] of [[0.68, 0.5], [0.74, 0.32]] as const) b.add(cyl(0.003, 0.006, l, 5), 'metal', '#dfe5e8', { p: [x, yT + l / 2, -2.38], r: [0, 0, -0.06] });
    b.add(box(0.26, 0.06, 0.06, 0.02), 'gloss', '#fbfbf7', { p: [-0.6, yT + 0.1, -2.2] }); b.add(cyl(0.04, 0.06, 0.1, 12), 'paint', W, { p: [-0.6, yT + 0.03, -2.2] });
    // Lyskaster under takskjegget, eksosrør på taket
    b.add(cyl(0.014, 0.014, 0.1, 8), 'metal', '#5c666d', { p: [0.74, 2.52, z1 + 0.09] }); b.add(lathe([[0, 0.075], [0.04, 0.07], [0.075, 0.0], [0.08, -0.025], [0.068, -0.025], [0.03, 0.045], [0, 0.045]], 20), 'metal', '#d9b04a', { p: [0.74, 2.45, z1 + 0.1], r: [-0.6, 0, 0] });
    b.add(cyl(0.04, 0.048, 0.34, 14), 'rust', '#8d9aa2', { p: [0.78, yT + 0.14, -1.05] }); b.add(cyl(0.052, 0.052, 0.04, 14), 'rust', '#c22a1c', { p: [0.78, yT + 0.25, -1.05] }); b.add(cyl(0.034, 0.034, 0.01, 12), 'matte', '#15151a', { p: [0.78, yT + 0.312, -1.05] });
    // Livbøye på veggen
    b.add(tor(0.23, 0.062, 34, 12), 'gloss', '#fbfaf2', { p: [x1 + 0.055, 1.25, -1.62], r: [0, Math.PI / 2, 0] }, { paint: (_x, y, z, c) => { if (Math.sin(Math.atan2(y - 1.25, z + 1.62) * 4) > 0.35) c.set('#e4392b'); } });
    // Fiskekasse
    const k = bx('kasse'), kw = k.max[0] - k.min[0], kd = k.max[2] - k.min[2], kh = k.max[1] - D, kz = (k.min[2] + k.max[2]) / 2; for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { b.add(box(kw, kh / 3 - 0.012, 0.035, 0.008), 'wood', ['#c99a62', '#b5834f', '#d2a873'][i]!, { p: [0, D + kh / 3 * (i + 0.5), kz + s * (kd / 2 - 0.0175)] }, { grain: 'x' }); b.add(box(0.035, kh / 3 - 0.012, kd - 0.07, 0.008), 'wood', ['#b5834f', '#d2a873', '#c99a62'][i]!, { p: [s * (kw / 2 - 0.0175), D + kh / 3 * (i + 0.5), kz] }); } for (const s2 of [-1, 1]) b.add(box(0.06, kh, 0.06, 0.01), 'wood', '#8a5a34', { p: [s * (kw / 2 - 0.05), D + kh / 2, kz + s2 * (kd / 2 - 0.05)] }, { grain: 'y' }); }
    b.add(box(kw - 0.07, 0.04, kd - 0.07, 0), 'matte', '#dcebf2', { p: [0, k.max[1] - 0.17, kz] }); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60); b.add(box(0.07, 0.05, 0.06, 0.012), 'gloss', i % 3 ? '#eef8fc' : '#cfe4ee', { p: [clamp(Math.cos(a) * r * 0.85, -1, 1) * (kw / 2 - 0.1), k.max[1] - 0.142, kz + clamp(Math.sin(a) * r * 0.9, -1, 1) * (kd / 2 - 0.1)], r: [a, a * 1.7, a * 0.6] }); }
    // Winsj med galge
    const w = bx('winsj'), wx = (w.min[0] + w.max[0]) / 2, wz = (w.min[2] + w.max[2]) / 2; b.add(box(0.42, 0.07, 0.42, 0.015), 'metal', '#5c666d', { p: [wx, D + 0.035, wz] }); for (const s of [-1, 1]) b.add(extrude([[-0.19, 0], [0.19, 0], [0.09, 0.8], [-0.09, 0.8]], 0.04, 0.008), 'rust', '#4f9a63', { p: [wx + s * 0.19, D + 0.05, wz], r: [0, Math.PI / 2, 0] });
    b.add(tube([[wx, 1.1, wz], [wx + 0.05, 1.75, wz], [wx + 0.25, 2.1, wz], [wx + 0.78, 2.12, wz]], 0.042, 26, 10), 'rust', '#4f9a63'); b.add(cyl(0.07, 0.07, 0.05, 16), 'metal', '#d9b04a', { p: [wx + 0.78, 2.05, wz], r: [Math.PI / 2, 0, 0] }); b.add(tube([[wx, 0.98, wz - 0.12], [wx + 0.35, 1.6, wz], [wx + 0.74, 2.11, wz]], 0.01, 10, 5), 'matte', '#d8c08a'); b.add(cyl(0.008, 0.008, 0.42, 5), 'matte', '#d8c08a', { p: [wx + 0.85, 1.83, wz] }); b.add(tor(0.05, 0.014, 18, 8, Math.PI * 1.4), 'metal', '#dfe5e8', { p: [wx + 0.85, 1.57, wz], r: [0, 0, 2.4] });
    // Benk, tauverk, ankerspill, pullerter
    const n = bx('hekkbenk'); b.add(box(2, 0.05, n.max[2] - n.min[2], 0.012), 'wood', '#c29b70', { p: [0, n.max[1] - 0.025, (n.min[2] + n.max[2]) / 2] }, { grain: 'x' }); b.add(box(1.94, n.max[1] - D - 0.05, 0.03, 0.006), 'paint', BL, { p: [0, (D + n.max[1] - 0.05) / 2, n.min[2] + 0.03] }); for (const s of [-1, 1]) b.add(box(0.03, n.max[1] - D - 0.05, n.max[2] - n.min[2] - 0.02, 0.006), 'paint', BL, { p: [s * 0.97, (D + n.max[1] - 0.05) / 2, (n.min[2] + n.max[2]) / 2] });
    for (let i = 0; i < 5; i++) b.add(tor(0.19 - i * 0.008, 0.022, 28, 8), 'matte', i % 2 ? '#4f9ab8' : '#3f86a4', { p: [-1.18 + i * 0.006, D + 0.022 + i * 0.036, 3.35], r: [Math.PI / 2, 0, 0] });
    b.add(cyl(0.09, 0.11, 0.24, 14), 'rust', '#6d787e', { p: [0, D + 0.12, -3.55] }); b.add(cyl(0.13, 0.13, 0.03, 16), 'rust', '#6d787e', { p: [0, D + 0.25, -3.55] }); for (const s of [-1, 1]) { b.add(cyl(0.045, 0.045, 0.2, 12), 'metal', '#5c666d', { p: [s * 1.6, 1.13, 3.75] }); b.add(cyl(0.06, 0.06, 0.03, 12), 'metal', '#5c666d', { p: [s * 1.6, 1.23, 3.75] }); }
    // Dekk (av den andre typen) som fendere
    for (const z of [-2.3, -0.6, 1.1, 2.8]) for (const s of [-1, 1]) { h.at(h.idx(z, s), 0.42, th + 0.1, v); const v2 = h.at(h.idx(z + 0.1, s), 0.42, th + 0.1), yaw = Math.atan2(v2.x - v.x, v2.z - v.z) + Math.PI / 2; b.add(tor(0.2, 0.085, 28, 12), 'rubber', '#26282d', { p: [v.x, v.y, v.z], r: [0, yaw, 0] }, { paint: (_x, y, zz, c) => { if (Math.sin(Math.atan2(y - v.y, zz - v.z) * 26) > 0.5) c.multiplyScalar(0.6); } }); const tp = h.top(z); b.add(tube([[v.x, v.y + 0.2, v.z], [v.x - s * 0.02, tp + 0.03, v.z], [v.x - s * 0.18, tp + 0.05, v.z], [v.x - s * 0.24, tp - 0.06, v.z]], 0.011, 14, 5), 'matte', '#d8c08a'); }
    // Kjøl, ror, flaggstang, stevn
    h.spine(b, 'paint', '#7d2f22', 0.11, 0.17, d.length / 2);
    { const S = d.length / 2, kb = d.bottomY; b.add(box(0.06, 0.98, 0.36, 0.02), 'paint', '#7d2f22', { p: [0, -0.42, S + 0.56] }); b.add(box(0.1, 0.07, 0.62, 0.015), 'paint', '#7d2f22', { p: [0, kb - 0.13, S + 0.28] }); b.add(cyl(0.028, 0.028, 1.1, 10), 'metal', '#8d9aa2', { p: [0, -0.35, S + 0.38] }); b.add(box(0.1, 0.06, 0.4, 0.015), 'metal', '#8d9aa2', { p: [0, 0.12, S + 0.22] }); b.add(cyl(0.042, 0.05, 0.3, 12), 'metal', '#b9a05a', { p: [0, -0.5, S + 0.1], r: [Math.PI / 2, 0, 0] }); } b.add(cyl(0.016, 0.02, 1.1, 8), 'wood', '#d8b27a', { p: [0.9, 1.6, 4.72], r: [0.2, 0, 0] }); b.add(sph(0.032, 10, 8), 'gloss', '#d9b04a', { p: [0.9, 2.14, 4.83] });
    b.add(box(0.7, 0.05, 0.6, 0.015), 'paint', BL, { p: [0, D + 0.045, -3.05] }); b.add(tor(0.05, 0.012, 14, 6), 'metal', '#d9b04a', { p: [0, D + 0.075, -2.9], r: [Math.PI / 2, 0, 0] });
  });
}
const flagTex = () => once('flagg', () => { const c = document.createElement('canvas'); c.width = 220; c.height = 160; const g = c.getContext('2d')!; g.fillStyle = '#ba2434'; g.fillRect(0, 0, 220, 160); g.fillStyle = '#fbfaf2'; g.fillRect(60, 0, 40, 160); g.fillRect(0, 60, 220, 40); g.fillStyle = '#1b2f63'; g.fillRect(70, 0, 20, 160); g.fillRect(0, 70, 220, 20); g.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[205, 20, 20], [220, 90, 16], [190, 150, 24], [150, 120, 7]] as const) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
function makeSjark(): BoatModel {
  const d = BOATS.sjark, group = new THREE.Group(), h = new Hull(d, { sheer: 0.55, sheerPow: 2.2, stern: 0.1, boxy: 2.8, rake: 0.13, th: 0.07 }, 34), L = d.length / 2, q = d.boxes[0]!, z1 = q.max[2], z0 = q.min[2];
  group.add(sjarkHull(h)); const lk = lid(h); group.add(lk);
  const gl = (w: number, hh: number, p: V3, r = 0) => group.add(put(new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.02), glass()), p, [0, r, 0])); for (const x of [-0.5, 0, 0.5]) gl(0.42, 0.56, [x, 2, z0 - 0.004]); for (const s of [-1, 1]) for (const z of [-2.05, -1.2]) gl(0.62, 0.56, [s * (q.max[0] + 0.004), 2, z], Math.PI / 2); for (const x of [-0.52, 0.52]) gl(0.43, 0.43, [x, 2.12, z1 + 0.004]);
  for (const s of [-1, 1]) group.add(h.decal(sign(['SJARKEN'], 1.5, 0.3, { fg: '#fbf6e2' }), s, s > 0 ? -2.0 : -3.7, s > 0 ? -3.7 : -2.0, (z) => h.top(z) - 0.27, 0.2));
  group.add(put(sign(['SJARKEN', 'SKATTEFLUKT'], 1.3, 0.36, { fg: '#20415f' }), [0, 0.62, L + 0.082]), put(sign(['RATTET ER HER.', 'UTSIKTEN ER PÅ', 'DEN ANDRE SIDEN'], 0.36, 0.2, { bg: '#fff6c9', fg: '#22252c', wobble: 0.25 }), [0, 2.02, z1 + 0.012], [0, 0, 0.03]), put(sign(['FISK HIT'], 0.8, 0.2, { fg: '#22324a', wobble: 0.3 }), [0, 0.55, 1.757]));
  const wheel = bake('ratt', (b) => { b.add(tor(0.26, 0.026, 34, 10), 'wood', '#8a4f28'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(cap(0.016, 0.62, 8), 'wood', '#a8683a', { r: [0, 0, a] }); b.add(cap(0.022, 0.07, 8), 'wood', '#a8683a', { p: [Math.cos(a) * 0.335, Math.sin(a) * 0.335, 0], r: [0, 0, a - Math.PI / 2] }); } b.add(cyl(0.055, 0.055, 0.06, 16), 'metal', '#d9b04a', { r: [Math.PI / 2, 0, 0] }); b.add(tor(0.262, 0.03, 8, 8, 0.4), 'metal', '#aab4ba', { r: [0, 0, 1.4] }); }); wheel.position.set(0, 1.25, z1 + 0.11); group.add(wheel);
  const radar = bake('radar', (b) => { b.add(box(0.62, 0.07, 0.07, 0.025), 'gloss', '#fbfbf7'); b.add(box(0.3, 0.03, 0.074, 0.01), 'gloss', '#d8402c'); }); radar.scale.setScalar(0.6); radar.position.set(-0.6, q.max[1] + 0.16, -2.2); group.add(radar);
  const w = d.boxes[2]!, drum = bake('trommel', (b) => { b.add(cyl(0.12, 0.12, 0.3, 20), 'matte', '#d8c08a', { r: [0, 0, Math.PI / 2] }, { paint: (x, _y, _z, c) => { if (Math.sin(x * 260) > 0.1) c.multiplyScalar(0.75); } }); for (const s of [-1, 1]) b.add(cyl(0.2, 0.2, 0.025, 24), 'rust', '#e9b93a', { p: [s * 0.155, 0, 0], r: [0, 0, Math.PI / 2] }); b.add(box(0.03, 0.22, 0.04, 0.008), 'metal', '#c9d2d6', { p: [-0.25, 0.09, 0] }); b.add(cap(0.02, 0.09, 8), 'gloss', '#e4392b', { p: [-0.3, 0.18, 0], r: [0, 0, Math.PI / 2] }); }); drum.position.set((w.min[0] + w.max[0]) / 2, 0.97, (w.min[2] + w.max[2]) / 2); group.add(drum);
  const fg = new THREE.PlaneGeometry(0.62, 0.45, 10, 1), fp = fg.getAttribute('position') as THREE.BufferAttribute, flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.5 })); flag.castShadow = true; flag.position.set(0.9, 1.9, 4.8); flag.rotation.y = -Math.PI / 2; group.add(flag);
  const prop = bake('sjarkpropell', (b) => { b.add(cone(0.09, 0.2, 14), 'metal', '#d9b04a', { p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 4; i++) b.at({ r: [0, 0, i / 4 * TAU] }, () => { b.add(warp(sph(0.16, 12, 8), (v) => { v.x *= 0.62; v.z *= 0.12; }), 'metal', '#d9b04a', { p: [0, 0.2, 0], r: [0, 0.65, 0] }); }); }); prop.position.set(0, -0.5, L + 0.2); prop.scale.setScalar(0.8); group.add(prop);
  // Naboens motor: påhengt i tillegg, fordi den fantes
  const extra = new Outboard(L + 0.09); extra.group.position.y = 0.45; extra.group.scale.setScalar(1.35); extra.group.visible = false; group.add(extra.group);
  const bilge = new Bilge(h), dmg = new Damage(h, [[1.7, -1, 0.5], [-1.6, 1, 0.55], [3.1, 1, 0.5], [-2.9, -1, 0.6], [0.0, -1, 0.5], [2.4, 1, 0.55]]), lamp = new Lamp(group, [0, 3.9, 1.5], '#ffe0b4', 4.2, 15, 0.045, 0.04, 0.8, [0.74, 2.425, z1 + 0.115]), mast = new Lamp(group, [0, 4.2, -3.6], '#ffcf98', 1.6, 8, 0.03, 0.1, 0.6, [0.8, q.max[1] + 0.62, -2.25]), smoke = new Puffs(14, '#c3c6c6'); group.add(smoke.mesh);
  const k = d.boxes[1]!, cat = new Catch(d.holdN, (i) => { const a = i * 2.39996, r = Math.sqrt(((i * 13) % 40 + 0.5) / 40), lay = i / 40; return { p: [Math.cos(a) * r * 0.58, k.max[1] - 0.09 + lay * 0.17, 1.15 + Math.sin(a) * r * 0.44], r: [Math.sin(a) * r * 0.85, a * 1.3, Math.cos(a) * r * -0.85], s: 1.15 + (i % 4) * 0.2 }; });
  const up = new Upgrades(h, { s: [-3.0, -1.7, 1.7, 2.3, 3.2, 4.2], p: [-3.0, -1.7, 0.3, 1.7, 2.6, 4.2] }, { z: 2.0, side: -1 }, 0.16, 0.34, 1.5); group.add(bilge.group, dmg.group, cat.group, up.group); let rud = 0;
  return { group, update(b, dt, t, night, u) {
    dt = Math.min(dt, 0.1); lk.visible = !b.capsized && b.water < 0.985; bilge.update(b, dt, t); dmg.update(b, t); cat.update(b.capsized ? 0 : b.hold, dt, t); up.update(u, b, dt, t); const dead = b.capsized || b.water > 0.97; lamp.update(dead ? 0 : night, t); mast.update(dead ? 0 : night, t + 3);
    rud = damp(rud, b.rudder, 7, dt); wheel.rotation.z = -rud * 2.4 + (b.engine ? Math.sin(t * 47) * 0.004 : 0); radar.rotation.y = t * 1.7; if (b.engine) { prop.rotation.z += dt * (6 + Math.abs(b.throttle) * 26) * (b.throttle < 0 ? -1 : 1); drum.rotation.x += dt * 0.0; if (smoke.tick(dt, 3.2 + Math.abs(b.throttle) * 4)) smoke.emit(0.78, 3.0, -1.05, 0.35 + Math.random() * 0.2, 0.55, 0.8 + Math.abs(b.throttle) * 1.6, 0.9 + Math.random() * 0.4, 0.07); } smoke.update(dt, -0.1);
    for (let i = 0; i < fp.count; i++) { const x = i % 11 / 10; fp.setZ(i, Math.sin(x * 7 - t * 7) * 0.06 * x); } fp.needsUpdate = true; flag.rotation.z = -0.12 + Math.sin(t * 2) * 0.04; flag.position.z = 4.8 + 0.31;
    const nb = u.naboensmotor ?? 0; extra.group.visible = nb > 0; if (nb > 0) extra.update(b, dt, t, nb);
  } };
}
export const makeBoat = (kind: BoatKind): BoatModel => kind === 'jolle' ? makeJolle() : makeSjark();
void Build; void meshes; void mat;

// Førstepersons-hendene. Egen scene og eget kamera, alltid på skjermen, så her er det spandert litt ekstra strikk.
import * as THREE from 'three';
import type { HandsModel } from '../api';
import { Build, bake, box, cap, clamp, cyl, damp, latheS, lathe, lump, matClone, meshes, mix, once, sph, sstep, tor, tube, warp, TAU, type Baked, type V3 } from './kit';
import { clubModel, resolveColor } from './player';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Strikker mønsteret rundt formen: beholder formens egen UV (ganget opp) og glatter normalene over sømmen. */
const strikk = (g: THREE.BufferGeometry, ru: number, rv: number, f?: (v: THREE.Vector3) => void): THREE.BufferGeometry => {
  if (f) warp(g, f); else g.computeVertexNormals(); const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv'), sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) ?? new THREE.Vector3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); sum.set(k, v); } for (let i = 0; i < P.count; i++) { const v = _a.copy(sum.get(key(i))!).normalize(); N.setXYZ(i, v.x, v.y, v.z); U.setXY(i, U.getX(i) * ru, U.getY(i) * rv); } return g;
};
const maske = (v: THREE.Vector3) => { const k = 1 + 0.018 * Math.sin(v.x * 95 + v.y * 40) * Math.sin(v.z * 80 + v.y * 60); v.multiplyScalar(k); };
/** Knyttneve rundt et skaft langs z. Høyre hånd, speiles for venstre. */
const fist = (): Baked => once('fp:neve', () => {
  const b = new Build(), up: V3 = [0, 0, 0];
  const ball = strikk(sph(0.082, 36, 26), 3, 2, (v) => { v.x *= 0.78; v.z *= 1.06; maske(v); }); ball.rotateY(0.5); b.add(ball, 'selbu', '#ffffff', { p: [0.036, -0.004, 0.004] }, { uv: true });
  const curl = strikk(tor(0.043, 0.036, 34, 18, 4.1), 1.6, 2, (v) => { v.z *= 1.9; }); b.add(curl, 'selbu', '#ffffff', { r: [0, 0, 0.6] }, { uv: true }); for (const a of [0, 4.1]) b.add(strikk(sph(0.036, 18, 14), 2, 1, (v) => { v.z *= 1.9; }), 'selbu', '#ffffff', { p: [Math.cos(a + 0.6) * 0.043, Math.sin(a + 0.6) * 0.043, 0] }, { uv: true });
  const th: V3[] = [[0.05, 0.035, 0.052], [0.02, 0.071, 0.02], [-0.02, 0.066, -0.022], [-0.046, 0.034, -0.044]]; b.add(strikk(tube(th, 0.031, 24, 18), 1.1, 1.4), 'selbu', '#ffffff', { p: up }, { uv: true }); b.add(strikk(sph(0.0312, 18, 14), 1.4, 0.7), 'selbu', '#ffffff', { p: [-0.046, 0.034, -0.044] }, { uv: true });
  return b.geos();
});
/** Åpen vott med håndflata opp. */
const palm = (): Baked => once('fp:flat', () => {
  const b = new Build(), g = sph(0.09, 36, 26); g.rotateX(Math.PI / 2);
  b.add(strikk(g, 3, 2, (v) => { v.x *= 0.98; v.y *= 0.42; v.z *= 1.45; v.y += v.z * v.z * 2.2 + v.x * v.x * 2.4; maske(v); }), 'selbu', '#ffffff', {}, { uv: true });
  b.add(strikk(tube([[-0.05, 0.0, 0.05], [-0.1, 0.03, 0.01], [-0.118, 0.066, -0.04]], 0.031, 20, 18), 1, 1.4), 'selbu', '#ffffff', {}, { uv: true }); b.add(strikk(sph(0.0312, 18, 14), 1.4, 0.7), 'selbu', '#ffffff', { p: [-0.118, 0.066, -0.04] }, { uv: true });
  return b.geos();
});
const cuffKnit = (): Baked => once('fp:vrang', () => { const b = new Build(); b.add(warp(cyl(0.058, 0.064, 0.09, 34, true), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.04 * Math.sin(a * 17); v.x *= k; v.z *= k; }), 'knit', '#ffffff', { p: [0, -0.095, 0] }, { uvScale: 0.13, grain: 'y' }); b.add(tor(0.062, 0.011, 30, 8), 'knit', '#ffffff', { p: [0, -0.132, 0], r: [Math.PI / 2, 0, 0] }, { uvScale: 0.13 }); return b.geos(); });
const sleeve = (): Baked => once('fp:erme', () => {
  const b = new Build(); b.add(lump(latheS([[0.062, -0.12], [0.092, -0.115], [0.099, -0.13], [0.096, -0.2], [0.094, -0.3], [0.108, -0.5], [0.13, -0.95]], 30, 30), 0.006, 11), 'oil', '#ffffff'); b.add(tor(0.0975, 0.006, 30, 6), 'oil', '#ffffff', { p: [0, -0.165, 0], r: [Math.PI / 2, 0, 0] }, { ao: 0.5 });
  return b.geos();
});
const sleeveTrim = (): Baked => once('fp:refleks', () => { const b = new Build(); b.add(cyl(0.1, 0.0995, 0.032, 30, true), 'metal', '#f0f4f2', { p: [0, -0.24, 0] }); b.add(cyl(0.017, 0.017, 0.014, 12), 'gloss', '#3c2f24', { p: [0.02, -0.145, -0.1], r: [Math.PI / 2, 0, 0] }); return b.geos(); });

class Arm {
  readonly group = new THREE.Group(); readonly hand = new THREE.Group(); private slv = new THREE.Group(); private fistM = meshes(fist(), false); private palmM = meshes(palm(), false); pos = new THREE.Vector3(0, -1, -0.6); rot = new THREE.Euler(0, 0, 0, 'YXZ'); private rib: THREE.Group;
  constructor(readonly side: 1 | -1, oil: THREE.Material, knit: THREE.Material) {
    this.rib = meshes(cuffKnit(), false, { knit }); this.hand.add(this.fistM, this.palmM); this.hand.scale.x = side; this.slv.add(this.rib, meshes(sleeve(), false, { oil }), meshes(sleeveTrim(), false)); this.group.add(this.hand, this.slv); this.hand.rotation.order = 'YXZ';
  }
  place(p: THREE.Vector3, q: THREE.Quaternion, ex: number, ey: number, ez: number, open: boolean) {
    this.hand.position.copy(p); this.hand.quaternion.copy(q); this.fistM.visible = !open; this.palmM.visible = open; _a.set(this.side * 0.036, -0.01, 0.01); if (open) _a.set(0, 0.0, 0.05); _a.applyQuaternion(q).add(p); this.slv.position.copy(_a); _b.set(ex, ey, ez).sub(_a).normalize(); this.slv.quaternion.setFromUnitVectors(_down, _b);
  }
}

const SEG = 10, SL = 0.155;
/** Fjæret verdi. */
class Spring { v = 0; constructor(public x: number, private k: number, private d: number) {} to(t: number, dt: number) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; } }

export function makeHands(): HandsModel {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 20), rig = new THREE.Group(), rodTip = new THREE.Object3D(); scene.add(camera, rig); camera.updateMatrixWorld();
  const hemi = new THREE.HemisphereLight('#dcecff', '#6b6253', 1.6), sun = new THREE.DirectionalLight('#ffedcf', 2.6), warm = new THREE.PointLight('#ffae5a', 0, 6, 1.6); sun.position.set(-1.4, 2.2, 1.1); warm.position.set(-0.7, 0.5, -0.2); scene.add(hemi, sun, warm); const cD = new THREE.Color('#ffedcf'), cN = new THREE.Color('#8fb0ff'), hD = new THREE.Color('#dcecff'), hN = new THREE.Color('#5a78b8');
  const oil = matClone('oil'), knit = matClone('knit'), R = new Arm(1, oil, knit), L = new Arm(-1, oil, knit); rig.add(R.group, L.group);

  /* stang */
  const rod = new THREE.Group(); rig.add(rod);
  rod.add(bake('fp:stang', (b) => {
    b.add(latheS([[0, -0.2], [0.02, -0.195], [0.024, -0.15], [0.019, -0.09], [0.0195, 0.04], [0.023, 0.09], [0.0175, 0.14], [0.013, 0.17], [0, 0.172]], 22, 40), 'matte', '#d0a066', { r: [-Math.PI / 2, 0, 0] }, { paint: (x, y, z, c) => { if (Math.sin(x * 420 + z * 190) * Math.sin(y * 380 + z * 130) > 0.55) c.multiplyScalar(0.62); } });
    b.add(sph(0.026, 14, 10), 'rubber', '#2a2a30', { p: [0, 0, 0.2] }); for (const z of [-0.055, -0.15]) b.add(tor(0.021, 0.006, 20, 8), 'metal', '#e2b84a', { p: [0, 0, z] });
    b.add(tube([[0, -0.018, -0.07], [0, -0.05, -0.1], [0, -0.085, -0.1]], 0.012, 12, 10), 'metal', '#8d9aa2'); b.add(cyl(0.05, 0.05, 0.014, 26), 'metal', '#e4392b', { p: [0.037, -0.095, -0.1], r: [0, 0, Math.PI / 2] }); b.add(cyl(0.05, 0.05, 0.014, 26), 'metal', '#e4392b', { p: [-0.037, -0.095, -0.1], r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; b.add(cyl(0.0045, 0.0045, 0.075, 6), 'metal', '#dfe5e8', { p: [0, -0.095 + Math.sin(a) * 0.044, -0.1 + Math.cos(a) * 0.044], r: [0, 0, Math.PI / 2] }); }
  }, false));
  const spool = bake('fp:spole', (b) => { b.add(cyl(0.036, 0.036, 0.056, 22), 'matte', '#eef0d2', { r: [0, 0, Math.PI / 2] }, { paint: (x, y, z, c) => { if (Math.sin(x * 900) > 0) c.multiplyScalar(0.8); if (Math.abs(Math.atan2(y, z)) < 0.25) c.set('#e4392b'); } }); }, false); spool.position.set(0, -0.095, -0.1); rod.add(spool);
  const crank = bake('fp:sveiv', (b) => { b.add(cyl(0.012, 0.012, 0.03, 12), 'metal', '#dfe5e8', { p: [-0.012, 0, 0], r: [0, 0, Math.PI / 2] }); b.add(box(0.008, 0.016, 0.11, 0.004), 'metal', '#dfe5e8', { p: [-0.024, 0, 0] }); for (const s of [-1, 1]) b.add(latheS([[0, 0], [0.012, 0.002], [0.016, 0.02], [0.012, 0.036], [0, 0.038]], 14, 14), 'gloss', '#ffd21f', { p: [-0.026, 0, s * 0.047], r: [0, 0, Math.PI / 2] }); }, false); crank.position.set(-0.045, -0.095, -0.1); rod.add(crank);
  const segs: THREE.Object3D[] = []; { let par: THREE.Object3D = rod; for (let i = 0; i < SEG; i++) { const r0 = mix(0.0125, 0.0035, i / SEG), r1 = mix(0.0125, 0.0035, (i + 1) / SEG), s = bake('fp:ledd' + i, (b) => { b.add(cyl(r1, r0, SL * 1.03, 12), 'gloss', i > 7 ? '#fff3d8' : i % 3 === 2 ? '#fff3d8' : '#d8402c', { p: [0, 0, -SL / 2], r: [-Math.PI / 2, 0, 0] }); if (i % 2 === 0 || i === SEG - 1) { const g = mix(0.022, 0.008, i / SEG); b.add(tor(g, 0.0028, 16, 6), 'metal', '#dfe5e8', { p: [0, -g - r1, -SL * 0.9] }); b.add(cyl(r1 * 1.25, r1 * 1.3, 0.02, 10), 'gloss', '#2a4f8f', { p: [0, 0, -SL * 0.9], r: [Math.PI / 2, 0, 0] }); } }, false); s.position.z = i ? -SL : -0.165; par.add(s); par = s; segs.push(s); } rodTip.position.z = -SL; par.add(rodTip); }

  /* øsekar */
  const bail = new THREE.Group(); rig.add(bail); bail.add(bake('fp:oese', (b) => {
    b.add(tube([[0, 0, 0.09], [0, 0, 0.0], [0, 0, -0.09], [0, -0.03, -0.125]], 0.021, 18, 12), 'gloss', '#2468ad'); b.add(tube([[0, 0, 0.09], [0, -0.03, 0.115], [0, -0.08, 0.05], [0, -0.1, -0.05]], 0.019, 18, 12), 'gloss', '#2468ad');
    b.at({ p: [0, -0.1, -0.2], r: [-1.2, 0, 0] }, () => { b.add(warp(lathe([[0, -0.13], [0.09, -0.13], [0.105, -0.11], [0.125, 0.13], [0.131, 0.135], [0.129, 0.143], [0.119, 0.14], [0.098, -0.1], [0, -0.115]], 34), (v) => { v.x *= 1.14; if (v.y > 0) v.y += v.z * -0.5; }), 'gloss', '#2f7fd0'); b.add(box(0.17, 0.1, 0.004, 0.002), 'matte', '#fff6da', { p: [0, 0.02, -0.1215], r: [0.075, 0, 0] }); for (let i = 0; i < 3; i++) b.add(box(0.12 - i * 0.02, 0.009, 0.003, 0), 'matte', ['#d8402c', '#22252c', '#22252c'][i]!, { p: [0, 0.045 - i * 0.024, -0.126], r: [0.075, 0, 0] }); });
  }, false)); const water = new THREE.Mesh(once('fp:vann', () => { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.012, 26); g.scale(1.12, 1, 0.95); return g; }), new THREE.MeshStandardMaterial({ color: '#b4ecef', roughness: 0.08 })); water.position.set(0, -0.085, -0.255); bail.add(water);
  const drops = new THREE.InstancedMesh(once('fp:drope', () => new THREE.SphereGeometry(1, 8, 6)), water.material, 12), dro = new THREE.Object3D(); drops.frustumCulled = false; rig.add(drops);

  /* klubbe */
  const club = new THREE.Group(); { const c = clubModel(); c.traverse((o) => { o.castShadow = o.receiveShadow = false; }); c.position.z = 0.02; club.add(c); rig.add(club); }
  /* ratt */
  const wheel = bake('fp:ratt', (b) => { b.add(tor(0.33, 0.026, 60, 14), 'wood', '#8a4f28', {}, { uvScale: 0.35 }); b.add(tor(0.33, 0.029, 12, 12, 0.35), 'metal', '#aab4ba', { r: [0, 0, 1.75] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; b.add(cap(0.017, 0.3, 10), 'wood', '#a8683a', { p: [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0], r: [0, 0, a - Math.PI / 2] }); b.add(latheS([[0, 0], [0.02, 0.005], [0.016, 0.03], [0.026, 0.07], [0.018, 0.1], [0, 0.104]], 14, 16), 'wood', '#a8683a', { p: [Math.cos(a) * 0.345, Math.sin(a) * 0.345, 0], r: [0, 0, a - Math.PI / 2] }); } b.add(cyl(0.06, 0.06, 0.05, 20), 'metal', '#d9b04a', { r: [Math.PI / 2, 0, 0] }); }, false); rig.add(wheel);

  /* rorkult fra påhengsmotoren: håndtaket kommer inn nede fra høyre, motoren er bak deg */
  const till = bake('fp:kult', (b) => { b.at({ p: [0, 0, -0.06] }, () => { b.add(latheS([[0, -0.1], [0.024, -0.098], [0.027, -0.08], [0.023, -0.03], [0.026, 0.03], [0.022, 0.09], [0.028, 0.1], [0, 0.102]], 20, 30), 'rubber', '#24262c', { r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 7; i++) b.add(tor(0.0245, 0.0032, 18, 5), 'rubber', '#33363e', { p: [0, 0, -0.07 + i * 0.022] }); b.add(tor(0.028, 0.006, 20, 8), 'gloss', '#e4392b', { p: [0, 0, 0.108] }); b.add(tube([[0, 0, 0.1], [0, 0, 0.3], [0, -0.03, 0.55], [0, -0.09, 0.8]], 0.02, 20, 12), 'metal', '#8d9aa2'); b.add(box(0.05, 0.052, 0.09, 0.012), 'metal', '#5c666d', { p: [0, 0, 0.19] }); b.add(cyl(0.013, 0.013, 0.02, 10), 'gloss', '#e4392b', { p: [0, 0.033, 0.19] }); }); }, false); rig.add(till);
  const pr = new THREE.Vector3(0.36, -0.9, -0.7), pl = new THREE.Vector3(-0.36, -0.9, -0.7), tr = new THREE.Vector3(), tl = new THREE.Vector3(), er = new THREE.Vector3(0.6, 0, 0), te = new THREE.Vector3(), ql = new THREE.Quaternion(), qr = new THREE.Quaternion(), qt = new THREE.Quaternion();
  const bend = new Spring(0, 160, 9), side = new Spring(0, 120, 9), draw = { stang: 0, oese: 0, klubbe: 0, ratt: 0, rorkult: 0 }; let ph = 0, sw = -1, swT = 9, reel = 0, castT = 9, lastC = 0, wk = 0, fill = 0, breath = 0, mode = '', dropT = 9;
  const model: HandsModel = {
    scene, camera, rodTip,
    setLook(c) { const { col } = resolveColor(c); oil.color.set(col); knit.color.set(col).lerp(_w, 0.25); },
    update(o, dt, t) {
      dt = Math.min(dt, 0.06); rig.visible = !o.hidden; const n = clamp(o.night, 0, 1); hemi.intensity = mix(1.6, 0.42, n); hemi.color.copy(hD).lerp(hN, n); sun.intensity = mix(2.6, 0.5, n); sun.color.copy(cD).lerp(cN, n); warm.intensity = n * 1.5 * (0.93 + 0.07 * Math.sin(t * 13));
      if (sw < 0) sw = o.swing; if (o.swing !== sw) { sw = o.swing; swT = 0; } swT += dt; castT += dt; dropT += dt; if (lastC > 0.06 && o.charge === 0) castT = 0; lastC = o.charge;
      wk = damp(wk, clamp(o.speed / 2.4, 0, 1.4), 9, dt); ph += dt * (2 + o.speed * 3.6); breath = Math.sin(t * 1.7); const bx = Math.sin(ph) * 0.016 * wk, by = -Math.abs(Math.cos(ph)) * 0.024 * wk + breath * 0.0035;
      const m = o.helm ? (o.boat === 'jolle' ? 'rorkult' : 'ratt') : o.carry ? 'baere' : o.tool; if (m !== mode) { mode = m; } for (const k in draw) draw[k as keyof typeof draw] = damp(draw[k as keyof typeof draw], m === k ? 1 : 0, m === k ? 13 : 22, dt);
      let el: V3 = LE, open = false, k = 13; const u = swT / 0.42, w = sstep(0, 0.26, u) * (1 - sstep(0.26, 0.42, u)), h = sstep(0.26, 0.44, u) * (1 - sstep(0.62, 1, u));
      if (m === 'stang') {
        const c = o.charge, sh = c > 0.92 ? Math.sin(t * 60) * 0.006 : 0, cw = sstep(0, 0.16, castT / 0.55) * (1 - sstep(0.25, 1, castT / 0.55)), f = clamp(o.tension, 0, 1.2), near = sstep(0.62, 0.98, f);
        tr.set(0.335 + c * 0.05 + sh, -0.315 + c * 0.13 - cw * 0.05 - f * 0.03, -0.72 + c * 0.16 - cw * 0.16 + f * 0.03 * Math.sin(t * 9)); te.set(0.62 + c * 0.95 - cw * 0.72 + f * 0.42 - near * 0.1, 0.02 - c * 0.12 - f * 0.06, -0.02 - c * 0.1); tr.x += near * 0.006 * Math.sin(t * 53); tr.y += near * 0.006 * Math.sin(t * 47) - near * 0.02; if (w + h > 0) { te.x += 0.5 * w - 0.9 * h; } k = c > 0 || cw > 0 ? 18 : 12;
      } else if (m === 'oese') { tr.set(0.33 - 0.2 * w + 0.12 * h, -0.27 - 0.26 * w + 0.2 * h, -0.72 - 0.16 * w - 0.06 * h); te.set(-0.02 - 0.5 * w + 0.55 * h, 0.3 + 0.1 * w - 0.5 * h, 0.05 + 0.25 * w - 1.5 * h); k = u < 1 ? 28 : 12; }
      else if (m === 'klubbe') { tr.set(0.47 - 0.02 * w - 0.39 * h, -0.5 + 0.42 * w + 0.25 * h, -0.72 + 0.18 * w - 0.18 * h); te.set(0.4 + 1.45 * w - 0.95 * h, 0.44 - 0.54 * w + 0.11 * h, 0.1 - 0.25 * w + 0.35 * h); k = u < 1 ? 34 : 12; }
      else if (m === 'rorkult') { const a = Math.sin(t * 0.8) * 0.02, v = Math.sin(t * 61) * 0.0016; tr.set(0.3 + a, -0.33 + v, -0.74); te.set(0.3, 0.95 + a * 2, 0); k = 14; }
      else if (m === 'baere') { tr.set(0.25, -0.335 + 0.006 * Math.sin(t * 9), -0.66); te.set(0.25, 0.35, 0.12); open = true; }
      else { const a = Math.sin(t * 0.9) * 0.1; wheel.position.set(bx * 0.4, -0.69 + (1 - draw.ratt) * -0.5, -0.86); wheel.rotation.set(-0.35, 0, a); tr.set(0.23, -0.4, -0.8); te.set(0, 0, 0); tr.y += a * 0.16; k = 16; }
      const q = 1 - Math.exp(-k * dt); pr.lerp(tr, q); er.lerp(te, q); qt.setFromEuler(_e.set(er.x, er.y, er.z)); tr.copy(pr); tr.x += bx; tr.y += by;
      const lay = (g: THREE.Object3D, d: number) => { g.visible = d > 0.02; if (g.visible) { g.position.copy(tr); g.position.y -= (1 - d) * 0.75; g.quaternion.copy(qt); } }; lay(rod, m === 'stang' ? draw.stang : 0); lay(bail, m === 'oese' ? draw.oese : 0); lay(club, m === 'klubbe' ? draw.klubbe : 0); lay(till, m === 'rorkult' ? draw.rorkult : 0); wheel.visible = draw.ratt > 0.02; const dd = m === 'baere' ? 1 : draw[m as keyof typeof draw]; tr.y -= (1 - dd) * 0.75;

      // Stanga: bøy mest i tuppen, litt etterslep fra gange og kast
      const f = clamp(o.tension, 0, 1.25), cv = castT < 0.5 ? Math.sin(castT * 14) * Math.exp(-castT * 7) * -1.3 : 0, hv = o.kg === undefined ? 0.35 : 1 - Math.exp(-o.kg / 30), raw = f * 1.55 * (0.75 + hv * 0.75) + sstep(0.5, 1, f) * 1.25 + (f > 0.02 ? (hv - 0.35) * 0.55 : 0), B = bend.to(-(0.1 + (raw > 2.8 ? 2.8 + (raw - 2.8) * 0.4 : raw) + (f > 0.05 ? (0.07 + 0.12 * f) * Math.sin(t * 23) * f + 0.22 * f * Math.max(0, Math.sin(t * 3.1)) ** 6 : 0)) + o.charge * 0.35 + cv, dt), Sd = side.to((f > 0.05 ? 0.55 * f + Math.sin(t * 2.7) * 0.45 * f : 0) - bx * 3, dt); for (let i = 0; i < SEG; i++) { const z = (i + 1) / SEG, p = z * 0.15 + z * z * 0.05 + 0.005; segs[i]!.rotation.set(B * p, Sd * p, 0); }
      if (o.reeling) reel += dt * 15; crank.rotation.x = -reel; spool.rotation.x = o.reeling ? -reel * 1.6 : f > 0.55 ? Math.sin(t * 50) * 0.5 + t * 6 : -reel * 1.6;
      qr.copy(qt); if (m === 'ratt') qr.setFromEuler(_e.set(-0.35, 0, -0.55 - Math.PI / 2, 'YXZ')).multiply(_q.setFromAxisAngle(_y, 0)); _e.order = 'YXZ';
      if (m === 'ratt') { // hendene på hver side av rattet, skaftet langs tangenten
        const a = wheel.rotation.z; for (const s of [1, -1] as const) { const an = Math.PI / 2 - s * 0.72 + a; _a.set(Math.cos(an) * 0.33, Math.sin(an) * 0.33, 0).applyEuler(_e.set(-0.35, 0, 0)).add(wheel.position); _q.setFromEuler(_e.set(-0.35, 0, 0)).multiply(_q2.setFromAxisAngle(_z, an - Math.PI / 2)).multiply(_q3.setFromAxisAngle(_y, s > 0 ? -Math.PI / 2 : Math.PI / 2)); if (s > 0) { tr.copy(_a); qr.copy(_q); } else { tl.copy(_a); ql.copy(_q); } } pl.copy(tl);
      } else if (m === 'baere') { tl.set(-0.25 + bx, -0.335 + by, -0.66); ql.setFromEuler(_e.set(0.25, -0.35, -0.12)); pl.lerp(tl, q); qr.copy(qt); }
      else if (m === 'stang') { // venstre hånd holder sveiva
        const a = -reel; _a.set(-0.085, -0.095 + Math.sin(a) * 0.047, -0.1 + Math.cos(a) * 0.047).applyQuaternion(qt).add(tr); const g = o.reeling || f > 0.03 ? 1 : 0; if (!g) _a.set(-0.1, -0.075, -0.075).applyQuaternion(qt).add(tr); pl.lerp(_a, 1 - Math.exp(-(g ? 45 : 14) * dt)); ql.copy(qt).multiply(_q.setFromEuler(_e.set(0.35, g ? 0.75 : 0.55, 0.5))); el = LR;
      } else { tl.set(-0.42 + bx, -0.56 + by - (u < 1 ? h * 0.06 : 0), -0.7); ql.setFromEuler(_e.set(0.5, -0.5, 0.2)); pl.lerp(tl, q); }
      R.place(tr, qr, 0.52 + pr.x * 0.35, -1.0, 0.05, open); L.place(pl, ql, el[0], el[1], el[2], open);

      // Vann i øsa: fylles nederst i slaget, kastes ut øverst
      if (u < 1 && o.tool === 'oese') { if (w > 0.6) fill = 1; if (h > 0.55 && fill === 1) { fill = 0; dropT = 0; } } else fill = damp(fill, 0, 6, dt); water.visible = fill > 0.05; drops.visible = dropT < 0.6; if (drops.visible) { for (let i = 0; i < 12; i++) { const a = i * 2.4, v = 0.7 + (i % 4) * 0.25; dro.position.set(0.42 + (v + 0.3) * dropT * 1.7, -0.05 + (0.75 + Math.sin(a) * 0.5) * dropT - 3 * dropT * dropT, -0.95 + Math.cos(a) * 0.45 * dropT - v * dropT * 0.7); dro.scale.setScalar((0.013 + (i % 3) * 0.009) * (1 - dropT / 0.62)); dro.updateMatrix(); drops.setMatrixAt(i, dro.matrix); } drops.instanceMatrix.needsUpdate = true; }
    },
  };
  model.setLook(0); return model;
}
const _w = new THREE.Color('#fff'), _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), LE: V3 = [-0.62, -1.05, 0.05], LR: V3 = [-0.42, -0.95, 0.0];

// Påhengsmotorene: PRUST 2, som har vært våt siden 1974, og naboens.
import * as THREE from 'three';
import type { BoatSnap } from '../../sim/types';
import { Puffs, box, cap, cone, cyl, damp, extrude, lathe, once, sph, tor, warp, TAU } from './kit';
import { Decals, decalMesh, forge, type BoatMats, type Yard } from './boatgeo';
import { girPos, type Texts } from './boatparts';

const OR = '#d4622a', CR = '#e4d6b4', GR = '#aeb6b4';
/** Bein, klemme og rorkult. Origo er dreiepunktet på akterspeilet, -z er innover i båten. */
export function motorLeg(b: Yard) {
  b.board([0, 0.43, 0.115], [0, -0.30, 0.135], 0.062, 0.15, { k: 'jern', c: GR, wear: 0.42 }, { up: [0, 0, 1], ch: 0.022, seg: 5 });
  b.oval([[0, 0.40], [0.9, 0.40], [1, 0.408], [1, 0.425], [0.9, 0.433], [0, 0.433]], 0.075, 0.12, 0.7, 18, { k: 'jern', c: '#6d7675', wear: 0.4 }); // flens
  b.at({ p: [0, -0.205, 0.16] }, () => b.geo(box(0.17, 0.012, 0.30, 0.005), { k: 'jern', c: GR, wear: 0.5 }));
  b.geo(warp(cap(0.044, 0.17, 14), (v) => { v.x *= 0.86; }), { k: 'jern', c: GR, wear: 0.45 }, { p: [0, -0.34, 0.15], r: [Math.PI / 2, 0, 0] });
  b.geo(extrude([[0, 0.02], [0.13, 0.02], [0.10, -0.17], [0.06, -0.175], [0.02, -0.12]], 0.016, 0.005), { k: 'jern', c: GR, wear: 0.62 }, { p: [0, -0.37, 0.20], r: [0, Math.PI / 2, 0] });
  // Klemma: to kjever over akterspeilet og T-skruer som er strammet med følelse
  for (const s of [-1, 1]) { b.geo(extrude([[-0.075, 0.09], [0.10, 0.09], [0.10, -0.02], [0.055, -0.13], [0.03, -0.13], [0.03, 0.02], [-0.045, 0.02], [-0.045, -0.12], [-0.075, -0.12]], 0.02, 0.004), { k: 'metall', c: '#8f979a', wear: 0.4 }, { p: [s * 0.075, 0.475, -0.018], r: [0, -Math.PI / 2, 0], s: [1, 1, 1] }); }
  b.geo(cyl(0.02, 0.02, 0.19, 12), { k: 'metall', c: '#a3abad', wear: 0.3 }, { p: [0, 0.52, 0.06], r: [0, 0, Math.PI / 2] }); b.geo(box(0.13, 0.10, 0.025, 0.006), { k: 'jern', c: '#6d7675', wear: 0.5 }, { p: [0, 0.44, 0.055] });
  for (const s of [-1, 1]) { b.geo(cyl(0.009, 0.009, 0.10, 8), { k: 'metall', c: '#c9c6ba', wear: 0.35 }, { p: [s * 0.075, 0.39, -0.11], r: [Math.PI / 2, 0, 0] }); b.geo(cap(0.0075, 0.075, 8), { k: 'metall', c: '#c9c6ba', wear: 0.4 }, { p: [s * 0.075, 0.39, -0.163], r: [0, 0, 0.5 + s * 0.6] }); b.geo(cyl(0.022, 0.018, 0.012, 12), { k: 'metall', c: '#a3abad', wear: 0.4 }, { p: [s * 0.075, 0.39, -0.062], r: [Math.PI / 2, 0, 0] }); }
  // Rorkult med riflet håndtak og nødstopp i rødt spiraltau
  b.board([0, 0.455, -0.20], [0, 0.50, -0.36], 0.044, 0.034, { k: 'jern', c: '#5b6566', wear: 0.45 }, { ch: 0.009, seg: 2 }); b.board([0, 0.498, -0.35], [0, 0.594, -0.565], 0.032, 0.026, { k: 'metall', c: '#9aa3a5', wear: 0.25 }, { ch: 0.008, seg: 2 });
  b.geo(cyl(0.0275, 0.0275, 0.014, 18), { k: 'metall', c: '#c9c6ba', wear: 0.3 }, { p: [0, 0.5855, -0.5475], r: [-Math.PI / 2 + 0.42, 0, 0] }); b.geo(cone(0.007, 0.016, 8), { k: 'plast', c: '#f2c230' }, { p: [0, 0.6135, -0.5475], r: [-Math.PI / 2 + 0.42, 0, 0] }); // krage med pil
  b.geo(cyl(0.017, 0.019, 0.02, 12), { k: 'plast', c: '#d3271c' }, { p: [0.0, 0.545, -0.405], r: [0.4, 0, 0] }); { const p: [number, number, number][] = []; for (let i = 0; i <= 60; i++) { const k = i / 60, a = i * 0.95; p.push([0.03 + 0.03 * Math.sin(k * 3) + Math.cos(a) * 0.009, 0.545 - Math.sin(k * Math.PI) * 0.13 + Math.sin(a) * 0.009, -0.405 + k * 0.24]); } b.rope(p, 0.0032, '#d3271c', { k: 'plast', seg: 120, rs: 5 }); }
}
/** Gasshåndtaket. Vris med pådraget, og har et gult merke for hvert trinn. */
function grep(b: Yard) {
  const pr: [number, number][] = [[0, 0], [0.021, 0], [0.025, 0.006]]; for (let i = 0; i < 9; i++) pr.push([0.0265, 0.014 + i * 0.0165], [0.0265, 0.022 + i * 0.0165], [0.0225, 0.0245 + i * 0.0165], [0.0225, 0.028 + i * 0.0165]); pr.push([0.029, 0.166], [0.029, 0.176], [0.02, 0.182], [0, 0.182]); b.geo(lathe(pr, 14), { k: 'gummi', c: '#2b2622', gloss: 0.6 });
  for (let i = 0; i < 5; i++) { const a = (i - 1) * 0.62; b.geo(box(i === 1 ? 0.011 : 0.006, 0.012 + i * 0.006, 0.003, 0.001), { k: 'plast', c: i ? '#f2c230' : '#d3271c' }, { p: [Math.sin(a) * 0.0268, 0.017 + i * 0.003, Math.cos(a) * 0.0268], r: [0, a, 0] }); }
}
/** Dekselet på PRUST 2. */
function prust(b: Yard) {
  const z = -0.085, sh = (y: number) => z - (y - 0.45) * 0.10; const P = (s: number, y: number): [number, number, number] => [s, y, sh(y)];
  b.oval([P(0, 0.425), P(0.72, 0.425), P(0.90, 0.44), P(0.93, 0.462), P(0.93, 0.462), P(0.98, 0.462)], 0.138, 0.185, 0.62, 30, { k: 'gummi', c: '#322d29', gloss: 0.55 });
  b.oval([P(0.98, 0.462), P(1.0, 0.468), P(1.02, 0.50), P(1.01, 0.532)], 0.138, 0.185, 0.62, 36, { k: 'jern', c: CR, wear: 0.36, jit: 0.02 }, { edge: (j) => (j === 0 ? 1 : 0) });
  b.oval([P(1.0, 0.531), P(1.05, 0.533), P(1.055, 0.541), P(1.05, 0.549), P(1.0, 0.551)], 0.138, 0.185, 0.62, 36, { k: 'metall', c: '#d8d6cc', wear: 0.22 });
  b.oval([P(1.01, 0.55), P(1.02, 0.575), P(1.0, 0.625), P(0.95, 0.668), P(0.85, 0.70), P(0.68, 0.722), P(0.40, 0.735), P(0, 0.738)], 0.138, 0.185, 0.62, 40, { k: 'jern', c: OR, wear: 0.34, jit: 0.02 }, { edge: (j) => (j === 3 || j === 4 ? 0.7 : 0) });
  // Rillene på siden, der det en gang kom luft inn
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { b.geo(box(0.008, 0.008, 0.07, 0.002), { k: 'matt', c: '#17120e' }, { p: [s * 0.1385, 0.576 + i * 0.0165, sh(0.6) + 0.092] }); b.geo(box(0.012, 0.005, 0.074, 0.002), { k: 'jern', c: '#b9521f', wear: 0.55 }, { p: [s * 0.1395, 0.5825 + i * 0.0165, sh(0.6) + 0.092], r: [0, 0, s * -0.5] }); }
  // Startsnor og bensinlokk
  b.geo(lathe([[0, 0], [0.074, 0], [0.080, 0.006], [0.080, 0.016], [0.066, 0.026], [0.03, 0.03], [0, 0.03]], 24), { k: 'gummi', c: '#4b4d4a', gloss: 0.62 }, { p: [0, 0.724, sh(0.72) - 0.055], r: [-0.05, 0, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.nail([Math.cos(a) * 0.055, 0.7535, sh(0.72) - 0.055 + Math.sin(a) * 0.055], [0, 1, 0], 0.006, { k: 'metall', c: '#b9bab2' }, 6); }
  b.geo(cyl(0.030, 0.032, 0.026, 14), { k: 'plast', c: '#1d1f22' }, { p: [0.012, 0.744, sh(0.72) + 0.075] }); b.geo(box(0.062, 0.010, 0.014, 0.004), { k: 'plast', c: '#1d1f22' }, { p: [0.012, 0.761, sh(0.72) + 0.075], r: [0, 0.5, 0] });
  b.rope([[0, 0.66, sh(0.66) - 0.172], [0, 0.648, sh(0.66) - 0.205], [0.012, 0.615, sh(0.66) - 0.222]], 0.0042, '#cbbd97', { rs: 6 }); b.geo(cap(0.0125, 0.07, 10), { k: 'tre', c: '#8c4f2a', wear: 0.8, gloss: 0.6 }, { p: [0.014, 0.606, sh(0.66) - 0.226], r: [0, 0, Math.PI / 2 - 0.2] }); b.geo(tor(0.014, 0.006, 14, 7), { k: 'metall', c: '#d8d6cc' }, { p: [0, 0.662, sh(0.66) - 0.169] });
  // Eksosrøret er loddet på etterpå, av noen med dårlig tid
  b.rope([[0.115, 0.47, 0.02], [0.165, 0.455, 0.055], [0.185, 0.40, 0.10], [0.185, 0.34, 0.13]], 0.019, '#8a6a52', { k: 'metall', wear: 0.95, rs: 10 }); b.geo(tor(0.021, 0.004, 14, 6), { k: 'metall', c: '#b9bab2', wear: 0.6 }, { p: [0.172, 0.442, 0.066], r: [0.9, 0.5, 0] });
  // Gaffateip holder dekselet på
  const strip = (a: number, w: number, c: string) => b.oval([P(1.035, 0.47), P(1.062, 0.50), P(1.07, 0.541), P(1.045, 0.578), P(1.022, 0.625), P(0.972, 0.67), P(0.872, 0.7035), P(0.70, 0.7255), P(0.42, 0.7385)], 0.138, 0.185, 0.62, 4, { k: 'plast', c, gloss: 0.4, jit: 0.02 }, { from: a - w, to: a + w }); strip(0.95, 0.16, '#a7b0b3'); strip(2.45, 0.17, '#9aa4a8'); strip(4.05, 0.12, '#a7b0b3');
}
/** Naboens. Altfor stor. Han vet ikke at den er borte. */
function naboen(b: Yard, big: number) {
  for (let m = 0; m < big; m++) b.at({ p: [big > 1 ? (m ? 0.33 : -0.33) : 0, 0, 0] }, () => {
    const P = (s: number, y: number, dz = 0): [number, number, number] => [s, y, 0.18 + (y - 0.5) * 0.16 + dz]; b.oval([P(0, 0.49), P(0.9, 0.49), P(1.0, 0.505), P(1.0, 0.54), P(0.97, 0.548)], 0.27, 0.41, 0.6, 32, { k: 'metall', c: '#c4c8c8', wear: 0.05 });
    b.oval([P(0.96, 0.545), P(1.0, 0.56), P(1.03, 0.72), P(1.02, 0.90), P(0.95, 1.03), P(0.82, 1.11), P(0.55, 1.15), P(0, 1.16)], 0.27, 0.40, 0.6, 40, { k: 'plast', c: '#16181d', gloss: 0.72, jit: 0.01 });
    const fl: [number, number][] = [[-0.3, 0], [-0.1, 0.03], [0.02, 0.11], [0.04, 0.05], [0.2, 0.13], [0.2, 0.04], [0.36, 0.06], [0.1, -0.08], [-0.3, -0.09]];
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) b.rope([[s * 0.24, 0.72 + i * 0.03, i * 0.13], [s * 0.35, 0.74 + i * 0.03, 0.02 + i * 0.13], [s * 0.36, 0.95 + i * 0.03, 0.1 + i * 0.13], [s * 0.35, 1.2 + i * 0.03, 0.22 + i * 0.13]], 0.032, '#e2e6e6', { k: 'metall', wear: 0.03, seg: 16, rs: 10, gloss: 0.7 }); b.geo(extrude(fl, 0.01, 0.003), { k: 'plast', c: '#ee5a18' }, { p: [s * 0.281, 0.68, 0.2], r: [0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [s > 0 ? -1 : 1, 1, 1] }); b.geo(extrude(fl, 0.012, 0.003), { k: 'plast', c: '#f6b62a' }, { p: [s * 0.284, 0.665, 0.13], r: [0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [s > 0 ? -0.6 : 0.6, 0.6, 1] }); }
    b.geo(box(0.2, 0.12, 0.26, 0.03, 2), { k: 'metall', c: '#d5d9d9', wear: 0.05 }, { p: [0, 1.2, 0.26] }); b.geo(cyl(0.1, 0.12, 0.09, 20), { k: 'metall', c: '#c9cdcd', wear: 0.05 }, { p: [0, 1.3, 0.26] }); for (let i = 0; i < 3; i++) b.geo(tor(0.105 + i * 0.006, 0.006, 22, 6), { k: 'metall', c: '#e6eaea', wear: 0 }, { p: [0, 1.325 - i * 0.025, 0.26], r: [Math.PI / 2, 0, 0] });
  });
}
const motorDecals = (k: number, tx: Texts) => once('motormerke' + k + tx.naboen, () => { const d = new Decals(); if (k === 0) for (const s of [-1, 1]) d.flat(tx.prust!, 0.15, 0.043, { p: [s * 0.1428, 0.617, -0.142], r: [0, s * Math.PI / 2, 0] }, { wear: 0.25 }); else for (const x of k > 1 ? [-0.33, 0.33] : [0]) d.flat(tx.naboen!, 0.4, 0.09, { p: [x, 0.95, 0.672] }).flat(tx.oddvar!, 0.3, 0.12, { p: [x, 0.86, -0.182], r: [0, Math.PI, 0.06] }); return d.build(); });

export class Outboard {
  readonly group = new THREE.Group(); private kick = new THREE.Group(); private prop: THREE.Object3D; private bodies: THREE.Object3D[] = []; private smoke = new Puffs(22, '#e9edf0', true); private lv = -1; private rud = 0; private cough = 0; private gass: THREE.Object3D; private vri = 1;
  constructor(L: number, private mats: BoatMats, private tx: Texts) {
    this.group.position.set(0, 0, L); this.group.add(this.kick, this.smoke.mesh); this.kick.add(forge('motorbein', mats, motorLeg, 21));
    const hold = new THREE.Group(); hold.position.set(0, 0.588, -0.553); hold.rotation.x = -Math.PI / 2 + 0.42; this.gass = forge('gasshandtak', mats, grep); hold.add(this.gass); this.kick.add(hold);
    this.prop = forge('propell', mats, (b) => { b.add(cone(0.042, 0.1, 14), 'metal', '#c9a24a', { p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) b.at({ r: [0, 0, i / 3 * TAU] }, () => { b.add(warp(sph(0.075, 14, 10), (v) => { v.x *= 0.62; v.z *= 0.13; }), 'metal', '#c9a24a', { p: [0, 0.095, 0], r: [0, 0.65, 0] }); }); }); this.prop.position.set(0, -0.34, 0.27); this.kick.add(this.prop);
  }
  /** Til lysrutenettet: motoren kaster skygge på akterspeilet. */
  static still = (y: Yard, L: number) => y.at({ p: [0, 0, L] }, () => { motorLeg(y); prust(y); });
  update(b: BoatSnap, dt: number, t: number, lv: number) {
    if (lv !== this.lv) { this.lv = lv; const k = Math.min(2, lv); for (let i = 0; i < 3; i++) if (this.bodies[i]) this.bodies[i]!.visible = i === k; if (!this.bodies[k]) { const m = new THREE.Group(); m.add(forge('motor' + k, this.mats, (y) => (k ? naboen(y, k) : prust(y)), 5 + k), decalMesh(motorDecals(k, this.tx), this.mats)); this.kick.add(m); this.bodies[k] = m; } }
    this.rud = damp(this.rud, b.rudder, 9, dt); const e = b.engine ? 1 : 0, sh = e * (0.008 + 0.006 * lv) * (0.7 + b.throttle * 0.5); this.cough = damp(this.cough, e, 4, dt); this.vri = damp(this.vri, girPos(b.throttle), 14, dt); this.gass.rotation.y = Math.PI - (this.vri - 1) * 0.62;
    this.kick.rotation.set(Math.sin(t * 71) * sh * 1.4, -this.rud * 0.6 + Math.sin(t * 57) * sh, Math.sin(t * 83) * sh * 2.6); this.kick.position.y = Math.sin(t * 93) * sh * 0.4; this.prop.rotation.z += dt * e * (8 + Math.abs(b.throttle) * 34) * (b.throttle < 0 ? -1 : 1);
    if (e && this.smoke.tick(dt, (6 + Math.abs(b.throttle) * 9) * (1 + lv * 0.4))) { const s = lv > 0 ? (Math.random() < 0.5 ? -1 : 1) : 1; this.smoke.emit(lv > 0 ? s * 0.35 : 0.19, lv > 0 ? 1.25 : 0.33, lv > 0 ? 0.35 : 0.14, (Math.random() - 0.4) * 0.3, 0.3 + Math.random() * 0.25, 0.7 + Math.max(0, b.throttle) * 1.6, 0.65 + Math.random() * 0.35, 0.05 + lv * 0.022); } this.smoke.update(dt, -0.25);
  }
}

// Tolv fisk med store, dumme øyne. Snuten peker mot -z. Alt bygges i lengde 1 og skaleres til shape.len.
import * as THREE from 'three';
import { FISH, type FishId, type Mutation } from '../../sim/content';
import { Rng } from '../../sim/math';
import type { FishModel } from '../api';
import { Build, Eyes, bake, box, canvasTex, cap, clamp, cone, cyl, damp, extrude, grid, lump, mat, once, rim, sph, sstep, tex, tor, tube, warp, TAU, type EyeCfg, type MatKey, type Place, type V3 } from './kit';

type Prof = [u: number, top: number, bot: number, hw: number];
type G2 = CanvasRenderingContext2D;
interface Spec {
  prof: Prof[]; end: number; sq?: number;           // end: z der kroppen slutter. sq: hvor firkantet tverrsnittet er
  eyes: EyeCfg[]; mouth: { p: V3; w: number; h: number; pitch?: number; lip: string } | null;
  extra(b: Build): void; draw(g: G2, W: number, H: number, r: Rng): void; scales?: boolean; txt?: [x: number, y: number, hw: number, hh: number]; jelly?: number; pivot?: number; spine: V3; // spine: der lunta og stjernene hører hjemme
}
/** Finne av punkter (z, y), flat i x. */
const fin = (pts: [number, number][], th = 0.012, curve = true) => { const g = extrude(pts, th, th * 0.4, curve); g.rotateY(-Math.PI / 2); return g; };
const addFin = (b: Build, pts: [number, number][], c: string, t: Place = {}, th?: number, dark = 0.45) => b.add(fin(pts, th), 'thin', pop(c, 0.44), t, { ao: 0.1, paint: (x, y, z, col) => { col.multiplyScalar(1 - dark * 0.5 * (0.5 + 0.5 * Math.sin((z * 1.6 - Math.abs(y) * 0.7 + x * 1.6) * 130))); } });
const pair = (b: Build, pts: [number, number][], c: string, x: number, y: number, z: number, open: number, th = 0.012, droop = 0.5) => { for (const s of [-1, 1]) addFin(b, pts, c, { p: [s * x, y, z], r: [0, s * open, s * -droop] }, th); };
const spots = (g: G2, r: Rng, n: number, x0: number, x1: number, y0: number, y1: number, s0: number, s1: number, c: string) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(r.range(x0, x1), r.range(y0, y1), r.range(s0, s1), r.range(s0, s1) * 0.8, r.next() * 3, 0, TAU); g.fill(); } };
const teeth = (b: Build, n: number, w: number, y: number, z: number, l: number, dir: 1 | -1, curve: number, c = '#fff6d8', rad = 0.011) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; b.add(cone(rad, l * (0.7 + 0.5 * ((i * 7) % 3) / 2), 6), 'gloss', c, { p: [u * w, y, z + u * u * curve], r: [dir > 0 ? 0 : Math.PI, 0, u * 0.25] }); } };
const brow = (b: Build, x: number, y: number, z: number, w: number, tilt: number, c: string, th = 0.014, yaw = 0.7) => { for (const s of [-1, 1]) b.add(cap(th, w, 8), 'matte', c, { p: [s * x, y, z], r: [0, s * -yaw, Math.PI / 2 + s * tilt] }); };
const eye2 = (x: number, y: number, z: number, r: number, yaw: number, o: Partial<EyeCfg> = {}): EyeCfg[] => [{ r, p: [-x, y, z], yaw, ...o }, { r: r * 0.94, p: [x, y, z], yaw: -yaw, ...o }];
const forkTail = (b: Build, z: number, l: number, h: number, c: string, cut = 0.5, th = 0.012) => addFin(b, [[z - 0.03, 0.018], [z + l * 0.45, h * 0.62], [z + l, h], [z + l * (1 - cut * 0.55), h * 0.4], [z + l * (1 - cut), 0], [z + l * (1 - cut * 0.55), -h * 0.4], [z + l, -h], [z + l * 0.45, -h * 0.62], [z - 0.03, -0.018]], c, {}, th);

const SPEC: Record<FishId, Spec> = {
  sild: {
    prof: [[0, 0.008, 0.01, 0.01], [0.06, 0.04, 0.045, 0.03], [0.2, 0.082, 0.09, 0.05], [0.45, 0.105, 0.125, 0.06], [0.7, 0.07, 0.085, 0.042], [0.92, 0.026, 0.028, 0.018], [1, 0.02, 0.02, 0.012]], end: 0.32,
    eyes: eye2(0.042, 0.03, -0.375, 0.06, 0.95), mouth: { p: [0, -0.006, -0.492], w: 0.032, h: 0.024, pitch: 0.2, lip: '#cfe3ea' }, spine: [0, 0.11, -0.03],
    extra(b) { forkTail(b, 0.32, 0.18, 0.13, '#4d7c92', 0.7); addFin(b, [[-0.02, 0.09], [0.0, 0.17], [0.05, 0.15], [0.11, 0.08]], '#4d7c92'); addFin(b, [[0.12, -0.07], [0.14, -0.115], [0.24, -0.04]], '#8fb8c6'); pair(b, [[0, 0.01], [0.09, -0.02], [0.11, -0.05], [0.01, -0.02]], '#8fb8c6', 0.045, -0.06, -0.26, 0.5); },
    draw(g, W, H) { const l = g.createLinearGradient(0, H * 0.3, 0, H * 0.62); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.85)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(W * 0.2, 0, W, H); },
  },
  makrell: {
    txt: [0.5, 0.62, 0.058, 0.155],
    prof: [[0, 0.006, 0.008, 0.008], [0.08, 0.04, 0.045, 0.036], [0.25, 0.088, 0.088, 0.064], [0.48, 0.105, 0.108, 0.075], [0.74, 0.058, 0.06, 0.044], [0.93, 0.018, 0.018, 0.016], [1, 0.013, 0.013, 0.012]], end: 0.34,
    eyes: eye2(0.046, 0.038, -0.37, 0.056, 0.9, { lidRest: 0.1 }), mouth: { p: [0, -0.004, -0.494], w: 0.034, h: 0.034, lip: '#d7efe8' }, spine: [0, 0.11, -0.03],
    extra(b) {
      forkTail(b, 0.34, 0.16, 0.15, '#0f4a52', 0.82); addFin(b, [[-0.14, 0.09], [-0.1, 0.2], [-0.04, 0.17], [0.02, 0.095]], '#1b6f72'); addFin(b, [[0.08, 0.075], [0.11, 0.13], [0.17, 0.06]], '#1b6f72'); addFin(b, [[0.08, -0.075], [0.11, -0.13], [0.17, -0.06]], '#7fc4b8');
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) addFin(b, [[0.2 + i * 0.035, s * (0.05 - i * 0.008)], [0.225 + i * 0.035, s * (0.075 - i * 0.008)], [0.23 + i * 0.035, s * (0.045 - i * 0.008)]], '#1b6f72');
      pair(b, [[0, 0.012], [0.1, 0.0], [0.12, -0.03], [0.01, -0.02]], '#7fc4b8', 0.062, -0.02, -0.27, 0.6); brow(b, 0.05, 0.1, -0.385, 0.055, -0.45, '#0d3440', 0.011);
    },
    draw(g, W, H, r) {
      g.strokeStyle = '#0b2b36'; g.lineCap = 'round';
      for (let i = 0; i < 25; i++) { const x = W * (0.24 + i * 0.031); g.lineWidth = r.range(5, 8.5); g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + 14, H * 0.12, x - 12, H * 0.24, x + 5, H * r.range(0.36, 0.44)); g.stroke(); }
      // Startnummer. Han har dårlig tid.
      g.fillStyle = '#fffdf4'; g.beginPath(); g.ellipse(W * 0.5, H * 0.62, 27, 36, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8402c'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#15202a'; g.font = '900 38px "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('13', W * 0.5, H * 0.63);
    },
  },
  torsk: {
    prof: [[0, 0.02, 0.03, 0.026], [0.05, 0.055, 0.075, 0.066], [0.18, 0.115, 0.12, 0.1], [0.36, 0.145, 0.14, 0.104], [0.58, 0.1, 0.095, 0.07], [0.84, 0.04, 0.038, 0.028], [1, 0.024, 0.024, 0.014]], end: 0.38,
    eyes: eye2(0.07, 0.085, -0.355, 0.062, 0.62, { lid: '#8a7a45', lidRest: 0.5 }), mouth: { p: [0, -0.03, -0.49], w: 0.075, h: 0.036, pitch: 0.25, lip: '#cdb98a' }, spine: [0, 0.15, -0.1],
    extra(b) {
      const c = '#7d6b38'; for (const [z, w, h] of [[-0.13, 0.13, 0.1], [0.05, 0.15, 0.085], [0.22, 0.12, 0.06]] as const) addFin(b, [[z, 0.11 - Math.max(0, z + 0.1) * 0.24], [z + w * 0.3, 0.13 + h - Math.max(0, z + 0.1) * 0.24], [z + w * 0.7, 0.11 + h * 0.7 - Math.max(0, z + 0.1) * 0.26], [z + w, 0.08 - Math.max(0, z + 0.1) * 0.2]], c);
      for (const [z, w] of [[0.06, 0.13], [0.21, 0.11]] as const) addFin(b, [[z, -0.085 + z * 0.12], [z + w * 0.4, -0.155 + z * 0.24], [z + w, -0.055 + z * 0.1]], '#a8935c');
      addFin(b, [[0.35, 0.02], [0.44, 0.085], [0.5, 0.1], [0.485, 0], [0.5, -0.1], [0.44, -0.085], [0.35, -0.02]], c); pair(b, [[0, 0.02], [0.1, 0.035], [0.15, 0], [0.11, -0.045], [0.01, -0.03]], '#a8935c', 0.098, -0.02, -0.22, 0.65);
      b.add(tube([[0, -0.085, -0.43], [0.006, -0.125, -0.442], [-0.004, -0.16, -0.425]], 0.007, 10, 6), 'skin', '#e6d6ac'); brow(b, 0.066, 0.15, -0.372, 0.05, 0.42, '#5b4d24', 0.01, 0.5);
    },
    draw(g, W, H, r) { spots(g, r, 150, 0, W, 0, H * 0.56, 3, 10, 'rgba(84,66,26,.42)'); spots(g, r, 60, 0, W, 0, H * 0.5, 2, 5, 'rgba(225,205,140,.4)'); g.strokeStyle = '#f4ecca'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.22, H * 0.3); g.bezierCurveTo(W * 0.42, H * 0.24, W * 0.46, H * 0.5, W * 0.62, H * 0.48); g.lineTo(W, H * 0.48); g.stroke(); },
  },
  sei: {
    prof: [[0, 0.012, 0.03, 0.02], [0.06, 0.045, 0.07, 0.05], [0.2, 0.095, 0.105, 0.078], [0.4, 0.118, 0.122, 0.085], [0.62, 0.082, 0.085, 0.056], [0.86, 0.032, 0.032, 0.022], [1, 0.02, 0.02, 0.012]], end: 0.36,
    eyes: eye2(0.058, 0.05, -0.36, 0.057, 0.7, { lid: '#3f5a5e', lidRest: 0.34 }), mouth: { p: [0, 0.002, -0.497], w: 0.06, h: 0.026, pitch: -0.45, lip: '#9fb2b2' }, spine: [0, 0.12, -0.1],
    extra(b) {
      const c = '#2c4347'; for (const [z, w, h] of [[-0.14, 0.11, 0.09], [0.02, 0.15, 0.07], [0.2, 0.12, 0.05]] as const) addFin(b, [[z, 0.095 - Math.max(0, z + 0.1) * 0.2], [z + w * 0.25, 0.11 + h - Math.max(0, z + 0.1) * 0.22], [z + w, 0.07 - Math.max(0, z + 0.1) * 0.16]], c);
      for (const [z, w] of [[0.02, 0.15], [0.2, 0.1]] as const) addFin(b, [[z, -0.085 + z * 0.12], [z + w * 0.3, -0.145 + z * 0.24], [z + w, -0.055 + z * 0.1]], '#7b9090');
      forkTail(b, 0.36, 0.14, 0.12, c, 0.5); pair(b, [[0, 0.015], [0.12, 0.01], [0.13, -0.03], [0.01, -0.025]], '#7b9090', 0.08, -0.02, -0.24, 0.6); brow(b, 0.058, 0.108, -0.385, 0.052, -0.4, '#16211f', 0.011, 0.5);
      b.add(tor(0.05, 0.02, 20, 8, Math.PI), 'skin', '#b9c9c7', { p: [0, -0.022, -0.478], r: [Math.PI / 2 + 0.3, 0, Math.PI], s: [1, 1, 0.8] });
    },
    draw(g, W, H) { g.fillStyle = 'rgba(24,58,66,.55)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(W * (0.27 + i * 0.08), 0, 12, H * 0.27, 0, 0, TAU); g.fill(); } g.strokeStyle = '#f6fffb'; g.lineWidth = 11; g.beginPath(); g.moveTo(W * 0.22, H * 0.42); g.lineTo(W, H * 0.47); g.stroke(); },
  },
  uer: {
    prof: [[0, 0.02, 0.03, 0.022], [0.06, 0.07, 0.085, 0.06], [0.2, 0.15, 0.14, 0.1], [0.38, 0.19, 0.17, 0.11], [0.6, 0.135, 0.12, 0.075], [0.86, 0.048, 0.045, 0.028], [1, 0.03, 0.03, 0.016]], end: 0.35,
    eyes: eye2(0.095, 0.085, -0.325, 0.108, 0.78, { pupil: 0.72 }), mouth: { p: [0, -0.02, -0.485], w: 0.07, h: 0.05, pitch: -0.1, lip: '#ffb190' }, spine: [0, 0.2, -0.05],
    extra(b) {
      const c = '#ff6a3c'; const n = 9; for (let i = 0; i < n; i++) { const z = -0.2 + i * 0.042, y = 0.165 - Math.max(0, z + 0.02) * 0.35, h = 0.12 - i * 0.004; b.add(cone(0.009, h, 6), 'gloss', '#ffd9b8', { p: [0, y + h * 0.42, z + 0.02], r: [0.42, 0, 0] }); addFin(b, [[z, y - 0.02], [z + 0.03, y + h * 0.66], [z + 0.05, y - 0.02]], c); }
      addFin(b, [[0.18, 0.09], [0.22, 0.17], [0.31, 0.05]], c); addFin(b, [[0.08, -0.1], [0.12, -0.2], [0.22, -0.07]], c); addFin(b, [[0.32, 0.03], [0.42, 0.11], [0.5, 0.12], [0.47, 0], [0.5, -0.12], [0.42, -0.11], [0.32, -0.03]], c);
      pair(b, [[0, 0.03], [0.12, 0.06], [0.18, 0.01], [0.15, -0.06], [0.01, -0.04]], c, 0.105, -0.04, -0.17, 0.8);
    },
    draw(g, W, H, r) { spots(g, r, 60, 0, W, 0, H * 0.7, 4, 14, 'rgba(255,190,140,.2)'); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(150,20,10,.24)'; g.beginPath(); g.ellipse(W * (0.36 + i * 0.16), H * 0.12, 24, H * 0.36, 0.1, 0, TAU); g.fill(); } },
  },
  steinbit: {
    prof: [[0, 0.055, 0.06, 0.05], [0.04, 0.09, 0.09, 0.08], [0.13, 0.12, 0.112, 0.105], [0.24, 0.112, 0.112, 0.092], [0.45, 0.082, 0.09, 0.062], [0.75, 0.045, 0.05, 0.034], [1, 0.016, 0.016, 0.012]], end: 0.42, sq: 0.8,
    eyes: eye2(0.062, 0.104, -0.405, 0.044, 0.45), mouth: { p: [0, -0.03, -0.503], w: 0.088, h: 0.05, lip: '#8b9aae' }, spine: [0, 0.13, -0.2], pivot: -0.3,
    extra(b) {
      const c = '#3d4a5e'; const top: [number, number][] = [[-0.28, 0.1]]; for (let i = 0; i <= 10; i++) top.push([-0.25 + i * 0.066, 0.165 - i * 0.0095 + (i % 2) * 0.008]); top.push([0.43, 0.02]); addFin(b, top, c); addFin(b, [[-0.02, -0.08], [0.05, -0.135], [0.25, -0.1], [0.4, -0.06], [0.42, -0.015]], c);
      addFin(b, [[0.4, 0.014], [0.47, 0.05], [0.5, 0], [0.47, -0.05], [0.4, -0.014]], c); pair(b, [[0, 0.03], [0.09, 0.075], [0.15, 0.03], [0.14, -0.06], [0.05, -0.09], [0, -0.04]], c, 0.095, -0.04, -0.29, 0.9);
      for (const s of [-1, 1]) { b.add(cone(0.015, 0.075, 8), 'gloss', '#fff2c8', { p: [s * 0.036, -0.005, -0.528], r: [Math.PI, 0, s * -0.1] }); b.add(cone(0.015, 0.08, 8), 'gloss', '#fff2c8', { p: [s * 0.058, -0.052, -0.52], r: [0, 0, s * -0.16] }); } teeth(b, 3, 0.02, -0.062, -0.522, 0.035, 1, 0.3, '#f1e2b0', 0.009);
      brow(b, 0.056, 0.144, -0.44, 0.06, -0.5, '#1c2430', 0.013, 0.35);
    },
    draw(g, W, H, r) { for (let i = 0; i < 11; i++) { g.fillStyle = 'rgba(22,30,52,.72)'; g.beginPath(); g.ellipse(W * (0.22 + i * 0.075), H * 0.28, 12, H * 0.34, r.range(-0.15, 0.15), 0, TAU); g.fill(); } spots(g, r, 70, 0, W, 0, H * 0.8, 1.5, 5, 'rgba(20,28,40,.35)'); },
  },
  breiflabb: {
    prof: [[0, 0.02, 0.05, 0.16], [0.05, 0.08, 0.075, 0.27], [0.2, 0.135, 0.09, 0.355], [0.4, 0.12, 0.09, 0.285], [0.58, 0.082, 0.075, 0.13], [0.8, 0.05, 0.05, 0.06], [1, 0.026, 0.026, 0.02]], end: 0.36,
    eyes: eye2(0.115, 0.165, -0.26, 0.068, 0.22, { pitch: 0.2 }), mouth: null, spine: [0, 0.14, 0], pivot: 0,
    extra(b) {
      // Munnen er hele poenget.
      b.add(warp(sph(1, 34, 16), (v) => { v.x *= 0.268; v.y *= v.y < 0 ? 0.1 : 0.082; v.z *= 0.085; v.z += v.x * v.x * 1.5; v.y += v.x * v.x * 0.35; }, true), 'gloss', '#4a0f16', { p: [0, 0.018, -0.45] }, { ao: 0 });
      b.add(warp(tor(1, 0.11, 44, 9), (v) => { v.x *= 0.272; v.z = v.z * 0.24 + (v.y < 0 ? v.y * 0.05 : 0); v.y *= v.y < 0 ? 0.105 : 0.085; v.z += v.x * v.x * 1.5; v.y += v.x * v.x * 0.35; }, true), 'skin', '#8c6547', { p: [0, 0.018, -0.474] });
      b.add(warp(sph(1, 18, 12), (v) => { v.x *= 0.12; v.y *= 0.022; v.z *= 0.06; }, true), 'gloss', '#e0607a', { p: [0.02, -0.036, -0.49] });
      for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const u = i / 6 - 1, x = u * 0.225, h = Math.sqrt(1 - u * u * 0.75) * 0.078, l = 0.04 + ((i * 5) % 4) * 0.012; b.add(cone(0.011, l, 6), 'gloss', '#fff6d8', { p: [x, 0.018 + x * x * 0.35 + s * (h * (s < 0 ? 1.2 : 1) - l * 0.35), -0.5 + x * x * 1.5 + (s < 0 ? -0.034 : 0)], r: [s > 0 ? Math.PI - 0.15 : -0.1, 0, u * 0.2] }); }
      // Fiskestanga hans. Lyset peker rett på munnen.
      b.add(tube([[0, 0.12, -0.27], [0, 0.29, -0.31], [0, 0.36, -0.45], [0, 0.3, -0.57]], 0.0095, 18, 6), 'skin', '#6b4a32'); b.add(sph(0.036, 14, 12), 'glow', '#ffe98a', { p: [0, 0.27, -0.585] }, { ao: 0 }); for (const a of [-0.5, 0, 0.5]) b.add(cone(0.008, 0.05, 6), 'skin', '#6b4a32', { p: [Math.sin(a) * 0.03, 0.308, -0.575], r: [0.3, 0, -a] });
      const c = '#54371f'; pair(b, [[0, 0.05], [0.1, 0.1], [0.19, 0.06], [0.2, -0.03], [0.1, -0.07], [0, -0.05]], c, 0.24, -0.02, 0.0, 1.05, 0.016, 1.25); addFin(b, [[0.34, 0.022], [0.44, 0.09], [0.5, 0.06], [0.5, -0.06], [0.44, -0.09], [0.34, -0.022]], c); addFin(b, [[0.12, 0.07], [0.17, 0.15], [0.27, 0.045]], c);
      for (let i = 0; i < 22; i++) { const a = -1.95 + i / 21 * 3.9, x = Math.sin(a) * 0.34, z = -0.24 - Math.cos(a) * 0.17; b.add(cone(0.011, 0.045, 5), 'skin', '#7d5838', { p: [x, -0.028, z], r: [0, 0, -Math.sign(x) * 1.7] }); }
      for (const [x, z] of [[0.06, -0.36], [-0.17, -0.18], [0.2, -0.17], [-0.05, -0.13], [0.11, -0.06], [-0.12, -0.02]] as const) b.add(sph(0.017, 10, 8), 'skin', '#8c6547', { p: [x, 0.125, z] });
    },
    draw(g, W, H, r) { spots(g, r, 120, 0, W, 0, H * 0.7, 4, 15, 'rgba(40,22,8,.35)'); spots(g, r, 60, 0, W, 0, H * 0.6, 4, 11, 'rgba(244,206,146,.62)'); }, scales: false,
  },
  laks: {
    txt: [0.5244, 0.4264, 0.0645, 0.0664],
    prof: [[0, 0.018, 0.022, 0.018], [0.06, 0.05, 0.055, 0.045], [0.2, 0.108, 0.11, 0.08], [0.42, 0.142, 0.138, 0.092], [0.64, 0.105, 0.1, 0.064], [0.87, 0.045, 0.043, 0.026], [1, 0.034, 0.034, 0.016]], end: 0.38,
    eyes: eye2(0.056, 0.055, -0.355, 0.056, 0.8), mouth: { p: [0, -0.012, -0.482], w: 0.05, h: 0.05, pitch: 0.1, lip: '#ff9d80' }, spine: [0, 0.145, -0.05],
    extra(b) {
      const c = '#5f6f86'; addFin(b, [[-0.08, 0.12], [-0.04, 0.23], [0.04, 0.2], [0.1, 0.105]], c); addFin(b, [[0.24, 0.06], [0.28, 0.1], [0.3, 0.05]], '#ff7a59'); addFin(b, [[0.14, -0.08], [0.18, -0.17], [0.27, -0.055]], '#ff9d80'); addFin(b, [[-0.02, -0.12], [0.05, -0.19], [0.08, -0.115]], '#ff9d80');
      addFin(b, [[0.35, 0.03], [0.44, 0.11], [0.5, 0.125], [0.475, 0], [0.5, -0.125], [0.44, -0.11], [0.35, -0.03]], c); pair(b, [[0, 0.015], [0.12, 0], [0.13, -0.035], [0.01, -0.025]], '#ff9d80', 0.078, -0.055, -0.24, 0.6);
      b.add(tube([[0, -0.05, -0.44], [0, -0.056, -0.505], [0, -0.022, -0.545], [0, 0.02, -0.54]], 0.019, 14, 9), 'skin', '#d9a79a'); b.add(tube([[0, 0.035, -0.45], [0, 0.034, -0.51], [0, 0.006, -0.528]], 0.02, 12, 9), 'skin', '#7f8fa6');
      // Øremerke fra anlegget
      b.add(box(0.012, 0.075, 0.06, 0.005), 'gloss', '#ffd21f', { p: [0.086, 0.1, -0.235], r: [0.2, 0, 0.5] }); b.add(sph(0.011, 8, 8), 'metal', '#6d787e', { p: [0.092, 0.118, -0.24] });
    },
    draw(g, W, H, r) {
      spots(g, r, 60, 0, W * 0.4, 0, H * 0.42, 2.5, 6, 'rgba(20,24,34,.75)'); spots(g, r, 50, W * 0.7, W, 0, H * 0.5, 2.5, 6, 'rgba(20,24,34,.75)'); g.fillStyle = 'rgba(255,122,89,.35)'; g.fillRect(0, H * 0.5, W, H * 0.2);
      // Fangedrakt. Han rakk ikke å skifte.
      const x0 = W * 0.33, x1 = W * 0.69; for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#22242c' : '#f3f0e6'; g.fillRect(x0 + (x1 - x0) * i / 9, 0, (x1 - x0) / 9 + 1, H); } g.fillStyle = '#fffdf4'; g.fillRect(W * 0.46, H * 0.36, 66, 34); g.strokeStyle = '#22242c'; g.lineWidth = 3; g.strokeRect(W * 0.46, H * 0.36, 66, 34); g.fillStyle = '#22242c'; g.font = '900 25px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('4471', W * 0.46 + 33, H * 0.36 + 18);
    },
  },
  kveite: {
    prof: [[0, 0.012, 0.012, 0.02], [0.08, 0.032, 0.03, 0.09], [0.28, 0.05, 0.04, 0.215], [0.5, 0.056, 0.044, 0.275], [0.72, 0.046, 0.036, 0.17], [0.9, 0.024, 0.02, 0.055], [1, 0.014, 0.014, 0.034]], end: 0.38, pivot: -0.1,
    eyes: [{ r: 0.046, p: [0.03, 0.05, -0.365], yaw: -0.25, pitch: 0.55 }, { r: 0.039, p: [-0.052, 0.054, -0.32], yaw: 0.45, pitch: 0.7 }], mouth: { p: [-0.012, 0.0, -0.492], w: 0.05, h: 0.024, pitch: 0.35, lip: '#8d8c62' }, spine: [0, 0.06, 0],
    extra(b) {
      const c = '#494a2e'; for (const s of [-1, 1]) { const e: [number, number][] = [[-0.3, 0.1]]; for (let i = 0; i <= 9; i++) { const u = i / 9; e.push([-0.24 + u * 0.56, 0.15 + Math.sin(u * Math.PI * 0.93) * 0.175 + (i % 2) * 0.008 - u * 0.09]); } e.push([0.34, 0.03]); addFin(b, e, c, { r: [0, 0, s * -Math.PI / 2] }, 0.009); }
      addFin(b, [[0.35, 0.03], [0.44, 0.11], [0.5, 0.125], [0.48, 0], [0.5, -0.125], [0.44, -0.11], [0.35, -0.03]], c, { r: [0, 0, Math.PI / 2] }, 0.01); addFin(b, [[0, 0], [0.03, 0.05], [0.13, 0.06], [0.1, 0]], c, { p: [0.11, 0.04, -0.2], r: [0, -0.4, -0.7] }); brow(b, 0.03, 0.105, -0.36, 0.045, 0.25, '#2a2a18', 0.009, 0.2);
    },
    draw(g, W, H, r) { spots(g, r, 130, 0, W, 0, H * 0.46, 4, 16, 'rgba(32,34,16,.4)'); spots(g, r, 46, 0, W, 0, H * 0.46, 6, 17, 'rgba(236,228,150,.55)'); g.fillStyle = '#f7f4ea'; g.fillRect(0, H * 0.53, W, H); }, scales: false,
  },
  blobfisk: {
    prof: [[0, 0.1, 0.17, 0.15], [0.07, 0.2, 0.25, 0.25], [0.22, 0.27, 0.285, 0.33], [0.42, 0.25, 0.28, 0.32], [0.62, 0.17, 0.21, 0.21], [0.84, 0.075, 0.1, 0.085], [1, 0.03, 0.04, 0.025]], end: 0.4, sq: 0.85, jelly: 1, pivot: -0.05,
    eyes: eye2(0.135, 0.1, -0.415, 0.066, 0.42, { pupil: 0.62, lid: '#f2a6b0', lidRest: 0.42 }), mouth: null, spine: [0, 0.28, -0.1],
    extra(b) {
      const P = '#f5aab4'; b.add(lump(warp(sph(0.105, 22, 18), (v) => { if (v.y < 0) { v.y *= 1.5; v.x *= 1.12; } }, true), 0.01, 14), 'skin', '#ee93a2', { p: [0, 0.02, -0.505] });
      b.add(tube([[-0.2, -0.17, -0.4], [-0.13, -0.098, -0.485], [0, -0.082, -0.51], [0.13, -0.098, -0.485], [0.2, -0.17, -0.4]], 0.034, 30, 10), 'skin', '#d8788b'); b.add(tube([[-0.19, -0.185, -0.405], [-0.12, -0.125, -0.48], [0, -0.11, -0.505], [0.12, -0.125, -0.48], [0.19, -0.185, -0.405]], 0.024, 30, 8), 'gloss', '#7a2f3f');
      b.add(tube([[-0.18, -0.215, -0.39], [-0.11, -0.165, -0.455], [0, -0.152, -0.475], [0.11, -0.165, -0.455], [0.18, -0.215, -0.39]], 0.034, 30, 10), 'skin', P);
      for (const q of [-1, 1]) { b.add(sph(0.036, 12, 10), 'skin', '#d8788b', { p: [q * 0.2, -0.172, -0.4] }); b.add(sph(0.036, 12, 10), 'skin', P, { p: [q * 0.182, -0.217, -0.39] }); }
      pair(b, [[0, 0.05], [0.1, 0.09], [0.19, 0.04], [0.17, -0.06], [0.05, -0.08], [0, -0.05]], '#e58c9d', 0.3, -0.08, -0.12, 0.9, 0.022, 0.9); addFin(b, [[0.38, 0.03], [0.45, 0.09], [0.5, 0.06], [0.5, -0.06], [0.45, -0.09], [0.38, -0.03]], '#e58c9d', {}, 0.02); addFin(b, [[0.05, 0.19], [0.12, 0.27], [0.25, 0.2], [0.3, 0.08]], '#e58c9d', {}, 0.02); brow(b, 0.135, 0.185, -0.42, 0.06, 0.5, '#c4667a', 0.013, 0.35);
    },
    draw(g, W, H, r) { spots(g, r, 60, 0, W, 0, H, 5, 14, 'rgba(255,225,225,.2)'); spots(g, r, 16, 0, W, 0, H * 0.6, 2, 5, 'rgba(180,80,100,.5)'); g.fillStyle = 'rgba(235,70,100,.2)'; g.beginPath(); g.ellipse(W * 0.1, H * 0.46, 40, 34, 0, 0, TAU); g.fill(); }, scales: false,
  },
  manefisk: {
    prof: [[0, 0.03, 0.035, 0.022], [0.06, 0.13, 0.13, 0.055], [0.2, 0.245, 0.24, 0.092], [0.45, 0.31, 0.305, 0.108], [0.72, 0.285, 0.28, 0.082], [0.92, 0.215, 0.21, 0.036], [1, 0.18, 0.18, 0.012]], end: 0.36, pivot: 0.05,
    eyes: eye2(0.072, 0.075, -0.32, 0.066, 0.95), mouth: { p: [0, 0.0, -0.488], w: 0.044, h: 0.052, lip: '#d3dfeb' }, spine: [0, 0.3, -0.12],
    extra(b) {
      const c = '#7f91a8'; addFin(b, [[0.06, 0.25], [0.13, 0.4], [0.24, 0.5], [0.3, 0.46], [0.29, 0.34], [0.32, 0.2]], c, {}, 0.024); addFin(b, [[0.06, -0.25], [0.13, -0.4], [0.24, -0.5], [0.3, -0.46], [0.29, -0.34], [0.32, -0.2]], c, {}, 0.024);
      const f: [number, number][] = [[0.3, 0.21]]; for (let i = 0; i <= 8; i++) f.push([0.42 + (i % 2) * 0.03 - Math.abs(i - 4) * 0.007, 0.2 - i * 0.05]); f.push([0.3, -0.21]); addFin(b, f, c, {}, 0.02); pair(b, [[0, 0.03], [0.06, 0.07], [0.12, 0.03], [0.1, -0.05], [0, -0.03]], c, 0.103, 0.0, -0.13, 0.75, 0.014, 0);
      // Et plaster, for han har svømt på noe. Igjen.
      for (const a of [0.5, 2.05]) b.add(box(0.008, 0.11, 0.032, 0.004), 'matte', '#f0c79a', { p: [-0.106, 0.15, -0.1], r: [a, 0, -0.16] }); brow(b, 0.07, 0.15, -0.335, 0.05, 0.35, '#5a6a80', 0.011, 0.8);
    },
    draw(g, W, H, r) { spots(g, r, 60, 0, W, 0, H, 8, 26, 'rgba(255,255,255,.22)'); spots(g, r, 60, 0, W, 0, H, 3, 9, 'rgba(90,110,135,.25)'); g.strokeStyle = 'rgba(80,96,118,.35)'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(W * 0.1, H * 0.5, 210 + i * 46, -0.7, 0.7); g.stroke(); } }, scales: false,
  },
  hakjerring: {
    txt: [0.52, 0.34, 0.19, 0.1],
    prof: [[0, 0.03, 0.02, 0.035], [0.05, 0.068, 0.045, 0.075], [0.16, 0.105, 0.085, 0.105], [0.36, 0.125, 0.112, 0.115], [0.6, 0.092, 0.085, 0.075], [0.86, 0.042, 0.036, 0.028], [1, 0.03, 0.028, 0.014]], end: 0.36, pivot: -0.15,
    eyes: eye2(0.078, 0.05, -0.38, 0.034, 0.85, { pupil: 0.7, lid: '#4f5557', lidRest: 0.4 }), mouth: null, spine: [0, 0.13, -0.1],
    extra(b) {
      const c = '#3d4244'; addFin(b, [[-0.06, 0.11], [0.0, 0.18], [0.045, 0.19], [0.035, 0.14], [0.06, 0.09]], c); addFin(b, [[0.18, 0.055], [0.22, 0.095], [0.235, 0.09], [0.25, 0.04]], c); addFin(b, [[0.33, 0.022], [0.43, 0.13], [0.5, 0.165], [0.465, 0.05], [0.42, 0.0], [0.45, -0.075], [0.41, -0.07], [0.33, -0.022]], c);
      pair(b, [[0, 0.03], [0.09, 0.06], [0.15, 0.09], [0.13, 0.02], [0.08, -0.03], [0, -0.03]], c, 0.1, -0.05, -0.18, 0.35, 0.016, 1.25); pair(b, [[0, 0.01], [0.05, 0.02], [0.06, -0.02], [0, -0.02]], c, 0.055, -0.06, 0.12, 0.4, 0.012, 1.2);
      b.add(warp(sph(1, 28, 14), (v) => { v.x *= 0.088; v.y *= 0.042; v.z *= 0.05; v.z += v.x * v.x * 5; v.y -= v.x * v.x * 1.5; }, true), 'gloss', '#3a0c12', { p: [0, -0.045, -0.44] }, { ao: 0 }); b.add(warp(tor(1, 0.13, 34, 8), (v) => { v.x *= 0.09; v.y *= 0.044; v.z *= 0.08; v.z += v.x * v.x * 5; v.y -= v.x * v.x * 1.5; }, true), 'skin', '#6d7678', { p: [0, -0.045, -0.462] });
      teeth(b, 11, 0.076, -0.022, -0.49, 0.026, -1, 0.03, '#fff6d8', 0.0062); teeth(b, 9, 0.066, -0.075, -0.486, 0.024, 1, 0.03, '#fff6d8', 0.0062);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.add(box(0.004, 0.062, 0.006, 0.001), 'matte', '#1d2224', { p: [s * (0.098 + i * 0.0032), 0.005, -0.3 + i * 0.02], r: [0.1, 0, s * 0.05] });
      // 400 år gir rom for øyebryn, rur og litt skjegg av tang.
      for (const s of [-1, 1]) b.add(lump(cap(0.014, 0.055, 10), 0.012, 70, s), 'matte', '#dfe3dc', { p: [s * 0.076, 0.094, -0.392], r: [0, s * -0.8, Math.PI / 2 + s * -0.42] });
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.014, l = 0.06 + (i * 5 % 3) * 0.025; b.add(tube([[x, -0.092, -0.455], [x * 1.2, -0.1 - l * 0.6, -0.468], [x * 1.1, -0.1 - l, -0.45]], 0.0065, 8, 5), 'matte', ['#dfe3dc', '#c5ccc2', '#7c8f5c'][i % 3]!); }
      for (const [x, y, z] of [[0.06, 0.1, -0.2], [-0.05, 0.115, -0.08], [0.03, 0.112, 0.05], [-0.085, 0.06, 0.02], [0.092, 0.05, -0.05]] as const) { b.add(cone(0.014, 0.016, 8), 'matte', '#d9d2bd', { p: [x, y, z], r: [0, 0, -x * 9] }); b.add(cyl(0.005, 0.005, 0.004, 6), 'matte', '#3c3a33', { p: [x * 1.07, y + 0.008, z], r: [0, 0, -x * 9] }); }
      b.add(tube([[0.1, 0.03, -0.402], [0.118, 0.0, -0.41], [0.112, -0.035, -0.395], [0.122, -0.06, -0.4]], 0.004, 12, 5), 'gloss', '#f0d9c0');
    },
    draw(g, W, H, r) { g.fillStyle = 'rgba(190,205,205,.2)'; g.fillRect(0, 0, W, H); spots(g, r, 120, 0, W, 0, H, 4, 16, 'rgba(30,36,38,.2)'); g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = r.range(0.15, 0.95) * W, y = r.range(0.06, 0.6) * H; g.strokeStyle = 'rgba(210,215,210,.65)'; g.lineWidth = r.range(1.5, 3.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-34, 34), y + r.range(10, 34)); g.stroke(); } g.fillStyle = 'rgba(222,226,220,.85)'; g.font = '700 30px "Times New Roman", serif'; g.textAlign = 'center'; g.save(); g.translate(W * 0.52, H * 0.34); g.rotate(-0.08); g.fillText('ANNO 1624', 0, 0); g.restore(); }, scales: false,
  },
};

/* ------------------------------------------------------------ kropp */
function profAt(p: Prof[], u: number): [number, number, number] {
  let i = 0; while (i < p.length - 2 && u > p[i + 1]![0]) i++;
  const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!, t = clamp((u - b[0]) / (c[0] - b[0]), 0, 1);
  const h = (k: 1 | 2 | 3) => { const m0 = (c[k] - a[k]) / Math.max(1e-4, c[0] - a[0]) * (c[0] - b[0]), m1 = (d[k] - b[k]) / Math.max(1e-4, d[0] - b[0]) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return Math.max(0.002, (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1); };
  return [h(1), h(2), h(3)];
}
function bodyGeo(s: Spec): THREE.BufferGeometry {
  const NU = 30, NV = 22, rows: V3[][] = [], uvs: [number, number][][] = [], e = s.sq ?? 1;
  for (let j = -1; j <= NU + 1; j++) {
    const u0 = clamp(j / NU, 0, 1), u = u0 < 0.5 ? 0.5 * (u0 * 2) ** 1.35 : u0, [t, b, w] = profAt(s.prof, u), k = j < 0 || j > NU ? 0 : 1, z = -0.5 + u * (s.end + 0.5) + (j < 0 ? -0.004 : j > NU ? 0.004 : 0), row: V3[] = [], uv: [number, number][] = [], cy = (t - b) / 2, hh = (t + b) / 2;
    for (let i = 0; i <= NV; i++) { const a = i / NV * TAU, sx = Math.sin(a), cc = Math.cos(a); row.push([Math.sign(sx) * Math.abs(sx) ** e * w * k, cy * k + Math.sign(cc) * Math.abs(cc) ** e * hh * k, z]); uv.push([u, 1 - (i <= NV / 2 ? i / (NV / 2) : 2 - i / (NV / 2))]); }
    rows.push(row); uvs.push(uv);
  }
  return grid(rows, false, (i, j) => uvs[j]![i]!);
}
/** Løfter mørke fiskefarger så ryggen leses mot mørkt hav på 3 til 10 meter. Lyse farger får være i fred. */
const _hsl = { h: 0, s: 0, l: 0 };
function pop(c: string, min: number): string { const q = new THREE.Color(c); q.getHSL(_hsl, THREE.SRGBColorSpace); if (_hsl.l < min) q.setHSL(_hsl.h, Math.min(0.85, _hsl.s * 1.35 + 0.03), _hsl.l + (min - _hsl.l) * 0.8, THREE.SRGBColorSpace); return `#${q.getHexString()}`; }
function bodyTex(id: FishId, mut: Mutation | null): THREE.CanvasTexture {
  return once(`fisktex:${id}:${mut}`, () => canvasTex(512, 256, (g, W, H) => {
    const s = FISH[id].shape, sp = SPEC[id], r = new Rng(id.length * 77 + id.charCodeAt(0));
    const l = g.createLinearGradient(0, 0, 0, H); const back = pop(s.color, 0.5), ridge = pop(s.accent, 0.36); l.addColorStop(0, ridge); l.addColorStop(0.14, back); l.addColorStop(0.44, back); l.addColorStop(0.66, s.belly); l.addColorStop(1, s.belly); g.fillStyle = l; g.fillRect(0, 0, W, H);
    if (sp.scales !== false) for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) { const px = W * 0.22 + x * 11 + (y % 2) * 5.5, py = y * 11; g.strokeStyle = `rgba(${y < 13 ? '255,255,255' : '60,70,80'},.17)`; g.lineWidth = 1.6; g.beginPath(); g.arc(px, py, 6.5, -1.2, 1.2); g.stroke(); }
    sp.draw(g, W, H, r);
    if (sp.scales !== false) { g.strokeStyle = 'rgba(20,24,30,.42)'; g.lineWidth = 5; g.beginPath(); g.ellipse(W * 0.155, H * 0.52, 44, H * 0.36, 0, -1.15, 1.2); g.stroke(); g.fillStyle = 'rgba(255,90,90,.2)'; g.beginPath(); g.ellipse(W * 0.12, H * 0.56, 26, 24, 0, 0, TAU); g.fill(); }
    if (mut === 'gyllen') { g.globalCompositeOperation = 'color'; g.fillStyle = '#ffbe1c'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'screen'; g.fillStyle = '#8a5a00'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    if (mut === 'eksplosiv') { g.globalCompositeOperation = 'color'; g.fillStyle = '#ff3a18'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff9a80'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    if (mut === 'gigantisk') { g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#ff7a4a'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; for (let i = 0; i < 16; i++) vein(g, r, r.next() * W, r.next() * H * 0.8, r.next() * 6, 7, 6); }
  }));
}
function vein(g: G2, r: Rng, x: number, y: number, a: number, w: number, n: number) {
  for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * 17, ny = y + Math.sin(a) * 15; g.strokeStyle = 'rgba(120,30,90,.6)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = 'rgba(255,150,190,.45)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(x, y - w * 0.2); g.lineTo(nx, ny - w * 0.2); g.stroke(); x = nx; y = ny; a += r.range(-0.8, 0.8); w *= 0.86; if (n > 3 && r.chance(0.35)) vein(g, r, x, y, a + r.range(0.7, 1.3), w, n - 3); }
}
/** Glødesprekker for den eksplosive. */
const crackTex = () => once('sprekk', () => canvasTex(512, 256, (g, W, H) => { g.fillStyle = '#1c0300'; g.fillRect(0, 0, W, H); const r = new Rng(4); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = r.next() * W, y = r.next() * H, a = r.next() * 6; for (let k = 0; k < 6; k++) { const nx = x + Math.cos(a) * 20, ny = y + Math.sin(a) * 18; for (const [w, c] of [[11, 'rgba(255,40,0,.3)'], [5, '#ff6a10'], [2, '#fff0a0']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); } x = nx; y = ny; a += r.range(-0.9, 0.9); } } }));

const starGeo = () => once('stjerne', () => { const p: [number, number][] = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? 0.45 : 1; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return extrude(p, 0.3, 0.08); });
const starMat = () => once('stjernemat', () => new THREE.MeshStandardMaterial({ color: '#ffd83d', emissive: '#c98a00', emissiveIntensity: 0.6, roughness: 0.4 }));
const sparkTex = () => once('glitter', () => canvasTex(64, 64, (g) => { g.translate(32, 32); const q = g.createRadialGradient(0, 0, 0, 0, 0, 30); q.addColorStop(0, '#ffffff'); q.addColorStop(0.3, 'rgba(255,240,170,.9)'); q.addColorStop(1, 'rgba(255,210,80,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-31, 0); g.quadraticCurveTo(-3, -3, 0, -31); g.quadraticCurveTo(3, -3, 31, 0); g.quadraticCurveTo(3, 3, 0, 31); g.quadraticCurveTo(-3, 3, -31, 0); g.fill(); }));
const sparkMat = () => once('glittermat', () => new THREE.SpriteMaterial({ map: sparkTex(), color: '#ffe9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));

interface Bend { bend: { value: number }; sag: { value: number } }
/** Myk bøy bakover i kroppen, og litt sig når noen bærer den. */
function bendy(m: THREE.MeshStandardMaterial, u: Bend, pivot: number, len: number, ghost: boolean, txt?: [number, number, number, number]) {
  rim(m, ghost ? 2.5 : 0.9); const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.uBend = u.bend; s.uniforms.uSag = u.sag;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uBend; uniform float uSag;\nfloat bk(float z){ return max(0.0, (z - (${pivot.toFixed(4)})) / ${len.toFixed(4)}); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float a = uBend * bk(position.z) * 1.7; float c = cos(a), q = sin(a); objectNormal = vec3(objectNormal.x * c + objectNormal.z * q, objectNormal.y, objectNormal.z * c - objectNormal.x * q); }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float k = bk(position.z), a = uBend * k, d = max(0.0, position.z - (${pivot.toFixed(4)})), c = cos(a * 1.7), q = sin(a * 1.7); transformed.x = position.x * c + sin(a) * d; transformed.z = position.z - d + cos(a) * d - position.x * q; transformed.y -= uSag * position.z * position.z / ${len.toFixed(4)}; }`);
    if (txt) { // teksten ligger på begge sider av fisken: speil den tilbake på høyresiden
      const [x, y, a, b] = txt.map((q) => q.toFixed(4));
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSide;').replace('#include <begin_vertex>', 'vSide = position.x;\n#include <begin_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSide;').replace('#include <map_fragment>', `vec2 mu = vMapUv; if (vSide > 0.0 && abs(mu.x - ${x}) < ${a} && abs(1.0 - mu.y - ${y}) < ${b}) mu.x = 2.0 * ${x} - mu.x;\n diffuseColor *= textureGrad(map, mu, dFdx(vMapUv), dFdy(vMapUv));`);
    }
    if (ghost) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 1.6); outgoingLight += vec3(0.25, 1.0, 0.9) * fr * 1.1;\n#include <opaque_fragment>`).replace('#include <alphahash_fragment>', `{ float fr2 = 1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = mix(0.62, 1.0, fr2); }\n#include <alphahash_fragment>`);
  };
  m.customProgramCacheKey = () => `fisk:${pivot.toFixed(4)}:${len.toFixed(4)}:${ghost}:${txt ?? ''}`;
}

export function makeFish(id: FishId, mut: Mutation | null = null): FishModel {
  const sp = SPEC[id], L = FISH[id].shape.len, group = new THREE.Group(), inner = new THREE.Group(), head = new THREE.Group(); group.add(inner);
  const parts = once(`fisk:${id}:${mut === 'gigantisk'}`, () => {
    const a = new Build(); let g = bodyGeo(sp);
    if (mut === 'gigantisk') g = warp(g, (v) => { const k = 0.022 * Math.sin(v.z * 25) * Math.sin(v.y * 31 + 1) + 0.017 * Math.sin(v.z * 47 + 2) * Math.cos(v.x * 38 + v.y * 20), q = 1 + k / Math.max(0.05, Math.hypot(v.x, v.y)); v.x *= q; v.y *= q; });
    a.add(g, 'skin', '#ffffff', { s: L }, { uv: true, ao: 0.16 }); const b = new Build(); b.at({ s: L }, () => {
      sp.extra(b); const m = sp.mouth;
      if (m) b.at({ p: m.p, r: [m.pitch ?? 0, 0, 0] }, () => { b.add(sph(1, 18, 12), 'gloss', '#4a1018', { s: [m.w * 0.92, m.h * 0.92, 0.014] }, { ao: 0 }); b.add(sph(1, 12, 8), 'gloss', '#ef6a78', { p: [0, -m.h * 0.45, -0.004], s: [m.w * 0.55, m.h * 0.42, 0.014] }); b.add(tor(1, 0.2, 24, 8), 'skin', m.lip, { s: [m.w, m.h, 0.07] }); });
      if (mut === 'gigantisk') for (const s of [-1, 1]) { const w = profAt(sp.prof, 0.36)[2]; b.at({ p: [s * w, -0.01, -0.16], r: [0.3, 0, s * -0.5] }, () => { b.add(lump(sph(0.062, 14, 12), 0.008, 20), 'skin', FISH[id].shape.color, { p: [s * 0.05, 0.02, 0], s: [1.3, 0.95, 0.95] }); b.add(lump(sph(0.05, 14, 12), 0.006, 24), 'skin', FISH[id].shape.color, { p: [s * 0.115, 0.075, -0.02], s: [0.9, 1.4, 0.9] }); b.add(sph(0.036, 12, 10), 'skin', FISH[id].shape.belly, { p: [s * 0.105, 0.155, -0.03] }); }); }
    });
    return { body: a.geos()[0]![1], rest: b.geos() };
  });
  const u: Bend = { bend: { value: 0 }, sag: { value: 0 } }, pivot = (sp.pivot ?? -0.22) * L, len = L * 0.5 - pivot, ghost = mut === 'spokelse', mats: THREE.MeshStandardMaterial[] = [];
  const mk = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    if (mut === 'gyllen') m.setValues({ metalness: 0.5, roughness: 0.2, emissive: '#7a4a00', emissiveIntensity: 0.55 });
    if (ghost) m.setValues({ alphaHash: true, color: '#7ff5ea', emissive: '#1fc7bd', emissiveIntensity: 0.55, roughness: 0.3 });
    bendy(m, u, pivot, len, ghost, o.map ? sp.txt : undefined); mats.push(m); return m;
  };
  const bm = mk({ map: bodyTex(id, mut), roughness: id === 'manefisk' || id === 'hakjerring' ? 0.5 : 0.3 }); if (mut === 'eksplosiv') bm.setValues({ emissiveMap: crackTex(), emissive: '#ffffff' });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(geo, m); x.castShadow = !ghost; x.receiveShadow = !ghost; inner.add(x); return x; };
  add(parts.body, bm);
  for (const [k, geo] of parts.rest) {
    if (k === 'glow') { add(geo, mat('glow')).castShadow = false; continue; }
    const base = mat(k as MatKey) as THREE.MeshStandardMaterial, keep = k === 'gloss';
    const m = mk({ map: tex('grime'), roughness: base.roughness, side: base.side }); if (mut === 'gyllen' && !keep) m.setValues({ color: '#ffe59a', emissive: '#b87800' }); if (mut === 'eksplosiv' && !keep) m.setValues({ color: '#ff6a4a', emissive: '#ff2a00' }); add(geo, m);
  }
  const eyes = new Eyes(sp.eyes.map((e, i) => ({ ...e, lid: ghost ? undefined : e.lid, p: e.p.map((v) => v * L) as V3, r: e.r * L * (mut === 'gigantisk' && i === 0 ? 1.35 : 1) }))); head.add(eyes.group); inner.add(head);
  if (ghost) for (const w of eyes.whites) w.material = once('spokoye', () => new THREE.MeshStandardMaterial({ color: '#d8fffa', emissive: '#7ffff0', emissiveIntensity: 1.1 }));
  let stars: THREE.Group | null = null; const ph = Math.random() * 10; let sag = 0, amp = 0, bend = 0; const S = L * 0.05 + 0.018;
  let spark: THREE.Object3D | null = null; const glit: THREE.Sprite[] = [];
  if (mut === 'eksplosiv') {
    const fuse = new THREE.Group(); fuse.add(bake('lunte', (b) => { b.add(cyl(0.3, 0.34, 0.24, 14), 'metal', '#3a3d44', { p: [0, 0.02, 0] }); b.add(tube([[0, 0.05, 0], [0.05, 0.7, 0.05], [0.4, 1.15, 0.1], [0.75, 1.1, 0]], 0.085, 18, 7), 'matte', '#e9dcb8', {}, { paint: (x, y, _z, c) => { if (Math.sin((x + y) * 26) > 0.3) c.set('#b39b66'); } }); }));
    fuse.position.set(sp.spine[0] * L, sp.spine[1] * L * 0.94, sp.spine[2] * L); fuse.scale.setScalar(S * 1.25); const sg = new THREE.Group(); sg.position.set(0.75, 1.1, 0); const a = new THREE.Sprite(once('gnist', () => new THREE.SpriteMaterial({ map: sparkTex(), color: '#ffb35a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); a.scale.setScalar(2.4); a.renderOrder = 5; sg.add(a, new THREE.Mesh(once('gnistkule', () => new THREE.SphereGeometry(0.17, 8, 6)), once('gnistm', () => new THREE.MeshBasicMaterial({ color: '#fff3b0' })))); fuse.add(sg); spark = sg; inner.add(fuse);
  }
  if (mut === 'gyllen') for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(sparkMat()), pu = 0.12 + i * 0.15, [t, , w] = profAt(sp.prof, pu), sd = i % 2 ? 1 : -1; s.position.set(sd * w * 0.95 * L, (t * (0.25 + (i % 3) * 0.35)) * L, (-0.5 + pu * (sp.end + 0.5)) * L); s.renderOrder = 5; inner.add(s); glit.push(s); }
  return {
    group,
    update(o, dt) {
      dt = Math.min(dt, 0.1); const t = o.t + ph, live = o.alive && !o.stun, cyc = Math.sin(t * 1.15) + 0.5 * Math.sin(t * 2.7), want = ghost ? 0 : live ? (o.carried ? 0.45 + 0.4 * sstep(0.2, 0.9, cyc) : 0.12 + 0.88 * sstep(-0.1, 0.55, cyc)) : 0;
      amp = damp(amp, want, 7, dt); const fr = t * (o.carried ? 17 : 21) / Math.pow(L + 0.35, 0.45), w = Math.sin(fr);
      bend = ghost ? Math.sin(t * 2.4) * 0.3 : w * 0.85 * amp + (1 - amp) * (live ? 0.05 * Math.sin(t * 3) : 0.16); u.bend.value = bend; sag = damp(sag, o.carried ? 0.55 : 0, 8, dt); u.sag.value = sag;
      const hop = o.carried ? 0 : Math.abs(Math.sin(fr * 0.5)) * amp * Math.min(0.24, L * 0.22), pul = mut === 'eksplosiv' ? 1 + 0.045 * Math.sin(t * 9) : 1, jl = (sp.jelly ?? 0) * (0.035 * Math.sin(t * 6) + 0.05 * w * amp);
      inner.position.set(0, hop + (ghost ? 0.05 + 0.04 * Math.sin(t * 1.9) : 0), 0); inner.rotation.set(Math.sin(fr * 0.5 + 1) * 0.16 * amp, -bend * 0.34, w * 0.42 * amp * (id === 'kveite' ? 0.4 : 1)); inner.scale.set(pul * (1 + jl), pul * (1 - jl), pul * (1 + jl * 0.4));
      const ez = sp.eyes[0]!.p[2] * L; head.position.y = -sag * ez * ez / len;
      eyes.setMode(o.stun ? 'spiral' : o.alive ? 'normal' : 'kryss'); eyes.lookX = live ? Math.sin(t * 0.8) * 0.4 : 0; eyes.lid = live ? 0 : 0.15; eyes.update(dt, t);
      if (o.stun && !stars) { stars = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(starGeo(), starMat()); s.scale.setScalar(S * 0.62); s.position.set(Math.cos(i * 2.094) * (S * 2.2 + L * 0.06), Math.sin(i * 4) * S * 0.3, Math.sin(i * 2.094) * (S * 2.2 + L * 0.06)); stars.add(s); } stars.position.set(0, (profAt(sp.prof, 0.16)[0] + 0.09) * L + S * 1.4, -0.34 * L); inner.add(stars); }
      if (stars) { stars.visible = o.stun; stars.rotation.y = t * 4.2; for (const s of stars.children) s.rotation.y = t * 5; }
      if (mut === 'eksplosiv') { const g = 0.5 + 0.5 * Math.sin(t * 9); bm.emissiveIntensity = 0.5 + g * 1.5; for (const m of mats) if (m !== bm && m.emissive.r > 0) m.emissiveIntensity = g * 0.5; spark!.scale.setScalar(0.75 + 0.5 * Math.random()); }
      for (let i = 0; i < glit.length; i++) glit[i]!.scale.setScalar(S * 3.2 * Math.max(0, Math.sin(t * 2.3 + i * 2.1)) ** 5 + 0.0001);
    },
  };
}

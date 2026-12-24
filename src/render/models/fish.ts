// Tolv fisk med store, dumme øyne. Snuten peker mot -z. Alt bygges i lengde 1 og skaleres til shape.len.
import * as THREE from 'three';
import { FISH, type FishId, type Mutation } from '../../sim/content';
import { Rng } from '../../sim/math';
import type { FishModel } from '../api';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Build, Eyes, bake, box, canvasTex, cap, clamp, cone, cyl, damp, extrude, grid, lump, mat, once, sign, sph, sstep, tex, tor, tube, warp, TAU, type EyeCfg, type MatKey, type Place, type V3 } from './kit';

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
      const c = '#54371f'; pair(b, [[-0.03, 0.045], [0.1, 0.1], [0.19, 0.06], [0.2, -0.03], [0.1, -0.07], [-0.03, -0.05]], c, 0.235, -0.02, -0.12, 1.0, 0.018, 1.25); addFin(b, [[0.34, 0.022], [0.44, 0.09], [0.5, 0.06], [0.5, -0.06], [0.44, -0.09], [0.34, -0.022]], c); addFin(b, [[0.12, 0.07], [0.17, 0.15], [0.27, 0.045]], c);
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
      pair(b, [[-0.03, 0.03], [0.09, 0.06], [0.15, 0.09], [0.13, 0.02], [0.08, -0.03], [-0.03, -0.03]], c, 0.085, -0.045, -0.18, 0.55, 0.016, 1.1); pair(b, [[-0.02, 0.02], [0.05, 0.03], [0.075, -0.02], [-0.02, -0.02]], c, 0.03, -0.055, 0.1, 0.4, 0.012, 1.2);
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

/* ------------------------------------------------------------ våt overflate */
export interface VaatOpt { rim?: number; blank?: number; tynn?: number; pre?: string }
/** Gjør ting våte uten miljøkart: himmelen speiler seg i kantene, og sola skinner gjennom det som er tynt. Skalerer med lyset i scenen, så ingenting gløder om natta. */
const vaatGlsl = (o: VaatOpt) => `{
  vec3 wV = normalize(vViewPosition); float wF = pow(1.0 - saturate(dot(normal, wV)), 3.0), wB = ${(o.blank ?? 1).toFixed(2)}, wT = ${(o.tynn ?? 0).toFixed(2)}; ${o.pre ?? ''}
  reflectedLight.indirectDiffuse *= 1.0 + wF * ${(o.rim ?? 0.8).toFixed(2)};
  #if NUM_HEMI_LIGHTS > 0
    float wU = dot(reflect(-wV, normal), hemisphereLights[0].direction);
    reflectedLight.indirectSpecular += hemisphereLights[0].skyColor * mix(vec3(1.0), diffuseColor.rgb * 1.7, metalnessFactor) * RECIPROCAL_PI * (smoothstep(-0.05, 0.35, wU) * 0.55 + smoothstep(0.55, 0.95, wU) * 0.6) * (0.06 + 0.62 * wF) * wB;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 wL = directionalLights[0].direction; float wS = pow(saturate(dot(wV, -normalize(wL + normal * 0.45))), 3.0) * 1.5 + saturate(-dot(normal, wL)) * 0.55;
    reflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.2, 0.92, 0.8) * wS * wT;
  #endif
}
vec3 totalDiffuse =`;
export function vaat<T extends THREE.MeshStandardMaterial>(m: T, o: VaatOpt = {}): T {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('vec3 totalDiffuse =', vaatGlsl(o)); }; m.customProgramCacheKey = () => 'vaat' + JSON.stringify(o); return m;
}

/* ------------------------------------------------------------ kropp */
function profAt(p: Prof[], u: number): [number, number, number] {
  let i = 0; while (i < p.length - 2 && u > p[i + 1]![0]) i++;
  const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!, t = clamp((u - b[0]) / (c[0] - b[0]), 0, 1);
  const h = (k: 1 | 2 | 3) => { const m0 = (c[k] - a[k]) / Math.max(1e-4, c[0] - a[0]) * (c[0] - b[0]), m1 = (d[k] - b[k]) / Math.max(1e-4, d[0] - b[0]) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return Math.max(0.002, (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1); };
  return [h(1), h(2), h(3)];
}
function bodyGeo(s: Spec): THREE.BufferGeometry {
  const NU = 42, NV = 34, rows: V3[][] = [], uvs: [number, number][][] = [], e = s.sq ?? 1;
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
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Skjellpanser som høydekart. Deles av alle med skjell. */
const scaleBump = () => once('skjellbump', () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#555'; g.fillRect(0, 0, 256, 256); const n = 8, q = 256 / n;
  for (let y = n; y >= -1; y--) for (let x = n; x >= -1; x--) { const cx = x * q + (y & 1 ? q / 2 : 0) + q * 0.5, cy = y * q + q * 0.5, l = g.createRadialGradient(cx - q * 0.25, cy, 1, cx, cy, q * 0.78); l.addColorStop(0, '#fff'); l.addColorStop(0.7, '#b0b0b0'); l.addColorStop(0.97, '#3a3a3a'); l.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = l; g.beginPath(); g.arc(cx, cy, q * 0.78, 0, TAU); g.fill(); }
}, true));
/** Læraktig, vortete hud. */
export const hudBump = () => once('hudbump', () => canvasTex(256, 256, (g) => {
  const r = new Rng(9); g.fillStyle = '#777'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) { const x = r.next() * 256, y = r.next() * 256, q = r.range(3, 15), up = r.chance(0.55); for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) { if (x + dx < -q || x + dx > 256 + q || y + dy < -q || y + dy > 256 + q) continue; const l = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); l.addColorStop(0, up ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.4)'); l.addColorStop(1, up ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } }
}, true));
function bodyTex(id: FishId, mut: Mutation | null): THREE.CanvasTexture {
  return once(`fisktex:${id}:${mut}`, () => canvasTex(1024, 512, (g) => {
    const W = 512, H = 256; g.scale(2, 2);
    const s = FISH[id].shape, sp = SPEC[id], r = new Rng(id.length * 77 + id.charCodeAt(0)), sk = sp.scales !== false;
    const l = g.createLinearGradient(0, 0, 0, H); const back = pop(s.color, 0.5), ridge = pop(s.accent, 0.36); l.addColorStop(0, ridge); l.addColorStop(0.14, back); l.addColorStop(0.44, back); l.addColorStop(0.66, s.belly); l.addColorStop(1, s.belly); g.fillStyle = l; g.fillRect(0, 0, W, H);
    // Penselstrøk langs kroppen, så flatene lever
    g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = r.next() * W, y = r.next() * H, n = r.range(14, 60); g.strokeStyle = r.chance(0.5) ? `rgba(255,255,255,${r.range(0.03, 0.11)})` : `rgba(10,24,40,${r.range(0.02, 0.075)})`; g.lineWidth = r.range(2, 8); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + n / 2, y + r.range(-5, 5), x + n, y + r.range(-3, 3)); g.stroke(); }
    if (sk) for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) { const px = W * 0.21 + x * 10.4 + (y % 2) * 5.2, py = y * 11; g.lineWidth = 1.5; g.strokeStyle = 'rgba(12,28,44,.17)'; g.beginPath(); g.arc(px + 0.9, py, 6.4, -1.15, 1.15); g.stroke(); g.strokeStyle = `rgba(255,255,255,${y < 13 ? 0.24 : 0.34})`; g.lineWidth = 1; g.beginPath(); g.arc(px - 0.4, py - 0.3, 6.2, -1.0, 0.7); g.stroke(); }
    sp.draw(g, W, H, r);
    // Perlemor langs sida
    if (sk) { g.globalCompositeOperation = 'overlay'; for (let i = 0; i < 12; i++) { const x = r.range(0.2, 0.95) * W, y = r.range(0.32, 0.62) * H, q = r.range(26, 60), k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, ['rgba(255,170,220,.42)', 'rgba(150,240,255,.42)', 'rgba(255,240,170,.36)'][i % 3]!); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } g.globalCompositeOperation = 'source-over'; }
    if (sk) { // gjellelokk
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.ellipse(W * 0.148, H * 0.52, 44, H * 0.36, 0, -1.15, 1.2); g.stroke(); g.strokeStyle = 'rgba(20,24,30,.5)'; g.lineWidth = 5; g.beginPath(); g.ellipse(W * 0.155, H * 0.52, 44, H * 0.36, 0, -1.15, 1.2); g.stroke(); g.strokeStyle = 'rgba(190,40,50,.55)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(W * 0.166, H * 0.52, 44, H * 0.34, 0, -0.95, 1.0); g.stroke();
      const k = g.createRadialGradient(W * 0.12, H * 0.56, 0, W * 0.12, H * 0.56, 26); k.addColorStop(0, 'rgba(255,90,90,.34)'); k.addColorStop(1, 'rgba(255,90,90,0)'); g.fillStyle = k; g.fillRect(0, 0, W * 0.25, H);
    }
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

/* ------------------------------------------------------------ mykt kjøtt: alt som bøyer seg, gjøres i skyggeleggeren */
interface Fu { uBend: { value: number }; uArc: { value: THREE.Vector2 }; uPiv: { value: THREE.Vector4 }; uMun: { value: THREE.Vector4 }; uGap: { value: number }; uNed: { value: THREE.Vector2 }; uSl: { value: THREE.Vector2 }; uVis: { value: THREE.Vector4 }; uFx: { value: THREE.Vector2 }; uTone: { value: THREE.Color }; uTxt: { value: THREE.Vector4 } }
const VERT = (body: boolean) => `#include <common>
uniform float uBend, uGap; uniform vec2 uArc, uNed, uSl; uniform vec4 uPiv, uMun, uVis; varying vec3 vF;
${body ? 'varying float vSide;' : 'attribute vec4 aDel; varying vec3 vDel;'}
float bk(float z) { return max(0.0, (z - uPiv.x) / uPiv.y); }
// Buksnittet: hvor langt opp på sida det går ved u, 0 utenfor
float snitt(float u, float s) { float t = clamp((u - 0.23) / 0.39, 0.0, 1.0); return 0.33 * pow(max(0.0, sin(3.14159 * t)), 0.6) * uSl.x * (1.0 + (1.0 - uSl.y) * (0.3 * sin(u * 61.0 + s * 2.0) + 0.24 * sin(u * 127.0 + s * 4.0))); }
void boy(inout vec3 p, inout vec3 n) {
  ${body ? `float vw = snitt(uv.x, sign(p.x)); if (vw > 0.01) { float k = smoothstep(vw, vw * 0.3, uv.y), l = smoothstep(vw + 0.2, vw, uv.y) * (1.0 - k), sl = 1.0 - uSl.y; p.y = mix(p.y, abs(p.y) * uPiv.w, k); p.x *= 1.0 - 0.3 * k + l * (0.16 + 0.2 * sl * sin(uv.x * 83.0)); p.y -= l * uPiv.z * 0.02 * sl * (1.0 + sin(uv.x * 71.0)); n.x *= 1.0 - 1.9 * smoothstep(vw, vw * 0.75, uv.y) * (1.0 - smoothstep(vw * 0.35, 0.0, uv.y)); }` : `
  if (aDel.w > 0.5) { float v = aDel.w < 1.5 ? uVis.x : aDel.w < 2.5 ? uVis.y : aDel.w < 3.5 ? uVis.z : uVis.w; if (v < 0.5) p = vec3(0.0); else if (aDel.w > 2.5 && aDel.w < 3.5) { float d = max(0.0, uMun.z - p.z); p.xy += uNed * min(d * d * 7.0 / uPiv.z, d * 0.9); p.z += d * 0.35; } }`}
  float m = uGap * (1.0 - smoothstep(uMun.w * 0.3, uMun.w, distance(p, uMun.xyz))); p.y = uMun.y + (p.y - uMun.y) * (1.0 + m); p.x = uMun.x + (p.x - uMun.x) * (1.0 + m * 0.3); p.z -= m * uMun.w * 0.12;
  float a = uBend * bk(p.z), d = max(0.0, p.z - uPiv.x), c = cos(a * 1.7), q = sin(a * 1.7), x = p.x; n = vec3(n.x * c + n.z * q, n.y, n.z * c - n.x * q); p.x = x * c + sin(a) * d; p.z += cos(a) * d - d - x * q;
  float K = length(uArc) + 1e-4; vec2 D = uArc / K; float h = K * p.z, s = sin(h), o = cos(h), e = dot(p.xy, D), f = dot(n.xy, D);
  p.xy += D * ((1.0 - o) / K + e * o - e); p.z = s / K - e * s; n.xy += D * (f * o + n.z * s - f); n.z = n.z * o - f * s;
}`;
const FRAG = (body: boolean) => `#include <common>
uniform vec2 uFx, uSl; uniform vec3 uTone; varying vec3 vF; ${body ? 'varying float vSide; uniform vec4 uTxt;' : 'varying vec3 vDel;'}
float hs(vec3 p) { p = fract(p * vec3(0.1031, 0.11369, 0.13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float flekk(vec3 p) { p += 40.0; return vn(p * 13.0) * 0.6 + vn(p * 47.0) * 0.4; }`;
/** Bøy, gjesping, tunge, buksnitt, rim og stekeskorpe. Samme program for alle arter. */
function flesh(m: THREE.MeshStandardMaterial | THREE.MeshDepthMaterial, u: Fu, body: boolean, ghost: boolean, txt: boolean) {
  const depth = m instanceof THREE.MeshDepthMaterial;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT(body)).replace('#include <begin_vertex>', `vec3 transformed = vec3(position); ${depth ? 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);' : 'transformed = fP;'} vF = position / uPiv.z; ${body ? 'vSide = position.x;' : 'vDel = aDel.xyz;'} ${depth ? 'boy(transformed, objectNormal);' : ''}`);
    if (depth) return;
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 fP = position; boy(fP, objectNormal);');
    let f = s.fragmentShader.replace('#include <common>', FRAG(body));
    if (body && txt) f = f.replace('#include <map_fragment>', 'vec2 mu = vMapUv; if (vSide > 0.0 && abs(mu.x - uTxt.x) < uTxt.z && abs(1.0 - mu.y - uTxt.y) < uTxt.w) mu.x = 2.0 * uTxt.x - mu.x;\n diffuseColor *= textureGrad(map, mu, dFdx(vMapUv), dFdy(vMapUv));'); // teksten ligger på begge sider: speil den tilbake på høyresiden
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float rim0 = uFx.x + uFx.y > 0.0 ? flekk(vF) : 0.0, inni = 0.0;
      ${body ? `{ // tom buk: lys rosa med ribbein, blek snittkant
        float t = clamp((vMapUv.x - 0.23) / 0.39, 0.0, 1.0), sl = 1.0 - uSl.y, sd = sign(vSide), vw = 0.33 * pow(max(0.0, sin(3.14159 * t)), 0.6) * uSl.x * (1.0 + sl * (0.3 * sin(vMapUv.x * 61.0 + sd * 2.0) + 0.24 * sin(vMapUv.x * 127.0 + sd * 4.0) + 0.2 * sin(vMapUv.x * 310.0)));
        if (vw > 0.01) { float e = fwidth(vMapUv.y) + 0.002; inni = 1.0 - smoothstep(vw - e, vw + e, vMapUv.y); float kant = (1.0 - smoothstep(vw + 0.03, vw + 0.03 + e, vMapUv.y)) * (1.0 - inni);
          float rib = smoothstep(0.2, 0.9, sin(vMapUv.x * 128.0 - vMapUv.y * 16.0)) * smoothstep(0.03, 0.1, vMapUv.y); vec3 c = mix(vec3(0.66, 0.16, 0.18), vec3(1.0, 0.52, 0.48), smoothstep(0.0, 0.13, vMapUv.y)); c = mix(c, vec3(1.0, 0.8, 0.72), rib * 0.7);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(1.0, 0.9, 0.84), kant), c, inni); } }` : `
      diffuseColor.rgb *= mix(uTone, vec3(1.0), vDel.z);
      { float r1 = sin((vF.z * 1.5 - abs(vF.y) * 0.75 + vF.x) * 150.0); diffuseColor.rgb *= mix(1.0, 0.82 + 0.2 * smoothstep(-0.6, 0.7, r1) + 0.14 * smoothstep(0.8, 1.0, r1), clamp(vDel.y * 1.4, 0.0, 1.0)); }`}
      if (uFx.y > 0.0) { float st = smoothstep(0.5, 0.8, rim0); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.98, 0.85, 0.56), vec3(0.56, 0.24, 0.06), st), uFx.y ${body ? '' : '* (1.0 - vDel.z)'}); }
      float frost = uFx.x * (0.16 + 0.84 * smoothstep(0.5, 0.74, rim0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.95, 1.0), frost * ${body ? '0.62' : '0.62 * (1.0 - 0.8 * vDel.z)'});`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${body ? 'roughnessFactor = mix(roughnessFactor, 0.24, inni);' : 'roughnessFactor = vDel.x;'} roughnessFactor = mix(roughnessFactor, 0.82, max(frost * 0.7, uFx.y * 0.8));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${body ? 'normal = normalize(mix(normal, nonPerturbedNormal, inni));' : ''}`)
      .replace('vec3 totalDiffuse =', vaatGlsl({ rim: ghost ? 2.5 : 0.85, blank: 1.15, tynn: 0, pre: `${body ? 'wT = 0.06 + inni * 0.5;' : 'wB *= mix(1.1, 0.12, vDel.x); wT = vDel.y;'} wB *= 1.0 - 0.75 * uFx.y;` }));
    if (!body) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= 1.0 - vDel.z;');
    if (ghost) f = f.replace('#include <opaque_fragment>', `float fr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 1.6); outgoingLight += vec3(0.25, 1.0, 0.9) * fr * 1.1;\n#include <opaque_fragment>`).replace('#include <alphahash_fragment>', `{ float fr2 = 1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = mix(0.62, 1.0, fr2); }\n#include <alphahash_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `fisk:${body}:${ghost}:${txt}:${depth}`;
}
/** Ruhet og tynnhet per materialtype, så alt løst på fisken blir én mesh. */
const RU: Partial<Record<MatKey, [number, number, number]>> = { skin: [0.36, 0, 0], matte: [0.82, 0, 0], gloss: [0.2, 0, 1], metal: [0.32, 0, 1], thin: [0.42, 0.62, 0], knit: [0.95, 0, 1], paint: [0.6, 0, 1] };
function mergeRest(b: Build, flag = 0): THREE.BufferGeometry[] {
  return b.geos().filter(([k]) => k !== 'glow').map(([k, g]) => { const n = g.getAttribute('position').count, a = new Float32Array(n * 4), [r, t, e] = RU[k] ?? [0.5, 0, 0]; for (let i = 0; i < n; i++) a.set([r, t, flag ? 1 : e, flag], i * 4); g.setAttribute('aDel', new THREE.BufferAttribute(a, 4)); return g; });
}
const flatbox = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const plaster = (b: Build, p: V3, r: V3, s: number) => { b.at({ p, r, s }, () => { b.add(flatbox(1, 0.05, 0.34), 'matte', '#efc08e'); b.add(flatbox(0.36, 0.064, 0.345), 'matte', '#fdebd0'); for (const x of [-0.42, -0.33, 0.33, 0.42]) b.add(flatbox(0.045, 0.058, 0.045), 'matte', '#b07f50', { p: [x, 0, (Math.abs(x) > 0.4 ? 0.07 : -0.07)] }); }); };
/** Ting som bare vises iblant: 1 slurvete sløyd, 2 flatklemt, 3 tunga, 4 kryssøyne på is. */
function sometimes(sp: Spec, side: boolean): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], add = (flag: number, f: (b: Build) => void) => { const b = new Build(); f(b); out.push(...mergeRest(b, flag)); };
  const M = mouthOf(sp);
  add(1, (b) => { // sydd igjen med garn, av noen med hastverk
    const G = '#2f86e0', kant = (u: number, s: number, o = 1): V3 => { const [t, bo, w] = profAt(sp.prof, u); return [s * w * 0.93 * o, (t - bo) / 2 - (t + bo) * 0.27 * o, -0.5 + u * (sp.end + 0.5)]; }, r = 0.0072;
    for (const [i, u] of [0.3, 0.39, 0.485, 0.56].entries()) { const [, bo] = profAt(sp.prof, u), z = -0.5 + u * (sp.end + 0.5), d = i % 2 ? 0.05 : 0.02; for (const q of [-1, 1]) b.add(tube([kant(u - 0.03 * q, -1, 1.05), [0, -bo * (0.72 + i * 0.05), z], kant(u + d * q, 1, 1.05)], r, 8, 5), 'knit', G); }
    const [, bo] = profAt(sp.prof, 0.27), B: V3 = [0, -bo - 0.012, -0.5 + 0.27 * (sp.end + 0.5)]; for (const s of [-1, 1]) { b.add(tor(0.026, r, 10, 5), 'knit', G, { p: [s * 0.027, B[1], B[2]], r: [0.4, 0, 0], s: [1.2, 0.8, 1] }); b.add(tube([B, [s * 0.02, B[1] - 0.04, B[2] + 0.02], [s * 0.05, B[1] - 0.07, B[2]], [s * 0.035, B[1] - 0.11, B[2] + 0.02]], r * 0.85, 9, 5), 'knit', G); }
    const e = kant(0.6, 1); b.add(tube([e, [e[0] * 1.2, e[1] - 0.05, e[2] + 0.03], [e[0] * 0.8, e[1] - 0.09, e[2] + 0.06], [e[0] * 1.3, e[1] - 0.13, e[2] + 0.05]], r * 0.85, 12, 5), 'knit', G);
    for (const [u, s] of [[0.36, -1], [0.5, 1]] as const) { const [t, bo2, w] = profAt(sp.prof, u); plaster(b, [s * w * 0.995, (t - bo2) / 2 + 0.01, -0.5 + u * (sp.end + 0.5)], [0.5 * s, 0, s * -Math.PI / 2], 0.13); }
  });
  add(2, (b) => { // to plastre i kryss midt oppå
    const [t, bo, w] = profAt(sp.prof, 0.45), z = -0.07; if (side) for (const s of [-1, 1]) for (const a of [0.8, -0.75]) b.at({ p: [s * (w + 0.004), (t - bo) / 2, z], r: [0, 0, s * -Math.PI / 2] }, () => plaster(b, [0, 0, 0], [0, a, 0], 0.2)); else for (const a of [0.8, -0.75]) plaster(b, [0, t + 0.004, z], [0, a, 0], 0.2);
  });
  add(3, (b) => { const w = Math.max(0.03, M.tw * 1.15), l = 0.12; b.add(warp(sph(1, 14, 12), (v) => { const u = 0.5 - v.z * 0.5, q = Math.min(1, Math.sqrt(Math.max(0, 1 - u * u * u * u)) * 1.02) / Math.max(0.25, Math.sqrt(1 - Math.min(0.97, v.z * v.z))); v.x *= w * q * (0.8 + 0.3 * u); v.y = v.y * 0.017 * q - (Math.abs(v.x) < w * 0.22 ? 0.004 : 0); v.z = -u * l; }, true), 'gloss', '#f2657c', { p: [M.p[0], M.p[1] - M.ty, M.p[2] + 0.015] }, { paint: (x, _y, z, c) => { if (Math.abs(x - M.p[0]) < w * 0.12) c.multiplyScalar(0.72); if (z < M.p[2] - 0.09) c.multiplyScalar(1.08); } }); });
  add(4, (b) => { for (const e of sp.eyes) b.at({ p: e.p, r: [0, 0, 0] }, () => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.pitch ?? 0, e.yaw ?? 0, 0, 'YXZ')), m = new THREE.Matrix4().makeRotationFromQuaternion(q); b.at({ m }, () => { b.add(sph(e.r, 14, 10), 'gloss', '#f4f2e6', {}, { ao: 0.1 }); for (const a of [0.785, -0.785]) b.add(tube([-0.62, -0.32, 0, 0.32, 0.62].map((q) => [Math.cos(a) * Math.sin(q) * e.r, Math.sin(a) * Math.sin(q) * e.r, -Math.cos(q) * e.r] as V3), e.r * 0.11, 8, 5), 'gloss', '#17151d', {}, { ao: 0 }); }); }); });
  return out;
}
/** Hvor munnen er, for gjesping og tunge. */
const MUNN: Partial<Record<FishId, { p: V3; r: number; tw: number; ty: number; gap: number }>> = {
  breiflabb: { p: [0, 0.01, -0.5], r: 0.42, tw: 0.075, ty: 0.045, gap: 0.42 }, blobfisk: { p: [0, -0.12, -0.5], r: 0.26, tw: 0.055, ty: -0.005, gap: 0.55 }, hakjerring: { p: [0, -0.05, -0.47], r: 0.17, tw: 0.034, ty: 0.012, gap: 0.8 }, sei: { p: [0, -0.005, -0.485], r: 0.12, tw: 0.026, ty: 0.004, gap: 0.8 }, steinbit: { p: [0, -0.03, -0.503], r: 0.14, tw: 0.036, ty: 0.02, gap: 0.6 },
};
const mouthOf = (sp: Spec): { p: V3; r: number; tw: number; ty: number; gap: number } => { const id = (Object.keys(SPEC) as FishId[]).find((k) => SPEC[k] === sp)!, m = sp.mouth; return MUNN[id] ?? { p: m!.p, r: Math.max(m!.w, m!.h) * 2.5, tw: m!.w * 0.5, ty: m!.h * 0.35, gap: 0.85 }; };

const FLATE: FishId[] = ['kveite', 'breiflabb']; // de som ligger på magen
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _ax = new THREE.Vector3();
/**
 * Fisken. Uten `hits` svømmer og ligger den slik klienten legger den. Med `hits` ligger den på dekk: den finner selv sida si og gulvet, spreller, skvises og dør.
 * carried: henger over armene. hang: origo er kroken i munnen, kroppen henger rett ned. ice: origo er isflata, fisken ligger på sida oppå.
 */
export function makeFish(id: FishId, mut: Mutation | null = null): FishModel {
  const sp = SPEC[id], F = FISH[id], L = F.shape.len, M = mouthOf(sp), plate = FLATE.includes(id), group = new THREE.Group(), inner = new THREE.Group(), head = new THREE.Group(); group.add(inner);
  const parts = once(`fisk:${id}:${mut === 'gigantisk'}`, () => {
    const a = new Build(); let g = bodyGeo(sp);
    if (mut === 'gigantisk') g = warp(g, (v) => { const k = 0.022 * Math.sin(v.z * 25) * Math.sin(v.y * 31 + 1) + 0.017 * Math.sin(v.z * 47 + 2) * Math.cos(v.x * 38 + v.y * 20), q = 1 + k / Math.max(0.05, Math.hypot(v.x, v.y)); v.x *= q; v.y *= q; });
    a.add(g, 'skin', '#ffffff', { s: L }, { uv: true, ao: 0.16 }); const b = new Build(); b.at({ s: L }, () => {
      sp.extra(b); const m = sp.mouth;
      if (m) b.at({ p: m.p, r: [m.pitch ?? 0, 0, 0] }, () => { b.add(sph(1, 18, 12), 'gloss', '#4a1018', { s: [m.w * 0.92, m.h * 0.92, 0.014] }, { ao: 0 }); b.add(sph(1, 12, 8), 'gloss', '#ef6a78', { p: [0, -m.h * 0.45, -0.004], s: [m.w * 0.55, m.h * 0.42, 0.014] }); b.add(tor(1, 0.2, 24, 8), 'skin', m.lip, { s: [m.w, m.h, 0.07] }); });
      if (mut === 'gigantisk') for (const s of [-1, 1]) { const w = profAt(sp.prof, 0.36)[2]; b.at({ p: [s * w, -0.01, -0.16], r: [0.3, 0, s * -0.5] }, () => { b.add(lump(sph(0.062, 14, 12), 0.008, 20), 'skin', F.shape.color, { p: [s * 0.05, 0.02, 0], s: [1.3, 0.95, 0.95] }); b.add(lump(sph(0.05, 14, 12), 0.006, 24), 'skin', F.shape.color, { p: [s * 0.115, 0.075, -0.02], s: [0.9, 1.4, 0.9] }); b.add(sph(0.036, 12, 10), 'skin', F.shape.belly, { p: [s * 0.105, 0.155, -0.03] }); }); }
    });
    const some = sometimes(sp, !plate); for (const x of some) x.scale(L, L, L);
    return { body: a.geos()[0]![1], rest: mergeGeometries([...mergeRest(b), ...some])!, glow: b.geos().find(([k]) => k === 'glow')?.[1] };
  });
  const pivot = (sp.pivot ?? -0.22) * L, ghost = mut === 'spokelse', V4 = THREE.Vector4;
  const u: Fu = { uBend: { value: 0 }, uArc: { value: new THREE.Vector2() }, uPiv: { value: new V4(pivot, L * 0.5 - pivot, L, plate ? -0.3 : 0.2) }, uMun: { value: new V4(M.p[0] * L, M.p[1] * L, M.p[2] * L, M.r * L) }, uGap: { value: 0 }, uNed: { value: new THREE.Vector2(0, -1) }, uSl: { value: new THREE.Vector2(0, 1) }, uVis: { value: new V4() }, uFx: { value: new THREE.Vector2() }, uTone: { value: new THREE.Color(mut === 'gyllen' ? '#ffe59a' : mut === 'eksplosiv' ? '#ff6a4a' : '#ffffff') }, uTxt: { value: new V4(...(sp.txt ?? [0, 0, 0, 0])) } };
  const mk = (body: boolean, o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    if (mut === 'gyllen') m.setValues({ metalness: 0.5, roughness: 0.2, emissive: body ? '#7a4a00' : '#b87800', emissiveIntensity: 0.55 });
    if (ghost) m.setValues({ alphaHash: true, color: '#7ff5ea', emissive: '#1fc7bd', emissiveIntensity: 0.55, roughness: 0.3 });
    flesh(m, u, body, ghost, body && !!sp.txt); return m;
  };
  const sk = sp.scales !== false, bump = once('fiskbump:' + sk, () => { const q = (sk ? scaleBump() : hudBump()).clone(); q.repeat.set(sk ? 7 : 2.5, sk ? 4 : 2); q.needsUpdate = true; return q; });
  const bm = mk(true, { map: bodyTex(id, mut), roughness: id === 'manefisk' || id === 'hakjerring' ? 0.44 : 0.28, bumpMap: ghost ? null : bump, bumpScale: sk ? 0.9 : sp.jelly ? 0.35 : 1 }); if (mut === 'eksplosiv') bm.setValues({ emissiveMap: crackTex(), emissive: '#ffffff' });
  const rm = mk(false, { map: tex('grime') }); if (mut === 'eksplosiv') rm.setValues({ emissive: '#ff2a00' });
  const solid: THREE.Mesh[] = [], add = (geo: THREE.BufferGeometry, m: THREE.Material, body: boolean) => { const x = new THREE.Mesh(geo, m), dm = new THREE.MeshDepthMaterial(); flesh(dm, u, body, false, false); x.customDepthMaterial = dm; x.castShadow = x.receiveShadow = !ghost; inner.add(x); solid.push(x); };
  add(parts.body, bm, true); add(parts.rest, rm, false);
  const e0 = sp.eyes[0]!, ez = e0.p[2] * L, eyes = new Eyes(sp.eyes.map((e, i) => ({ ...e, lid: ghost ? undefined : e.lid, p: [e.p[0] * L, e.p[1] * L, e.p[2] * L - ez], r: e.r * L * (mut === 'gigantisk' && i === 0 ? 1.35 : 1) })));
  const balls = eyes.balls.map((b) => ({ b, p: b.position.clone(), r: b.scale.x, q: b.quaternion.clone(), pu: b.children[1]!, ps: b.children[1]!.scale.x })); head.add(eyes.group); inner.add(head);
  if (parts.glow) { const g = new THREE.Mesh(parts.glow, mat('glow')); g.position.z = -ez; head.add(g); }
  if (ghost) for (const w of eyes.whites) w.material = once('spokoye', () => new THREE.MeshStandardMaterial({ color: '#d8fffa', emissive: '#7ffff0', emissiveIntensity: 1.1 }));

  const S = L * 0.05 + 0.018, [mTop, mBot, mW] = profAt(sp.prof, 0.4), rnd = Math.random, ph = rnd() * 10;
  let stars: THREE.Group | null = null, flagg: THREE.Group | null = null, spark: THREE.Object3D | null = null; const glit: THREE.Sprite[] = []; let fuse: THREE.Group | null = null;
  if (mut === 'eksplosiv') {
    fuse = new THREE.Group(); fuse.add(bake('lunte', (b) => { b.add(cyl(0.3, 0.34, 0.24, 14), 'metal', '#3a3d44', { p: [0, 0.02, 0] }); b.add(tube([[0, 0.05, 0], [0.05, 0.7, 0.05], [0.4, 1.15, 0.1], [0.75, 1.1, 0]], 0.085, 18, 7), 'matte', '#e9dcb8', {}, { paint: (x, y, _z, c) => { if (Math.sin((x + y) * 26) > 0.3) c.set('#b39b66'); } }); }));
    fuse.position.set(sp.spine[0] * L, sp.spine[1] * L * 0.94, sp.spine[2] * L); fuse.scale.setScalar(S * 1.25); const sg = new THREE.Group(); sg.position.set(0.75, 1.1, 0); const a = new THREE.Sprite(once('gnist', () => new THREE.SpriteMaterial({ map: sparkTex(), color: '#ffb35a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); a.scale.setScalar(2.4); a.renderOrder = 5; sg.add(a, new THREE.Mesh(once('gnistkule', () => new THREE.SphereGeometry(0.17, 8, 6)), once('gnistm', () => new THREE.MeshBasicMaterial({ color: '#fff3b0' })))); fuse.add(sg); spark = sg; inner.add(fuse);
  }
  if (mut === 'gyllen') for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(sparkMat()), pu = 0.12 + i * 0.15, [t, , w] = profAt(sp.prof, pu), sd = i % 2 ? 1 : -1; s.position.set(sd * w * 0.95 * L, (t * (0.25 + (i % 3) * 0.35)) * L, (-0.5 + pu * (sp.end + 0.5)) * L); s.renderOrder = 5; inner.add(s); glit.push(s); }

  // Alt som svinger
  let first = true, amp = 0, bend = 0, bendV = 0, ax = 0, ay = 0, axV = 0, ayV = 0, sq = 0, sqV = 0, bul = 0, bulV = 0, roll = 0, rollV = 0, flatK = 0, yaw = 0, yawT = 0, side = rnd() < 0.5 ? -1 : 1, hN = -1, lrg = 0, free = 0, gap = 0, hop = 0, wasLive = true;
  let fk = 0, fT = 0.2, fD = 1, flip = false, n0 = 4, lookT = 0, lx = 0, ly = 0, twT = 3 + rnd() * 8, shad = true, drop = 0, bank = 0;
  const last = new THREE.Vector3(), lastV = new THREE.Vector3(), up = new THREE.Vector3(), U = new THREE.Vector3(), arc = u.uArc.value;
  /** Hvor et punkt på fisken havner når kroppen bøyer seg. */
  const follow = (o: THREE.Object3D, x: number, y: number, z: number) => {
    const K = arc.length() + 1e-4, dx = arc.x / K, dy = arc.y / K, h = K * z, e = x * dx + y * dy, s = Math.sin(h), c = Math.cos(h), k = (1 - c) / K + e * c - e; o.position.set(x + dx * k, y + dy * k, s / K - e * s); o.quaternion.setFromAxisAngle(_ax.set(-dy, dx, 0), h);
  };
  return {
    group,
    update(o, dt) {
      dt = clamp(dt, 1e-4, 0.1); const t = o.t + ph, hang = !!o.hang, ice = !!o.ice && !hang, flat = !!o.flat && !hang, car = o.carried && !ice && !hang, deck = !car && !ice && !hang, phys = deck && o.hits !== undefined, gut = o.gutted !== undefined, live = o.alive && !o.stun && !flat && !gut, dead = !o.alive || flat || gut;
      // Fart og akselerasjon, så slappe fisker disser når noen bærer dem
      group.updateWorldMatrix(true, false); _p.setFromMatrixPosition(group.matrixWorld); const gs = group.matrixWorld.getMaxScaleOnAxis() || 1; group.getWorldQuaternion(_q).invert(); up.set(0, 1, 0).applyQuaternion(_q);
      _v.copy(_p).sub(last).divideScalar(dt); if (first || _v.lengthSq() > 900) { _v.set(0, 0, 0); lastV.set(0, 0, 0); } _a.copy(_v).sub(lastV).divideScalar(dt).clampLength(0, 80); if (phys && lastV.y < -0.9 && _v.y - lastV.y > 0.9) { sqV -= Math.min(10, -lastV.y * 3.4); axV += (rnd() - 0.5) * 20; } last.copy(_p); lastV.copy(_v); _a.applyQuaternion(_q);
      const rg = Math.atan2(up.x, up.y), dr = Math.atan2(Math.sin(rg - lrg), Math.cos(rg - lrg)); lrg = rg; free = damp(free, !first && Math.abs(dr) / dt > 4.2 && phys ? 1 : 0, 8, dt);

      // Slag: ned som en pannekake, opp som en ball
      if (o.hits !== undefined) { if (hN >= 0 && o.hits > hN) { sqV -= 14; bulV += 14; const a = rnd() * TAU; axV += Math.cos(a) * 30; ayV += Math.sin(a) * 30; bendV += rnd() < 0.5 ? 16 : -16; yawT = clamp(yawT + (rnd() - 0.5) * 1.1, -0.8, 0.8); fk = 0; fT = 0.35; } hN = o.hits; }
      if (wasLive && dead && !first) { sqV -= 5; bulV += 8; } wasLive = !dead;

      // Sprell på dekk: spenn, hopp, klask, gisp
      let curl = 0, th = 0; hop = 0;
      if (phys && live) {
        if ((fT -= dt) <= 0) { if (fk) { if (fk === 1) sqV -= 6.5; fk = 0; fT = 0.1 + rnd() * rnd() * 0.9; } else { fk = rnd() < 0.55 ? 1 : 2; fT = fD = fk === 1 ? 0.36 + 0.13 * Math.sqrt(L) + rnd() * 0.12 : 0.4 + rnd() * 0.4; flip = rnd() < 0.6; n0 = 3 + ((rnd() * 3) | 0); yawT = clamp(yawT * 0.6 + (rnd() - 0.5) * 1.5, -0.8, 0.8); } }
        const x = 1 - fT / fD;
        if (fk === 1) { const w = clamp((x - 0.24) / 0.76, 0, 1); curl = x < 0.24 ? 2.5 * sstep(0, 0.2, x) : -2.1 * Math.cos(w * 7) * (1 - w * 0.6); hop = 4 * w * (1 - w) * Math.min(0.2, 0.05 + L * 0.13); if (flip && w > 0.35) { side = -side; flip = false; } }
        else if (fk === 2) { const s = Math.sin(x * Math.PI * n0); curl = 2.3 * s; hop = Math.max(0, -s) * 0.03; }
        else curl = 0.35 + 0.28 * Math.sin(t * 11);
      }
      // Hvilken side ned
      const base = (phys && free < 0.5) || ice ? Math.sign(rg) * 1.35 * sstep(0.35, 1.1, Math.abs(rg)) : 0, T = ice || phys ? (plate ? (gut && !o.alive ? Math.PI : 0) : side * (gut && !o.alive ? 2.8 : Math.PI / 2 * (live ? 0.9 : 1))) : 0;
      { let d = T * (1 - free) - base - roll; d = Math.atan2(Math.sin(d), Math.cos(d)); if (first) { roll += d; rollV = 0; } else { rollV += (d * 190 - rollV * 19) * dt; roll += rollV * dt; } }
      yaw = damp(yaw, phys ? yawT : 0, 9, dt); const cr = Math.cos(roll), sr = Math.sin(roll); U.set(up.x * cr + up.y * sr, -up.x * sr + up.y * cr, up.z); if (hang) U.set(0, 0, -1);

      // Halen og den store bøyen
      const swim = !phys && !car && !hang && !ice && live, cyc = Math.sin(t * 1.15) + 0.5 * Math.sin(t * 2.7), want = ghost ? 0 : swim ? 0.12 + 0.88 * sstep(-0.1, 0.55, cyc) : live && !ice ? (car ? 0.5 + 0.5 * sstep(0.1, 0.8, cyc) : hang ? 0.45 + 0.75 * sstep(-0.3, 0.5, cyc) : fk ? 1 : 0.35) : 0;
      amp = damp(amp, want, 7, dt); const fr = t * (car ? 19 : hang ? 16 : 21) / Math.pow(L + 0.35, 0.45), w = Math.sin(fr);
      const bT = ghost ? Math.sin(t * 2.4) * 0.3 : w * (phys ? 0.6 : 0.85) * amp + (1 - amp) * (live ? 0.05 * Math.sin(t * 3) : phys || ice || flat ? 0.05 : 0.14);
      let kx = 0, ky = 0; const sag = clamp(1.5 + (sp.jelly ?? 0) * 0.5, 0, 2.2);
      if (phys && live) { kx = U.x * curl; ky = U.y * curl; } else if (car) { if (live) { const c2 = Math.cos(fr * 0.5 + 1) * 1.5 * amp; kx = -U.x * 0.8 + c2 * U.y; ky = -U.y * (0.8 + 0.7 * Math.sin(fr * 0.37) * amp) - c2 * U.x; } else { kx = -U.x * sag; ky = -U.y * sag; } } else if (hang && live) { kx = Math.sin(fr * 0.5) * 2.0 * amp; ky = Math.cos(fr * 0.31 + 2) * 1.0 * amp; } else if (ice && o.alive) { kx = 0.25 * Math.sin(t * 2.2); th = 0.012 * Math.sin(t * 61); } else if (!phys && dead && !flat && !ice) ky = -0.25;
      if (ice && !o.alive) { twT -= dt; if (twT < 0) { if (twT < -0.5) twT = 5 + rnd() * 9; else bendV += Math.sin(t * 46) * 130 * dt; } } const wink = ice && !o.alive && !flat && twT < 0;
      const K = live ? 300 : 95, C = live ? 13 : 5.2, kb = live ? 520 : 120, cb = live ? 26 : 6, ac = ice || flat ? 0 : (dead ? 0.55 : 0.12) / Math.max(0.5, L), ins = _a.x * cr + _a.y * sr, inu = -_a.x * sr + _a.y * cr, n = Math.ceil(dt / 0.011), h = dt / n;
      for (let i = 0; i < n; i++) {
        axV += ((kx - ax) * K - axV * C - ins * ac * 14) * h; ax += axV * h; ayV += ((ky - ay) * K - ayV * C - inu * ac * 14) * h; ay += ayV * h; bendV += ((bT - bend) * kb - bendV * cb + (dead ? -ins * 2.2 : 0)) * h; bend += bendV * h;
        sqV += (-sq * 430 - sqV * 8.5) * h; sq += sqV * h; bulV += (-bul * 340 - bulV * 7) * h; bul += bulV * h;
      }
      ax = clamp(ax, -2.9, 2.9); ay = clamp(ay, -2.9, 2.9); bend = clamp(bend, -1.3, 1.3); sq = clamp(sq, -0.74, 0.7); bul = clamp(bul, -0.35, 0.7);
      flatK = damp(flatK, flat ? 1 : 0, 16, dt); const fl = 1 - flatK; arc.set(ax * fl / L, ay * fl / L); u.uBend.value = bend * (1 - flatK * 0.8);

      // Skvis langs loddlinja
      const pul = mut === 'eksplosiv' && !dead ? 1 + 0.045 * Math.sin(t * 9) : 1, jl = (sp.jelly ?? 0) * (0.035 * Math.sin(t * 6) * (dead ? 0.3 : 1) + 0.05 * w * amp) - (dead && sp.jelly && !hang && !car ? 0.16 : 0), vert = (1 + sq + jl) * mix(1, 0.15, flatK), hori = mix(1, 1.24, flatK) / Math.sqrt(1 + sq + jl);
      const s3 = (q: number) => pul * (hori + (vert - hori) * q * q); inner.scale.set(s3(U.x), s3(U.y), s3(U.z));

      // Plassering
      const below = L * (Math.abs(U.x) * mW + Math.max(0, U.y) * mBot + Math.max(0, -U.y) * mTop) * vert, kg = (F.kg[0] + F.kg[1]) / 2 * gs ** 3, floor = 0.8 * clamp(0.07 + Math.cbrt(kg) * 0.045, 0.09, 0.32) / gs;
      drop = phys && free < 0.5 ? below - floor : ice ? below - L * 0.012 : 0; const float = ghost ? 0.05 + 0.04 * Math.sin(t * 1.9) : 0;
      if (hang) {
        bank = damp(bank, live ? Math.sin(t * 3.1) * 1.1 : 0.5 * Math.sin(t * 0.8), 4, dt); inner.rotation.set(Math.PI / 2 + (live ? Math.sin(t * 7.3) * 0.13 * amp : 0.02 * Math.sin(t * 1.9)), 0, bank);
        follow(head, M.p[0] * L, M.p[1] * L, M.p[2] * L); inner.position.copy(head.position).multiply(inner.scale).applyEuler(inner.rotation).negate();
      } else {
        const swimHop = swim ? Math.abs(Math.sin(fr * 0.5)) * amp * Math.min(0.24, L * 0.22) : 0; inner.position.copy(up).multiplyScalar(drop + hop + float).add(_v.set(th, swimHop, 0));
        inner.rotation.set(swim ? Math.sin(fr * 0.5 + 1) * 0.16 * amp : 0, (swim || car ? -bend * 0.34 : 0) + (phys ? yaw * U.y : 0), roll + (swim ? w * 0.42 * amp * (plate ? 0.4 : 1) : car && live ? Math.sin(fr * 0.41) * 0.5 * amp : 0));
        if (phys && !plate) inner.rotateOnAxis(_ax.copy(U), yaw * (1 - Math.abs(U.y)));
      }

      // Munn, tunge, buk, is og steking
      const g = live ? (phys ? (fk ? 0.75 : 0.95 * Math.max(0, Math.sin(t * 8)) ** 0.7) : car ? 0.8 * Math.max(0, Math.sin(t * 9)) : hang ? 0.9 : 0.2 + 0.2 * Math.sin(t * 5)) : o.stun ? 0.35 : ice && o.alive ? 0.5 * Math.max(0, Math.sin(t * 13)) : 0.38;
      gap = damp(gap, (g + clamp(bul, 0, 0.8)) * M.gap, 22, dt); u.uGap.value = gap; u.uNed.value.set(-U.x, -U.y); u.uSl.value.set(gut ? 1 : 0, clamp(o.gutted ?? 1, 0, 1)); const zz = ice && !o.alive && !flat && !wink; u.uVis.value.set(gut && o.gutted! < 0.5 ? 1 : 0, flat ? 1 : 0, dead && !ghost ? 1 : 0, zz && !ghost ? 1 : 0);
      u.uFx.value.set(first ? (ice ? 1 : 0) : damp(u.uFx.value.x, ice ? (o.alive ? 0.45 : 0.95) : 0, 2.5, dt), ghost ? 0 : 0.88 * flatK);

      // Øyne
      follow(head, 0, 0, ez); head.scale.set(inner.scale.x ** -0.75, inner.scale.y ** -0.75, inner.scale.z ** -0.75); eyes.group.visible = !zz || ghost; const pan = live && (phys || car || hang) || (ice && o.alive) ? 1 : 0;
      if ((lookT -= dt) < 0) { lookT = 0.09 + rnd() * 0.34; lx = rnd() * 2 - 1; ly = rnd() * 2 - 1; } eyes.setMode(o.stun && !dead ? 'spiral' : dead && !wink ? 'kryss' : 'normal'); eyes.lookX = pan ? lx : live ? Math.sin(t * 0.8) * 0.4 : wink ? 0.9 : 0; eyes.lookY = pan ? ly : 0; eyes.lid = pan ? -0.3 : wink ? 0.35 : live ? 0 : -0.35;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]!, k = Math.max(0.3, 1 + bul * (i ? 0.85 : 1.15) + pan * 0.07 * Math.sin(t * 17 + i * 2)); b.b.scale.set(b.r * k, b.r * k, b.r * (k + Math.max(0, bul) * 0.7)); b.pu.scale.set(b.ps * (1 - 0.3 * pan), b.ps * (1 - 0.3 * pan), 1);
        if (flatK > 0.5) { // begge øynene spretter opp på samme side
          const sg = U.x < 0 ? -1 : 1; if (plate) { b.b.position.set(b.p.x * 1.3, L * (U.y < 0 ? -mBot : mTop) * 0.2 + (U.y < 0 ? -1 : 1) * b.r * 0.5, b.p.z); b.b.rotation.set(U.y < 0 ? -1.5 : 1.5, 0, 0.3 * (i ? 1 : -1)); } else { b.b.position.set(sg * (L * mW * 0.2 + b.r * 0.45), e0.p[1] * L * 0.6 + (i ? -1 : 1) * b.r * 1.15, b.p.z + (i ? 0.2 : -0.2) * b.r); b.b.rotation.set(0, -sg * 1.5, 0); }
        } else { b.b.position.copy(b.p); b.b.quaternion.copy(b.q); }
      }
      eyes.update(dt, t); if (shad === ice && !ghost) { shad = !ice; for (const m of solid) m.castShadow = shad; }

      // Pynt i gruppas eget rom, så opp er opp
      const topp = (z: number, y: number, ob: THREE.Object3D) => { ob.position.set(0, 0, z).addScaledVector(up, y); ob.quaternion.setFromUnitVectors(_ax.set(0, 1, 0), up); };
      if (o.stun && !dead && !stars) { stars = new THREE.Group(); const w = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(starGeo(), starMat()); s.scale.setScalar(S * 0.62); s.position.set(Math.cos(i * 2.094) * (S * 2.2 + L * 0.06), Math.sin(i * 4) * S * 0.3, Math.sin(i * 2.094) * (S * 2.2 + L * 0.06)); w.add(s); } stars.add(w); group.add(stars); }
      if (stars) { stars.visible = o.stun && !dead; if (stars.visible) { topp(-0.34 * L, (phys || ice ? drop + mW * L : mTop * L) + 0.06 * L + S * 2.2, stars); const w = stars.children[0]!; w.rotation.y = t * 4.2; for (const s of w.children) s.rotation.y = t * 5; } }
      if (flat && !flagg) { flagg = new THREE.Group(); flagg.add(bake('puddingpinne', (b) => { b.add(cyl(0.004, 0.004, 0.2, 7), 'wood', '#e9c98f', { p: [0, 0.1, 0] }); b.add(sph(0.011, 10, 8), 'gloss', '#d8402c', { p: [0, 0.204, 0] }); })); const s = sign(['FISKE-', 'PUDDING'], 0.13, 0.066, { bg: '#fff6da', fg: '#c23a26', border: '#c23a26', px: 200 }); const s2 = s.clone(); s.position.set(0.067, 0.162, 0.001); s2.position.set(0.067, 0.162, -0.001); s2.rotation.y = Math.PI; flagg.add(s, s2); group.add(flagg); }
      if (flagg) { flagg.visible = flat; if (flat) { topp(L * 0.12, drop, flagg); flagg.rotateY(t * 1.1); flagg.scale.setScalar(clamp(0.6 + L * 0.7, 0.8, 1.7) / Math.max(0.8, gs)); } }
      if (fuse) { follow(fuse, sp.spine[0] * L, sp.spine[1] * L * 0.94, sp.spine[2] * L); fuse.visible = !dead; const g2 = 0.5 + 0.5 * Math.sin(t * 9); bm.emissiveIntensity = dead ? 0.15 : 0.5 + g2 * 1.5; rm.emissiveIntensity = dead ? 0 : g2 * 0.5; spark!.scale.setScalar(0.75 + 0.5 * rnd()); }
      for (let i = 0; i < glit.length; i++) glit[i]!.scale.setScalar(S * 3.2 * Math.max(0, Math.sin(t * 2.3 + i * 2.1)) ** 5 + 0.0001);
      first = false;
    },
  };
}

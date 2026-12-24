// Jolla: klinkbygd av noen som kunne det, vedlikeholdt av noen som ikke kunne det.
// Målene kommer fra sim/boats.ts, og alt som er en `box` der står på samme sted her.
import * as THREE from 'three';
import { BOATS } from '../../sim/boats';
import type { BoatModel } from '../api';
import { box, cap, clamp, cone, cyl, damp, extrude, lathe, latheS, mix, noise3, once, sph, tor, warp, TAU, type V3 } from './kit';
import { boatU } from './boattex';
import { Decals, Signs, Yard, boatMats, decalMesh, lightVolume, part, v3, type Look, type St } from './boatgeo';
import { Hull } from './boathull';
import { Bilge, Damage, Lamp, Telegraf, Upgrades, lid, skive, telegrafhus, type Texts } from './boatparts';
import { Outboard } from './boatmotor';

const hull = () => new Hull(BOATS.jolle, { sheer: 0.27, sheerPow: 2.3, stern: 0.05, boxy: 4.4, rake: 0.22, th: 0.045, ext: 0.35, bp: 2.4, bq: 0.75, rocker: 0.4 });
/** Isflata i stampen: midt på isen, brukbar bredde og lengde, og fri høyde opp til lanterna. */
export const IS_JOLLE: { c: [number, number, number]; w: number; l: number; h: number } = { c: [0, 0.245, -1.47], w: 0.8, l: 0.5, h: 0.55 };
let skrog: Hull | undefined;
/** Halv bredde på isen ved z, fram til foringa. */
export const isHalv = (z: number) => (skrog ??= hull()).inner(z, IS_JOLLE.c[1]) - 0.014;
/** Maskintelegrafen henger på akterspeilet til venstre for motoren, vendt opp mot den som styrer. */
const TP: V3 = [-0.42, 0.37, 1.755], TR: V3 = [0.5, Math.PI, 0];
const RIBS = [-1.02, -0.68, -0.36, -0.04, 0.28, 0.6, 1.1, 1.42, 1.72], FS = [0, 0.245, 0.43, 0.61, 0.78, 0.905, 0.97, 1];
const OUT = 0.034, IN = 0.012, TH = 0.022;
/** Hvor langt ut skroget er utvendig ved høydeandelen f. */
const skinOff = (f: number) => { let i = 0; while (i < FS.length - 2 && f > FS[i + 1]!) i++; return mix(IN, OUT, clamp((f - FS[i]!) / (FS[i + 1]! - FS[i]!), 0, 1)) + TH / 2; };

function build(y: Yard, h: Hull) {
  const d = h.def, L = d.length / 2, D = d.deckY, q = (n: string) => d.boxes.find((b) => b.name === n)!, v = v3();
  const inne: Look = { k: 'tre', c: '#a5713f', wear: 0.35, jit: 0.1 }, spant: Look = { k: 'tre', c: '#bd8a50', wear: 0.4, jit: 0.08 }, eik: Look = { k: 'tre', c: '#8f5b30', wear: 0.55, jit: 0.06, gloss: 0.62 }, golv: Look = { k: 'tre', c: '#b39670', wear: 0.75, jit: 0.1 };
  const kobber: Look = { k: 'metall', c: '#b06a3c', wear: 0.25, jit: 0.2 }, stal: Look = { k: 'metall', c: '#a9afae', wear: 0.35 }, rust: Look = { k: 'metall', c: '#8b7f74', wear: 0.8 };
  // Bordganger. Ett bord er byttet, og malingen fantes ikke lenger i samme farge.
  const cs = ['#b8462a', '#eadfc0', '#eadfc0', '#e2d5b4', '#7a3a26', '#6f3322', '#6f3322'];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const c = s > 0 && i === 2 ? '#6aa79c' : cs[i]!; h.strake(y, s, FS[i]! - (i ? 0.03 : 0), FS[i + 1]!, IN, OUT, TH, { k: 'maling', c, wear: i === 0 ? 0.3 : i > 3 ? 0.45 : 0.26, ute: true, jit: 0.035 }, { back: { ...inne, c: i > 3 ? '#8a5a34' : '#a5713f' }, ch: 0.0055, step: i > 4 ? 2 : 1, flush: 0.45 }); }
  // Spant og nagler
  for (const z of RIBS) h.rib(y, z, 0.05, 0.026, 0.02, -0.014, spant, { seg: 11 });
  for (const z of RIBS) for (const s of [-1, 1]) { const fi = h.idx(z, s); for (let i = 1; i < 6; i++) { const a = h.surf(fi, FS[i]! - 0.015, -0.027); y.nail(a.p.clone(), a.n.clone().negate(), 0.0085, kobber, 6); const b = h.surf(fi, FS[i]! - 0.015, OUT + TH / 2); if (i < 5) y.nail(b.p.clone(), b.n.clone(), 0.0075, { ...kobber, ute: true }, 6, 0.3); } }
  // Vaterbord som toftene hviler på
  for (const s of [-1, 1]) h.band(y, s, () => 0.143, -0.032, 0.022, 0.05, { ...inne, c: '#9a6638' }, { from: 1.78, to: -1.17, step: 1.5 });
  // Ripa: innerlist, klosser og en rund, slitt esing
  const top = (z: number) => h.top(z);
  for (const s of [-1, 1]) {
    h.band(y, s, (z) => top(z) - 0.012, -0.036, 0.026, 0.042, { ...eik, c: '#a56b39' }, { ch: 0.007, to: -1.95 }); h.band(y, s, (z) => top(z) - 0.022, 0.05, 0.036, 0.056, eik, { ch: 0.012 });
    h.band(y, s, (z) => top(z) + 0.012, 0.012, 0.086, 0.022, { ...eik, c: '#a56b39', wear: 0.85 }, { ch: 0.009, wear: (z) => 0.55 + 0.4 * Math.exp(-((z - 1.0) ** 2) * 2) + 0.3 * Math.exp(-((z + 0.2) ** 2) * 4) });
  }
  // Akterspeil: tre brede planker, med feste for motoren
  { const at = (yy: number) => h.at(0, yy, 0.03, v).x; const cut: [number, number][] = [[-0.2, -0.075], [-0.066, 0.115], [0.124, 0.335], [0.344, 0.53]];
    cut.forEach(([a, b], i) => { for (const ut of [0, 1]) { const n = 6, r: [number, number][] = []; for (let j = 0; j <= n; j++) { const yy = mix(a, b, j / n); r.push([Math.max(0.03, at(Math.max(yy, h.keel(L) + 0.003)) + (ut ? 0.028 : 0.022)), yy]); } const l = r.map(([x, yy]) => [-x, yy] as [number, number]).reverse(); y.geo(extrude([...r, ...l], ut ? 0.014 : 0.03, 0.005), ut ? { k: 'maling', c: ['#7a3a26', '#eadfc0', '#eadfc0', '#b8462a'][i]!, wear: 0.42, ute: true, jit: 0.03 } : { k: 'tre', c: '#9c6533', wear: 0.4, jit: 0.08, gloss: 0.6 }, { p: [0, 0, L + (ut ? 0.022 : 0)] }, { grain: 'x', edge: 0.1 }); } });
    y.board([-0.24, 0.41, L - 0.045], [0.24, 0.41, L - 0.045], 0.24, 0.036, { ...eik, c: '#7d4c28' }, { up: [0, 0, 1], ch: 0.008 }); for (const x of [-0.19, 0.19]) for (const yy of [0.33, 0.48]) y.nail([x, yy, L - 0.0635], [0, 0, -1], 0.012, stal, 6, 0.6);
    y.board([-0.8, 0.545, L + 0.004], [0.8, 0.545, L + 0.004], 0.078, 0.026, { ...eik, wear: 0.7 }, { ch: 0.01 });
    for (const s of [-1, 1]) y.geo(extrude([[0, 0], [0.24, 0], [0.225, 0.024], [0.165, 0.036], [0.115, 0.055], [0.08, 0.08], [0.057, 0.115], [0.04, 0.165], [0.026, 0.25], [0, 0.265]], 0.034, 0.006), { ...eik, c: '#9a6234' }, { p: [s * (h.inner(L - 0.06, 0.5) - 0.012), 0.5, L - 0.035], r: [Math.PI / 2, s > 0 ? Math.PI : 0, 0], s: [1, s > 0 ? -1 : -1, 1] }, { grain: 'x', edge: 0.15 }); }
  // Dørk med glipper man ser vannet gjennom
  const zB = q('stamp').max[2]; y.geo(h.plate(-0.125, 0.004), { k: 'matt', c: '#20180f', gloss: 0.95 }, {}, { box: true, grain: 'z' });
  for (const z of [-0.98, -0.5, -0.05, 0.4, 0.68, 1.24, 1.6]) y.board([-h.inner(z, -0.06) + 0.03, D - 0.045, z], [h.inner(z, -0.06) - 0.03, D - 0.045, z], 0.05, 0.036, { ...inne, c: '#7d5530' }, { ch: 0.004 });
  const gc = ['#b08c60', '#c2a47a', '#a78560', '#b99a70', '#ad8a5e', '#bfa27c', '#a5835c', '#b7966a', '#c0a076'];
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.179, w = 0.165, st: St[] = [], r = y.rng, x0 = x - w / 2, x1 = x + w / 2, z0 = zB + 0.004 + r.range(0, 0.008), z1 = L - 0.05 - r.range(0, 0.02);
    const run = (za: number, zb: number, c: string) => { st.length = 0; const n = Math.ceil((zb - za) / 0.16); for (let j = 0; j <= n; j++) { const z = mix(za, zb, j / n), lim = h.at(h.idx(z, 1), D - 0.012, -0.012, v).x; const a = Math.max(x0, -lim), b = Math.min(x1, lim); if (b - a < 0.03) continue; const wob = 0.0016; st.push({ o: v3((a + b) / 2 + r.range(-wob, wob), D - 0.011 + r.range(-0.001, 0.001), z), a: v3(1, 0, 0), b: v3(0, 1, 0), w: b - a, h: 0.022, wear: clamp(0.95 - Math.abs(x) * 0.8 - 0.25 * Math.abs(z - 0.2), 0.25, 0.95) }); } if (st.length > 1) y.loft([...st], { ...golv, c }, { ch: 0.005, inset: 0.014, open: true }); };
    if (i === 2) { run(z0, 0.395, gc[i]!); run(0.405, z1, '#6d8f8a'); } else if (i === 6) { run(z0, -0.055, '#b7966a'); run(-0.045, z1, gc[i]!); } else run(z0, z1, gc[i]!);
    for (const z of [-0.98, -0.5, -0.05, 0.4, 1.24, 1.6]) for (const o of [-0.052, 0.052]) if (Math.abs(x + o) < h.inner(z, D) - 0.04) y.nail([x + o + r.range(-0.006, 0.006), D + 0.0002, z + r.range(-0.006, 0.006)], [0, 1, 0], 0.0065, rust, 6, 0.22);
  }
  // Tofter: to planker hver, blankslitt der folk sitter
  const tofte = (n: string, c1: string, c2: string, k: 'tre' | 'maling') => {
    const t = q(n), z0 = t.min[2], z1 = t.max[2], w = (z1 - z0 - 0.006) / 2, Y = t.max[1] - 0.017; [[z0 + w / 2, c1], [z1 - w / 2, c2]].forEach(([z, c]) => { const zz = z as number, X = h.inner(zz, Y) - 0.004, st: St[] = []; for (let i = 0; i <= 12; i++) { const x = mix(-X, X, i / 12); st.push({ o: v3(x, Y - 0.004 * (1 - (x / X) ** 2), zz), a: v3(0, 0, 1), b: v3(0, 1, 0), w, h: 0.034, wear: clamp((k === 'maling' ? 0.12 : 0.35) + (k === 'maling' ? 0.42 : 0.6) * Math.exp(-(((Math.abs(x) - 0.3) / 0.22) ** 2)), 0, 1) }); } y.loft(st, { k, c: c as string, jit: 0.05, wear: 0.6, gloss: 0.6 }, { ch: 0.0095, inset: 0.016 }); });
    const zc = (z0 + z1) / 2; y.board([0, -0.05, zc], [0, Y - 0.014, zc], 0.14, 0.032, { ...eik, c: '#8b5a31' }, { up: [0, 0, 1], ch: 0.008 });
    for (const s of [-1, 1]) for (const dz of [-0.062, 0.062]) { const X = h.inner(zc + dz, 0.3) - 0.012, H = top(zc) - 0.235, W = 0.17; const p: [number, number][] = [[0, 0], [W, 0], [W - 0.008, 0.024]]; for (let i = 1; i < 7; i++) { const a = i / 7 * Math.PI / 2; p.push([0.04 + (W - 0.055) * (1 - Math.sin(a)) ** 1.15, 0.03 + (H - 0.05) * (1 - Math.cos(a)) ** 1.1]); } p.push([0.034, H], [-0.02, H], [-0.012, H * 0.5]); y.geo(extrude(s > 0 ? p.map(([a, b]) => [-a, b] as [number, number]).reverse() : p, 0.028, 0.005), { ...spant, c: '#a87440', wear: 0.6 }, { p: [s * X, t.max[1] - 0.001, zc + dz] }, { grain: 'y', edge: 0.12 }); for (const [a, b] of [[0.10, 0.028], [0.055, 0.075]] as const) y.nail([s * (X - a), t.max[1] + b, zc + dz], [-s * 0.5, 1, 0], 0.008, kobber, 6); }
    for (const s of [-1, 1]) for (const x of [0.55, 0.62]) for (const dz of [-0.09, 0.09]) y.nail([s * x, t.max[1] - 0.002, zc + dz], [0, 1, 0], 0.0085, kobber, 7, 0.3);
  };
  tofte('tofte-for', '#6fa79a', '#679f94', 'maling'); tofte('tofte-akter', '#b98b55', '#a87a48', 'tre');
  // Fiskestampen: skott av planker, karm av eik, is til oppunder kanten
  { const t = q('stamp'), yT = t.max[1], blå = '#8aa6a8'; const rows: [number, number, string][] = [[D - 0.09, 0.085, blå], [0.092, 0.198, '#96b0b0'], [0.205, 0.315, blå]];
    for (const [a, b, c] of rows) { const st: St[] = [], yy = (a + b) / 2, X = h.inner(zB, Math.max(-0.05, a + 0.04)) + 0.004; for (let i = 0; i <= 8; i++) st.push({ o: v3(mix(-X, X, i / 8), yy, zB - 0.013), a: v3(0, -1, 0), b: v3(0, 0, 1), w: b - a, h: 0.026 }); y.loft(st, { k: 'maling', c, wear: 0.42, jit: 0.05 }, { ch: 0.005 }); }
    for (const x of [-0.5, 0, 0.5]) { y.board([x, D - 0.03, zB + 0.011], [x, 0.31, zB + 0.011], 0.052, 0.022, { k: 'maling', c: '#7b9797', wear: 0.5 }, { up: [0, 0, 1], ch: 0.006 }); for (const yy of [0.05, 0.15, 0.26]) y.nail([x, yy, zB + 0.022], [0, 0, 1], 0.008, rust, 6, 0.4); }
    { const X = h.inner(zB - 0.03, yT); y.board([-X, yT - 0.012, zB - 0.02], [X, yT - 0.012, zB - 0.02], 0.085, 0.026, { ...eik, c: '#a87141', wear: 0.95 }, { ch: 0.0095, seg: 10 }); const zf = -1.875, X2 = h.inner(zf, yT); y.board([-X2, yT - 0.012, zf], [X2, yT - 0.012, zf], 0.07, 0.026, { ...eik, c: '#a87141', wear: 0.6 }, { ch: 0.008, seg: 6 }); }
    for (const s of [-1, 1]) h.band(y, s, () => yT - 0.014, -0.03, 0.055, 0.024, { ...eik, c: '#a06a3b', wear: 0.7 }, { from: zB - 0.05, to: -1.875, ch: 0.007 });
    // Kjøleboksen: hvit foring på alle fire sider og flat, knust is. Midten holdes fri, for her ligger den ekte fangsten.
    const I = IS_JOLLE.c[1], hvit: Look = { k: 'plast', c: '#dde6e4', gloss: 0.62, wear: 0.25 }, zi = zB - 0.03, zj = -1.862, X = (z: number) => h.inner(z, I) - 0.014, vegg = (p: [number, number][], flip: boolean) => y.sheet([p.map(([x, z]) => [x, I - 0.05, z] as V3), p.map(([x, z]) => [x, yT - 0.016, z] as V3)], hvit, { flip, uvm: (i, j) => [i * 0.06, j * 0.12] });
    for (const s of [-1, 1]) { const p: [number, number][] = []; for (let i = 0; i <= 12; i++) { const z = mix(zi, zj, i / 12); p.push([s * X(z), z]); } vegg(p, s < 0); } vegg([[-X(zj), zj], [X(zj), zj]], true); vegg([[-X(zi), zi], [X(zi), zi]], false);
    const ice: V3[][] = []; for (let j = 0; j <= 16; j++) { const r: V3[] = [], z = mix(zi + 0.004, zj - 0.004, j / 16), W = X(z) + 0.006; for (let i = 0; i <= 28; i++) { const x = mix(-W, W, i / 28), k = Math.max(Math.abs(x / W), Math.abs(j / 8 - 1)) ** 6; r.push([x, I + 0.010 * (noise3(x * 9, z * 9, 3) - 0.5) + 0.007 * (noise3(x * 31, z * 31, 8) - 0.5) + 0.022 * k, z]); } ice.push(r); } y.sheet(ice, { k: 'is', c: '#d6e8ee', gloss: 0.5 }, { flip: true, uvm: (i, j) => [i * 0.045, j * 0.04] });
    // Knuste flak trykt ned i flata
    for (let i = 0; i < 260; i++) { const z = mix(zi - 0.03, zj + 0.03, y.rng.next()), x = y.rng.range(-1, 1) * (X(z) - 0.03); const sz = 0.018 + (i * 7 % 6) * 0.005, a = i * 2.4; y.geo(box(sz * 1.3, 0.022, sz, 0), { k: 'is', c: ['#e4f1f5', '#c6dfe9', '#d8eaf0'][i % 3]!, gloss: 0.8, jit: 0.06 }, { p: [x, I - 0.004 + (i % 4) * 0.0012, z], r: [0.34 * Math.sin(i * 5.1), a, 0.34 * Math.cos(i * 3.7)] }); }
    for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, k = ((i * 0.618) % 1), z = mix(zi - 0.03, zj + 0.03, k), x = s * (X(z) - 0.022 - (i % 3) * 0.013), sz = 0.022 + (i * 7 % 5) * 0.004, a = i * 2.4; y.geo(box(sz * 1.25, sz * 0.8, sz, sz * 0.2), { k: 'is', c: i % 4 ? '#e2f0f4' : '#b9d6e2', jit: 0.05 }, { p: [x, I + 0.016, z], r: [a, a * 1.7, a * 0.6] }); }
    // Bakken foran, med bord på tvers
    let z = -1.913; for (let i = 0; i < 3; i++) { const w = 0.082, X = Math.min(h.inner(z, yT), h.inner(z - w, yT)) - 0.012; if (X > 0.04) y.board([-X, yT - 0.012, z - w / 2], [X, yT - 0.012, z - w / 2], w - 0.006, 0.024, { ...golv, c: gc[i + 2]!, wear: 0.4 }, { ch: 0.005, seg: 5 }); z -= w; }
    y.geo(extrude([[-0.115, 0], [0.115, 0], [0.05, -0.12], [0.0, -0.235], [-0.05, -0.12]], 0.036, 0.007), { ...eik, c: '#8d5a30' }, { p: [0, top(-1.92) - 0.012, -1.9], r: [Math.PI / 2 + 0.17, 0, 0] }, { grain: 'x', edge: 0.12 }); // baugband
  }
  // Stevn, kjøl og skjegg
  { const sp = h.spine(0.17, L - 0.02), st: St[] = sp.map((p, i) => { const a = sp[Math.max(0, i - 1)]!, b = sp[Math.min(sp.length - 1, i + 1)]!, l = Math.hypot(b.y - a.y, b.z - a.z), ty = (b.y - a.y) / l, tz = (b.z - a.z) / l, k = i < 4 ? 1 - i / 4 : 0; return { o: v3(0, p.y + tz * -0.032 * (1 - k * 0.3), p.z + ty * 0.032 * (1 - k * 0.3)), a: v3(1, 0, 0), b: v3(0, -tz, ty), w: 0.074 + k * 0.014, h: 0.112 - k * 0.012, wear: i < 4 ? 0.85 : 0.5 }; });
    y.loft(st, { k: 'tre', c: '#7c4b27', gloss: 0.62, ute: true, wear: 0.5 }, { ch: 0.014, inset: 0.012 }); h.lash(y, st[2]!.o, [st[2]!.b.z, -st[2]!.b.y], st[2]!.w! / 2, 0.053, 3, 0.0088, '#c9b78c');
    y.board([0, h.keel(1) - 0.09, 0.9], [0, h.keel(1.7) - 0.1, 1.8], 0.05, 0.1, { k: 'maling', c: '#6f3322', ute: true }, { ch: 0.01 }); y.geo(tor(0.026, 0.009, 18, 8), { ...stal, wear: 0.6 }, { p: [0, sp[8]!.y - 0.03, sp[8]!.z - 0.098], r: [0.5, 0, 0] }); }
  y.board([TP[0], TP[1] - 0.075, L - 0.03], [TP[0], TP[1] + 0.075, L - 0.03], 0.12, 0.05, { ...eik, c: '#7d4c28' }, { up: [0, 0, -1], ch: 0.008 }); y.at({ p: TP, r: TR }, () => telegrafhus(y, 0.1));
  // Åregafler av smijern på eikeklosser
  for (const s of [-1, 1]) { const z = 0.17, X = h.at(h.idx(z, s), 0.48, 0.012, v).x, T = top(z) + 0.022; y.board([X, T + 0.012, z - 0.13], [X, T + 0.012, z + 0.13], 0.075, 0.028, { ...eik, c: '#7d4c28' }, { ch: 0.011 }); y.geo(cyl(0.011, 0.011, 0.05, 10), stal, { p: [X, T + 0.04, z] }); const u: V3[] = []; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; u.push([X, T + 0.115 + Math.sin(a) * 0.05, z + Math.cos(a) * 0.045]); } u.unshift([X, T + 0.17, z - 0.054]); u.push([X, T + 0.17, z + 0.054]); y.rope(u, 0.0085, '#8f9694', { k: 'metall', wear: 0.5, seg: 22, rs: 8 }); y.rope([[X + 0.01, T + 0.045, z], [X - s * 0.05, T + 0.01, z + 0.05], [X - s * 0.052, T - 0.09, z + 0.07]], 0.004, '#cbb98c', { rs: 5 }); }
  // Én åre, og en snøskuffe som gjør så godt den kan
  y.at({ p: [0.66, 0.232, 0.06], r: [0.005, 0.03, 0.12] }, () => { y.geo(warp(cyl(0.0205, 0.019, 1.62, 12), () => {}), { k: 'tre', c: '#c99f63', wear: 0.6, gloss: 0.62 }, { r: [Math.PI / 2, 0, 0] }); y.geo(cap(0.0175, 0.12, 10), { k: 'tre', c: '#a97b44', wear: 0.95, gloss: 0.7 }, { p: [0, 0, 0.86], r: [Math.PI / 2, 0, 0] }); const st: St[] = []; for (let i = 0; i <= 8; i++) { const k = i / 8; st.push({ o: v3(0, 0, -0.72 - k * 0.42), a: v3(1, 0, 0), b: v3(0, 1, 0), w: 0.045 + 0.075 * Math.sin(Math.min(1, k * 1.35) * Math.PI / 2), h: mix(0.034, 0.013, k) }); } y.loft(st, { k: 'maling', c: '#c4351f', wear: 0.5 }, { ch: 0.006 }); y.geo(tor(0.024, 0.008, 18, 7), { k: 'gummi', c: '#3a2c22' }, { p: [0, 0, -0.1] }); });
  y.at({ p: [-0.665, 0.226, -0.02], r: [0, -0.03, -0.1] }, () => { y.geo(cyl(0.0175, 0.0175, 1.3, 10), { k: 'tre', c: '#d0aa72', wear: 0.5 }, { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.1] }); y.geo(cap(0.015, 0.1, 8), { k: 'plast', c: '#20242a' }, { p: [0, 0, 0.77], r: [0, 0, Math.PI / 2] }); const r: V3[][] = []; for (let j = 0; j <= 6; j++) { const a: V3[] = [], k = j / 6; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; a.push([u * (0.095 + 0.012 * k), 0.016 + 0.045 * u ** 4 - 0.012 * Math.sin(k * 3), -0.52 - k * 0.34]); } r.push(a); } y.sheet(r, { k: 'plast', c: '#e08a1e', wear: 0.6 }, { uvm: (i, j) => [i * 0.03, j * 0.06], edge: (i, j) => (j > 5 || i === 0 || i === 8 ? 1 : 0) }); y.sheet(r.map((a) => a.map(([x, yy, z]) => [x, yy - 0.006, z] as V3)), { k: 'plast', c: '#c87814' }, { flip: true, uvm: (i, j) => [i * 0.03, j * 0.06] }); });
  // Bøtta, tauet, taperullen, bensinkanna og termosen
  y.at({ p: [-0.49, D, 1.36], r: [0, 0.6, 0.03] }, () => { y.geo(lathe([[0, 0.002], [0.093, 0.002], [0.099, 0.01], [0.128, 0.205], [0.137, 0.208], [0.139, 0.216], [0.134, 0.222], [0.124, 0.22], [0.092, 0.014], [0, 0.014]], 28), { k: 'plast', c: '#c3301f', wear: 0.5 }); y.geo(lathe([[0.117, 0.13], [0.1215, 0.132], [0.1225, 0.14], [0.119, 0.143]], 28), { k: 'plast', c: '#b32a1b' }); y.rope([[-0.133, 0.2, 0], [-0.13, 0.25, 0.045], [-0.07, 0.29, 0.09], [0.07, 0.29, 0.09], [0.13, 0.25, 0.045], [0.133, 0.2, 0]], 0.0045, '#a9afae', { k: 'metall', wear: 0.6, rs: 6 }); y.geo(cyl(0.012, 0.012, 0.1, 10), { k: 'tre', c: '#c99f63' }, { p: [0, 0.291, 0.092], r: [0, 0, Math.PI / 2] }); });
  { const p: V3[] = [], n = 150; for (let i = 0; i <= n; i++) { const k = i / n, a = k * TAU * 5.4, lay = Math.floor(k * 5.4); p.push([0.5 + Math.cos(a) * (0.118 - 0.006 * Math.sin(k * 30) - lay * 0.004), D + 0.014 + k * 0.105, 1.35 + Math.sin(a) * (0.112 - lay * 0.004)]); } p.push([0.42, D + 0.06, 1.2], [0.33, D + 0.015, 1.12], [0.3, D + 0.013, 1.0]); y.rope(p, 0.0135, '#c4ad79', { seg: 260, rs: 7 }); }
  y.geo(lathe([[0.03, -0.024], [0.054, -0.024], [0.056, -0.02], [0.056, 0.02], [0.054, 0.024], [0.03, 0.024]], 28), { k: 'plast', c: '#aab2b4', gloss: 0.55 }, { p: [0.3, 0.2245, 0.86] }); y.geo(lathe([[0.026, -0.024], [0.0305, -0.0245], [0.0305, 0.0245], [0.026, 0.024]], 20), { k: 'matt', c: '#a98a5a' }, { p: [0.3, 0.2245, 0.86] }); y.geo(box(0.07, 0.003, 0.046, 0.001), { k: 'plast', c: '#aab2b4', gloss: 0.55 }, { p: [0.372, 0.205, 0.875], r: [0.06, 0.4, 0.03] });
  y.at({ p: [0.5, D + 0.13, 1.66], r: [0, 0.12, 0] }, () => { const R: Look = { k: 'jern', c: '#b3271c', wear: 0.42 }; y.geo(box(0.12, 0.26, 0.2, 0.02, 3), R); for (const s of [-1, 1]) for (const r of [0.78, -0.78]) y.geo(box(0.008, 0.2, 0.018, 0.004), { ...R, c: '#a02318' }, { p: [s * 0.06, -0.005, 0], r: [r, 0, 0] }); for (const x of [-0.035, 0, 0.035]) y.rope([[x, 0.128, -0.06], [x, 0.17, -0.05], [x, 0.17, 0.025], [x, 0.128, 0.035]], 0.008, '#a02318', { k: 'jern', rs: 7, seg: 12 }); y.geo(cyl(0.021, 0.021, 0.03, 14), { k: 'metall', c: '#c8b070' }, { p: [0, 0.137, 0.072], r: [0.3, 0, 0] }); });
  y.rope([[0.5, D + 0.27, 1.6], [0.44, 0.2, 1.52], [0.3, 0.02, 1.5], [0.2, 0.05, 1.62], [0.12, 0.3, 1.74], [0.08, 0.5, 1.83]], 0.0075, '#26272b', { k: 'gummi', seg: 40 });
  y.at({ p: [-0.41, 0.2, 0.9], r: [0, 0.3, 0] }, () => { y.geo(lathe([[0, 0], [0.039, 0], [0.042, 0.004], [0.042, 0.17], [0.036, 0.188], [0, 0.188]], 22), { k: 'jern', c: '#2f6a58', wear: 0.4 }); y.geo(lathe([[0.0425, 0.03], [0.0432, 0.032], [0.0432, 0.044], [0.0425, 0.046]], 22), { k: 'metall', c: '#d5d6cf' }); y.geo(lathe([[0, 0.186], [0.034, 0.186], [0.036, 0.19], [0.034, 0.235], [0.03, 0.24], [0, 0.24]], 20), { k: 'plast', c: '#dfd6bd' }); });
  // Sittepute av flytevest, lappet med teip
  { const st: St[] = []; for (let i = 0; i <= 8; i++) { const k = i / 8 * 2 - 1; st.push({ o: v3(0.03 + k * 0.16, 0.2255 - 0.004 * Math.cos(k * 3), 0.875), a: v3(0, 0, 1), b: v3(0, 1, 0), w: 0.2 - 0.02 * k ** 6, h: 0.05 - 0.02 * k ** 4 }); } y.loft(st, { k: 'stoff', c: '#cf5a22' }, { ch: 0.018, inset: 0.02, pillow: 0.006, end: false }); y.geo(box(0.055, 0.004, 0.13, 0.0015), { k: 'plast', c: '#aab2b4', gloss: 0.5 }, { p: [0.07, 0.2585, 0.87], r: [0, 0.35, 0] }); }
  // Gaffateip, viktigste konstruksjonselement
  for (const [z, s, yy, r] of [[0.35, 1, 0.33, 0.2], [-1.42, -1, 0.3, -0.35], [1.2, -1, 0.35, 0.5], [-0.62, 1, 0.24, 0.15]] as const) { const T: Look = { k: 'plast', c: '#b7b5ac', gloss: 0.45, ute: true, jit: 0.1 }; h.tape(y, z, s, yy, 0.3, 0.062, r, skinOff, 0.003, T); h.tape(y, z, s, yy, 0.24, 0.062, r + 1.1, skinOff, 0.0055, T); }
  y.geo(box(0.27, 0.05, 0.005, 0.002), { k: 'plast', c: '#b7b5ac', gloss: 0.45 }, { p: [0.25, 0.2, zB + 0.004], r: [0, 0, -0.4] });
  // Fendere: en ekte og en brusflaske
  for (const [s, z] of [[1, 0.95], [-1, 0.55]] as const) { const X = h.at(h.idx(z, s), 0.25, 0.13, v).x, T = top(z); if (s > 0) y.geo(latheS([[0, -0.17], [0.022, -0.168], [0.05, -0.145], [0.068, -0.1], [0.072, -0.03], [0.072, 0.04], [0.067, 0.1], [0.046, 0.142], [0.026, 0.158], [0.022, 0.176], [0, 0.178]], 28, 30), { k: 'gummi', c: '#e3ded0', gloss: 0.7, ute: true }, { p: [X, 0.2, z], r: [0.05, 0, s * 0.05] }); else y.geo(lathe([[0, -0.15], [0.045, -0.15], [0.052, -0.13], [0.047, -0.05], [0.052, 0.03], [0.048, 0.08], [0.018, 0.135], [0.016, 0.165], [0, 0.165]], 18), { k: 'plast', c: '#4d9c5b', gloss: 0.8, ute: true }, { p: [X - s * 0.015, 0.22, z], r: [0.06, 0, s * 0.05] }); y.rope([[X, 0.36, z], [X - s * 0.015, T - 0.01, z], [X - s * 0.055, T + 0.034, z], [X - s * 0.12, T + 0.034, z], [X - s * 0.165, T - 0.02, z], [X - s * 0.15, T - 0.08, z + 0.01]], 0.0065, '#cbb98c', { rs: 6 }); }
  // Dregg med tau på bakken
  y.at({ p: [0.085, 0.365, -1.965], r: [0, 1.42, 0], s: 0.8 }, () => { const A: Look = { k: 'jern', c: '#5d6667', wear: 0.7 }; y.geo(cyl(0.011, 0.013, 0.26, 9), A, { r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 4; i++) y.at({ p: [0, 0, 0.12], r: [0, 0, i / 4 * TAU + 0.785] }, () => { y.rope([[0, 0, 0], [0.045, 0, 0.012], [0.075, 0, -0.03], [0.08, 0, -0.07]], 0.0085, '#5d6667', { k: 'jern', wear: 0.7, rs: 7, seg: 10 }); }); y.geo(tor(0.022, 0.006, 14, 6), A, { p: [0, 0, -0.15], r: [0, Math.PI / 2, 0] }); });
  { const p: V3[] = []; for (let i = 0; i <= 70; i++) { const a = i / 70 * TAU * 3.2, r = 0.095 - i * 0.0004; p.push([-0.12 + Math.cos(a) * r * 0.85, 0.35 + i * 0.0006, -1.985 + Math.sin(a) * r * 0.66]); } y.rope(p, 0.0095, '#5f93a8', { seg: 130, rs: 6 }); }
  // Lanternestang av kosteskaft, surret til bakken
  const [lx, ly, lz] = d.lights[0]!, zP = lz - 0.105; const zF = -1.925, hl = Math.atan2(zP - zF, 0.74), på = (yy: number) => mix(zF, zP, (yy - 0.31) / 0.74); y.geo(cyl(0.0165, 0.019, 0.77, 12), { k: 'tre', c: '#cda468', wear: 0.5 }, { p: [lx, 0.685, på(0.685)], r: [hl, 0, 0] }); y.geo(cyl(0.0172, 0.0172, 0.05, 12), { k: 'maling', c: '#b3271c' }, { p: [lx, 1.04, på(1.04)], r: [hl, 0, 0] }); for (let i = 0; i < 5; i++) y.geo(tor(0.024, 0.0055, 16, 6), { k: 'tau', c: '#cbb98c' }, { p: [lx, 0.365 + i * 0.011, på(0.365 + i * 0.011)], r: [Math.PI / 2 + hl + (i % 2 ? 0.08 : -0.08), 0, 0] });
  y.rope([[lx, 1.04, zP], [lx, 1.12, zP], [lx, 1.15, zP + 0.04], [lx, 1.13, lz], [lx, 1.095, lz]], 0.0075, '#5b6264', { k: 'metall', wear: 0.5, rs: 8 });
  const Rr: Look = { k: 'jern', c: '#b3271c', wear: 0.38 }; y.geo(lathe([[0, -0.098], [0.062, -0.098], [0.067, -0.09], [0.064, -0.066], [0.05, -0.058], [0, -0.058]], 24), Rr, { p: [lx, ly, lz] }); y.geo(lathe([[0.012, 0.112], [0.024, 0.108], [0.03, 0.09], [0.068, 0.064], [0.07, 0.056], [0.05, 0.056], [0, 0.07]], 24), Rr, { p: [lx, ly, lz] });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; y.rope([[lx + Math.cos(a) * 0.052, ly - 0.06, lz + Math.sin(a) * 0.052], [lx + Math.cos(a) * 0.064, ly, lz + Math.sin(a) * 0.064], [lx + Math.cos(a) * 0.052, ly + 0.06, lz + Math.sin(a) * 0.052]], 0.0032, '#8f9694', { k: 'metall', seg: 8, rs: 5 }); } y.geo(tor(0.062, 0.003, 24, 5), stal, { p: [lx, ly, lz], r: [Math.PI / 2, 0, 0] }); y.geo(tor(0.026, 0.0045, 18, 6), stal, { p: [lx, ly + 0.125, lz], r: [0, 0, 0] });
}
const signs = () => once('jolle:skilt', () => {
  const s = new Signs(1024, 512), t: Texts = { navn: s.text(['JOLLa'], 0.56, 0.135, { fg: '#f3e6c4', wob: 1.2 }), salg: s.text(['TIL SALGS 500,-', '400,-  GRATIS'], 0.62, 0.2, { bg: '#dccfa9', fg: '#2b2a2a', wob: 0.8 }), fisk: s.text(['FISK', 'maks 25 kg. Vær realistisk'], 0.52, 0.15, { fg: '#f0ead6', wob: 0.4 }), prust: s.text(['PRUST 2'], 0.28, 0.08, { fg: '#fff0cf', wob: 0.15, font: 'italic 900 {}px "Arial Black", Arial, sans-serif' }), naboen: s.text(['NABOEN 300'], 0.4, 0.09, { fg: '#eef2f2', wob: 0, font: 'italic 900 {}px "Arial Black", Arial, sans-serif' }), oddvar: s.text(['IKKE RØR.', 'MVH ODDVAR'], 0.3, 0.12, { bg: '#fff3a8', fg: '#22252c', wob: 0.4 }), lonn: s.text(['LØNN', 'NÅ!'], 0.32, 0.22, { fg: '#fff3d0', wob: 0.6 }) };
  t.kant = s.draw(0.34, 0.075, (g, W, H) => { g.strokeStyle = '#2a1a0e'; g.fillStyle = '#2a1a0e'; g.lineWidth = H * 0.06; g.lineCap = 'round'; g.font = `700 ${H * 0.42}px "Segoe Print", "Comic Sans MS", cursive`; g.textBaseline = 'middle'; g.fillText('KANTRET:', W * 0.02, H * 0.52); for (let i = 0; i < 11; i++) { const k = Math.floor(i / 5), x = W * (0.42 + k * 0.2 + (i % 5) * 0.03); g.beginPath(); if (i % 5 === 4) { g.moveTo(x - W * 0.135, H * 0.72); g.lineTo(x - W * 0.005, H * 0.3); } else { g.moveTo(x, H * 0.25); g.lineTo(x + W * 0.004, H * 0.78); } g.stroke(); } });
  t.skive = skive(s); return { s, t };
});
function decals(h: Hull, t: Texts) {
  const d = new Decals(), zB = -1.18, onSkin = (z0: number, z1: number, s: number, f0: number, f1: number, r: Texts[string]) => d.patch(r, (u, w) => { const z = mix(z0, z1, u), f = mix(f1, f0, w), a = h.surf(h.idx(z, s), f, skinOff(f) + 0.0025); return [a.p.x, a.p.y, a.p.z]; }, { nx: 18, ny: 3, ute: true, wear: 0.3 });
  onSkin(-0.98, -1.58, 1, 0.06, 0.235, t.navn!); onSkin(-1.58, -0.98, -1, 0.06, 0.235, t.navn!);
  d.flat(t.salg!, 0.52, 0.168, { p: [-0.46, 0.225, h.def.length / 2 + 0.0305], r: [0, 0, 0.03] }, { wear: 0.35 }); d.flat(t.fisk!, 0.44, 0.1, { p: [-0.25, 0.146, zB + 0.0025] }, { wear: 0.08 }); d.flat(t.kant!, 0.3, 0.066, { p: [-0.12, 0.1995, 0.8], r: [-Math.PI / 2, 0, 0] }, { wear: 0.2 }); { const m = new THREE.Vector3(0, 0, 0.0065).applyEuler(new THREE.Euler(...TR)); d.flat(t.skive!, 0.194, 0.194, { p: [TP[0] + m.x, TP[1] + m.y, TP[2] + m.z], r: TR }, { wear: 0.1 }); } return d.build();
}

export function makeJolle(): BoatModel {
  const d = BOATS.jolle, group = new THREE.Group(), h = hull(), L = d.length / 2, sg = signs();
  const body = once('jolle:kropp', () => { const y = new Yard(11); build(y, h); return y.build(); }), vol = once('jolle:lys', () => { const m = new Yard(1); Outboard.still(m, L + 0.045); return lightVolume([body, m.build()], [-1.05, -0.3, -2.5], [1.05, 1.0, 2.2], 0.036, 0.55); });
  const M = once('jolle:stoff', () => { const u = boatU(); u.uVol.value = vol.tex; u.uVLo.value = vol.lo; u.uVSz.value = vol.size; u.uTxt.value = sg.s.tex; return boatMats(u); }), U = M.u;
  group.add(part(body, M), decalMesh(once('jolle:merker', () => decals(h, sg.t)), M)); const lk = lid(h, 0.024); group.add(lk);
  const bilge = new Bilge(h, M), dmg = new Damage(h, M, [[0.45, -1, 0.1], [-0.5, 1, 0.12], [1.05, 1, 0.08], [-0.2, -1, 0.16], [0.9, -1, 0.14]]), motor = new Outboard(L + 0.045, M, sg.t), lamp = new Lamp(group, [0, 1.95, -1.45], '#ffd3a0', 2.7, 10, 0.036, 0.1, 0.8, d.lights[0]!);
  const tele = new Telegraf(M, 0.1, TP, TR);
  const up = new Upgrades(h, M, sg.t, { s: [-0.95, -0.55, 0.42, 0.72, 1.2, 1.5], p: [-0.95, -0.55, -0.1, 0.78, 1.15, 1.5] }, { z: 0.42, side: -1 }, 0.1, 0.2);
  group.add(bilge.group, dmg.group, motor.group, tele.group, up.group, new THREE.PointLight(0, 0, 0.1)); // slukket: Sjarken har to lamper, og med ulikt antall lys må hele spillet oversettes på nytt når man kjøper den
  let wet = -0.055, dew = 0.2;
  return { group, update(b, dt, t, night, u) {
    dt = Math.min(dt, 0.1); group.updateWorldMatrix(true, false); U.uInv.value.copy(group.matrixWorld).invert(); U.uT.value = t;
    // Vått opp til der vannet sto sist, og det tørker sakte
    const w = clamp(b.water, 0, 1), lv = b.capsized ? 0.6 : w > 0.004 ? d.deckY + 0.02 + (d.gunwaleY - d.deckY) * w ** 0.8 : -0.055; wet = lv > wet ? damp(wet, lv, 6, dt) : damp(wet, lv, 0.03, dt); U.uWet.value = wet; dew = damp(dew, clamp(0.16 + night * 0.5 + w * 2, 0, 1), 0.5, dt); U.uDew.value = dew;
    lk.visible = !b.capsized && b.water < 0.985; bilge.update(b, dt, t); dmg.update(b, t); motor.update(b, dt, t, u.naboensmotor ?? 0); tele.update(b.throttle, dt); up.update(u, b, dt, t); lamp.update(b.capsized || b.water > 0.97 ? 0 : night, t);
  } };
}

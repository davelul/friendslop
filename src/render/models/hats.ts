// Hodeplagg. Origo er toppen av skallen, hodet ser mot -z.
import { Group } from 'three';
import type * as THREE from 'three';
import type { HatId } from '../../sim/content';
import { type Build, Eyes, bake, box, cap, cone, cyl, lathe, latheS, lump, sph, tor, tube, warp, TAU, type Col } from './kit';

/** Badeand, brukt både som hatt og som badering rundt båten. Omtrent 1 enhet bred, sitter på y = 0. */
export const duck = () => bake('duck', (b) => {
  const Y = '#ffd21f', O = '#ff7a1c';
  b.add(warp(sph(0.5, 26, 18), (v) => { v.y *= 0.72; v.z *= 1.2; if (v.z > 0.2) { v.y += (v.z - 0.2) ** 2 * 1.5; v.x *= 1 - (v.z - 0.2) * 0.9; } }, true), 'gloss', Y, { p: [0, 0.34, 0.08] });
  b.add(sph(0.33, 24, 18), 'gloss', Y, { p: [0, 0.83, -0.27] });
  for (const s of [-1, 1]) {
    b.add(warp(sph(0.28, 16, 12), (v) => { v.x *= 0.35; v.y *= 0.7; if (v.z > 0) v.y += v.z * 0.5; }, true), 'gloss', '#ffc400', { p: [s * 0.47, 0.42, 0.12], r: [0, s * -0.12, 0] });
    b.add(sph(0.088, 16, 12), 'gloss', '#fffef5', { p: [s * 0.15, 0.93, -0.52] });
    b.add(sph(0.047, 12, 10), 'gloss', '#121016', { p: [s * 0.13 + 0.012, 0.93, -0.595] });
  }
  b.add(warp(sph(0.17, 18, 12), (v) => { v.y *= 0.28; v.z *= 1.25; v.y += v.z * v.z * 0.9; }, true), 'gloss', O, { p: [0, 0.77, -0.62], r: [-0.12, 0, 0] });
  b.add(warp(sph(0.14, 18, 10), (v) => { v.y *= 0.22; v.z *= 1.1; }, true), 'gloss', '#e8600c', { p: [0, 0.71, -0.58], r: [0.22, 0, 0] });
  b.add(tube([[0, 1.13, -0.24], [0.03, 1.24, -0.2], [0, 1.27, -0.12]], 0.025, 8, 6), 'gloss', Y);
});

/** Sittende måke (og kroppen til den flyvende). Omtrent 0.45 m lang, føttene på y = 0. */
const gullTorsoParts = (b: Build) => {
  const W = '#fbfbf7', G = '#9fb0bd';
  b.add(warp(sph(0.15, 22, 16), (v) => { v.z *= 1.55; v.y *= 0.92; if (v.z > 0.08) { v.y += (v.z - 0.08) * 0.35; v.x *= 1 - (v.z - 0.08) * 2.6; } }, true), 'matte', W, { p: [0, 0.2, 0.02] }, { paint: (_x, y, z, c) => { if (y > 0.25 && z > -0.02) c.set(G); if (z > 0.21) c.set('#25282f'); } });
};
const gullHeadParts = (b: Build) => {
  const W = '#fbfbf7', O = '#ffa61f';
  b.add(lump(sph(0.105, 20, 16), 0.008, 14), 'matte', W, { p: [0, 0.4, -0.15], s: [1, 1.05, 1.02] });
  b.add(latheS([[0, 0.09], [0.07, 0.08], [0.08, 0.0], [0.103, -0.06], [0.085, -0.115], [0, -0.13]], 20, 18), 'matte', W, { p: [0, 0.31, -0.105], r: [-0.3, 0, 0] });
  b.add(warp(cone(0.042, 0.17, 12), (v) => { v.z *= 0.8; if (v.y > 0.03) v.z -= (v.y - 0.03) * 0.45; }, true), 'gloss', O, { p: [0, 0.385, -0.31], r: [-Math.PI / 2, 0, 0] }, { paint: (_x, y, z, c) => { if (z < -0.33 && y < 0.385) c.set('#e8341c'); } });
  b.add(warp(cone(0.03, 0.1, 10), () => {}, true), 'gloss', '#e58a10', { p: [0, 0.35, -0.28], r: [-Math.PI / 2 - 0.25, 0, 0] });
};
export const gullBody = () => bake('gullbody', (b) => { gullTorsoParts(b); gullHeadParts(b); });
export const gullTorso = () => bake('gulltorso', gullTorsoParts);
export const gullHead = () => bake('gullhead', gullHeadParts);
export const gullFeet = () => bake('gullfeet', (b) => {
  for (const s of [-1, 1]) {
    b.add(cyl(0.011, 0.011, 0.1, 8), 'gloss', '#ff9c2a', { p: [s * 0.05, 0.05, 0.01] });
    for (const a of [-0.45, 0, 0.45]) b.add(cap(0.011, 0.055, 6), 'gloss', '#ff9c2a', { p: [s * 0.05 + Math.sin(a) * 0.035, 0.008, -0.025], r: [Math.PI / 2, 0, a] });
  }
});

/** Lager en hatt. color er spillerfargen, brukes på sydvesten. */
export function makeHat(id: HatId, color: Col): THREE.Object3D {
  switch (id) {
    case 'ingen': return bake('hat:ingen', (b) => {
      // Tre hårstrå og et plaster. Stolt.
      for (const [x, z, l, a] of [[0, 0.02, 0.13, 0.5], [0.03, 0, 0.1, -0.6], [-0.035, 0.01, 0.11, 0.1]] as const) b.add(tube([[x, -0.02, z], [x + a * 0.03, l * 0.5, z + 0.01], [x + a * 0.13, l, z - 0.03], [x + a * 0.2, l * 0.92, z - 0.05]], 0.0065, 12, 5), 'matte', '#6b3f1f');
      b.add(box(0.1, 0.012, 0.035, 0.005), 'matte', '#f0c79a', { p: [-0.12, -0.028, -0.07], r: [0.35, 0.5, 0.42] });
      b.add(box(0.1, 0.012, 0.035, 0.005), 'matte', '#f0c79a', { p: [-0.12, -0.026, -0.07], r: [0.35, 2.0, 0.42] });
    });
    case 'sydvest': return bake('hat:sydvest:' + color, (b) => {
      b.add(latheS([[0, 0.12], [0.1, 0.112], [0.2, 0.045], [0.242, -0.06], [0.25, -0.1]], 28, 16), 'oil', color, { p: [0, 0, 0.02] });
      // Bremmen: kort foran, latterlig lang bak.
      b.add(warp(lathe([[0.235, -0.085], [0.3, -0.1], [0.36, -0.135], [0.362, -0.147], [0.3, -0.115], [0.235, -0.1]], 40), (v) => {
        if (v.z > 0) { const k = v.z * 1.0; v.z += k * 0.55; v.y -= Math.max(0, Math.hypot(v.x, v.z) - 0.24) * 0.95; } else { v.z *= 0.9; v.y += Math.max(0, -v.z - 0.18) * 0.75; }
      }, true), 'oil', color, { p: [0, 0, 0.02] });
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; b.add(tube([[0, 0.125, 0.02], [Math.cos(a) * 0.12, 0.108, 0.02 + Math.sin(a) * 0.12], [Math.cos(a) * 0.222, 0.01, 0.02 + Math.sin(a) * 0.222], [Math.cos(a) * 0.25, -0.09, 0.02 + Math.sin(a) * 0.25]], 0.006, 12, 5), 'oil', color, {}, { ao: 0.5 }); }
      b.add(sph(0.022, 10, 8), 'gloss', '#4a3a28', { p: [0, 0.128, 0.02] });
      b.add(tor(0.243, 0.013, 32, 8), 'matte', '#4a3a28', { p: [0, -0.075, 0.02], r: [Math.PI / 2, 0, 0] });
    });
    case 'bøtte': return bake('hat:bøtte', (b) => {
      b.at({ r: [0.12, 0, 0.13], p: [0.015, 0.075, 0.03] }, () => {
        b.add(lathe([[0, 0.2], [0.165, 0.2], [0.172, 0.19], [0.225, -0.13], [0.24, -0.135], [0.24, -0.15], [0.222, -0.15], [0.16, 0.18]], 30), 'metal', '#aebcc4', {}, { paint: (x, y, z, c) => { const k = Math.sin(x * 40) * Math.sin(y * 33 + z * 18); if (k > 0.72) c.set('#a2673c'); } });
        for (const y of [0.1, -0.04]) b.add(tor(0.193 - (y - 0.03) * 0.16, 0.007, 30, 6), 'metal', '#8c9aa3', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
        b.add(tube([[-0.235, -0.1, 0], [-0.24, -0.2, -0.1], [-0.15, -0.265, -0.19], [0, -0.28, -0.225], [0.15, -0.265, -0.19], [0.24, -0.2, -0.1], [0.235, -0.1, 0]], 0.0075, 30, 6), 'metal', '#7a868d', { p: [0, 0.02, 0.03], s: [1, 1, 0.9], r: [-1.5, 0, 0] });
        for (const s of [-1, 1]) b.add(sph(0.02, 10, 8), 'metal', '#6d787e', { p: [s * 0.226, -0.09, 0] });
      });
    });
    case 'trakt': return bake('hat:trakt', (b) => {
      b.at({ r: [0.1, 0, -0.16], p: [-0.01, 0.0, 0.03] }, () => {
        b.add(lathe([[0.028, 0.38], [0.036, 0.38], [0.05, 0.2], [0.24, -0.02], [0.25, -0.09], [0.262, -0.095], [0.258, -0.105], [0.235, -0.1], [0.225, -0.02], [0.04, 0.185]], 30), 'gloss', '#e4392b');
        b.add(tor(0.235, 0.01, 30, 6), 'gloss', '#ff6a55', { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0] });
        b.add(tor(0.04, 0.012, 18, 8), 'gloss', '#b8241a', { p: [0.285, -0.06, 0], r: [0, 0, 0] });
      });
    });
    case 'badeand': { const d = duck(), g = d.clone(); g.scale.setScalar(0.42); g.position.set(0, -0.05, 0.03); g.rotation.set(-0.08, 0.14, 0.06); return wrap(g); }
    case 'måke': {
      const g = bake('hat:reir', (b) => {
        for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 0.115 + (i % 4) * 0.014; b.add(cap(0.0065, 0.17, 5), 'matte', ['#8f6b3a', '#b38b4e', '#6d4f2a', '#5d7a43'][i % 4]!, { p: [Math.cos(a) * q, -0.03 + (i % 5) * 0.013, Math.sin(a) * q + 0.02], r: [Math.PI / 2, (i % 3 - 1) * 0.3, -a + (i % 3 - 1) * 0.35] }); }
        // Det måtte jo skje.
        b.add(lump(sph(0.05, 12, 8), 0.02, 22), 'gloss', '#fbfbf2', { p: [0.15, -0.085, 0.08], s: [1, 0.35, 1.2], r: [0, 0, -0.7] });
        b.add(tube([[0.17, -0.09, 0.05], [0.215, -0.16, 0.045], [0.228, -0.23, 0.04]], 0.013, 10, 6), 'gloss', '#fbfbf2');
        for (const s of [-1, 1]) { b.add(warp(sph(0.13, 16, 12), (v) => { v.x *= 0.24; v.y *= 0.6; if (v.z > 0) v.y -= v.z * 0.1; }, true), 'matte', '#93a5b3', { p: [s * 0.135, 0.215, 0.07], r: [0.12, s * 0.12, 0], s: [1, 1, 1.5] }, { paint: (_x, _y, z, c) => { if (z > 0.19) c.set('#20232a'); } }); }
      });
      const gull = gullBody(); gull.position.y = -0.08; const o = wrap(gull); o.add(g); addGullEyes(o, -0.08); return o;
    }
    case 'krone': return bake('hat:krone', (b) => {
      b.at({ r: [0.05, 0, -0.1], p: [0, -0.03, 0.03] }, () => {
        b.add(lathe([[0.2, -0.06], [0.216, -0.06], [0.222, 0.045], [0.206, 0.045], [0.2, -0.06]], 36), 'metal', '#ffc52e');
        b.add(tor(0.214, 0.014, 36, 8), 'metal', '#ffdf6e', { p: [0, -0.05, 0], r: [Math.PI / 2, 0, 0] });
        // Sju sild som stikker opp med halen til værs.
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU, x = Math.sin(a) * 0.206, z = -Math.cos(a) * 0.206;
          b.at({ p: [x, 0.04, z], r: [0, -a, 0] }, () => {
            b.add(warp(sph(0.05, 14, 10), (v) => { v.y *= 1.75; v.z *= 0.45; v.x *= 1 - Math.max(0, v.y) * 6.5; }, true), 'metal', '#8fc0d8', { p: [0, 0.055, 0] }, { paint: (_x, y, _z, c) => { if (y < 0.03) c.set('#ffe9a8'); } });
            for (const s of [-1, 1]) b.add(warp(cone(0.03, 0.075, 8), (v) => { v.z *= 0.25; }, true), 'metal', '#5f9ab8', { p: [s * 0.021, 0.165, 0], r: [0, 0, Math.PI + s * -0.55] });
            b.add(sph(0.013, 10, 8), 'gloss', '#fff', { p: [0, 0.018, -0.02] }); b.add(sph(0.007, 8, 6), 'gloss', '#111', { p: [0.003, 0.018, -0.031] });
          });
        }
        for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * TAU; b.add(sph(0.018, 12, 8), 'gloss', ['#ef3a3a', '#2fae9a', '#7d5cff'][i % 3]!, { p: [Math.sin(a) * 0.218, -0.005, -Math.cos(a) * 0.218] }); }
      });
    });
  }
}

function wrap(o: THREE.Object3D) { const g = new Group(); g.add(o); return g; }
/** Store, tomme måkeøyne. Oppdateres av den som eier måken. */
export function addGullEyes(o: THREE.Object3D, y = 0): Eyes {
  const e = new Eyes([{ r: 0.05, p: [-0.062, 0.445 + y, -0.215], yaw: 0.5 }, { r: 0.05, p: [0.062, 0.445 + y, -0.215], yaw: -0.5 }]);
  o.add(e.group); o.userData.eyes = e; return e;
}

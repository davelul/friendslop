// Felles for båtene: lokket, slagvannet, hullene, fisken i kassa, lys og oppgraderingene langs ripa.
import * as THREE from 'three';
import type { UpgradeId } from '../../sim/content';
import type { BoatSnap } from '../../sim/types';
import { box, cap, clamp, cone, cyl, damp, extrude, grid, halo, lathe, lump, once, sph, sstep, tor, tube, warp, TAU, type V3 } from './kit';
import { inked } from './boattex';
import { Yard, decalMesh, forge, part, Decals, type BoatMats, type Look, type Signs } from './boatgeo';
import type { Hull } from './boathull';
import { addGullEyes } from './hats';

export const lidMat = () => once('lokk', () => { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }); return m; });
export function lid(h: Hull, off = 0.02): THREE.Mesh { const m = new THREE.Mesh(h.lid(off), lidMat()); m.renderOrder = 2; return m; }
/** Skrift som er tegnet på båtens felles ark. */
export type Texts = Record<string, [number, number, number, number]>;

/* ------------------------------------------------------------ slagvann */
const bilgeT = { value: 0 };
/** Skittent slagvann: krusninger og skum regnes per piksel, resten er en vanlig flate. aF = (meter til skroget, dybde over dørken). */
const bilgeMat = () => once('slagvann', () => {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, transparent: true, opacity: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = bilgeT;
    s.vertexShader = 'attribute vec2 aF; varying vec2 vF; varying vec3 vL, vTx, vTz;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aF; vL = position; vTx = normalMatrix * vec3(1.,0.,0.); vTz = normalMatrix * vec3(0.,0.,1.);');
    s.fragmentShader = `uniform float uT; varying vec2 vF; varying vec3 vL, vTx, vTz;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(bh(i), bh(i+vec2(1,0)), f.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), f.x), f.y); }
      float bw(vec2 p){ return bn(p*7. + vec2(uT*.9, -uT*.6)) * .6 + bn(p*15. - vec2(uT*1.3, uT*.8)) * .4; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vF.y < 0.) discard; vec2 q = vL.xz; float silt = bn(q*2.1 + vec2(uT*.07, 0.)) * .65 + bn(q*6. - uT*.05) * .35, wv = bw(q);
        vec3 wc = mix(vec3(.030,.105,.090), vec3(.115,.125,.060), smoothstep(.35,.75,silt)); wc *= 1. + smoothstep(.0,.35,vF.y) * -.25; wc += vec3(.030,.055,.045) * smoothstep(.55,.85,wv);
        float edge = min(vF.x, vF.y * 1.6 + .03), fw = .006 + .034 * bn(q*9. + uT*.35) * bn(q*2.3 - uT*.1), foam = 1. - smoothstep(fw, fw + .012, edge), dyp = smoothstep(.010, .055, vF.y);
        float ring = smoothstep(.012,.0,abs(edge - fw - .045 - .02*sin(uT*1.7 + q.x*4.))) * step(.45, bn(q*11. - uT*.3)); float sb = bn(q*3.1 + vec2(-uT*.12, uT*.09)) * .55 + bn(q*vec2(9.,13.) + uT*.06) * .3 + bn(q*41.) * .15, suds = smoothstep(.735,.765, sb) * smoothstep(.40,.62, bn(q*34. + 9.) * .6 + bn(q*71.) * .4 + (sb - .735) * 2.6);
        float fo = clamp(foam * .8 + ring * .5 + suds * .6, 0., 1.) * dyp; diffuseColor.rgb = mix(wc, vec3(.50,.53,.42), fo); diffuseColor.a = mix(mix(.50, .92, smoothstep(.0,.22,vF.y)), .90, fo) * smoothstep(.0, .035, vF.y);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { const float e = .025; float h0 = bw(vL.xz); normal = normalize(normal - (vTx * (bw(vL.xz + vec2(e,0.)) - h0) + vTz * (bw(vL.xz + vec2(0.,e)) - h0)) * .85 * (1. - fo)); }`);
  }; return m;
});
export class Bilge {
  readonly mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private aF: THREE.BufferAttribute; private fi: number[] = []; private ry: Float32Array; private sx = 0; private sz = 0; private vx = 0; private vz = 0; private lvl = 0; private can: THREE.Object3D; readonly group = new THREE.Group();
  private static R = 7; private q = new THREE.Quaternion(); private up = new THREE.Vector3(); private v = new THREE.Vector3(); private ph = 0; private amp = 0;
  constructor(private h: Hull, mats: BoatMats) {
    const M = 46, R = Bilge.R, n = 1 + M * R; for (let i = 0; i < M; i++) this.fi.push(i / (M - 1) * h.n); this.ry = new Float32Array(M).fill(h.def.deckY);
    const g = new THREE.BufferGeometry(), ix: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.aF = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (let i = 0; i < M; i++) { const j = (i + 1) % M; ix.push(0, 1 + i, 1 + j); for (let r = 1; r < R; r++) { const a = 1 + (r - 1) * M + i, b = 1 + (r - 1) * M + j, c = 1 + r * M + i, d = 1 + r * M + j; ix.push(a, c, b, b, c, d); } }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('aF', this.aF); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, bilgeMat()); this.mesh.renderOrder = 1; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.can = forge('boks', mats, (b) => { b.add(cyl(0.033, 0.033, 0.12, 14), 'metal', '#d8dfe2', { r: [0, 0, Math.PI / 2] }); b.add(cyl(0.0338, 0.0338, 0.085, 14), 'gloss', '#2a9d5a', { r: [0, 0, Math.PI / 2] }); }); this.group.add(this.mesh, this.can);
  }
  update(b: BoatSnap, dt: number, t: number) {
    const d = this.h.def, w = clamp(b.water, 0, 1); this.lvl = damp(this.lvl, w, 6, dt); const on = this.lvl > 0.006 && !b.capsized; this.group.visible = on; if (!on) return; bilgeT.value = t;
    // Verdens opp i båtrom gir helningen på en rolig vannflate. En løs fjær gjør at vannet kommer etter, skvulper forbi og tilbake.
    this.q.set(b.q[0], b.q[1], b.q[2], b.q[3]).invert(); this.up.set(0, 1, 0).applyQuaternion(this.q); const uy = Math.max(0.3, this.up.y), tx = clamp(-this.up.x / uy, -0.9, 0.9), tz = clamp(-this.up.z / uy, -0.5, 0.5), h = Math.min(dt, 0.05);
    this.vx += ((tx - this.sx) * 42 - this.vx * 1.7) * h; this.vz += ((tz - this.sz) * 26 - this.vz * 1.6) * h; this.sx = clamp(this.sx + this.vx * h, -1.1, 1.1); this.sz = clamp(this.sz + this.vz * h, -0.6, 0.6);
    this.amp = damp(this.amp, Math.min(0.09, (Math.abs(this.vx) * d.beam + Math.abs(this.vz) * d.length * 0.5) * 0.035), 3, dt); this.ph += h * 6.5;
    const y0 = d.deckY + 0.012 + (d.gunwaleY - d.deckY - 0.03) * Math.pow(this.lvl, 0.8), D = d.deckY, hi = d.gunwaleY - 0.012, M = this.fi.length, R = Bilge.R, k = 0.008, A = this.amp, kx = 7 / d.beam, kz = 6 / d.length, sA = Math.sin(this.ph) * A, cA = Math.cos(this.ph * 0.83) * A, P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, F = this.aF.array as Float32Array, sx = this.sx, sz = this.sz;
    const put3 = (n: number, x: number, z: number, edge: number) => {
      const a = x * 5 + t * 3.1, c = z * 3.7 - t * 2.3, y = y0 + sx * x + sz * z + k * Math.sin(a) * Math.sin(c) + sA * Math.cos(x * kx) + cA * Math.sin(z * kz + x), o = n * 3; P[o] = x; P[o + 1] = clamp(y, D - 0.03, hi); P[o + 2] = z; F[n * 2] = edge; F[n * 2 + 1] = y - D;
      const nx = -sx - k * 5 * Math.cos(a) * Math.sin(c) + sA * kx * Math.sin(x * kx) - cA * Math.cos(z * kz + x), nz = -sz - k * 3.7 * Math.sin(a) * Math.cos(c) - cA * kz * Math.cos(z * kz + x), l = 1 / Math.hypot(nx, 1, nz); N[o] = nx * l; N[o + 1] = l; N[o + 2] = nz * l; return P[o + 1]!;
    };
    put3(0, 0, 0, 1);
    for (let i = 0; i < M; i++) { const v = this.h.at(this.fi[i]!, Math.max(D, this.ry[i]!), 0.004, this.v), len = Math.hypot(v.x, v.z); for (let r = 0; r < R; r++) { const s = (r + 1) / R, y = put3(1 + r * M + i, v.x * s, v.z * s, len * (1 - s)); if (r === R - 1) this.ry[i] = y; } }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true; this.aF.needsUpdate = true;
    const cx = clamp(sx * -1.6 + Math.sin(t * 0.3) * 0.2, -0.45, 0.45) * d.beam * 0.5, cz = Math.sin(t * 0.21) * d.length * 0.1; this.can.position.set(cx, Math.max(D + 0.03, clamp(y0 + sx * cx + sz * cz, D, hi) + 0.012 + sA * Math.cos(cx * kx)), cz); this.can.rotation.set(0, t * 0.4, Math.sin(t * 2) * 0.12 + sx * 0.6);
  }
}

/* ------------------------------------------------------------ hull og gaffateip */
const straalMat = () => once('straalem', () => { const m = new THREE.MeshStandardMaterial({ color: '#8fc3bf', roughness: 0.12, transparent: true, opacity: 0.75, depthWrite: false });
  m.onBeforeCompile = (s) => { s.uniforms.uT = bilgeT; s.vertexShader = 'varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = uv;').replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\n'); s.fragmentShader = 'uniform float uT; varying vec2 vS;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float a = vS.y * 6.2832, k = sin(a * 3. + vS.x * 9. - uT * 21.) * .5 + sin(a * 5. - vS.x * 17. - uT * 33.) * .5, sk = smoothstep(.15, .75, k + vS.x * .9 - .15); diffuseColor.rgb = mix(vec3(.10,.27,.26), vec3(.72,.82,.78), sk); diffuseColor.a = mix(.55, .95, sk) * smoothstep(1., .82, vS.x); }`); }; m.customProgramCacheKey = () => 'straale'; return m; });
export class Damage {
  readonly group = new THREE.Group(); private s: { hole: THREE.Object3D; tape: THREE.Object3D; jet: THREE.Object3D; was: boolean; thr: number; y: number }[] = [];
  constructor(private h: Hull, mats: BoatMats, sites: [z: number, side: number, y: number][]) {
    sites.forEach(([z, side, y], k) => {
      const g = new THREE.Group(), v = h.at(h.idx(z, side), y, h.cfg.th * 0.5), a = h.at(h.idx(z + 0.1, side), y, 0).sub(h.at(h.idx(z - 0.1, side), y, 0)); g.position.copy(v); g.rotation.y = Math.atan2(-a.z, a.x) + (side > 0 ? Math.PI : 0); const o = h.cfg.th * 0.5 + 0.016; // lokal +z peker ut
      const H = forge('hull' + h.def.kind, mats, (b) => { for (const s of [-1, 1]) b.at({ p: [0, 0, s * o] }, () => { b.add(warp(cyl(0.085, 0.085, 0.004, 13), (q) => { const an = Math.atan2(q.z, q.x), r = 1 + 0.28 * Math.sin(an * 5 + s); q.x *= r; q.z *= r; }), 'matte', '#0b0908', { r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + s * 0.3; b.add(cone(0.017, 0.07 + (i * 7 % 5) * 0.012, 4), 'wood', i % 2 ? '#d8a468' : '#b98350', { p: [Math.cos(q) * 0.084, Math.sin(q) * 0.084, 0.012 * s], r: [s * 0.35, 0, q + Math.PI / 2 + (i % 3 - 1) * 0.5] }); } }); });
      const T = forge('teip' + h.def.kind, mats, (b) => { for (const s of [-1, 1]) b.at({ p: [0, 0, s * (o + 0.002)], r: [0, 0, s < 0 ? 0.7 : 0] }, () => { for (const [r, l, x, z] of [[0.62, 0.3, 0, 0], [-0.55, 0.28, 0.01, 0.0015], [0.05, 0.25, 0.03, 0.003]] as const) b.geo(box(l, 0.062, 0.004, 0.0015), { k: 'plast', c: '#a9b2b6', gloss: 0.42, jit: 0.1 }, { p: [x, 0, z * s], r: [0, 0, r] }); }); });
      const jet = new THREE.Mesh(once('straale', () => { const g2 = tube([[0, 0, 0], [0, 0.05, -0.13], [0, 0.03, -0.27], [0, -0.07, -0.4]], 0.032, 14, 8); return g2; }), straalMat()); jet.position.z = -o;
      g.add(H, T, jet); this.group.add(g); this.s.push({ hole: H, tape: T, jet, was: k % 3 === 0, thr: 1 - (k + 1) / (sites.length + 1), y });
    });
  }
  update(b: BoatSnap, t: number) {
    for (let i = 0; i < this.s.length; i++) { const s = this.s[i]!, open = b.hull < s.thr + 0.02; if (open) s.was = true; s.hole.visible = open; s.tape.visible = s.was && !open; const f = 0.7 + 0.3 * Math.sin(t * 17 + i * 2) * Math.sin(t * 7.3); s.jet.visible = open && !b.capsized; s.jet.scale.set(0.8 + f * 0.4, 0.6 + f * 0.5, 0.75 + f * 0.35); }
  }
}

/* ------------------------------------------------------------ maskintelegraf */
/** Pådraget ved hvert av de fem merkene på skiva: revers, nøytral, sakte, halv, full. Følger b.throttle, også mellom merkene. */
export const GIR = [-0.5, 0, 1 / 3, 2 / 3, 1] as const;
const STEG = Math.PI / 5;
/** Viserens plass, 0..4. */
export const girPos = (thr: number) => { if (thr <= GIR[0]) return 0; for (let i = 0; i < 4; i++) if (thr <= GIR[i + 1]!) return i + (thr - GIR[i]!) / (GIR[i + 1]! - GIR[i]!); return 4; };
/** Skiva, malt på båtens ark. */
export const skive = (s: Signs) => s.draw(0.2, 0.2, (g, W) => {
  const R = W / 2, C = ['#a93226', '#ddd2b4', '#739a70', '#c89c38', '#c4531f']; g.translate(R, R); g.beginPath(); g.arc(0, 0, R * 0.97, 0, TAU); g.fillStyle = '#cfc3a0'; g.fill(); g.lineWidth = R * 0.025; g.strokeStyle = '#2b2620'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${R * 0.34}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  for (let i = 0; i < 5; i++) { const a = (i - 2) * STEG - Math.PI / 2; g.beginPath(); g.arc(0, 0, R * 0.95, a - STEG / 2, a + STEG / 2); g.arc(0, 0, R * 0.36, a + STEG / 2, a - STEG / 2, true); g.closePath(); g.fillStyle = C[i]!; g.fill(); g.stroke(); g.save(); g.rotate(a + Math.PI / 2); g.fillStyle = i === 1 || i === 3 ? '#2b2620' : '#fbf3dc'; g.fillText('RNSHF'[i]!, 0, -R * 0.67); g.restore(); }
  g.fillStyle = '#2b2620'; g.font = `900 ${R * 0.17}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; g.fillText('FART I', 0, R * 0.5); g.fillText('SAKENE', 0, R * 0.69);
}, 1250);
/** Huset står i ro og er en del av skroget. Skiva vender mot lokal +z. */
export const telegrafhus = (y: Yard, R: number) => { y.geo(lathe([[0, -R * 0.3], [R * 0.96, -R * 0.3], [R * 1.08, -R * 0.2], [R * 1.08, R * 0.04], [R * 1.03, R * 0.1], [R * 0.985, R * 0.05], [0, R * 0.05]], 32), { k: 'metall', c: '#c99a45', wear: 0.3 }, { r: [Math.PI / 2, 0, 0] }); for (const a of [2.5, 3.78]) y.nail([Math.sin(a) * R * 0.9, Math.cos(a) * R * 0.9, R * 0.05], [0, 0, 1], R * 0.05, { k: 'metall', c: '#8f7a4a' }, 6, 0.6); };
/** Armen med rød kule som viser og styrer pådraget. */
export class Telegraf {
  readonly group = new THREE.Group(); private arm: THREE.Object3D; private a = 1;
  constructor(mats: BoatMats, R: number, p: V3, r: V3) {
    this.arm = forge('telegraf', mats, (y) => { const ms: Look = { k: 'metall', c: '#d8b25a', wear: 0.2 }; y.geo(lathe([[0, 0.05], [0.2, 0.05], [0.24, 0.1], [0.2, 0.2], [0.08, 0.24], [0, 0.24]], 20), ms, { r: [Math.PI / 2, 0, 0] }); y.board([0, 0.1, 0.15], [0, 1.22, 0.2], 0.1, 0.06, ms, { up: [0, 0, 1], ch: 0.018, seg: 2 }); y.geo(cone(0.1, 0.16, 12), ms, { p: [0, 0.98, 0.17], s: [1, 1, 0.4] }); y.geo(sph(0.17, 18, 14), { k: 'plast', c: '#c4301f', gloss: 0.75, wear: 0.3 }, { p: [0, 1.32, 0.24] }); });
    this.arm.scale.setScalar(R); this.group.add(this.arm); this.group.position.set(...p); this.group.rotation.set(...r);
  }
  update(thr: number, dt: number) { this.a = damp(this.a, girPos(thr), 14, dt); this.arm.rotation.z = (2 - this.a) * STEG; }
}

/* ------------------------------------------------------------ lys */
export class Lamp {
  readonly light: THREE.PointLight; private bulb: THREE.MeshStandardMaterial; private h: THREE.Sprite; 
  constructor(parent: THREE.Object3D, p: V3, col: string, private power: number, dist: number, r = 0.045, private flick = 0.12, hs = 1.2, bulbPos: V3 = p) {
    this.light = new THREE.PointLight(col, 0, dist, 1); this.light.position.set(...p); this.bulb = new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 0.22, emissive: col }); const m = new THREE.Mesh(once('glass' + r, () => lathe([[0, -1.35], [0.72, -1.35], [0.78, -1.1], [1.1, -0.4], [1.12, 0], [0.98, 0.5], [0.66, 1.0], [0.6, 1.45], [0, 1.45]].map(([a, b]) => [a! * r, b! * r] as [number, number]), 20)), this.bulb); m.position.set(...bulbPos); this.h = halo(col, hs); this.h.position.set(...bulbPos); parent.add(this.light, m, this.h);
  }
  update(night: number, t: number) { const on = sstep(0.18, 0.55, night), f = 1 - this.flick * (0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 7.7)); this.light.intensity = this.power * on * f; this.bulb.emissiveIntensity = 0.04 + on * 1.7 * f; this.h.material.opacity = on * 0.42 * f; }
}

/* ------------------------------------------------------------ oppgraderinger langs ripa */
type Prop = { o: THREE.Object3D; tick?: (dt: number, t: number, n: number, b: BoatSnap) => void };
const clampOn = (b: Yard) => { b.add(box(0.05, 0.09, 0.13, 0.012), 'metal', '#5c666d', { p: [0, -0.02, 0] }); };
const PROPS: Partial<Record<UpgradeId, (M: BoatMats, tx: Texts) => Prop>> = {
  magnetkrok: (M, tx) => { const o = forge('u:magnet', M, (b) => { b.add(tor(0.085, 0.032, 22, 10, Math.PI), 'gloss', '#e4392b', { p: [0, 0.16, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(cyl(0.032, 0.032, 0.05, 12), 'gloss', '#e4392b', { p: [0, 0.135, s * 0.085] }); b.add(cyl(0.033, 0.033, 0.045, 12), 'metal', '#e8eef0', { p: [0, 0.09, s * 0.085] }); b.add(box(0.012, 0.07, 0.04, 0.004), 'metal', '#a9b3b8', { p: [0.01, 0.055, s * 0.1], r: [0.5 * s, 0.3, 0.4] }); } b.add(box(0.05, 0.025, 0.24, 0.008), 'metal', '#a9b3b8', { p: [0, 0.055, 0] }); clampOn(b); }); return { o }; },
  energidrikk: (M, tx) => { const o = forge('u:energi', M, (b) => { for (const [x, z, r] of [[0, -0.06, 0], [0, 0.035, 0], [0.01, 0.1, 1.45]] as const) b.at({ p: [x, r ? 0.05 : 0.1, z], r: [r, 0, 0] }, () => { b.add(cyl(0.034, 0.034, 0.14, 14), 'gloss', '#1a1c22'); b.add(cyl(0.0345, 0.0345, 0.055, 14), 'gloss', '#b8ff2a'); b.add(cyl(0.027, 0.033, 0.012, 14), 'metal', '#dfe5e8', { p: [0, 0.075, 0] }); }); b.add(box(0.1, 0.02, 0.27, 0.006), 'wood', '#a9784a', { p: [0, 0.02, 0.01] }); }); return { o, tick: (_d, t) => { o.rotation.z = Math.sin(t * 43) * 0.03; o.position.x = Math.sin(t * 61) * 0.003; } }; },
  blyhyre: (M, tx) => ({ o: forge('u:bly', M, (b) => { b.add(tor(0.014, 0.005, 12, 6), 'metal', '#8b9298', { p: [0, 0.12, 0] }); b.add(lathe([[0, 0.11], [0.02, 0.1], [0.06, 0.0], [0.065, -0.05], [0, -0.055]], 16), 'metal', '#5a6068', { p: [0, 0.055, 0], s: 1.15 }); }) }),
  torskboks: (M, tx) => ({ o: forge('u:boks', M, (b) => { clampOn(b); b.at({ p: [0, 0.13, 0], r: [0, 0, -1.15] }, () => { b.add(lathe([[0.08, -0.1], [0.086, -0.1], [0.086, 0.1], [0.08, 0.1]], 20), 'gloss', '#e8c33a'); b.add(lathe([[0.084, -0.045], [0.0875, -0.045], [0.0875, 0.045], [0.084, 0.045]], 20), 'gloss', '#d8402c'); b.add(cyl(0.08, 0.08, 0.01, 20), 'metal', '#c9d2d6', { p: [0, -0.095, 0] }); for (const y of [-0.1, 0.1]) b.add(tor(0.086, 0.007, 22, 6), 'metal', '#dfe5e8', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); b.add(cyl(0.079, 0.079, 0.008, 20), 'metal', '#c9d2d6', { p: [-0.085, 0.135, 0], r: [0, 0, 1.0] }); }); b.add(cyl(0.018, 0.022, 0.09, 10), 'metal', '#5c666d', { p: [0, 0.05, 0] }); }) }),
  fagforening: (M, tx) => { const f = new THREE.Group(), pole = forge('u:fag', M, (b) => { b.add(cyl(0.011, 0.013, 0.62, 8), 'wood', '#b98350', { p: [0, 0.31, 0] }); b.add(sph(0.02, 10, 8), 'gloss', '#ffc52e', { p: [0, 0.63, 0] }); clampOn(b); }), s = new THREE.Group(); s.position.set(0, 0.49, 0.18); s.rotation.y = Math.PI / 2; s.add(forge('u:plakat', M, (b) => { b.geo(box(0.34, 0.24, 0.012, 0.004), { k: 'maling', c: '#c9281f', wear: 0.2 }); }), decalMesh(once('u:plakat2' + tx.lonn, () => { const d = new Decals(); for (const q of [0, 1]) d.flat(tx.lonn!, 0.32, 0.22, { p: [0, 0, q ? -0.0075 : 0.0075], r: [0, q * Math.PI, 0] }); return d.build(); }), M)); f.add(pole, s); return { o: f, tick: (_d, t) => { s.rotation.y = Math.PI / 2 + Math.sin(t * 3.3) * 0.16; s.position.x = Math.sin(t * 3.3) * 0.02; } }; },
  dobbelkrok: (M, tx) => ({ o: forge('u:krok', M, (b) => { clampOn(b); b.add(cyl(0.012, 0.012, 0.18, 10), 'metal', '#d7dee2', { p: [0, 0.18, 0] }); b.add(tor(0.02, 0.007, 12, 6), 'metal', '#d7dee2', { p: [0, 0.285, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { b.add(tor(0.055, 0.012, 18, 8, Math.PI * 1.05), 'metal', '#d7dee2', { p: [0, 0.095, s * 0.055], r: [Math.PI, Math.PI / 2, 0] }); b.add(cone(0.02, 0.05, 8), 'metal', '#ffffff', { p: [0, 0.115, s * 0.112], r: [s * 0.1, 0, 0] }); } }) }),
  flaks: (M, tx) => ({ o: forge('u:flaks', M, (b) => { b.add(lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.12], [0.02, 0.17], [0.018, 0.21], [0, 0.21]], 18), 'gloss', '#3fae5d', { p: [0, 0.01, 0] }); b.add(cyl(0.017, 0.019, 0.04, 10), 'matte', '#c99a62', { p: [0, 0.235, 0] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; b.add(sph(0.017, 10, 8), 'gloss', '#eaffd8', { p: [0.054, 0.075 + Math.sin(a) * 0.02, Math.cos(a) * 0.02], s: [0.3, 1, 1] }); } }) }),
  staltrad: (M, tx) => ({ o: forge('u:stal', M, (b) => { b.add(cyl(0.06, 0.06, 0.09, 18), 'metal', '#b9c2c7', { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] }, { paint: (_x, _y, z, c) => { if (Math.sin(z * 700) > 0) c.multiplyScalar(0.7); } }); for (const s of [-1, 1]) b.add(cyl(0.082, 0.082, 0.014, 20), 'wood', '#b06f3a', { p: [0, 0.085, s * 0.055], r: [Math.PI / 2, 0, 0] }); b.add(tube([[0.055, 0.1, 0.02], [0.11, 0.05, 0.03], [0.13, -0.08, 0.02], [0.1, -0.14, 0.05], [0.14, -0.2, 0.03]], 0.0045, 18, 5), 'metal', '#dfe5e8'); }) }),
  turbosveiv: (M, tx) => { const g = new THREE.Group(), base = forge('u:sveivb', M, (b) => { clampOn(b); b.add(cyl(0.06, 0.06, 0.07, 18), 'metal', '#8b46d8', { p: [0, 0.1, 0], r: [0, 0, Math.PI / 2] }); b.add(tube([[0, 0.15, -0.03], [0, 0.19, -0.1], [0, 0.15, -0.15]], 0.021, 12, 8), 'metal', '#dfe5e8'); for (let i = 0; i < 3; i++) b.add(cone(0.022, 0.07, 8), 'gloss', ['#ff7a1c', '#ffc52e', '#e4392b'][i]!, { p: [0, 0.13 + i * 0.012, -0.175 - i * 0.012], r: [-1.6, 0, 0], s: 1 - i * 0.2 }); }), arm = forge('u:sveiva', M, (b) => { b.add(box(0.014, 0.17, 0.02, 0.005), 'metal', '#dfe5e8', { p: [0.045, 0.06, 0] }); b.add(cap(0.017, 0.05, 10), 'gloss', '#ffc52e', { p: [0.08, 0.14, 0], r: [0, 0, Math.PI / 2] }); }); arm.position.y = 0.1; g.add(base, arm); return { o: g, tick: (dt) => { arm.rotation.x -= dt * 22; } }; },
  kjedelyn: (M, tx) => { const g = new THREE.Group(), base = forge('u:lyn', M, (b) => { b.add(box(0.13, 0.12, 0.2, 0.014), 'gloss', '#22252c', { p: [0, 0.07, 0] }); b.add(box(0.134, 0.035, 0.204, 0.01), 'gloss', '#ffc52e', { p: [0, 0.055, 0] }); for (const s of [-1, 1]) { b.add(cyl(0.015, 0.018, 0.035, 10), 'metal', '#c9d2d6', { p: [0, 0.145, s * 0.06] }); b.add(tube([[0, 0.16, s * 0.06], [0.03, 0.24, s * 0.09], [0, 0.29, s * 0.05]], 0.009, 14, 6), 'gloss', s > 0 ? '#e4392b' : '#2a2d35'); b.add(cone(0.017, 0.05, 6), 'metal', '#d7dee2', { p: [0, 0.3, s * 0.04], r: [-s * 1.2, 0, 0] }); } }), geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(new Float32Array(9 * 3), 3); geo.setAttribute('position', pa); const l = new THREE.Line(geo, once('gnistlinje', () => new THREE.LineBasicMaterial({ color: '#c8f4ff' }))), h = halo('#7fdcff', 0.45); h.position.y = 0.3; h.renderOrder = 5; l.frustumCulled = false; g.add(base, l, h); return { o: g, tick: (_d, t, n) => { const on = Math.sin(t * 5.1) + Math.sin(t * 8.3) > 0.9 - n * 0.3; l.visible = on; h.material.opacity = on ? 0.5 + Math.random() * 0.5 : 0; if (on) { for (let i = 0; i < 9; i++) pa.setXYZ(i, (Math.random() - 0.5) * 0.04, 0.3 + (Math.random() - 0.5) * 0.06 + Math.sin(i / 8 * Math.PI) * 0.05, -0.04 + i / 8 * 0.08); pa.needsUpdate = true; } } }; },
  gullagn: (M, tx) => { const g = new THREE.Group(), base = forge('u:agn', M, (b) => { b.add(lathe([[0, 0], [0.075, 0], [0.085, 0.03], [0.085, 0.15], [0.075, 0.17], [0.065, 0.165], [0.065, 0.13], [0, 0.13]], 20), 'gloss', '#ffc52e', { p: [0, 0.01, 0] }); for (const y of [0.05, 0.12]) b.add(tor(0.086, 0.006, 22, 6), 'matte', '#22252c', { p: [0, y + 0.01, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52; b.add(cone(0.017, 0.03, 3), 'matte', '#22252c', { p: [0.087, 0.095 + Math.sin(a) * 0.02, Math.cos(a) * 0.02], r: [a - Math.PI / 2, 0, 0], s: [0.25, 1, 1] }); } b.add(lump(sph(0.066, 14, 8), 0.012, 25), 'glow', '#8dff3a', { p: [0, 0.155, 0], s: [1, 0.35, 1] }); for (let i = 0; i < 3; i++) b.add(tube([[Math.cos(i * 2.1) * 0.03, 0.15, Math.sin(i * 2.1) * 0.03], [Math.cos(i * 2.1) * 0.06, 0.21, Math.sin(i * 2.1) * 0.06], [Math.cos(i * 2.1 + 0.5) * 0.1, 0.19, Math.sin(i * 2.1 + 0.5) * 0.1]], 0.009, 10, 6), 'glow', '#c6ff6a'); }), h = halo('#8dff3a', 0.6); h.position.y = 0.18; g.add(base, h); return { o: g, tick: (_d, t) => { h.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.6); } }; },
  maneskinn: (M, tx) => { const g = new THREE.Group(), pole = forge('u:manest', M, (b) => { clampOn(b); b.add(tube([[0, 0, 0], [0, 0.42, 0], [0.03, 0.52, 0.02], [0.12, 0.53, 0.05]], 0.01, 20, 6), 'metal', '#5c666d'); }), m = new THREE.Mesh(once('mane', () => { const p: [number, number][] = []; for (let i = 0; i <= 14; i++) { const a = 1.0 + i / 14 * 4.28; p.push([Math.cos(a) * 0.1, Math.sin(a) * 0.1]); } for (let i = 0; i <= 12; i++) { const a = 5.1 - i / 12 * 3.92; p.push([0.04 + Math.cos(a) * 0.077, Math.sin(a) * 0.077]); } return extrude(p, 0.03, 0.008); }), once('manem', () => new THREE.MeshBasicMaterial({ color: '#ffeeb0' }))), h = halo('#ffe9a0', 0.65), piv = new THREE.Group(); m.position.y = -0.13; h.position.y = -0.13; piv.position.set(0.12, 0.53, 0.05); piv.add(m, h); h.material.opacity = 0.35; g.add(pole, piv); return { o: g, tick: (_d, t) => { piv.rotation.z = Math.sin(t * 1.9) * 0.25; m.rotation.y = Math.sin(t * 0.9) * 0.9; } }; },
};
/** Ting på ripa: ett fast sted per oppgradering, så man kjenner igjen båten sin. */
export class Upgrades {
  readonly group = new THREE.Group(); private live = new Map<UpgradeId, Prop>(); private slot = new Map<UpgradeId, [number, number]>(); private ring: THREE.Object3D[] = []; private duckG = new THREE.Group(); private pump: { g: THREE.Object3D; jet: THREE.Object3D } | null = null; private bob = 0;
  constructor(private h: Hull, private mats: BoatMats, private tx: Texts, zs: { s: number[]; p: number[] }, private pumpAt: { z: number; side: number }, private ringY: number, private ringR: number, private scale = 1) {
    const ids = Object.keys(PROPS) as UpgradeId[]; ids.forEach((id, i) => { const side = i % 2 ? -1 : 1, l = side > 0 ? zs.s : zs.p; this.slot.set(id, [side, l[Math.floor(i / 2) % l.length]!]); });
  }
  update(up: Partial<Record<UpgradeId, number>>, b: BoatSnap, dt: number, t: number) {
    for (const [id, [side, z]] of this.slot) {
      const n = up[id] ?? 0; let p = this.live.get(id); if (!p) { if (!n) continue; p = PROPS[id]!(this.mats, this.tx); const w = new THREE.Group(), v = this.h.at(this.h.idx(z, side), this.h.top(z), this.h.cfg.th * 0.5); w.position.set(v.x, this.h.top(z) + 0.028, v.z); w.rotation.y = side > 0 ? 0 : Math.PI; w.scale.setScalar(this.scale); w.add(p.o); this.group.add(w); this.live.set(id, p); }
      p.o.visible = n > 0; if (n > 0) p.tick?.(dt, t, n, b);
    }
    const f = up.flytekork ?? 0; if (f > 0 && !this.ring.length) this.makeRing(); for (let i = 0; i < this.ring.length; i++) this.ring[i]!.visible = f > i; this.duckG.visible = f > 0;
    if (f > 0) { this.bob = damp(this.bob, b.throttle * (b.engine ? 1 : 0), 3, dt); this.duckG.rotation.set(-this.bob * 0.12 + Math.sin(t * 2.2) * 0.035, Math.sin(t * 0.8) * 0.05 + b.rudder * 0.2, Math.sin(t * 1.7) * 0.05); (this.duckG.userData.eyes as { update(dt: number, t: number): void }).update(dt, t); }
    const pu = up.lensepumpe ?? 0; if (pu > 0 && !this.pump) this.makePump(); if (this.pump) { this.pump.g.visible = pu > 0; const run = pu > 0 && b.water > 0.012; this.pump.jet.visible = run; if (run) { const q = 0.8 + 0.25 * Math.sin(t * 24); this.pump.jet.scale.set(q * (0.7 + pu * 0.3), 1, q * (0.7 + pu * 0.3)); } this.pump.g.position.y = run ? Math.sin(t * 40) * 0.004 : 0; }
  }
  private makeRing() {
    const h = this.h, R = this.ringR, mk = (off: number, y: number, r: number, c1: string, c2: string, n: number) => {
      const b = new Yard(9), rows: V3[][] = [], v = new THREE.Vector3(), rs = 14; const pts: V3[] = []; for (let i = 0; i <= h.n; i++) { h.at(i, h.def.gunwaleY, h.cfg.th + off, v); const p = h.out[i]!; pts.push([v.x, p.nx, v.z]); } const L = h.def.length / 2 + h.cfg.th + off; const w0 = pts[0]!; const loop: { x: number; z: number; nx: number; nz: number }[] = h.out.map((p, i) => ({ x: pts[i]![0], z: pts[i]![2], nx: i === 0 || i === h.n ? Math.sign(p.x) * 0.707 : p.nx, nz: i === 0 || i === h.n ? 0.707 : p.nz })); for (const x of [-0.5, 0, 0.5]) loop.push({ x: w0[0] * x, z: L, nx: 0, nz: 1 }); loop.push(loop[0]!);
      for (let j = 0; j <= rs; j++) { const a = j / rs * TAU, row: V3[] = []; for (const p of loop) row.push([p.x + p.nx * Math.cos(a) * r, y + Math.sin(a) * r, p.z + p.nz * Math.cos(a) * r]); rows.push(row); }
      const c = new THREE.Color(c2); b.add(grid(rows, true), 'gloss', c1, {}, { paint: (x, _y, z, q) => { if (Math.sin(Math.atan2(x / h.def.beam, z / h.def.length) * n) > 0.35) q.copy(c); } }); const o = part(b.build(), this.mats); this.group.add(o); this.ring.push(o);
    };
    mk(R * 0.9, this.ringY, R, '#ffd21f', '#ffbf00', 14); mk(R * 0.8, this.ringY + R * 1.35, R * 0.72, '#fffaf0', '#ef3a3a', 16);
    // Andehodet foran baugen. Overgikk alle forventninger.
    const k = R / 0.2, d = forge('andehode', this.mats, (b) => {
      b.add(warp(cyl(0.2, 0.3, 0.5, 22, true), (v) => { v.z -= (v.y + 0.25) * 0.15; }, true), 'gloss', '#ffd21f', { p: [0, 0.1, 0] }); b.add(sph(0.36, 30, 22), 'gloss', '#ffd21f', { p: [0, 0.52, -0.1] });
      b.add(warp(sph(0.2, 22, 14), (v) => { v.y *= 0.27; v.z *= 1.2; v.y += v.z * v.z * 0.8; }, true), 'gloss', '#ff7a1c', { p: [0, 0.47, -0.49], r: [-0.12, 0, 0] }); b.add(warp(sph(0.165, 22, 12), (v) => { v.y *= 0.2; }, true), 'gloss', '#e8600c', { p: [0, 0.4, -0.45], r: [0.24, 0, 0] });
      b.add(tube([[0, 0.86, -0.1], [0.03, 0.97, -0.06], [0, 1.0, 0.04]], 0.028, 10, 8), 'gloss', '#ffd21f'); for (const s of [-1, 1]) b.add(sph(0.07, 12, 8), 'gloss', '#ffa04a', { p: [s * 0.27, 0.42, -0.31], s: [0.5, 0.8, 0.8], r: [0, s * -0.8, 0] }); b.add(cyl(0.03, 0.03, 0.05, 10), 'gloss', '#fffaf0', { p: [0, 0.3, 0.28], r: [1.3, 0, 0] });
    }); const e = addGullEyes(d); e.group.scale.setScalar(2.35); e.group.position.set(0, -0.41, 0.11); this.duckG.userData.eyes = e; this.duckG.add(d); this.duckG.position.set(0, this.ringY + R * 0.15, -this.h.Lb - this.h.cfg.th - R * 0.85); this.duckG.scale.setScalar(k * 0.74); this.group.add(this.duckG); 
  }
  private makePump() {
    const { z, side } = this.pumpAt, h = this.h, v = h.at(h.idx(z, side), h.top(z), h.cfg.th), D = h.def.deckY, T = h.top(z), x = v.x - side * 0.17, g = new THREE.Group(), o = h.at(h.idx(z, side), T, h.cfg.th + 0.1).x;
    g.add(forge(`u:pumpe:${h.def.kind}`, this.mats, (b) => { b.add(cyl(0.075, 0.085, 0.13, 18), 'gloss', '#ef5a3c', { p: [x, D + 0.07, z] }); b.add(cyl(0.05, 0.075, 0.05, 16), 'gloss', '#22252c', { p: [x, D + 0.155, z] }); b.add(box(0.05, 0.03, 0.1, 0.008), 'gloss', '#22252c', { p: [x, D + 0.19, z] }); b.add(tube([[x + side * 0.05, D + 0.08, z], [x + side * 0.1, D + 0.16, z + 0.05], [v.x - side * 0.075, T - 0.08, z + 0.03], [v.x - side * 0.03, T + 0.09, z], [o, T + 0.06, z], [o + side * 0.03, T - 0.04, z]], 0.027, 40, 10), 'gloss', '#3fb1d8', {}, { paint: (px, py, _z, c) => { if (Math.sin((px * side - py) * 190) > 0.2) c.multiplyScalar(0.72); } }); }));
    const jet = new THREE.Mesh(tube([[0, 0, 0], [side * 0.09, -0.02, 0], [side * 0.2, -0.16, 0], [side * 0.26, -0.45, 0], [side * 0.28, -1.0, 0]], 0.028, 18, 8), straalMat()); jet.position.set(o + side * 0.03, T - 0.05, z); g.add(jet); this.group.add(g); this.pump = { g, jet };
  }
}


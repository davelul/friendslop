// Testside for modellene. Eksempler:
//   dev-models.html?show=spiller&hat=sydvest&tool=stang     dev-models.html?show=fisk      &live=1 for snurrebrett
//   show=fisk&modus=dekk|klubb|is|heng|baer|flat|sloy (&dead, &sl=0.9)      show=beist&id=arm|lokk|hval|orm|tlf|inkasso (&miljo for ekte hav, &frames=6 for film)
// Hver rute i bildet er en egen celle med egen scene. dt og t0 styrer hvilke øyeblikk som vises.
import * as THREE from 'three';
import { models } from './index';
import { beasts, makeArm } from './beist';
import { BOATS } from '../../sim/boats';
import { FISH_IDS, FISH, HAT_IDS, UPGRADE_IDS, type FishId, type HatId, type Mutation, type UpgradeId } from '../../sim/content';
import { cutLine, type GutView } from '../../sim/sloy';
import type { BoatSnap, LineState, Tool } from '../../sim/types';
import type { PlayerPose } from '../api';

const q = new URLSearchParams(location.search);
const S = (k: string, d: string) => q.get(k) ?? d, N = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d;
const night = N('night', 0);
interface Cell { scene: THREE.Scene; cam: THREE.PerspectiveCamera; step(dt: number, t: number): void; at: number; spin?: THREE.Object3D; hud?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera } }

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = false;
document.body.appendChild(r.domElement);

function stage(cam: [number, number, number], look: [number, number, number], fov = 40, floor: 'gulv' | 'hav' | 'ingen' = 'gulv', size = 6): { scene: THREE.Scene; cam: THREE.PerspectiveCamera } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night > 0.5 ? '#0d1626' : '#a9cfe0');
  const h = new THREE.HemisphereLight('#cfe6ff', '#5d6a63', night > 0.5 ? 0.28 : 1.5), d = new THREE.DirectionalLight(night > 0.5 ? '#8fb0ff' : '#ffe9c8', night > 0.5 ? 0.35 : 3.1);
  d.position.set(-4, 7, -3.5).multiplyScalar(size / 4); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02;
  Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: size * 6 }); scene.add(h, d, d.target);
  if (floor === 'gulv') { const f = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#6f8f8f', roughness: 1 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f); }
  if (floor === 'hav') { const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#17616b', roughness: 0.25, transparent: true, opacity: 0.9 })); f.rotation.x = -Math.PI / 2; f.renderOrder = 3; f.receiveShadow = true; scene.add(f); }
  const c = new THREE.PerspectiveCamera(fov, 1, 0.05, 600); c.position.set(...cam); c.lookAt(...look);
  if (q.has('cam')) c.position.set(...(S('cam', '').split(',').map(Number) as [number, number, number])), c.lookAt(...((q.has('look') ? S('look', '').split(',').map(Number) : look) as [number, number, number]));
  if (q.has('fov')) { c.fov = N('fov', 40); }
  return { scene, cam: c };
}
const pose = (o: Partial<PlayerPose> = {}): PlayerPose => ({ id: 0, mode: 'dekk', p: [0, 0, 0], yaw: 0, pitch: N('pitch', 0), tool: S('tool', 'stang') as Tool, carry: N('carry', 0), helm: q.has('helm'), swing: 0, down: 0, hp: 100, air: 1, speed: N('speed', 0), ...o });
const boatSnap = (o: Partial<BoatSnap> = {}): BoatSnap => ({ p: [0, 0, 0], q: [0, 0, 0, 1], water: N('water', 0), hull: N('hull', 1), engine: q.has('engine'), throttle: N('throttle', 0.6), rudder: N('rudder', 0), capsized: q.has('capsized'), right: 0, heel: 0, hold: N('hold', 3), ...o });
const cells: Cell[] = []; let cols = N('cols', 0);
const show = S('show', 'spiller'), frames = N('frames', 1), t0 = N('t0', 1), dts = N('dt', 0.12), yaw = N('yaw', 0) * Math.PI / 180;

const player = (o: { hat?: HatId; color?: number; at?: number; draug?: number; pose?: (t: number) => Partial<PlayerPose>; cam?: [number, number, number]; look?: [number, number, number]; fov?: number; yaw?: number }) => {
  const st = stage(o.cam ?? [0.9, 1.35, -2.7], o.look ?? [0, 0.82, 0], o.fov ?? 40, q.has('sea') ? 'hav' : 'gulv', 3);
  const m = o.draug === undefined ? models.makePlayer() : models.makeDraug();
  m.setLook(o.color ?? N('color', 0), o.hat ?? (S('hat', 'ingen') as HatId), S('name', ['Pål', 'Bjørn-Erik', 'Kjersti', 'Onkel Roy'][o.color ?? N('color', 0)] ?? 'Pål'));
  if (o.draug !== undefined) (m as ReturnType<typeof models.makeDraug>).setReveal(o.draug);
  m.group.rotation.y = o.yaw ?? yaw; m.group.position.y = N('y', 0); st.scene.add(m.group);
  cells.push({ ...st, at: o.at ?? t0, spin: m.group, step: (dt, t) => m.update(pose(o.pose?.(t)), dt, t) });
};
const dyn = (t: number): Partial<PlayerPose> => ({ swing: q.has('swing') && t > 1 ? 1 : 0, down: q.has('down') && t > 1 ? 3 : 0, mode: q.has('uti') ? 'uti' : 'dekk', dead: q.has('dead') });

if (show === 'spiller') for (let i = 0; i < frames; i++) player({ at: t0 + i * dts, pose: dyn });
else if (show === 'gjeng') for (let i = 0; i < 4; i++) player({ color: i, hat: (['ingen', 'sydvest', 'bøtte', 'trakt'] as HatId[])[i]!, pose: dyn, yaw });
else if (show === 'hatter') { cols ||= 4; for (const h of HAT_IDS) player({ hat: h, cam: [0.6, 1.6, -1.7], look: [0, 1.3, 0], yaw }); }
else if (show === 'posiar' || show === 'poser') {
  cols ||= 4;
  const P: Partial<PlayerPose>[] = [{ tool: 'stang' }, { tool: 'oese' }, { tool: 'klubbe' }, { carry: 4 }, { helm: true }, { mode: 'uti' }, { down: 2 }, { dead: true }];
  P.forEach((p, i) => player({ color: i % 4, pose: () => p, cam: [1.3, 1.5, -2.8], look: [0, 0.8, 0] }));
} else if (show === 'draug') { cols ||= 4; for (const v of q.has('r') ? [N('r', 0)] : [0, 0.35, 0.7, 1]) player({ draug: v, at: t0, pose: dyn, cam: [0.7, 1.4, -3.6], look: [0, 1, 0], hat: S('hat', 'sydvest') as HatId }); }
else if (show === 'fisk') {
  const ids = q.has('id') ? S('id', '').split(',') as FishId[] : FISH_IDS, mo = S('modus', ''), muts = S('mut', '').split(',').map((x) => (x || null) as Mutation | null); cols ||= frames > 1 && ids.length * muts.length > 1 ? frames : ids.length > 6 ? 4 : 0;
  for (const id of ids) for (const mu of muts) for (let i = 0; i < frames; i++) {
    const F = FISH[id], L = F.shape.len, D = N('d', 1), st = stage([-L * 1.3 * D, L * (mo ? 0.95 : 0.55) * D, -L * 1.25 * D], [0, mo === 'heng' ? L * 0.55 : L * (F.shape.h * 0.5), 0], 36, 'gulv', Math.max(1.2, L * 1.4)), f = models.makeFish(id, mu);
    f.group.position.y = mo === 'heng' ? L * 1.1 : mo === 'is' ? 0 : mo === 'baer' ? L * 0.6 : mo ? 0.8 * Math.min(0.32, Math.max(0.09, 0.07 + Math.cbrt((F.kg[0] + F.kg[1]) / 2) * 0.045)) : L * F.shape.h * 0.5; f.group.rotation.y = yaw; st.scene.add(f.group);
    if (mo === 'is') { (st.scene.children.find((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: '#e8f4fa', roughness: 0.5 }); }
    cells.push({ ...st, at: t0 + i * dts, spin: f.group, step: (dt, t) => { const k = t < 1 ? 0 : t < 1.7 ? 1 : t < 2.4 ? 2 : 3; f.update({ alive: !q.has('dead') && !(mo === 'klubb' && k > 2) && mo !== 'flat' && mo !== 'sloy', stun: q.has('stun') || (mo === 'klubb' && (k === 1 || k === 2)), carried: q.has('carried') || mo === 'baer', t, ...(mo === 'dekk' || mo === 'flat' || mo === 'sloy' ? { hits: 0 } : mo === 'klubb' ? { hits: k } : {}), ice: mo === 'is' || q.has('is'), hang: mo === 'heng', flat: mo === 'flat' || q.has('flat'), ...(mo === 'sloy' || q.has('sl') ? { gutted: N('sl', 0.95) } : {}) }, dt); } });
  }
} else if (show === 'mutasjoner') {
  cols ||= 4; for (const id of (S('id', 'torsk,uer').split(',') as FishId[])) for (const mu of ['gyllen', 'gigantisk', 'eksplosiv', 'spokelse'] as Mutation[]) {
    const L = FISH[id].shape.len, st = stage([-L * 1.6, L * 0.6, -L * 1.25], [0, L * 0.12, 0], 40, 'gulv', Math.max(1.2, L * 1.4)), f = models.makeFish(id, mu); f.group.position.y = L * 0.15; st.scene.add(f.group);
    cells.push({ ...st, at: t0, spin: f.group, step: (dt, t) => f.update({ alive: true, stun: q.has('stun'), carried: false, t }, dt) });
  }
} else if (show === 'ting') {
  cols ||= 4;
  for (let i = 0; i < 3; i++) { const st = stage([-1, 0.9, -1.4], [0, 0.25, 0], 40, 'gulv', 2), m = models.makeLoot('vrakgods'); st.scene.add(m.group); cells.push({ ...st, at: t0, spin: m.group, step: (_d, t) => m.update({ t }) }); }
  for (let i = 0; i < 2; i++) { const st = stage([-1, 0.9, -1.4], [0, 0.3, 0], 40, 'gulv', 2), m = models.makeLoot('mine'); m.group.position.y = 0.4; st.scene.add(m.group); cells.push({ ...st, at: t0 + i * 0.3, spin: m.group, step: (_d, t) => m.update({ t, fuse: 3 }) }); }
  { const st = stage([-0.4, 0.3, -0.5], [0, 0, 0], 30, 'hav', 1), m = models.makeBobber(); st.scene.add(m); cells.push({ ...st, at: t0, spin: m, step: () => {} }); }
  for (let i = 0; i < 2; i++) { const st = stage([-0.9, 0.5, -1.3], [0, 0, 0], 40, 'ingen', 2), m = models.makeGull(); st.scene.add(m.group); cells.push({ ...st, at: t0 + i * 0.2, spin: m.group, step: (dt, t) => m.update(dt, t, 5) }); }
} else if (show === 'kasse') {
  const D = N('d', 2.6); for (let i = 0; i < frames; i++) { const st = stage([-D * 0.62, D * 0.32 + 0.5, -D * 0.78], [0, 0.75, 0], 50, 'hav', 3), m = models.makeCrate(); st.scene.add(m.group); cells.push({ ...st, at: t0 + i * dts, spin: m.group, step: (dt, t) => m.update(dt, t) }); }
} else if (show === 'tyv') {
  cols ||= 4; for (const [th, po] of [[true, 'sitt'], [true, 'sitt'], [false, 'sitt'], [true, 'fly']] as const) for (let i = 0; i < 2; i++) { const st = stage([-0.55 + i * 1.5, 0.55, -1.0 + i * 0.6], [0, po === 'sitt' ? 0.28 : 0, 0], 40, po === 'sitt' ? 'gulv' : 'ingen', 1.2), m = models.makeGull(); m.setThief(th); st.scene.add(m.group); cells.push({ ...st, at: t0 + cells.length * 0.37, spin: m.group, step: (dt, t) => m.update(dt, t, po === 'fly' ? 5 : 0, po) }); }
} else if (show === 'jolle' || show === 'sjark') {
  for (let i = 0; i < frames; i++) {
    const L = BOATS[show].length, st = stage([-L * 0.75, L * 0.5, -L * 0.75], [0, L * 0.06, 0], 40, q.has('nosea') ? 'ingen' : 'hav', L * 0.9), b = models.makeBoat(show);
    const up: Partial<Record<UpgradeId, number>> = {}; if (q.has('up')) for (const u of S('up', '').split(',')) { if (u === 'alle') for (const x of UPGRADE_IDS) up[x] = 1; else { const [k, n] = u.split(':'); up[k as UpgradeId] = Number(n ?? 1); } }
    b.group.rotation.set(N('px', 0), yaw, N('pz', 0)); st.scene.add(b.group);
    if (q.has('boxes')) for (const x of BOATS[show].boxes) { const s = x.max.map((v, k) => v - x.min[k]!) as [number, number, number]; const m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...s)), new THREE.LineBasicMaterial({ color: '#ff00ff', depthTest: false })); m.renderOrder = 20; m.position.set((x.min[0] + x.max[0]) / 2, (x.min[1] + x.max[1]) / 2, (x.min[2] + x.max[2]) / 2); b.group.add(m); }
    if (q.has('crew')) BOATS[show].spawns.forEach((p, k) => { const m = models.makePlayer(); m.setLook(k, HAT_IDS[k + 1]!, ['Pål', 'Bjørn-Erik', 'Kjersti', 'Onkel Roy'][k]!); m.group.position.set(...p); m.group.rotation.y = k * 1.3; b.group.add(m.group); const ps = pose({ tool: (['stang', 'oese', 'klubbe', 'stang'] as Tool[])[k]! }); cells.push({ ...st, at: -1, step: (dt, t) => m.update(ps, dt, t) }); });
    cells.push({ ...st, at: t0 + i * dts, spin: b.group, step: (dt, t) => b.update(boatSnap(q.has('sjo') ? { q: new THREE.Quaternion().setFromEuler(b.group.rotation).toArray() as [number, number, number, number] } : {}), dt, t, night, up) });
  }
} else if (show === 'havn') {
  const st = stage([-14, 5, 10], [10, 3, -2], 50, 'hav', 34), h = models.makeHarbor(N('region', 0)); st.scene.add(h.group);
  if (!q.has('noboat')) { const b = models.makeBoat(S('boat', 'jolle') as 'jolle' | 'sjark'); st.scene.add(b.group); cells.push({ ...st, at: -1, step: (dt, t) => b.update(boatSnap(), dt, t, night, {}) }); }
  cells.push({ ...st, at: t0, spin: h.group, step: (dt, t) => h.update(dt, t, night) });
} else if (show === 'merke') {
  for (const k of ['fisk', 'vrak'] as const) { const D = N('d', 24), st = stage([0, 2.2, D], [0, D * 0.08, 0], 55, 'hav', 12), m = models.makeSpotMarker(k); st.scene.add(m.group); cells.push({ ...st, at: t0, spin: m.group, step: (dt, t) => m.update(dt, t) }); }
} else if (show === 'hender') {
  const kx = q.has('dra') ? 1 : N('x', 0.5), kutt: GutView = { item: 3, fish: S('id', 'torsk') as FishId, kg: 5, stage: q.has('dra') ? 'dra' : 'kutt', x: kx, y: cutLine(3, kx), press: 0.8, q: 1, slip: 0, shove: N('shove', 0), pull: N('dra', 0), seed: 3, trail: Array.from({ length: Math.floor(kx * 40) + 1 }, (_, i) => cutLine(3, i / 40)) };
  const modes: Partial<Parameters<ReturnType<typeof models.makeHands>['update']>[0]>[] = q.has('kamp') ? [0.35, 0.7, 0.97].flatMap((tension) => [0.6, 8, 40, 160].map((kg) => ({ tool: 'stang' as Tool, tension, kg, reeling: true }))) : q.has('one') ? Array.from({ length: frames }, () => ({})) :
    [{ tool: 'stang' }, { tool: 'stang', charge: 1 }, { tool: 'stang', tension: 0.9, reeling: true }, { tool: 'oese' }, { tool: 'klubbe' }, { carry: true }, { helm: true }, { tool: 'klubbe', swing: 1 }, { tool: 'oese', swing: 1 }, { line: 'kamp', tension: 0.7, side: -0.7, surge: 1 }, { line: 'inn', tension: 0.4, lift: 0.6, kg: 12 }, { gut: kutt }];
  if (!q.has('one')) cols ||= 3; // &line=kamp&side=-1&surge=1&reelV=1&lift=0.5&throttle=1, &sloy&id=torsk&x=0.5, &sloy&dra=0.8
  const mer = { ...(q.has('line') ? { line: S('line', 'kamp') as LineState } : {}), ...Object.fromEntries(['side', 'surge', 'reelV', 'lift', 'throttle'].filter((k) => q.has(k)).map((k) => [k, N(k, 0)])), ...(q.has('sloy') ? { gut: kutt } : {}) };
  modes.forEach((o, i) => {
    const st = stage([0, 1.35, 0], [0, 1.1, -5], 70, 'hav', 5), h = models.makeHands(); h.setLook(N('color', 0));
    const at = t0 + i * (q.has('one') ? dts : 0) + (o.swing && !q.has('one') ? 0.13 : 0);
    cells.push({ ...st, hud: h, at, step: (dt, t) => h.update({ tool: S('tool', 'stang') as Tool, carry: q.has('carry'), charge: N('charge', 0), tension: N('tension', 0), reeling: q.has('reeling'), helm: q.has('helm'), boat: S('boat', 'jolle') as 'jolle' | 'sjark', ...(q.has('kg') ? { kg: N('kg', 1) } : {}), speed: N('speed', 0), night, hidden: false, ...mer, ...o, swing: (o.swing ?? (q.has('swing') ? 1 : 0)) && t >= 1 ? 1 : 0 }, dt, t) });
  });
}

else if (show === 'beist') {
  if (q.has('miljo')) await sjobilde(); else {
    const id = S('id', 'arm'), D = N('d', { arm: 5, lokk: 26, hval: 20, orm: 18, tlf: 6, inkasso: 3.4 }[id] ?? 8);
    for (let i = 0; i < frames; i++) { const st = stage([-D * 0.62, D * 0.36, -D * 0.78], [0, { arm: 1.2, lokk: 3, hval: -0.5, orm: 1, tlf: 1.3, inkasso: 0.75 }[id] ?? 1, 0], 45, id === 'inkasso' && !q.has('uti') ? 'gulv' : q.has('nosea') ? 'ingen' : 'hav', D * 0.7), m = beist(id); m.group.rotation.y = yaw; st.scene.add(m.group); cells.push({ ...st, at: t0 + i * dts, spin: m.group, step: (dt, t) => m.step(dt, t, null) }); }
  }
}

/** Et beist med et lite manus, så en filmstripe viser hele greia. */
function beist(id: string): { group: THREE.Group; step(dt: number, t: number, at: THREE.Vector3 | null): void } {
  const u = (a: number, b: number, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a))), fast = (k: string, v: number) => q.has(k) ? N(k, 0) : v;
  if (id === 'arm') { const m = makeArm(); return { group: m.group, step: (dt, t) => m.update({ rise: fast('rise', u(0.3, 2.5, t) * (1 - u(9, 10, t))), grip: fast('grip', u(3, 4.5, t) * (1 - u(9, 9.3, t))), hits: q.has('hits') ? N('hits', 0) : t < 6 ? 0 : t < 6.8 ? 1 : t < 7.6 ? 2 : 3, t, ...(q.has('rail') ? { rail: N('rail', 0.48) } : {}) }, dt) }; }
  if (id === 'lokk') { const m = beasts.makeLure(); return { group: m.group, step: (dt, t) => m.update({ show: fast('vis', u(2, 3.6, t) * (1 - u(12, 14, t))), jaw: fast('jaw', u(2.8, 5, t) * (1 - 0.95 * u(9, 9.6, t))), night, t }, dt) }; }
  if (id === 'hval') { const m = beasts.makeWhale(); return { group: m.group, step: (dt, t) => m.update({ up: fast('up', 1), blow: t < 3 ? 0 : 1, t }, dt) }; }
  if (id === 'orm') { const m = beasts.makeSerpent(), path: [number, number, number][] = Array.from({ length: 14 }, () => [0, 0, 0]); return { group: m.group, step: (dt, t, c) => { const R = N('R', 8), a = -1.9 - t * 0.6; path.forEach((p, i) => { const b = a + i * 1.6 / R; p[0] = (c?.x ?? 0) + Math.sin(b) * R; p[2] = (c?.z ?? 0) + Math.cos(b) * R; p[1] = i ? (c?.y ?? 0) + 0.1 + Math.sin(i * 1.35 - t * 2.4) * 0.75 - i * 0.05 : 0.8 + Math.sin(t * 1.7) * 0.7; }); m.update({ path, angry: fast('angry', u(3, 6, t)), t }, dt); } }; }
  if (id === 'tlf') { const m = beasts.makePhone(); return { group: m.group, step: (dt, t) => m.update({ ring: !q.has('stille'), night, t }, dt) }; }
  const m = beasts.makeInkasso(); return { group: m.group, step: (dt, t) => m.update({ speed: N('speed', 0), down: q.has('down') && t > 1 ? 1 : 0, mode: q.has('uti') ? 'uti' : 'dekk', grab: q.has('grab'), t }, dt) };
}
/** Ekte hav, himmel og båt med beistet i. Kamera i båtrom: cam=x,y,z look=x,y,z. frames gir filmstripe. */
async function sjobilde() {
  const { Environment } = await import('../environment'), { makeWaves, waterHeight, waterNormal } = await import('../../sim/waves'), id = S('id', 'arm'), kind = S('boat', 'jolle') as 'jolle' | 'sjark', def = BOATS[kind], n = frames, co = cols || Math.ceil(Math.sqrt(n)), ro = Math.ceil(n / co), W = Math.floor(innerWidth / co), H = Math.floor(innerHeight / ro);
  r.setSize(W, H); r.setScissorTest(false); r.domElement.style.display = 'none'; const out = document.createElement('canvas'); out.width = innerWidth; out.height = innerHeight; document.body.prepend(out); const g2 = out.getContext('2d')!;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(N('fov', 74), W / H, 0.05, 6000), E = new Environment(r, scene, cam, N('seed', 7), S('q', 'hoy') as 'hoy'); E.resize(W, H); (E as unknown as { autoScale: boolean }).autoScale = false;
  const w = makeWaves(N('seed', 7)), sea = N('sea', 0.5), T = 100, m = beist(id), boat = models.makeBoat(kind); scene.add(m.group, boat.group); boat.group.visible = !q.has('ingenbat');
  const v3 = (k: string, d: string) => new THREE.Vector3(...(S(k, d).split(',').map(Number) as [number, number, number])), at = v3('at', { arm: `${def.beam / 2 + 0.45},0,0.3`, lokk: '0,0,-14', hval: '0,0,0', orm: '0,0,0', tlf: '-2.5,0,-4', inkasso: `0.5,${def.deckY},-0.2` }[id]!), eye = v3('cam', `-0.4,${def.deckY + 1.6},1`), look = v3('look', { arm: '1,1,-0.2', lokk: '0,3,-14', hval: '0,0.2,-9', orm: '4,0.5,-8', tlf: '-2.5,1.2,-4', inkasso: '0.5,1.2,-1' }[id]!), up = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3(), by = N('byaw', id === 'arm' ? 90 : id === 'lokk' ? 180 : 0) * Math.PI / 180, lift = id === 'hval' ? 1.95 : 0;
  const env = { t: T, sea, day: N('day', 0.2), storm: N('storm', 0), region: N('region', 0), boat: boatSnap(), boatKind: kind, boatSpeed: N('fart', 0), boatVisible: boat.group.visible, fog: N('fog', 0) }, pose = (t: number) => { env.t = T + t; const y = waterHeight(w, 0, 0, env.t, sea), nn = waterNormal(w, 0, 0, env.t, sea, 1.4); boat.group.quaternion.setFromUnitVectors(up, nv.fromArray(nn)); if (q.has('stille') || id === 'hval') boat.group.quaternion.identity(); boat.group.position.set(0, y + lift, 0); env.boat = boatSnap({ p: [0, y + lift, 0], q: boat.group.quaternion.toArray() as [number, number, number, number] }); boat.group.updateMatrixWorld(); };
  const place = () => { const onb = id === 'arm' || id === 'inkasso', p = at.clone(); if (onb) { p.applyMatrix4(boat.group.matrixWorld); m.group.quaternion.copy(boat.group.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(up, by)); } else { p.y = id === 'hval' ? waterHeight(w, 0, 0, env.t, sea) + 1.35 : waterHeight(w, p.x, p.z, env.t, sea) * (id === 'lokk' ? 0.5 : 1); m.group.rotation.set(0, by, 0); } if (id !== 'orm') m.group.position.copy(p); cam.position.copy(eye); cam.position.y += boat.group.position.y; cam.lookAt(look.x, look.y + boat.group.position.y - (id === 'hval' ? 1.7 : 0), look.z); };
  let t = 0; const step = (dt: number, draw: boolean) => { t += dt; pose(t); place(); boat.update(env.boat, dt, t, night, {}); scene.updateMatrixWorld(); m.step(dt, t, null); if (draw) { E.update(env, dt); E.render(); } };
  await new Promise((f) => setTimeout(f, 300)); let calls = 0;
  for (let i = 0; i < n; i++) { const end = t0 + i * dts; while (t < end - 0.5) step(1 / 60, false); while (t < end) { step(1 / 30, true); if (Math.random() < 0.1) await new Promise((f) => setTimeout(f, 0)); } const x = (i % co) * W, y = Math.floor(i / co) * H; g2.drawImage(r.domElement, x, y, W - 2, H - 2); calls = r.info.render.calls; }
  document.getElementById('l')!.textContent = `${id} kall ${calls}`; (window as unknown as { klar: boolean }).klar = true;
}

const vis = cells.filter((c) => c.at >= 0), n = vis.length; cols ||= n <= 3 ? n : Math.ceil(Math.sqrt(n)); const rows = Math.ceil(n / cols);
function draw() {
  r.setScissorTest(true); r.info.autoReset = false; r.info.reset();
  vis.forEach((c, i) => {
    const w = innerWidth / cols, h = innerHeight / rows, x = (i % cols) * w, y = innerHeight - h * (Math.floor(i / cols) + 1);
    r.setViewport(x, y, w - 2, h - 2); r.setScissor(x, y, w - 2, h - 2); c.cam.aspect = w / h; c.cam.updateProjectionMatrix(); r.clear(); r.render(c.scene, c.cam);
    if (c.hud) { c.hud.camera.aspect = w / h; c.hud.camera.updateProjectionMatrix(); r.clearDepth(); r.render(c.hud.scene, c.hud.camera); }
  });
  document.getElementById('l')!.textContent = `${show}  kall ${r.info.render.calls}  trekanter ${r.info.render.triangles}`;
}
function run(c: Cell, from: number, to: number) { for (let t = from; t < to; t += 1 / 60) { c.scene.updateMatrixWorld(); c.step(1 / 60, t); } }
const tEnd = Math.max(0, ...vis.map((c) => c.at));
for (const c of cells) run(c, 0, c.at < 0 ? tEnd : c.at);
if (n) draw();
if (q.has('live')) { let last = performance.now(), t = tEnd; const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; for (const c of cells) { c.step(dt, t); if (c.spin && !q.has('nospin')) c.spin.rotation.y += dt * 0.6; } draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

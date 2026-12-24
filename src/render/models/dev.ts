// Testside for modellene. Eksempler:
//   dev-models.html?show=spiller&hat=sydvest&tool=stang     dev-models.html?show=fisk      &live=1 for snurrebrett
// Hver rute i bildet er en egen celle med egen scene. dt og t0 styrer hvilke øyeblikk som vises.
import * as THREE from 'three';
import { models } from './index';
import { BOATS } from '../../sim/boats';
import { FISH_IDS, FISH, HAT_IDS, UPGRADE_IDS, type FishId, type HatId, type Mutation, type UpgradeId } from '../../sim/content';
import type { BoatSnap, Tool } from '../../sim/types';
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
  const ids = q.has('id') ? S('id', '').split(',') as FishId[] : FISH_IDS; cols ||= ids.length > 6 ? 4 : 0;
  for (const id of ids) for (let i = 0; i < frames; i++) {
    const L = FISH[id].shape.len, st = stage([-L * 1.3, L * 0.55, -L * 1.25], [0, L * (FISH[id].shape.h * 0.5), 0], 36, 'gulv', Math.max(1.2, L * 1.4)), f = models.makeFish(id, (S('mut', '') || null) as Mutation | null);
    f.group.position.y = L * FISH[id].shape.h * 0.5; f.group.rotation.y = yaw; st.scene.add(f.group);
    cells.push({ ...st, at: t0 + i * dts, spin: f.group, step: (dt, t) => f.update({ alive: !q.has('dead'), stun: q.has('stun'), carried: q.has('carried'), t }, dt) });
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
  const modes: Partial<Parameters<ReturnType<typeof models.makeHands>['update']>[0]>[] = q.has('kamp') ? [0.35, 0.7, 0.97].flatMap((tension) => [0.6, 8, 40, 160].map((kg) => ({ tool: 'stang' as Tool, tension, kg, reeling: true }))) : q.has('one') ? Array.from({ length: frames }, () => ({})) :
    [{ tool: 'stang' }, { tool: 'stang', charge: 1 }, { tool: 'stang', tension: 0.9, reeling: true }, { tool: 'oese' }, { tool: 'klubbe' }, { carry: true }, { helm: true }, { tool: 'klubbe', swing: 1 }, { tool: 'oese', swing: 1 }];
  if (!q.has('one')) cols ||= 3;
  modes.forEach((o, i) => {
    const st = stage([0, 1.35, 0], [0, 1.1, -5], 70, 'hav', 5), h = models.makeHands(); h.setLook(N('color', 0));
    const at = t0 + i * (q.has('one') ? dts : 0) + (o.swing && !q.has('one') ? 0.13 : 0);
    cells.push({ ...st, hud: h, at, step: (dt, t) => h.update({ tool: S('tool', 'stang') as Tool, carry: q.has('carry'), charge: N('charge', 0), tension: N('tension', 0), reeling: q.has('reeling'), helm: q.has('helm'), boat: S('boat', 'jolle') as 'jolle' | 'sjark', ...(q.has('kg') ? { kg: N('kg', 1) } : {}), speed: N('speed', 0), night, hidden: false, ...o, swing: (o.swing ?? (q.has('swing') ? 1 : 0)) && t >= 1 ? 1 : 0 }, dt, t) });
  });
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
const tEnd = Math.max(...vis.map((c) => c.at));
for (const c of cells) run(c, 0, c.at < 0 ? tEnd : c.at);
draw();
if (q.has('live')) { let last = performance.now(), t = tEnd; const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; for (const c of cells) { c.step(dt, t); if (c.spin && !q.has('nospin')) c.spin.rotation.y += dt * 0.6; } draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

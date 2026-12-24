import * as THREE from 'three';
import { BOATS, type BoatKind } from '../sim/boats';
import { FISH, FISH_IDS, type FishId } from '../sim/content';
import { add, qheading, qmul, qnlerp, qrot, qyaw, wrapAngle, type Vec3 } from '../sim/math';
import type { GameEvent, GameState, ItemSnap, LineSnap, Pid, Snapshot } from '../sim/types';
import { makeWaves, waterHeight, type Sea, type Wave } from '../sim/waves';
import { Environment } from '../render/environment';
import { models } from '../render/models/index';
import type { BoatModel, DraugModel, FishModel, HandsModel, PlayerModel, Quality } from '../render/api';
import { toWorld } from '../sim/player';
import type { LocalPlayer } from './local';
import { Life, fishScale } from './life';
import { KAI } from '../sim/kai';

type Loot = ReturnType<typeof models.makeLoot>;
interface ItemView { group: THREE.Group; fish?: FishModel; loot?: Loot; key: string; inHand: boolean }
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();

class LineView {
  mesh: THREE.Mesh; bob = models.makeBobber(); catch: { group: THREE.Group; fish?: FishModel; loot?: Loot } | null = null; leap = 0; private pos = new Float32Array(25 * 2 * 3);
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); const idx: number[] = []; for (let i = 0; i < 24; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf4f0e0, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  set(a: THREE.Vector3, b: THREE.Vector3, sag: number, cam: THREE.Camera, hot: number) {
    const p = this.pos, side = new THREE.Vector3(), dir = new THREE.Vector3().subVectors(b, a), c = new THREE.Vector3(), eye = cam.position;
    for (let i = 0; i <= 24; i++) { const k = i / 24; c.copy(a).addScaledVector(dir, k); c.y -= Math.sin(k * Math.PI) * sag; side.crossVectors(dir, V.subVectors(eye, c)).normalize().multiplyScalar(0.0011 * Math.max(1.4, c.distanceTo(eye))); p[i * 6] = c.x + side.x; p[i * 6 + 1] = c.y + side.y; p[i * 6 + 2] = c.z + side.z; p[i * 6 + 3] = c.x - side.x; p[i * 6 + 4] = c.y - side.y; p[i * 6 + 5] = c.z - side.z; }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.mesh.material as THREE.MeshBasicMaterial).color.setRGB(1, 0.95 - hot * 0.7, 0.88 - hot * 0.75);
  }
}

/** Rattet på sjarken står bak styrhuset. Rormannen ser over taket fra en barkrakk. */
const STOOL = 1.45;
function makeStool() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x8a4f2a, roughness: 0.8 }), red = new THREE.MeshStandardMaterial({ color: 0xc8342b, roughness: 0.5 });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 20), red); seat.position.y = STOOL - 0.045; g.add(seat);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78, l = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, STOOL, 8), wood); l.position.set(Math.cos(a) * 0.2, STOOL / 2, Math.sin(a) * 0.2); l.rotation.set(Math.sin(a) * -0.08, 0, Math.cos(a) * 0.08); g.add(l); }
  for (const y of [0.45, 0.9]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 6, 20), wood); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.visible = false; return g;
}

/** Setter sammen scenen fra et øyeblikksbilde. Eier ingen regler. */
export class Stage {
  private surge = 0; private side = 0; private hitN = 0; private dyp = 0;
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); private life = new Life(this.scene, () => this.boat.group, models); camera = new THREE.PerspectiveCamera(72, 1, 0.06, 6000); env: Environment; hands: HandsModel; waves: Wave[]; waveSeed: number;
  private boat!: BoatModel; private kind: BoatKind | null = null; private players = new Map<Pid, { m: PlayerModel; gull: ReturnType<typeof models.makeGull>; look: string }>(); private items = new Map<number, ItemView>(); private lines = new Map<Pid, LineView>();
  private spots = new Map<number, ReturnType<typeof models.makeSpotMarker>>(); private harbor: ReturnType<typeof models.makeHarbor> | null = null; private harborReg = -1; private draug: DraugModel | null = null; private draugLook = ''; private t = 0; private handFish: THREE.Group; private lastBoat: Vec3 = [0, 0, 0]; boatV: Vec3 = [0, 0, 0]; private lastT = 0; private kick = 0; eyeW: Vec3 = [0, 2, 0]; look: Vec3 = [0, 0, -1]; private menuA = 0;
  constructor(canvas: HTMLCanvasElement, seed: number, public quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.waveSeed = seed; this.waves = makeWaves(seed);
    this.camera.rotation.order = 'YXZ'; this.env = new Environment(this.renderer, this.scene, this.camera, seed, quality); this.hands = models.makeHands(); this.scene.add(this.stool); this.handFish = new THREE.Group(); this.hands.scene.add(this.handFish); this.resize();
  }
  resize() { const w = window.innerWidth, h = window.innerHeight; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.quality === 'hoy' ? 1.75 : this.quality === 'middels' ? 1.25 : 0.8)); this.renderer.setSize(w, h, false); for (const c of [this.camera, this.hands.camera]) { c.aspect = w / h; c.updateProjectionMatrix(); } this.env.resize(w, h); }
  setQuality(q: Quality) { this.quality = q; this.env.setQuality(q); this.resize(); }
  water(x: number, z: number, s: Snapshot) { return waterHeight(this.waves, x, z, s.t, s.sea); }

  private sync(s: Snapshot, g: GameState, me: Pid, dt: number) {
    if (g.seed !== this.waveSeed) { this.waveSeed = g.seed; this.waves = makeWaves(g.seed); this.env.setSeed(g.seed); }
    (this.waves as Sea).rogue = s.rw ?? null; this.extras(s, dt);
    if (this.kind !== g.boat) { if (this.kind) this.drop(this.boat.group); this.boat = models.makeBoat(g.boat); this.kind = g.boat; this.scene.add(this.boat.group); }
    const reg = Math.min(2, g.region); if (reg !== this.harborReg) { if (this.harbor) this.drop(this.harbor.group); this.harbor = this.nesteHavn?.reg === reg ? this.nesteHavn.h : models.makeHarbor(reg); this.nesteHavn = null; this.harborReg = reg; this.scene.add(this.harbor.group); }
    if (g.phase === 'havn' && g.harbor && g.harbor.stage !== 'salg' && reg < 2 && !this.nesteHavn) { const h = models.makeHarbor(reg + 1); this.nesteHavn = { reg: reg + 1, h }; } // bygg neste havn mens de handler
    const dT = s.t - this.lastT; if (dT > 1e-4) { const k = Math.min(1, dT * 12); for (let i = 0; i < 3; i++) this.boatV[i] = this.boatV[i]! + ((s.boat.p[i]! - this.lastBoat[i]!) / dT - this.boatV[i]!) * k; if (Math.hypot(...this.boatV) > 40) this.boatV = [0, 0, 0]; this.lastBoat = [...s.boat.p]; this.lastT = s.t; }
    const night = Math.max(0, Math.min(1, (s.day - 0.42) / 0.12)) * (s.day > 0.93 ? (1 - s.day) / 0.07 : 1), b = s.boat;
    this.boat.group.position.set(...b.p); this.boat.group.quaternion.set(...b.q); this.boat.update(b, dt, this.t, Math.max(night, s.storm * 0.7, this.dyp * 0.6), g.upgrades); this.harbor!.update(dt, this.t, night); this.selmer(s, g, me, dt);

    // Folk
    const seen = new Set<Pid>(); this.stool.visible = false;
    for (const p of s.pl) {
      const inf = g.players.find((x) => x.id === p.id); if (!inf) continue; seen.add(p.id); let v = this.players.get(p.id); if (!v) { v = { m: models.makePlayer(), gull: models.makeGull(), look: '' }; v.m.group.scale.setScalar(0.9); this.players.set(p.id, v); this.scene.add(v.m.group, v.gull.group); }
      const lk = `${inf.color}|${inf.hat}|${inf.name}`; if (lk !== v.look) { v.look = lk; v.m.setLook(inf.color, inf.hat, inf.name); }
      const dead = p.mode === 'maake', mine = p.id === me; v.gull.group.visible = dead && !mine; v.m.group.visible = !dead && !(mine && this.firstPerson);
      if (dead) { v.gull.group.position.set(...p.p); v.gull.group.rotation.set(0, p.yaw, 0); v.gull.update(dt, this.t, p.speed); }
      else { const up = p.helm && g.boat === 'sjark'; if (up) { this.stool.visible = true; this.pose(this.stool, true, p.p, p.yaw, s); } this.pose(v.m.group, p.mode === 'dekk', up ? add(p.p, [0, STOOL, 0]) : p.p, p.yaw, s); if (v.m.group.visible) v.m.update(p, dt, this.t); }
    }
    for (const [id, v] of this.players) if (!seen.has(id)) { this.drop(v.m.group); this.drop(v.gull.group); this.players.delete(id); }

    // Draugen låner ansiktet til noen
    if (s.dr) {
      const c = (s.dr.copy === me ? g.players.find((x) => x.id !== me && x.online) : null) ?? g.players.find((x) => x.id === s.dr!.copy) ?? g.players[0]; // ingen får se sin egen dobbeltgjenger så lenge det finnes andre å låne
      if (!this.draug) { this.draug = models.makeDraug(); this.draug.group.scale.setScalar(0.9); this.scene.add(this.draug.group); } this.draug.group.visible = true;
      if (c) { const lk = `${c.color}|${c.hat}|${c.name}`; if (lk !== this.draugLook) { this.draugLook = lk; this.draug.setLook(c.color, c.hat, c.name); } } this.pose(this.draug.group, s.dr.frame === 'b', s.dr.p, s.dr.yaw, s); this.draug.setReveal(s.dr.reveal);
      this.draug.update({ id: -1, mode: s.dr.frame === 'b' ? 'dekk' : 'uti', p: s.dr.p, yaw: s.dr.yaw, pitch: 0, tool: 'stang', carry: 0, helm: false, swing: 0, down: 0, hp: 100, air: 1, speed: s.dr.reveal >= 1 ? 1.8 : 0.9 }, dt, this.t);
    } else if (this.draug) this.draug.group.visible = false;

    // Løse ting
    const live = new Set<number>(); this.handFish.visible = false;
    for (const i of s.it) {
      live.add(i.id); const key = `${i.kind}${i.fish}${i.mut}`; let v = this.items.get(i.id); if (v && v.key !== key) { v.group.parent?.remove(v.group); this.items.delete(i.id); v = undefined; }
      if (!v) { const f = i.kind === 'fisk' ? models.makeFish(i.fish!, i.mut) : undefined, l = f ? undefined : models.makeLoot(i.kind as 'mine' | 'vrakgods'); v = { group: (f ?? l)!.group, fish: f, loot: l, key, inHand: false }; if (i.fish) { v.group.scale.setScalar(fishScale(i.fish, i.kg)); } this.items.set(i.id, v); this.scene.add(v.group); }
      this.putItem(v, i, s, me); v.fish?.update({ alive: i.alive, stun: i.stun, carried: i.by >= 0, t: this.t, hits: i.hits, flat: i.flat, gutted: i.sl }, dt); v.group.visible = i.gut === undefined || i.gut !== me; v.loot?.update({ fuse: i.fuse, t: this.t });
    }
    for (const [id, v] of this.items) if (!live.has(id)) { v.group.parent?.remove(v.group); this.items.delete(id); }

    this.life.cooler(g, dt, this.t); this.life.world(s, dt, this.t);
    // Fiskefelt
    const sp = new Set<number>(); for (const x of g.spots) { sp.add(x.id); let v = this.spots.get(x.id); if (!v) { v = models.makeSpotMarker(x.kind); this.spots.set(x.id, v); this.scene.add(v.group); } v.group.position.set(x.p[0], this.water(x.p[0], x.p[2], s) * 0.6, x.p[2]); const d = Math.hypot(x.p[0] - this.eyeW[0], x.p[2] - this.eyeW[2]); v.group.visible = d > 27; if (v.group.visible) { v.group.scale.setScalar(Math.min(1, (d - 26) / 12)); v.update(dt, this.t); } }
    for (const [id, v] of this.spots) if (!sp.has(id)) { this.drop(v.group); this.spots.delete(id); }
    return night;
  }
  private nesteHavn: { reg: number; h: ReturnType<typeof models.makeHarbor> } | null = null;
  private selN = -1; private selT = 0; private selL = 0; private pil: THREE.Mesh | null = null;
  /** Selmer snakker, ser på folk og peker. Pila viser hvor man skal nå. */
  private selmer(s: Snapshot, g: GameState, me: Pid, dt: number) {
    const h = this.harbor!, x = g.phase === 'brygge' ? g.sel : null, rop = g.rop?.kilde === 'selmer' ? g.rop : null; if (h.fortoyning) { h.fortoyning.visible = g.phase === 'brygge' || g.phase === 'lobby' || g.phase === 'havn'; if (h.fortoyning.visible) h.folgBaat?.(this.boat.group, g.boat); }
    if (x && x.n !== this.selN) { this.selN = x.n; this.selT = this.t; this.selL = Math.min(14, Math.round(x.text.length / 5)) * 0.125; }
    if (rop && rop.n !== this.selN) { this.selN = rop.n; this.selT = this.t; this.selL = Math.min(14, Math.round(rop.t.length / 5)) * 0.125; }
    const snakker = !!(x?.text || rop) && this.t - this.selT < this.selL, P: Record<string, Vec3> = { baat: [0, 0.6, 0], kasse: [KAI.kasse[0], KAI.y + 0.4, KAI.kasse[2]], sjo: [-8, 0, -9] };
    let look: Vec3 | null = rop ? [s.boat.p[0], 1, s.boat.p[2]] : null; if (x) { const w = (p: { mode: string; p: Vec3 }): Vec3 => (p.mode === 'dekk' ? toWorld({ p: s.boat.p, q: s.boat.q, capsized: false, def: BOATS.jolle }, p.p) : p.p); let t = s.pl.find((p) => p.id === x.look); if (!t || Math.hypot(...[0, 2].map((i) => w(t!)[i]! - KAI.selmer[i]!)) > 14) t = undefined; if (!t) { let bd = 11; for (const p of s.pl) { const q = w(p), d = Math.hypot(q[0] - KAI.selmer[0], q[2] - KAI.selmer[2]); if (d < bd) { bd = d; t = p; } } } if (t) look = t.id === me ? [...this.eyeW] : add(w(t), [0, 1.25, 0]); }
    h.selmer?.update({ talk: snakker ? Math.max(0, Math.sin((this.t - this.selT) * 25.1)) * (0.6 + 0.4 * Math.sin(this.t * 7.3)) : 0, mood: x?.mood ?? rop?.m ?? 'rolig', look, point: x?.peker && x.text ? P[x.peker]! : null, hitN: x?.hitN ?? 0, kastN: x?.kastN ?? 0, slagN: x?.slagN ?? 0, spisN: x?.spisN ?? 0 }, dt, this.t);
    const fisk = x?.steg === 'klubb' ? s.it.find((i) => i.frame === 'k' && i.alive) : null, øv: Vec3 | null = fisk ? [fisk.p[0], fisk.p[1] + 0.75, fisk.p[2]] : null;
    const mål: Vec3 | null = !x ? null : x.steg === 'vent' ? [KAI.selmer[0], KAI.y + 2.25, KAI.selmer[2]] : x.steg === 'kasse' ? [KAI.kasse[0], KAI.y + 1.15, KAI.kasse[2]] : x.steg === 'klubb' ? øv : x.steg === 'stang' ? [KAI.x0 + 0.25, KAI.y + 1.5, -7] : x.steg === 'klar' ? [s.boat.p[0], 1.9, s.boat.p[2]] : null;
    if (mål && !this.pil) { this.pil = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 4), new THREE.MeshBasicMaterial({ color: 0xffcb2b })); this.pil.rotation.x = Math.PI; this.scene.add(this.pil); }
    if (this.pil) { this.pil.visible = !!mål && !!this.firstPerson && !(x?.steg === 'klar' && s.pl.find((p) => p.id === me)?.mode === 'dekk'); if (mål) { this.pil.position.set(mål[0], mål[1] + Math.abs(Math.sin(this.t * 3.4)) * 0.22, mål[2]); this.pil.rotation.y = this.t * 1.6; } }
  }
  private thief: ReturnType<typeof models.makeGull> | null = null; private loot: { m: FishModel; id: FishId } | null = null; private crate: ReturnType<typeof models.makeCrate> | null = null;
  /** Tyvmåke og flytende kasse */
  private extras(s: Snapshot, dt: number) {
    const h = s.tv; if (h) {
      if (!this.thief) { this.thief = models.makeGull(); this.thief.setThief(true); this.thief.group.scale.setScalar(1.35); this.scene.add(this.thief.group); } const g = this.thief.group; g.visible = true; g.position.set(...h.p); g.rotation.set(0, h.st === 'sitter' ? h.yaw + Math.sin(this.t * 1.3) * 0.7 : h.yaw, 0);
      this.thief.update(dt, this.t, h.st === 'sitter' ? 0 : 8, h.st === 'sitter' ? 'sitt' : 'fly'); if (this.loot && this.loot.id !== h.fish) { this.scene.remove(this.loot.m.group); this.loot = null; }
      if (h.fish) { if (!this.loot) { this.loot = { m: models.makeFish(h.fish, null), id: h.fish }; this.scene.add(this.loot.m.group); } this.loot.m.group.position.set(h.p[0], h.p[1] - 0.3, h.p[2]); this.loot.m.group.rotation.set(0, h.yaw + Math.PI / 2, 0); this.loot.m.update({ alive: true, stun: false, carried: true, t: this.t }, dt); }
    } else { if (this.thief) this.thief.group.visible = false; if (this.loot) { this.scene.remove(this.loot.m.group); this.loot = null; } }
    if (s.ka) { if (!this.crate) { this.crate = models.makeCrate(); this.scene.add(this.crate.group); } this.crate.group.visible = true; this.crate.group.position.set(s.ka[0], this.water(s.ka[0], s.ka[2], s), s.ka[2]); this.crate.group.rotation.y = this.t * 0.08; this.crate.update(dt, this.t); } else if (this.crate) this.crate.group.visible = false;
  }
  /** Fisken på kroken: ryggen i vannflata, hopp når den rykker, spreller ved ripa. */
  private showCatch(v: LineView, l: LineSnap, s: Snapshot, dt: number) {
    if (l.s !== 'kamp' && l.s !== 'inn') { if (v.catch) v.catch.group.visible = false; return; }
    if (!v.catch) { const fish = l.fish ? models.makeFish(l.fish, l.mut) : undefined, loot = fish ? undefined : models.makeLoot(l.loot ?? 'vrakgods'); v.catch = { group: (fish ?? loot)!.group, fish, loot }; if (l.fish) v.catch.group.scale.setScalar(fishScale(l.fish, l.kg ?? 1)); this.scene.add(v.catch.group); }
    const g = v.catch.group, wy = this.water(l.p[0], l.p[2], s);
    if (l.s === 'inn') { // henger i kjeften og svinger inn over ripa
      const k = l.lift ?? 0, len = l.fish ? FISH[l.fish].shape.len * fishScale(l.fish, l.kg ?? 1) : 0.4, big = 1 + Math.max(0, 0.5 - k) * 0.9, a = Math.atan2(this.eyeW[0] - l.p[0], this.eyeW[2] - l.p[2]); v.leap = Math.min(1, v.leap + dt * 4); g.visible = true; if (l.fish) g.scale.setScalar(fishScale(l.fish, l.kg ?? 1) * big);
      g.rotation.set(0, a + Math.PI / 2 + Math.sin(this.t * 9) * 0.5, -Math.PI / 2 * v.leap + Math.sin(this.t * 15) * 0.22 * (1 - k * 0.4), 'YXZ'); g.position.set(l.p[0], l.p[1] - len * 0.5 * big * v.leap, l.p[2]); v.catch.fish?.update({ alive: true, stun: false, carried: false, t: this.t, hang: true }, dt); v.catch.loot?.update({ t: this.t }); return;
    }
    const land = l.land > 0; v.leap = l.surge ? v.leap + dt : 0; const dip = l.warn ? 0.35 : 0, hop = l.surge && !land ? Math.abs(Math.sin(v.leap * 5.2)) * (l.big ? 0.7 : 0.55) : 0;
    if (l.fish) g.scale.setScalar(fishScale(l.fish, l.kg ?? 1) * (land ? 1.1 : 1.25 + Math.min(1.1, l.dist * 0.07))); // overdrevet på avstand, ellers ser man den ikke
    g.visible = land || l.surge || l.dist < 14; g.position.set(l.p[0], wy + hop - (land ? 0.02 - l.land * 0.35 : 0.06 + dip), l.p[2]); const away = Math.atan2(this.eyeW[0] - l.p[0], this.eyeW[2] - l.p[2]);
    g.rotation.set(land ? Math.sin(this.t * 13) * 0.25 : hop > 0.05 ? Math.cos(v.leap * 5.2) * 0.7 : 0.08, away + (land ? Math.PI / 2 + Math.sin(this.t * 11) * 0.35 : Math.sin(this.t * 6) * 0.35), land ? Math.sin(this.t * 17) * 0.5 : Math.sin(this.t * 9) * 0.2, 'YXZ');
    v.catch.fish?.update({ alive: true, stun: false, carried: false, t: this.t }, dt); v.catch.loot?.update({ t: this.t });
  }
  private pose(o: THREE.Object3D, onDeck: boolean, p: Vec3, yaw: number, s: Snapshot) { if (onDeck) { o.position.set(...toWorld({ p: s.boat.p, q: s.boat.q, capsized: false, def: BOATS.jolle }, p)); o.quaternion.set(...qmul(s.boat.q, qyaw(yaw))); } else { o.position.set(...p); o.quaternion.set(...qyaw(yaw)); } }
  private putItem(v: ItemView, i: ItemSnap, s: Snapshot, me: Pid) {
    const g = v.group;
    if (i.by >= 0) {
      if (i.by === me && this.firstPerson) { if (g.parent !== this.handFish) this.handFish.add(g); this.handFish.visible = true; const len = (i.fish ? FISH[i.fish].shape.len : 0.5) * g.scale.x; const show = Math.max(0.5, Math.min(0.95, len)); this.handFish.scale.setScalar(show / len); this.handFish.position.set(0.07, -0.21, -0.8 - show * 0.22); this.handFish.rotation.set(0.15, 0, i.alive ? Math.sin(this.t * 17) * 0.25 : 0.1); g.position.set(0, 0, 0); g.rotation.set(0.12, Math.PI / 2 + 0.3, 0); return; }
      const h = this.players.get(i.by); if (h) { if (g.parent !== this.scene) this.scene.add(g); const pl = s.pl.find((p) => p.id === i.by); (pl?.mode === 'maake' ? h.gull.group : h.m.hand).getWorldPosition(g.position); if (pl?.mode === 'maake') g.position.y -= 0.35; (pl?.mode === 'maake' ? h.gull.group : h.m.group).getWorldQuaternion(g.quaternion); g.quaternion.multiply(Q.setFromAxisAngle(V.set(0, 1, 0), Math.PI / 2)); return; }
    }
    if (g.parent !== this.scene) this.scene.add(g); Q.setFromEuler(E.set(0, i.yaw, i.roll));
    if (i.frame === 'b') { g.position.set(...toWorld({ p: s.boat.p, q: s.boat.q, capsized: false, def: BOATS.jolle }, i.p)); g.quaternion.set(...s.boat.q).multiply(Q); } else { g.position.set(...i.p); g.quaternion.copy(Q); }
  }
  firstPerson = false; private stool = makeStool(); private rise = 0;

  /** tilt: hvor mye kameraet følger krengningen */
  frame(s: Snapshot, g: GameState, me: Pid, lp: LocalPlayer | null, dt: number, tilt: number) {
    this.t += dt; const playing = g.phase === 'brygge' || g.phase === 'dag' || g.phase === 'kveld' || g.phase === 'natt'; this.firstPerson = playing && !!lp; const night = this.sync(s, g, me, dt), cam = this.camera, mp = s.pl.find((p) => p.id === me);
    if (this.firstPerson && lp) {
      const b = lp.body, held = !!s.dr?.grab && s.dr.victim === me && b.mode === 'dekk', e: Vec3 = held ? [0, 1.25, 0] : lp.eye; if (held) { const dx = s.dr!.p[0] - b.p[0], dz = s.dr!.p[2] - b.p[2]; b.yaw += wrapAngle(Math.atan2(-dx, -dz) - b.yaw) * Math.min(1, dt * 14); b.pitch += (0.24 - b.pitch) * Math.min(1, dt * 10); const l = Math.hypot(dx, dz) || 1, back = Math.max(0, 0.95 - l); e[0] = (-dx / l) * back; e[2] = (-dz / l) * back; lp.shake = Math.max(lp.shake, 0.35); } this.kick += ((b.down > 0.15 && !held ? 1 : 0) - this.kick) * Math.min(1, dt * 9);
      if (b.mode === 'dekk') { const w = toWorld(lp.place(s, g), b.p), h = qheading(s.boat.q), q = qnlerp(qyaw(h), s.boat.q, tilt); this.rise += ((mp?.helm && g.boat === 'sjark' ? STOOL : 0) - this.rise) * Math.min(1, dt * 6); this.eyeW = add(w, qrot(s.boat.q, add(e, [0, this.rise, 0]))); cam.quaternion.set(...qmul(q, qyaw(b.yaw))); }
      else { const lift = b.mode === 'uti' || b.mode === 'land' ? e : ([0, 0.15, 0] as Vec3); this.eyeW = add(b.p, lift); if (b.mode === 'uti') this.eyeW[1] = Math.max(this.eyeW[1], this.water(this.eyeW[0], this.eyeW[2], s) + (g.upgrades.blyhyre ? -0.4 : 0.22)); cam.quaternion.set(...qyaw(b.yaw)); }
      cam.quaternion.multiply(Q.setFromEuler(E.set(b.pitch, 0, 0))); const sh = lp.shake * lp.shake; if (sh > 0.001 || this.kick > 0.01) cam.quaternion.multiply(Q.setFromEuler(E.set(Math.sin(this.t * 47) * 0.05 * sh, Math.cos(this.t * 39) * 0.05 * sh, this.kick * 0.9 + Math.sin(this.t * 31) * 0.07 * sh)));
      cam.position.set(...this.eyeW); if (cam.fov !== 74) { cam.fov = 74; cam.updateProjectionMatrix(); }
    } else {
      this.menuA += dt * 0.045; const hav = g.phase === 'havn' || g.phase === 'tap' || g.phase === 'seier', a = hav ? -0.7 + Math.sin(this.menuA) * 0.35 : -0.55 + Math.sin(this.menuA * 1.3) * 0.5, r = g.boat === 'sjark' ? (hav ? 13 : 12) : hav ? 8.5 : 6.5, x = s.boat.p[0] - Math.sin(-a) * r - (hav ? 2 : 0), z = s.boat.p[2] + Math.cos(a) * r;
      cam.position.set(x, Math.max(this.water(x, z, s) + 0.55, s.boat.p[1] + (g.boat === 'sjark' ? 2.4 : 1.35)), z); cam.lookAt(s.boat.p[0] + (hav ? 1 : 0), s.boat.p[1] + 1.1, s.boat.p[2]); this.eyeW = cam.position.toArray(); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); }
    }
    cam.updateMatrixWorld(); cam.getWorldDirection(V); this.look = [V.x, V.y, V.z];

    this.dyp += ((s.dyp ?? 0) - this.dyp) * Math.min(1, dt * 0.8); const mine = s.ln.find((l) => l.pid === me), carry = !!mp?.carry, H = this.hands;
    if (this.firstPerson && lp && mp) H.update({ tool: lp.tool, carry, swing: mp.swing, charge: mine?.s === 'lader' ? mine.power : 0, tension: mine?.s === 'kamp' || mine?.s === 'inn' ? mine.tension : 0, reeling: lp.use && mine?.s === 'kamp', kg: mine?.s === 'kamp' || mine?.s === 'inn' ? mine.kg : undefined, ...this.rodFeel(mine, lp, s, dt), gut: lp.knife && !lp.knife.done ? lp.knife.v : null, throttle: s.boat.throttle, helm: mp.helm, boat: g.boat, speed: Math.hypot(lp.body.v[0], lp.body.v[2]), night, hidden: (mp.mode !== 'dekk' && mp.mode !== 'land') || lp.body.down > 0.15 }, dt, this.t);
    H.scene.updateMatrixWorld();
    const act = new Set<Pid>(); const a = new THREE.Vector3(), z = new THREE.Vector3();
    for (const l of s.ln) {
      if (l.s === 'lader') continue; act.add(l.pid); let v = this.lines.get(l.pid); if (!v) { v = new LineView(); this.lines.set(l.pid, v); this.scene.add(v.mesh, v.bob); }
      if (l.pid === me && this.firstPerson) { H.camera.updateMatrixWorld(); H.rodTip.getWorldPosition(a).project(H.camera); a.z = 0.5; a.unproject(cam).sub(cam.position).normalize().multiplyScalar(1.7).add(cam.position); } else { const p = this.players.get(l.pid); if (!p) continue; p.m.group.updateMatrixWorld(); p.m.rodTip.getWorldPosition(a); }
      z.set(...l.p); if (l.s === 'napp') z.y -= 0.12 + Math.abs(Math.sin(this.t * 22)) * 0.16; v.bob.position.copy(z); v.bob.scale.setScalar(1.3 + l.dist * 0.07); v.bob.visible = l.s !== 'kamp' && l.s !== 'inn'; this.showCatch(v, l, s, dt); v.set(a, z, l.s === 'kamp' ? Math.max(0, 0.35 - l.tension) * 1.5 : l.s === 'flyr' ? 0.3 : Math.min(1.3, l.dist * 0.07), cam, l.s === 'kamp' ? Math.min(1, l.tension) : 0);
    }
    for (const [id, v] of this.lines) if (!act.has(id)) { this.scene.remove(v.mesh, v.bob); if (v.catch) this.scene.remove(v.catch.group); v.mesh.geometry.dispose(); this.lines.delete(id); }
    this.env.update({ t: s.t, sea: s.sea, day: s.day, storm: s.storm, region: Math.min(2, g.region), boat: s.boat, boatKind: g.boat, boatSpeed: Math.hypot(this.boatV[0], this.boatV[2]), boatVisible: true, rogue: s.rw ?? null, fog: this.dyp }, dt);
    if (this.firstPerson && this.handBack) { this.handN = 4; this.handBack(); this.handBack = null; } this.preheat(); const kald = !this.firstPerson && this.preheatHands(); this.env.render(kald || (this.firstPerson && (mp?.mode === 'dekk' || mp?.mode === 'land')) ? { scene: H.scene, camera: H.camera } : undefined);
  }
  /** Verdier til hendene, myket opp så stanga aldri rykker mellom to tilstander. */
  private rodFeel(l: LineSnap | undefined, lp: LocalPlayer, s: Snapshot, dt: number) {
    const f = l?.s === 'kamp' ? l : null; let side = 0; if (f) side = Math.max(-1, Math.min(1, wrapAngle(lp.body.yaw + (lp.body.mode === 'dekk' ? qheading(s.boat.q) : 0) - Math.atan2(-(f.p[0] - this.eyeW[0]), -(f.p[2] - this.eyeW[2]))) / 0.8));
    this.side += (side - this.side) * Math.min(1, dt * 7); this.surge += ((f?.surge ? 1 : 0) - this.surge) * Math.min(1, dt * 9); return { line: l?.s ?? null, reelV: l?.s === 'hjem' ? 1 : l?.reelV ?? 0, side: this.side, surge: this.surge, lift: l?.lift ?? 0, hitN: this.hitN };
  }
  event(e: GameEvent, s: Snapshot, me = -1) {
    if ((e.k === 'klask' || (e.k === 'hit' && e.what !== 'luft')) && e.by === me) this.hitN++;
    if (e.k === 'splash') this.env.splash(e.p, e.big); else if (e.k === 'boom') this.env.explosion(e.p); else if (e.k === 'thunder') this.env.lightning(); else if (e.k === 'zap') this.env.zap(e.from, e.to);
    else if (e.k === 'overboard') this.env.splash([e.p[0], this.water(e.p[0], e.p[2], s), e.p[2]], 2.6); else if (e.k === 'bail') this.env.splash([e.p[0] + 0.8, this.water(e.p[0], e.p[2], s), e.p[2]], 0.6); else if (e.k === 'capsize') this.env.splash([...s.boat.p] as Vec3, 6);
  }
  private drop(o: THREE.Object3D) { this.scene.remove(o); o.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); }
  /** Tegner alt en gang, bitte lite, mens menyen vises. Ellers hakker spillet første gang hver fisk dukker opp. */
  private cold: (() => THREE.Object3D)[] = [
    ...FISH_IDS.map((id) => () => models.makeFish(id, null).group), ...(['gyllen', 'gigantisk', 'eksplosiv', 'spokelse'] as const).map((m) => () => models.makeFish('torsk', m).group),
    ...(['mine', 'vrakgods'] as const).map((l) => () => models.makeLoot(l).group), () => models.makeCrate().group, () => { const g = models.makeGull(); g.setThief(true); return g.group; }, () => { const d = models.makeDraug(); d.setLook(0, 'sydvest', 'x'); d.setReveal(1); return d.group; }, () => models.makePlayer().group, ...this.life.cold(),
    // Slagvann, lekkasjer og lanterner er skjult til de trengs, og sjarken kjøpes midt i spillet. Begge hakket første gang
    ...(['jolle', 'sjark'] as const).map((k) => () => { const g = models.makeBoat(k).group; g.traverse((o) => { o.visible = true; }); return g; }), () => models.makeHarbor(1).group, () => models.makeHarbor(2).group,
  ];
  private warm: THREE.Object3D | null = null; private warmN = 0;
  /** Hendene har egen scene med egne lys, så verktøyene, fjøla og alt man kan bære må varmes opp der også. Tre bilder i menyen, for smått til å ses. */
  private handN = 0; private handBack: (() => void) | null = null;
  private preheatHands(): boolean {
    if (this.handN > 3) return false; if (++this.handN === 4) { this.handBack?.(); this.handBack = null; return false; } if (this.handN > 1) return true;
    const S = this.hands.scene, g = new THREE.Group(), back: (() => void)[] = []; for (const f of [() => models.makeFish('torsk', null).group, ...(['gyllen', 'gigantisk', 'eksplosiv', 'spokelse'] as const).map((m) => () => models.makeFish('torsk', m).group), () => models.makeLoot('mine').group, () => models.makeLoot('vrakgods').group, () => models.makeCrate().group]) g.add(f());
    g.traverse((o) => { if ((o as THREE.Light).isLight) o.visible = false; }); S.add(g); back.push(() => S.remove(g));
    for (const c of S.children) { if ((c as THREE.Light).isLight || (c as THREE.Camera).isCamera) continue; const p = c.position.clone(), k = c.scale.clone(); c.position.set(0, 0, -1); c.scale.setScalar(0.0004); back.push(() => { c.position.copy(p); c.scale.copy(k); }); c.traverse((o) => { if (!o.visible && !(o as THREE.Light).isLight) { o.visible = true; back.push(() => { o.visible = false; }); } }); }
    S.updateMatrixWorld(true); this.handBack = () => { for (const f of back) f(); }; return true;
  }
  private preheat() {
    if (this.warm && ++this.warmN < 3) return; if (this.warm) { this.camera.remove(this.warm); this.warm = null; } const f = this.cold.shift(); if (!f) return;
    if (!this.camera.parent) this.scene.add(this.camera); const g = new THREE.Group(); g.add(f()); g.traverse((o) => { if ((o as THREE.Light).isLight) o.visible = false; }); /* flere lys gir en annen skygger enn den spillet bruker */ g.scale.setScalar(0.0004); g.position.set(0, 0, -1); this.camera.add(g); this.warm = g; this.warmN = 0;
  }
  clear() { this.lastT = 0; this.lastBoat = [0, 0, 0]; this.boatV = [0, 0, 0]; for (const v of this.items.values()) v.group.parent?.remove(v.group); this.items.clear(); this.life.clear(); }
}

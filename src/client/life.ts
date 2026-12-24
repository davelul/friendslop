import * as THREE from 'three';
import type { BoatKind } from '../sim/boats';
import { FISH, type FishId } from '../sim/content';
import { qmul, qrot, qyaw, type Vec3 } from '../sim/math';
import type { BeastSnap, CoolSnap, GameState, Snapshot } from '../sim/types';
import type { FishModel, Models } from '../render/api';
import { beasts } from '../render/models/beist';
import { ICE } from '../render/models/boats';

export const fishScale = (f: FishId, kg: number) => { const d = FISH[f]; return Math.max(0.65, Math.min(2.1, Math.cbrt(kg / ((d.kg[0] + d.kg[1]) / 2)))); };
interface Shelf { group: THREE.Group; fish?: FishModel; key: string; drop: number; spot: { p: Vec3; yaw: number; s: number } }
/** Fast, men tilfeldig nok til at hylla ikke ser ut som et regneark. */
const jit = (id: number, k: number) => { const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

/** Fisken på is, og alt som lever utafor kartet. */
export class Life {
  private shelf = new Map<number, Shelf>(); private kind: BoatKind | null = null; private things = new Map<number, { k: BeastSnap['k']; group: THREE.Group; upd: (x: BeastSnap, s: Snapshot, dt: number, t: number) => void; trail: Vec3[] }>(); private ink: ReturnType<typeof beasts.makeInkasso> | null = null;
  constructor(private scene: THREE.Scene, private boat: () => THREE.Group, private models: Models) {}
  clear() { for (const v of this.shelf.values()) v.group.parent?.remove(v.group); this.shelf.clear(); for (const v of this.things.values()) this.scene.remove(v.group); this.things.clear(); if (this.ink) this.ink.group.visible = false; }

  /** Plassene ligger i lag: store fisker langs, små på tvers, puddinger i stabel. */
  private spot(i: CoolSnap, n: number, kind: BoatKind, max: number): Shelf['spot'] {
    const I = ICE[kind], len = i.fish ? FISH[i.fish].shape.len * fishScale(i.fish, i.kg) : 0.5, per = kind === 'jolle' ? 4 : 10, cols = kind === 'jolle' ? 2 : 5, rows = per / cols, lay = Math.floor(n / per), k = n % per, cx = (k % cols) + 0.5, cz = Math.floor(k / cols) + 0.5; void max;
    const s = Math.min(1, (I.w * 0.92) / len) * (i.fish ? fishScale(i.fish, i.kg) : 0.7), wide = len > I.w / cols * 1.15, x = wide ? jit(i.id, 1) * Math.max(0, I.w - len * Math.min(1, (I.w * 0.92) / len)) * 0.4 : (cx / cols - 0.5) * I.w * 0.86 + jit(i.id, 1) * 0.03, z = ((wide ? (k + 0.5) / per : cz / rows) - 0.5) * I.l * 0.82 + jit(i.id, 2) * 0.03;
    return { p: [I.c[0] + x, I.c[1] + 0.045 + lay * Math.min(0.085, I.h / 4), I.c[2] + z], yaw: (wide ? Math.PI / 2 : 0) + (k % 2 ? Math.PI : 0) + jit(i.id, 3) * 0.28, s };
  }
  cooler(g: GameState, dt: number, t: number) {
    const list = g.kjol ?? [], live = new Set<number>(); if (this.kind !== g.boat) { for (const v of this.shelf.values()) v.group.parent?.remove(v.group); this.shelf.clear(); this.kind = g.boat; }
    const per = g.boat === 'jolle' ? 4 : 10; let top = 0; for (const i of list) top = Math.max(top, Math.floor(i.slot / per));
    for (const i of list) {
      live.add(i.id); const key = `${i.fish}${i.mut}${i.slot}`; let v = this.shelf.get(i.id); if (v && v.key !== key) { v.group.parent?.remove(v.group); this.shelf.delete(i.id); v = undefined; }
      if (!v) { const f = i.fish ? this.models.makeFish(i.fish, i.mut) : undefined, group = (f ?? this.models.makeLoot('vrakgods')).group; v = { group, fish: f, key, drop: 0.5, spot: this.spot(i, i.slot, g.boat, g.kmax ?? 8) }; v.group.scale.setScalar(v.spot.s); this.shelf.set(i.id, v); }
      if (v.group.parent !== this.boat()) this.boat().add(v.group); v.drop = Math.max(0, v.drop - dt * 2.4); const b = v.drop > 0 ? Math.abs(Math.sin(v.drop * 9)) * v.drop * 0.4 : 0;
      v.group.visible = Math.floor(i.slot / per) > top - 2; if (!v.group.visible) continue; // de nederste ser ingen, og de koster
      v.group.position.set(v.spot.p[0], v.spot.p[1] + b, v.spot.p[2]); v.group.rotation.set(0, v.spot.yaw, i.alive ? Math.sin(t * 19 + i.id) * 0.5 : 1.42, 'YXZ'); v.fish?.update({ alive: i.alive, stun: !i.alive, carried: false, t, ice: true, flat: i.flat, gutted: i.sl }, dt);
    }
    for (const [id, v] of this.shelf) if (!live.has(id)) { v.group.parent?.remove(v.group); this.shelf.delete(id); }
  }

  private make(k: BeastSnap['k']) {
    if (k === 'arm') { const m = beasts.makeArm(); return { group: m.group, upd: (x: BeastSnap, _s: Snapshot, dt: number, t: number) => m.update({ rise: Math.max(0, x.a), grip: x.b, hits: x.n, t, rail: this.kind === 'sjark' ? 1 : undefined }, dt) }; }
    if (k === 'lokk') { const m = beasts.makeLure(); return { group: m.group, upd: (x: BeastSnap, s: Snapshot, dt: number, t: number) => m.update({ show: Math.max(0, x.a), jaw: x.b, hits: x.n, night: s.day > 0.45 && s.day < 0.95 ? 1 : 0, t }, dt) }; }
    if (k === 'hval') { const m = beasts.makeWhale(); return { group: m.group, upd: (x: BeastSnap, _s: Snapshot, dt: number, t: number) => m.update({ up: Math.max(0, x.a), blow: x.n, t }, dt) }; }
    if (k === 'tlf') { const m = beasts.makePhone(); return { group: m.group, upd: (x: BeastSnap, s: Snapshot, dt: number, t: number) => m.update({ ring: x.b > 0, night: s.day > 0.45 ? 1 : 0, t }, dt) }; }
    const m = beasts.makeSerpent(), trail: Vec3[] = [], path: Vec3[] = [];
    return { group: m.group, trail, upd: (x: BeastSnap, _s: Snapshot, dt: number, t: number) => {
      const h = trail[0]; if (!h) for (let i = 0; i < 60; i++) trail.push([x.p[0] + Math.sin(x.yaw) * i * 0.4, x.p[1] - i * 0.12, x.p[2] + Math.cos(x.yaw) * i * 0.4]); else if (Math.hypot(h[0] - x.p[0], h[2] - x.p[2]) > 0.4) { trail.unshift([...x.p]); if (trail.length > 64) trail.pop(); }
      path.length = 0; path.push(x.p); let acc = 0, last = x.p; for (const q of trail) { acc += Math.hypot(q[0] - last[0], q[2] - last[2]); last = q; if (acc >= 1.6) { acc = 0; path.push([q[0], q[1] - 0.6 + Math.sin(path.length * 1.35 - t * 2.4) * 0.75 - path.length * 0.05, q[2]]); if (path.length >= 14) break; } }
      m.update({ path, angry: x.a, t }, dt);
    } };
  }
  world(s: Snapshot, dt: number, t: number) {
    const live = new Set<number>();
    for (const x of s.be ?? []) {
      live.add(x.id); let v = this.things.get(x.id); if (!v) { v = { k: x.k, trail: [], ...this.make(x.k) }; this.things.set(x.id, v); this.scene.add(v.group); }
      if (x.k !== 'orm') { if (x.frame === 'b') { const w = qrot(s.boat.q, x.p); v.group.position.set(w[0] + s.boat.p[0], w[1] + s.boat.p[1], w[2] + s.boat.p[2]); v.group.quaternion.set(...qmul(s.boat.q, qyaw(x.yaw))); } else { v.group.position.set(...x.p); v.group.quaternion.set(...qyaw(x.yaw)); } }
      v.upd(x, s, dt, t);
    }
    for (const [id, v] of this.things) if (!live.has(id)) { this.scene.remove(v.group); v.group.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) m.skeleton.dispose(); }); this.things.delete(id); }
    const k = s.ik; if (k) { if (!this.ink) { this.ink = beasts.makeInkasso(); this.ink.group.scale.setScalar(0.9); this.scene.add(this.ink.group); } const g = this.ink.group; g.visible = true; if (k.frame === 'b') { const w = qrot(s.boat.q, k.p); g.position.set(w[0] + s.boat.p[0], w[1] + s.boat.p[1], w[2] + s.boat.p[2]); g.quaternion.set(...qmul(s.boat.q, qyaw(k.yaw))); } else { g.position.set(...k.p); g.quaternion.set(...qyaw(k.yaw)); } this.ink.update({ speed: k.speed, down: k.down, mode: k.frame === 'b' ? 'dekk' : 'uti', grab: k.grab, t }, dt); } else if (this.ink) this.ink.group.visible = false;
  }
  cold(): (() => THREE.Object3D)[] { return [() => beasts.makeArm().group, () => beasts.makeLure().group, () => beasts.makeWhale().group, () => beasts.makeSerpent().group, () => beasts.makePhone().group, () => beasts.makeInkasso().group]; }
}

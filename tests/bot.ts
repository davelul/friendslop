import { World, DT } from '../src/sim/world';
import { newBody, stepBody, toWorld, type Body } from '../src/sim/player';
import { waterHeight } from '../src/sim/waves';
import type { Order, PlayerInput, Tool, GameEvent } from '../src/sim/types';
import { dist, wrapAngle, type Vec3 } from '../src/sim/math';

/** En robot som eier sin egen kropp, akkurat som en ekte klient. */
export class Bot {
  b: Body; warp = 0; n = 0; tool: Tool = 'stang'; use = false; thr = 0; rud = 0; ctl = { x: 0, z: 0, jump: false, run: false, lock: false }; hold = 0; think = 0; tilt = 0;
  constructor(public w: World, public id: number) { this.b = newBody([0, 0, 0]); w.join(id, { name: 'Bot' + id, hat: 'ingen' }, 'k' + id); }
  order(o: Order) { if (o.mode) this.b.mode = o.mode; if (o.p) this.b.p = [...o.p] as Vec3; if (o.yaw !== undefined) this.b.yaw = o.yaw; if (o.push) { this.b.v = o.p ? [...o.push] as Vec3 : [this.b.v[0] + o.push[0], this.b.v[1] + o.push[1], this.b.v[2] + o.push[2]]; if (o.push[1] > 0.5) this.b.ground = false; } if (o.down !== undefined) this.b.down = o.down; this.warp = o.warp; }
  step(others: Vec3[]) {
    const w = this.w, place = { p: w.boat.p, q: w.boat.q, capsized: w.boat.capsized, def: w.boat.def, v: w.boat.v };
    stepBody(this.b, this.ctl, place, others, { speed: 1, restless: 0, heavy: false, carryKg: 0 }, (x, z) => waterHeight(w.waves, x, z, w.t, w.sea), w.t, DT);
    if (w.n % 2 === 0) this.send();
  }
  send() { const i: PlayerInput = { n: ++this.n, mode: this.b.mode, p: this.b.p, yaw: this.b.yaw, pitch: this.b.pitch, speed: 0, tool: this.tool, use: this.use, warp: this.warp, thr: this.thr, rud: this.rud }; this.w.input(this.id, i); }
  get me() { return this.w.players.get(this.id)!; }
  /** Fornuftig fisker: kjører til et felt, fisker, svimer, øser, drar hjem. */
  brain(goHome: boolean) {
    const w = this.w, b = w.boat, me = this.me; if (!w.running) { this.use = false; if (w.phase === 'havn' && w.n % 60 === 0) w.cmd(this.id, { k: 'vote', i: w.harbor!.stage === 'oppgradering' || w.harbor!.stage === 'rute' ? 0 : -1 }); return; }
    if (this.b.mode === 'maake') return;
    if (this.b.mode === 'uti') { this.use = false; const d = [b.p[0] - this.b.p[0], b.p[2] - this.b.p[2]]; this.b.yaw = Math.atan2(-d[0]!, -d[1]!); this.ctl.z = -1; if (w.n % 20 === 0) w.cmd(this.id, { k: b.capsized ? 'right' : 'climb' }); return; }
    this.ctl.z = 0; const captain = this.id === 0, spot = w.spots[0]!, goal: Vec3 = goHome ? [0, 0, 0] : spot.p, far = Math.hypot(b.p[0] - goal[0], b.p[2] - goal[2]);
    if (goHome && captain && w.canDock) { w.cmd(0, { k: 'dock' }); return; }
    const near = far <= (goHome ? 9 : 15); if (captain && ((!near && b.fill < 0.35) || (w.gear !== 0 && b.engine))) {
      this.use = false; const st = b.def.stations[0]!; const t: Vec3 = [st.pos[0], this.b.p[1], b.kind === 'jolle' ? 1.2 : st.pos[2] + 0.4];
      if (dist(this.b.p, t) > 0.3) { this.walk(t); return; }
      if (!b.engine) { if (w.n % 40 === 0) w.cmd(0, { k: 'motor' }); return; } if (!me.helm) { w.cmd(0, { k: 'helm', on: true }); return; }
      const want = Math.atan2(-(goal[0] - b.p[0]), -(goal[2] - b.p[2])), e = wrapAngle(want - b.heading); this.rud = Math.max(-1, Math.min(1, -e * 1.5)); const g = near || b.fill >= 0.35 ? 0 : far < 25 ? 1 : 3; this.thr = w.n % 12 < 6 ? Math.sign(g - w.gear) : 0; return;
    }
    if (me.helm && w.gear !== 0) { this.thr = w.n % 12 < 6 ? -Math.sign(w.gear) : 0; return; }
    if (me.helm) { w.cmd(this.id, { k: 'helm', on: false }); this.thr = 0; }
    // Som et menneske med øyne: når båten sier over, løper man til den høye sida, litt etter hverandre
    this.tilt = Math.abs(b.heel) > 0.42 ? this.tilt + DT : 0; if (this.tilt > 0.5 + this.id * 0.15 && Math.abs(this.b.p[0] + Math.sign(b.heel) * 0.7) > 0.3) { this.walk([-Math.sign(b.heel) * 0.7, 0, this.b.p[2]]); this.use = false; return; }
    if (b.fill > 0.1 && (me.line?.s !== 'kamp' || b.fill > 0.35)) { this.tool = 'oese'; this.use = false; if (w.n % 26 === 0) w.cmd(this.id, { k: 'swing' }); return; }
    const alive = w.items.find((i) => i.alive && i.by < 0 && i.frame === 'b'); const mine = w.items.find((i) => i.kind === 'mine');
    if (mine && this.id === 0) { if (me.carry === mine.id) { this.b.yaw = Math.PI / 2; this.b.pitch = 0.4; this.send(); w.cmd(0, { k: 'throw' }); } else { this.walk(mine.p); if (w.n % 10 === 0) w.cmd(0, { k: 'pick', item: mine.id }); } return; }
    if (w.draug?.frame === 'b' && w.draug.reveal === 1) { this.tool = 'klubbe'; this.use = false; this.look(w.draug.p); if (w.n % 26 === 0) w.cmd(this.id, { k: 'swing' }); return; }
    if (alive && !me.line && (this.id === 0 || w.crewN < 2)) { this.tool = 'klubbe'; this.use = false; if (dist(alive.p, this.b.p) > 1.1) this.walk(alive.p); else this.look(alive.p); if (w.n % 26 === 0) w.cmd(this.id, { k: 'swing' }); return; }
    const kasse = b.def.stations.find((s) => s.id === 'kasse')!; const loose = w.items.find((i) => i.stun && i.by < 0 && i.frame === 'b' && i.kg <= b.def.holdKg);
    if (this.id === 0 && !me.line && (me.carry || loose) && w.hold.length < b.def.holdN) { if (me.carry) { this.walk(kasse.pos); if (w.n % 15 === 0) w.cmd(0, { k: 'store' }); } else { this.walk(loose!.p); if (w.n % 15 === 0) w.cmd(0, { k: 'pick', item: loose!.id }); } this.use = false; return; }
    this.tool = 'stang'; const l = me.line; const side = this.id % 2 ? 1 : -1; if (!l) { this.walk([0.3 * side, 0, 0.55 - 0.42 * this.id]); if (this.ctl.z) { this.use = false; return; } this.b.yaw = -side * Math.PI / 2; this.b.pitch = 0; this.hold += 1; this.use = this.hold > 20; return; }
    this.hold = 0; if (l.s === 'lader') this.use = l.power < 0.55; else if (l.s === 'venter' || l.s === 'flyr') this.use = false; else if (l.s === 'napp') this.use = l.win < 0.75; else if (l.land > 0) { this.use = false; if (w.n % 9 === 0) w.cmd(this.id, { k: 'klepp' }); } else this.use = l.ten < 0.75 && (l.surge <= 0 || l.ten < 0.2);
  }
  look(p: Vec3) { this.b.yaw = Math.atan2(-(p[0] - this.b.p[0]), -(p[2] - this.b.p[2])); }
  walk(p: Vec3) { this.look(p); this.ctl.z = dist([p[0], 0, p[2]], [this.b.p[0], 0, this.b.p[2]]) > 0.25 ? -1 : 0; }
}
export function simulate(w: World, bots: Bot[], secs: number, plan: (w: World) => boolean, log?: (e: GameEvent) => void) {
  for (let i = 0; i < secs * 60; i++) {
    for (const o of w.takeOrders()) bots.find((b) => b.id === o.pid)?.order(o.o);
    for (const b of bots) { b.brain(plan(w)); const oth = w.alive.filter((p) => p.info.id !== b.id && p.mode === 'dekk').map((p) => p.p); b.step(oth); }
    w.step(DT); for (const e of w.takeEvents()) log?.(e); w.missionOut = []; if (w.phase === 'tap' || w.phase === 'seier') return; void toWorld;
  }
}

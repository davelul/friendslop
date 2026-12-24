import { HostNet, JoinNet } from '../net/net';
import type { ClientMsg, Cmd, GameEvent, GameState, HostMsg, MissionView, Order, Pid, PlayerInput, Profile, Snapshot } from '../sim/types';
import { DT, World } from '../sim/world';
import { ViewBuffer, mix } from './view';

export interface Session {
  me: Pid; g: GameState | null; mission: MissionView | null; events: GameEvent[]; orders: Order[]; code: string | null; ping: number; world: World | null; paused: boolean;
  frame(dt: number): Snapshot | null; input(i: PlayerInput): void; cmd(c: Cmd): void; close(): void;
}
/** Vertens egen økt. Alene er det samme kode, bare uten nett. */
export class HostSession implements Session {
  me = 0; g: GameState; mission: MissionView | null = null; events: GameEvent[] = []; orders: Order[] = []; code: string | null = null; ping = 0; paused = false; world: World;
  private net: HostNet | null = null; private acc = 0; private last = performance.now(); private prev: Snapshot; private cur: Snapshot; private worker: Worker; private stateT = 0; private url: string;
  constructor(profile: Profile, key: string, private solo: boolean, cb: { open(code: string): void; error(t: string): void }) {
    this.world = new World((Math.random() * 2 ** 31) | 0, solo); this.world.join(0, profile, key); this.g = this.world.state(); this.prev = this.cur = structuredClone(this.world.snapshot());
    if (!solo) this.net = new HostNet({
      open: (c) => { this.code = c; cb.open(c); }, error: cb.error, full: () => this.world.online.length >= 4,
      join: (pid, p, k) => { this.world.join(pid, p, k); this.net!.send(pid, { m: 'g', g: (this.g = this.world.state()) }); }, leave: (pid) => this.world.leave(pid),
      msg: (pid, m: ClientMsg) => { if (m.m === 'i') this.world.input(pid, m.i); else if (m.m === 'c') this.world.cmd(pid, m.c); },
    });
    // Nettlesere stanser tegningen når fanen er skjult. En arbeider holder havet i gang for de andre.
    this.url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })); this.worker = new Worker(this.url); this.worker.onmessage = () => { if (document.hidden) this.tick(); };
  }
  private tick() {
    const now = performance.now(); if (this.solo && (this.paused || document.hidden)) { this.last = now; return; } this.acc += Math.min(0.25, (now - this.last) / 1000); this.last = now; const w = this.world;
    while (this.acc >= DT) {
      this.acc -= DT; w.step(DT); this.prev = this.cur; this.cur = structuredClone(w.snapshot());
      const ev = w.takeEvents(); if (ev.some((e) => e.k === 'phase')) { w.dirty = false; this.g = w.state(); this.net?.all({ m: 'g', g: this.g }); } // ny fase først, ellers kan en gjest havne på feil sted
      for (const o of w.takeOrders()) if (o.pid === 0) this.orders.push(o.o); else this.net?.send(o.pid, { m: 'o', o: o.o });
      for (const o of w.missionOut) if (o.pid === 0) this.mission = o.m; else this.net?.send(o.pid, { m: 'oppdrag', o: o.m }); w.missionOut = [];
      if (ev.length) { this.events.push(...ev); if (this.events.length > 200) this.events.splice(0, 100); this.net?.all({ m: 'e', e: ev }); }
      this.stateT -= DT; if ((w.dirty && this.stateT <= 0) || this.stateT < -2) { w.dirty = false; this.stateT = 0.1; this.g = w.state(); this.net?.all({ m: 'g', g: this.g }); }
      if (w.n % 3 === 0) this.net?.all({ m: 's', s: this.cur }, true);
    }
  }
  frame() { this.tick(); return mix(this.prev, this.cur, this.acc / DT); }
  input(i: PlayerInput) { this.world.input(0, i); }
  cmd(c: Cmd) { this.world.cmd(0, c); }
  close() { this.worker.terminate(); URL.revokeObjectURL(this.url); this.net?.close(); }
}
export class JoinSession implements Session {
  me = -1; g: GameState | null = null; mission: MissionView | null = null; events: GameEvent[] = []; orders: Order[] = []; code: string; ping = 0; paused = false; world = null; private view = new ViewBuffer(0.09); private net: JoinNet;
  constructor(code: string, profile: Profile, key: string, cb: { ready(): void; error(t: string): void }) { this.code = code; this.net = new JoinNet(code, profile, key, { error: cb.error, msg: (m) => { this.on(m); if (m.m === 'hei') cb.ready(); } }); }
  private on(m: HostMsg) {
    if (m.m === 'hei') this.me = m.pid; else if (m.m === 's') { this.view.push(m.s, performance.now() / 1000); } else if (m.m === 'g') { if (!this.g || m.g.v > this.g.v) this.g = m.g; }
    else if (m.m === 'e') { this.events.push(...m.e); if (this.events.length > 200) this.events.splice(0, 100); } else if (m.m === 'o') this.orders.push(m.o); else if (m.m === 'oppdrag') this.mission = m.o;
  }
  frame(dt: number) { if (!this.view.ready) return null; const s = this.view.sample(dt); this.ping = Math.max(0, Math.round((this.view.latest.t - s.t) * 1000) - 140); return s; }
  input(i: PlayerInput) { this.net.send({ m: 'i', i }, true); }
  cmd(c: Cmd) { this.net.send({ m: 'c', c }); }
  close() { this.net.close(); }
}

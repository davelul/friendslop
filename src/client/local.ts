import { BOATS } from '../sim/boats';
import { add, clamp, type Vec3 } from '../sim/math';
import { EYE, newBody, stepBody, type Body, type Ctl, type Place } from '../sim/player';
import type { GameState, Order, PlayerInput, Pid, Snapshot, Tool } from '../sim/types';
import { waterHeight, type Wave } from '../sim/waves';

/** Min egen spiller. Beveges med en gang her, og verten får vite hvor jeg er. */
export class LocalPlayer {
  body: Body = newBody([0, 0, 0]); tool: Tool = 'stang'; private held = false; private tap = false; thr = 0; rud = 0; warp = 0; ctl: Ctl = { x: 0, z: 0, jump: false, run: false, lock: false };
  private n = 0; private sendT = 0; private lastUse = false; private acc = 0; shake = 0; plask = false; private lift = 0;
  constructor(public me: Pid) {}
  get use() { return this.held; }
  set use(v: boolean) { this.held = v; if (v) this.tap = true; } // et kort klikk mellom to bilder skal også telle
  order(o: Order) {
    const b = this.body; this.warp = o.warp;
    if (o.mode) b.mode = o.mode; if (o.p) b.p = [...o.p]; if (o.yaw !== undefined) b.yaw = o.yaw; if (o.down !== undefined) b.down = o.down;
    if (o.push) { b.v = o.p ? [...o.push] : add(b.v, o.push); if (o.push[1] > 0.5) { b.ground = false; b.p[1] += 0.02; } this.shake = Math.min(1, this.shake + Math.hypot(...o.push) * 0.12); }
  }
  place(s: Snapshot, g: GameState, v?: Vec3): Place { return { p: s.boat.p, q: s.boat.q, capsized: s.boat.capsized, def: BOATS[g.boat], v }; }
  step(dt: number, s: Snapshot, g: GameState, waves: Wave[], boatV: Vec3, helm: boolean, carryKg: number) {
    const u = g.upgrades, others = s.pl.filter((p) => p.id !== this.me && p.mode === 'dekk').map((p) => p.p); const pl = this.place(s, g, boatV);
    if (s.dr?.frame === 'b') others.push(s.dr.p);
    const y0 = this.body.p[1], m0 = this.body.mode; this.ctl.lock = helm; this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc > 0) {
      const h = Math.min(this.acc, 1 / 60); this.acc -= h; if (this.acc < 1e-4) this.acc = 0;
      const ev = stepBody(this.body, this.ctl, pl, others, { speed: 1 + 0.75 * (u.energidrikk ?? 0), restless: helm ? 0 : u.energidrikk ?? 0, heavy: !!u.blyhyre, carryKg }, (x, z) => waterHeight(waves, x, z, s.t, s.sea), s.t, h);
      if (ev === 'plask') this.plask = true;
    }
    const dy = this.body.p[1] - y0; if (m0 === this.body.mode && this.body.ground && Math.abs(dy) > 0.08) this.lift -= dy; this.lift *= Math.exp(-11 * dt); // myke trinn
    this.shake = Math.max(0, this.shake - dt * 2.2);
  }
  /** Gir en pakke 30 ganger i sekundet, eller straks når museknappen endres. */
  packet(dt: number): PlayerInput | null {
    const use = this.held || this.tap; this.sendT -= dt; if (this.sendT > 0 && use === this.lastUse) return null; this.sendT = 1 / 30; this.lastUse = use; this.tap = false; const b = this.body;
    return { n: ++this.n, mode: b.mode, p: [...b.p], yaw: b.yaw, pitch: b.pitch, speed: Math.hypot(b.v[0], b.v[2]), tool: this.tool, use, warp: this.warp, thr: this.thr, rud: this.rud };
  }
  look(dx: number, dy: number, sens: number, inv: boolean) { const b = this.body, k = 0.0022 * sens; b.yaw -= dx * k; b.pitch = clamp(b.pitch - dy * k * (inv ? -1 : 1), -1.5, 1.5); }
  get eye(): Vec3 { return [0, this.body.down > 0.15 ? 0.45 : EYE + this.lift, 0]; }
}

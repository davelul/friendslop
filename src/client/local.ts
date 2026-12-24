import { BOATS } from '../sim/boats';
import { add, clamp, type Vec3 } from '../sim/math';
import { EYE, newBody, stepBody, type Body, type Ctl, type Place } from '../sim/player';
import type { GameState, Order, PlayerInput, Pid, Snapshot, Tool } from '../sim/types';
import { Knife } from '../sim/sloy';
import { waterHeight, type Wave } from '../sim/waves';

/** Min egen spiller. Beveges med en gang her, og verten får vite hvor jeg er. */
export class LocalPlayer {
  body: Body = newBody([0, 0, 0]); tool: Tool = 'stang'; private held = false; private tap = false; thr = 0; rud = 0; warp = 0; ctl: Ctl = { x: 0, z: 0, jump: false, run: false, lock: false };
  private n = 0; private sendT = 0; private lastUse = false; private acc = 0; shake = 0; plask = false; private lift = 0;
  /** Kniven når jeg sløyer. Styres her, så den aldri lagger. */
  knife: Knife | null = null; private mx = 0; private my = 0; private bump = 0; private lastV: Vec3 = [0, 0, 0]; private slips = 0; private igjen = 1;
  constructor(public me: Pid) {}
  /** 'glipp' når kniven bommer, 'ferdig' når innvollene er ute. */
  gut(dt: number, s: Snapshot, boatV: Vec3, dir: number): 'glipp' | 'ferdig' | null {
    const me = s.pl.find((p) => p.id === this.me), it = me?.gut ? s.it.find((i) => i.id === me.gut) : null; if (!it?.fish) { this.knife = null; return null; }
    if (this.knife?.v.item !== it.id) { this.knife = new Knife(it.id, it.fish, it.kg); this.slips = 0; } const k = this.knife!; if (k.done) { if ((this.igjen -= dt) > 0) return null; this.igjen = 1; return 'ferdig'; } this.igjen = 1; // svarer ikke verten, spør vi igjen
    const acc = Math.min(1, Math.abs(boatV[1] - this.lastV[1]) / Math.max(dt, 1e-3) / 9); this.lastV = [...boatV]; let near = 0; for (const p of s.pl) if (p.id !== this.me && p.mode === 'dekk') { const d = Math.hypot(p.p[0] - this.body.p[0], p.p[2] - this.body.p[2]); if (d < 1.6) near = Math.max(near, Math.min(1, p.speed / 4) * (1.6 - d)); } this.bump = Math.max(acc * 0.8, near * 0.8, this.body.ground ? 0 : 0.6);
    k.step(Math.min(dt, 0.05), this.held, this.mx, this.my, { heel: s.boat.heel, speed: Math.hypot(boatV[0], boatV[2]), engine: s.boat.engine, gear: dir, bump: this.bump, slick: it.mut === 'spokelse' ? 1.5 : 0 }); this.mx = this.my = 0;
    if (k.v.slip > this.slips) { this.slips = k.v.slip; this.shake = Math.min(1, this.shake + 0.45); return 'glipp'; } return k.done ? 'ferdig' : null;
  }
  get use() { return this.held; }
  set use(v: boolean) { this.held = v; if (v) this.tap = true; } // et kort klikk mellom to bilder skal også telle
  order(o: Order) {
    const b = this.body; this.warp = o.warp;
    if (o.mode) b.mode = o.mode; if (o.p) b.p = [...o.p]; if (o.yaw !== undefined) b.yaw = o.yaw; if (o.down !== undefined) b.down = o.down;
    if (o.push) { b.v = o.p ? [...o.push] : add(b.v, o.push); if (o.push[1] > 0.5) { b.ground = false; b.p[1] += 0.02; } this.shake = Math.min(1, this.shake + Math.hypot(...o.push) * 0.12); }
  }
  place(s: Snapshot, g: GameState, v?: Vec3): Place { return { p: s.boat.p, q: s.boat.q, capsized: s.boat.capsized, def: BOATS[g.boat], v }; }
  step(dt: number, s: Snapshot, g: GameState, waves: Wave[], boatV: Vec3, helm: boolean, carryKg: number) {
    const u = g.upgrades, others = s.pl.filter((p) => p.id !== this.me && p.mode === this.body.mode && p.mode !== 'uti').map((p) => p.p); const pl = this.place(s, g, boatV);
    if (s.dr?.frame === 'b') others.push(s.dr.p);
    const y0 = this.body.p[1], m0 = this.body.mode; this.ctl.lock = helm || !!this.knife; this.acc = Math.min(this.acc + dt, 0.1);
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
  look(dx: number, dy: number, sens: number, inv: boolean) { if (this.knife) { this.mx -= dx * 0.004 * sens; this.my += -dy * 0.004 * sens; return; } const b = this.body, k = 0.0022 * sens; b.yaw -= dx * k; b.pitch = clamp(b.pitch - dy * k * (inv ? -1 : 1), -1.5, 1.5); }
  get eye(): Vec3 { return [0, this.body.down > 0.15 ? 0.45 : EYE + this.lift, 0]; }
}

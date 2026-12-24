import { halfWidth, insideHull, rundt } from './boats';
import { add, clamp, dist, dot, norm, scale, sub, type Vec3 } from './math';
import { boardingPoint, floorAt, pushOutBoxes } from './player';
import type { InkassoSnap } from './types';
import { waterHeight } from './waves';
import type { World } from './world';

/** Inkassomannen. Mønstrer på når kvoten ryker. 95 kilo pågangsmot. */
export class Inkasso {
  on = false; p: Vec3 = [0, 0, 0]; v: Vec3 = [0, 0, 0]; frame: 'b' | 'w' = 'b'; yaw = Math.PI; down = 0; speed = 0; private t = 0; private takeT = 30; private goal: Vec3 | null = null; private idle = 0; private grab = false; fees = 0;
  constructor(private w: World) {}
  reset(on: boolean) { this.on = on; this.frame = 'b'; this.down = 0; this.v = [0, 0, 0]; this.takeT = 34; this.fees = 0; this.goal = null; if (on) { const jolle = this.w.boat.kind === 'jolle'; this.p = jolle ? [0, 0.34, -1.42] : [1.05, 0.32, -0.5]; this.yaw = Math.PI; this.idle = 8; } } // han står oppå fiskestampen, midt i synsfeltet, og venter til dere ser ham
  snap(): InkassoSnap | null { return this.on ? { p: this.p, frame: this.frame, yaw: this.yaw, speed: this.speed, down: this.down, grab: this.grab } : null; }
  get kg() { return this.on && this.frame === 'b' ? 95 : 0; }
  /** Slag eller kastet fisk. */
  hit(f: Vec3, k: number, by: string) {
    if (!this.on || this.frame !== 'b') return; this.v = add(this.v, [f[0] * 3.1 * k, 2.6, f[2] * 3.1 * k]); this.p[1] += 0.03; this.down = 1; this.goal = null; this.grab = false;
    this.w.emit({ k: 'inkasso', what: 'slag', text: '' }); if (this.w.rng.chance(0.4)) this.w.toast(this.w.rng.pick([`«Dette noteres, ${by}!»`, '«Jeg er bare på jobb!»', '«Slag av tjenestemann. 40 kroner.»', '«Ikke slipset!»']), 'rar');
  }
  step(dt: number) {
    if (!this.on) return; const w = this.w, b = w.boat, d = b.def, r = w.rng; this.t += dt; this.down = Math.max(0, this.down - dt); this.speed = 0;
    if (this.frame === 'w') {
      const wy = waterHeight(w.waves, this.p[0], this.p[2], w.t, w.sea), to = sub(b.p, this.p), l = Math.hypot(to[0], to[2]) || 1, s = this.t < 6 ? 0 : Math.max(2.1, b.speed * 0.9 + 0.7);
      if (this.p[1] > wy - 0.7) { this.v[1] -= 9.81 * dt; this.p = add(this.p, scale(this.v, dt)); } else this.p = [this.p[0] + (to[0] / l) * s * dt, wy - 0.85, this.p[2] + (to[2] / l) * s * dt];
      this.speed = s; this.yaw = Math.atan2(-to[0], -to[2]); const loc = b.toLocal(this.p);
      if (this.t > 9 && !b.capsized && insideHull(d, loc[0], loc[2], -0.8)) { this.frame = 'b'; this.p = boardingPoint(d, loc); this.v = [0, 0, 0]; this.t = 0; this.takeT = Math.max(this.takeT, 14); w.emit({ k: 'inkasso', what: 'klatrer', text: '' }); w.toast('Inkassomannen er tilbake. Han er våt og har økt renta', 'ille'); }
      return;
    }
    if (b.capsized) { this.overboard(false); return; }
    const fl = floorAt(d, this.p[0], this.p[2], this.p[1] + 0.05);
    if (this.p[1] > fl + 0.02 || this.v[1] > 0) {
      this.v[1] -= 9.81 * dt; this.p = add(this.p, scale(this.v, dt)); if (this.p[1] < fl) { this.p[1] = fl; this.v = [this.v[0] * 0.4, 0, this.v[2] * 0.4]; }
      if (!insideHull(d, this.p[0], this.p[2], 0.05)) { this.overboard(true); return; }
    } else {
      this.p[1] = fl; this.p = add(this.p, [this.v[0] * dt, 0, this.v[2] * dt]); this.v = scale(this.v, Math.exp(-5 * dt)); pushOutBoxes(d, this.p, 0.24);
      const h = Math.max(0.05, halfWidth(d, this.p[2]) - 0.2); this.p[0] = clamp(this.p[0], -h, h); this.p[2] = clamp(this.p[2], -d.length / 2 + 0.35, d.length / 2 - 0.3);
      if (this.down > 0) return;
      if ((this.takeT -= dt) <= 0) {
        const it = w.items.filter((i) => i.kind === 'fisk' && i.by < 0 && i.frame === 'b' && !i.alive).sort((x, y) => y.value - x.value)[0], st = d.stations.find((s) => s.id === 'kasse')!; const tgt: Vec3 | null = it ? it.p : w.hold.length ? st.pos : null;
        if (!tgt) this.takeT = 6; else if (this.walk(tgt, 1.5, dt) < (it ? 0.6 : 1.2)) { const v = it ? w.removeItem(it) : w.stealValue(); this.takeT = r.range(38, 56); this.grab = true; this.idle = 1.6; const paid = Math.round(v * 0.5); w.payDebt(paid); w.emit({ k: 'inkasso', what: 'tar', text: '' }); w.toast(`Inkassomannen beslagla fisk for ${v} kr. ${paid} kr går til gjelda`, 'ille'); }
        return;
      }
      if (this.idle > 0) { this.idle -= dt; if (this.idle < 0.6) this.grab = false; return; }
      if (!this.goal) { this.goal = [r.range(-0.7, 0.7) * d.beam * 0.4, 0, r.range(-0.3, 0.42) * d.length]; }
      if (this.walk(this.goal, 0.9, dt) < 0.25 || r.chance(dt * 0.1)) { this.goal = null; this.idle = r.range(2, 6); const v = w.alive.find((p) => p.mode === 'dekk'); if (v) this.yaw = Math.atan2(-(v.p[0] - this.p[0]), -(v.p[2] - this.p[2])); }
    }
  }
  private walk(g: Vec3, sp: number, dt: number) { const v = sub(g, this.p), l = Math.hypot(v[0], v[2]); if (l > 0.1) { const u = sub(rundt(this.w.boat.def, this.p, g), this.p), m = Math.hypot(u[0], u[2]) || 1; this.p[0] += (u[0] / m) * sp * dt; this.p[2] += (u[2] / m) * sp * dt; this.yaw = Math.atan2(-u[0], -u[2]); this.speed = sp; } return l; }
  private overboard(fee: boolean) {
    const w = this.w, b = w.boat; this.p = b.toWorld(this.p); this.frame = 'w'; this.t = 0; this.v = [...b.v]; this.down = 0; this.grab = false; w.emit({ k: 'splash', p: this.p, big: 2.8 });
    if (fee && this.fees < 4) { this.fees++; w.payDebt(-40); w.emit({ k: 'inkasso', what: 'plask', text: '' }); w.toast('PLASK! Badegebyr: 40 kr. Verdt hver krone', 'bra'); }
  }
}
void dist; void dot; void norm;

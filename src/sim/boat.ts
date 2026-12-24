import { BOATS, halfWidth, type BoatDef, type BoatKind } from './boats';
import { add, clamp, cross, damp, len, qheading, qintegrate, qinvrot, qmul, qnlerp, qrot, qyaw, scale, sub, type Quat, type Vec3 } from './math';
import { waterHeight, type Wave } from './waves';

const G = 9.81;
interface HullPoint { p: Vec3; area: number; col: number; prev: number }
export interface Load { p: Vec3; kg: number }
export interface Pull { at: Vec3; /*båtrom*/ f: Vec3 /*verden, newton*/ }
export interface BoatMods { lift: number; thrust: number; bail: number; stiff?: number /*flere ombord som holder balansen*/ }

/** Stivt legeme på bølger. Vekt om bord gir krengning, og rekka under vann gir vann i båten. Alt annet følger av det. */
export class Boat {
  def: BoatDef; p: Vec3 = [0, 0, 0]; q: Quat = [0, 0, 0, 1]; v: Vec3 = [0, 0, 0]; w: Vec3 = [0, 0, 0]; // w i båtrom
  waterKg = 0; hull = 1; engine = false; throttle = 0; rudder = 0;
  capsized = false; righting = 0; // >0 mens den er på vei opp igjen
  overT = 0; fullT = 0; inflow = 0; heel = 0; propWet = true;
  private pts: HullPoint[] = []; private rail: Vec3[] = []; private rho = 1; private fresh = true;

  constructor(public kind: BoatKind) {
    this.def = BOATS[kind]; const d = this.def, nx = 5, nz = 9;
    for (let i = 0; i < nz; i++) {
      const z = (-0.5 + (i + 0.5) / nz) * d.length, hw = halfWidth(d, z);
      if (hw < 0.05) continue;
      for (let j = 0; j < nx; j++) {
        const u = -1 + (2 * (j + 0.5)) / nx, yb = d.bottomY * (1 - 0.45 * u * u);
        this.pts.push({ p: [u * hw * (kind === 'jolle' ? 1.28 : 1.05), yb, z], area: ((2 * hw) / nx) * (d.length / nz), col: d.gunwaleY - yb, prev: 0 });
      }
      this.rail.push([hw, d.gunwaleY, z], [-hw, d.gunwaleY, z]);
    }
    this.rail.push([0, d.gunwaleY + 0.1, -d.length / 2], [0, d.gunwaleY, d.length / 2]);
    let vol = 0; for (const h of this.pts) vol += h.area * -h.p[1];
    this.rho = d.mass / vol;
  }

  reset(p: Vec3, yaw: number) {
    this.p = [...p]; this.q = qyaw(yaw); this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.waterKg = 0; this.engine = false;
    this.throttle = this.rudder = 0; this.capsized = false; this.righting = this.overT = this.fullT = 0; this.fresh = true;
  }
  toWorld(l: Vec3): Vec3 { return add(this.p, qrot(this.q, l)); }
  toLocal(w: Vec3): Vec3 { return qinvrot(this.q, sub(w, this.p)); }
  velAt(l: Vec3): Vec3 { return add(this.v, qrot(this.q, cross(this.w, l))); }
  get speed() { return Math.hypot(this.v[0], this.v[2]); }
  get fill() { return this.waterKg / this.def.capacity; }
  get heading() { return qheading(this.q); }

  step(dt: number, waves: Wave[], t: number, sea: number, loads: Load[], pulls: Pull[], mods: BoatMods) {
    const d = this.def, up = qrot(this.q, [0, 1, 0]);
    const gl = qinvrot(this.q, [0, -1, 0]);
    this.heel = Math.atan2(-qrot(this.q, [1, 0, 0])[1], up[1]);

    // Vannet i båten renner til lav side. Det er dette som gjør en halvfull båt så ustabil.
    const slosh = clamp(this.fill * 6, 0, 1);
    const wl: Load = { kg: this.waterKg, p: [clamp(gl[0] * 2.6, -1, 1) * d.beam * 0.3 * slosh, d.deckY + 0.12, clamp(gl[2] * 3, -1, 1) * d.length * 0.2 * slosh] };
    let m = d.mass; const all = this.capsized ? [] : [...loads, wl];
    for (const l of all) m += l.kg;

    let f: Vec3 = [0, -d.mass * G, 0], tq: Vec3 = cross([0, d.bottomY * 0.3, 0], scale(gl, d.mass * G));
    for (const l of all) { f[1] -= l.kg * G; tq = add(tq, cross(l.p, scale(gl, l.kg * G))); }

    // Oppdrift per punkt under skroget
    const k = this.rho * G * mods.lift, cz = this.rho * (this.kind === 'jolle' ? 2.6 : 2.2);
    let wet = 0;
    for (const h of this.pts) {
      const wp = this.toWorld(h.p), wy = waterHeight(waves, wp[0], wp[2], t, sea);
      const wv = this.fresh ? 0 : clamp((wy - h.prev) / dt, -4, 4); h.prev = wy;
      let depth = wy - wp[1] + (this.capsized ? 0.5 : 0);
      if (depth <= 0) continue;
      wet++;
      const col = this.capsized ? 0.9 : h.col; depth = Math.min(depth, col);
      const vp = this.velAt(h.p);
      const fy = k * h.area * depth + cz * h.area * clamp(wv - vp[1], -3, 3) * Math.min(1, depth / 0.15);
      f[1] += fy; if (!this.capsized) tq = add(tq, cross(h.p, qinvrot(this.q, [0, fy, 0])));
    }
    // Bølgeskråning skyver båten litt nedover
    const e = 1.5, sx = waterHeight(waves, this.p[0] + e, this.p[2], t, sea) - waterHeight(waves, this.p[0] - e, this.p[2], t, sea);
    const sz = waterHeight(waves, this.p[0], this.p[2] + e, t, sea) - waterHeight(waves, this.p[0], this.p[2] - e, t, sea);
    f[0] -= (sx / (2 * e)) * m * G * 0.16; f[2] -= (sz / (2 * e)) * m * G * 0.16;
    this.fresh = false;

    // Motstand i båtens egen retning, mye mer på tvers enn på langs
    const vl = qinvrot(this.q, this.v), sf = wet ? 1 : 0.05, vmax = this.kind === 'jolle' ? 5.2 : 8.2;
    const cf = d.thrust / (vmax * vmax);
    const drag: Vec3 = [-vl[0] * d.mass * 1.6 * sf, 0, -(cf * Math.abs(vl[2]) + d.mass * 0.05) * vl[2] * (1 + this.fill * 2.5) * sf];
    f = add(f, qrot(this.q, drag));

    // Motor. Propellen må være i vannet
    const stern = this.toWorld([0, d.bottomY, d.length / 2]);
    this.propWet = waterHeight(waves, stern[0], stern[2], t, sea) > stern[1] + 0.02;
    if (this.engine && !this.capsized) {
      const th = d.thrust * mods.thrust * this.throttle * (this.propWet ? 1 : 0.1);
      f = add(f, qrot(this.q, [0, 0, -th])); f[1] = Math.max(f[1], -m * G * 3);
    }
    const flow = -vl[2] * 0.75 + (this.engine && this.propWet ? this.throttle * 1.6 : 0);
    const yawRate = -this.rudder * clamp(flow, -4, 6) * (this.kind === 'jolle' ? 0.2 : 0.1);
    const I: Vec3 = [m * (d.length ** 2 + 1) / 12, m * (d.length ** 2 + d.beam ** 2) / 12, m * (d.beam ** 2 + 1.2) / 10];
    tq[1] += (yawRate - this.w[1]) * I[1] * 2.2;
    tq[2] += this.rudder * clamp(flow, 0, 6) * m * (this.kind === 'jolle' ? 0.12 : 0.16); // legger seg i svingen
    for (const pl of pulls) { f = add(f, pl.f); tq = add(tq, cross(pl.at, qinvrot(this.q, pl.f))); }
    tq[0] -= this.w[0] * I[0] * 1.1; tq[2] -= this.w[2] * I[2] * 1.3;

    if (mods.stiff && !this.capsized) tq[2] -= (qrot(this.q, [1, 0, 0])[1] * 2.2 + this.w[2] * 1.4) * I[2] * mods.stiff;
    // Baug og hekk kan grave seg ned, men aldri stupe: oppdriften er mettet der nede og løfter ikke selv
    if (!this.capsized) { const z = qrot(this.q, [0, 0, 1])[1], k = clamp((Math.abs(z) - 0.24) / 0.2, 0, 1); if (k > 0) tq[0] += (z * 11 - this.w[0] * 4) * I[0] * k; }
    // Vippepunktet er seigt: fra 24 grader siger den over i stedet for å smelle rundt, så noen rekker å løpe til andre siden
    if (!this.capsized) { const r = qrot(this.q, [1, 0, 0])[1], k = clamp((Math.abs(r) - 0.4) / 0.16, 0, 1) * clamp(1.6 - this.tipT / 3, 0, 1); this.tipT = Math.abs(r) > 0.45 ? this.tipT + dt : Math.max(0, this.tipT - dt * 2); if (k > 0) { if (r * this.w[2] > 0) tq[2] -= this.w[2] * I[2] * 11 * k; tq[2] -= Math.sign(r) * Math.min(Math.abs(r), 0.8) * I[2] * 2.4 * k; } }
    if (this.steady > 0 && !this.capsized) { this.steady -= dt; tq[2] -= (qrot(this.q, [1, 0, 0])[1] * 7 + this.w[2] * 3) * I[2] * Math.min(1, this.steady / 2); tq[0] += (qrot(this.q, [0, 0, 1])[1] * 7 - this.w[0] * 3) * I[0] * Math.min(1, this.steady / 2); } // rolig mens folk klatrer om bord igjen
    if (this.capsized) {
      // Hviler med kjølen i været til noen drar den rundt
      const r = qrot(this.q, [1, 0, 0]), tilt = Math.atan2(r[1], -up[1]);
      tq[2] += clamp(tilt, -1, 1) * I[2] * 9; tq[0] += clamp(qrot(this.q, [0, 0, 1])[1], -1, 1) * -I[0] * 6;
      tq[2] -= this.w[2] * I[2] * 1.5;
    }

    this.v = add(this.v, scale(f, dt / m));
    this.w = [this.w[0] + (tq[0] / I[0]) * dt, this.w[1] + (tq[1] / I[1]) * dt, this.w[2] + (tq[2] / I[2]) * dt];
    const wl2 = len(this.w); if (wl2 > 5) this.w = scale(this.w, 5 / wl2);
    this.p = add(this.p, scale(this.v, dt)); this.q = qintegrate(this.q, qrot(this.q, this.w), dt);

    // Vann over ripa, lekkasje og pumping
    this.inflow = 0;
    if (!this.capsized) {
      const per = this.kind === 'jolle' ? 34 : 130;
      for (const r of this.rail) {
        const wp = this.toWorld(r), over = waterHeight(waves, wp[0], wp[2], t, sea) - wp[1];
        if (over > 0) this.inflow += Math.min(over, 0.5) * per;
      }
      this.inflow = Math.min(this.inflow, this.kind === 'jolle' ? 62 : 330); // en neddykket ripe skal gi panikk, ikke slutt på to sekunder
      this.inflow += (1 - this.hull) * (this.kind === 'jolle' ? 7 : 42);
      this.waterKg = Math.max(0, this.waterKg + (this.inflow - mods.bail) * dt);
    }
    this.overT = up[1] < 0.2 ? this.overT + dt : 0;
    const dypt = waterHeight(waves, this.p[0], this.p[2], t, sea) - (this.p[1] + d.deckY); // ei ripe langt nede er sunket, samme hva øsekaret mener
    this.fullT = this.fill >= 1 || (!this.capsized && dypt > 0.75) ? this.fullT + dt : 0;
    if (this.waterKg > d.capacity * 1.1) this.waterKg = d.capacity * 1.1;

    if (this.righting > 0) {
      this.righting = Math.max(0, this.righting - dt);
      this.q = qnlerp(this.q, qyaw(this.heading), 1 - Math.exp(-4 * dt)); this.w = [0, 0, 0];
      this.p[1] = damp(this.p[1], waterHeight(waves, this.p[0], this.p[2], t, sea) + 0.2, 4, dt); this.v[1] = 0;
      if (this.righting === 0) { this.capsized = false; this.overT = 0; this.waterKg = d.capacity * 0.14; this.steady = 9; }
    }
  }
  steady = 0; private tipT = 0;
  capsize() { this.capsized = true; this.steady = 0; this.engine = false; this.throttle = 0; this.waterKg = 0; }
  right() { if (this.capsized && this.righting <= 0) this.righting = 1.5; }
  /** Full kvaternion for et objekt med yaw om bord. */
  orient(yaw: number): Quat { return qmul(this.q, qyaw(yaw)); }
}

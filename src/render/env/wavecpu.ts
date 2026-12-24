import { makeWaves, WAVE_COUNT, type Wave } from '../../sim/waves';

/** Samme formel som sim/waves.ts, men uten å lage søppel hver bilderute. */
export class WaveSampler {
  waves: Wave[]; t = 0; sea = 0;
  dx = 0; dy = 0; dz = 0; /** folding: sum(q*a*k*cos f), høy på kammer */ fold = 0;
  mainX = 1; mainZ = 0;
  constructor(seed: number) { this.waves = makeWaves(seed); this.setSeed(seed); }
  setSeed(seed: number) { this.waves = makeWaves(seed); this.mainX = this.waves[0]!.dirx; this.mainZ = this.waves[0]!.dirz; }
  displace(x: number, z: number) {
    let dx = 0, dy = 0, dz = 0, fold = 0;
    for (let i = 0; i < WAVE_COUNT; i++) {
      const v = this.waves[i]!, f = v.k * (v.dirx * x + v.dirz * z) - v.omega * this.t + v.phase, a = v.amp * this.sea;
      const c = Math.cos(f), s = Math.sin(f) * v.q * a;
      dx -= v.dirx * s; dz -= v.dirz * s; dy += a * c; if (i < 7) fold += v.q * a * v.k * c;
    }
    this.dx = dx; this.dy = dy; this.dz = dz; this.fold = fold;
  }
  /** Finner hvilepunktet under (x,z). Etterpå er dx/dy/dz satt. rest = x-dx, z-dz */
  height(x: number, z: number) {
    let px = x, pz = z;
    for (let i = 0; i < 3; i++) { this.displace(px, pz); px = x - this.dx; pz = z - this.dz; }
    this.displace(px, pz); return this.dy;
  }
}

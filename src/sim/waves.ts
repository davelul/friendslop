import { Rng, type Vec3, norm } from './math';

/**
 * Felles bølger. Samme formel kjøres her (fysikk) og i vannshaderen (grafikk):
 *   fase  = k * (dirx*x + dirz*z) - omega*t + phase      (x,z = hvileposisjon)
 *   a     = amp * sea
 *   x' = x - q*a*dirx*sin(fase),  z' = z - q*a*dirz*sin(fase),  y = sum a*cos(fase)
 * `sea` (0..~2) er sjøgang og kommer fra verten. Frøet gir samme bølger hos alle.
 */
export interface Wave { dirx: number; dirz: number; k: number; omega: number; amp: number; q: number; phase: number }
export const WAVE_COUNT = 10;

/**
 * Brottsjø: én enslig, høy rygg som ruller over kartet. Legges oppå de vanlige bølgene, bare i høyden:
 *   u = dx*x + dz*z,  v = -dz*x + dx*z,  s = (u - d) / ROGUE_L
 *   y += h * exp(-((v - c)/ROGUE_W)^2) * (exp(-s*s) - 0.35*exp(-(s-1.9)^2))
 * (x,z = hvileposisjon som ellers.) d øker med tida, så ryggen går i retning (dx,dz) med en dal foran seg.
 */
export interface Rogue { dx: number; dz: number; d: number; c: number; h: number; hit?: boolean }
export const ROGUE_L = 6.5, ROGUE_W = 60;
/** Bølgene for et hav. Brottsjøen henger på lista så alle som regner ut vannhøyde får den med. */
export type Sea = Wave[] & { rogue?: Rogue | null };
export function rogueY(r: Rogue, x: number, z: number): number {
  const s = (r.dx * x + r.dz * z - r.d) / ROGUE_L; if (s > 5 || s < -3.5) return 0; const v = (-r.dz * x + r.dx * z - r.c) / ROGUE_W;
  return r.h * Math.exp(-v * v) * (Math.exp(-s * s) - 0.35 * Math.exp(-(s - 1.9) * (s - 1.9)));
}

export function makeWaves(seed: number): Wave[] {
  const r = new Rng(seed ^ 0x5eaf00d);
  const main = r.range(0, Math.PI * 2);
  //            bølgelengde, amplitude, spredning, krapphet
  const spec: [number, number, number, number][] = [
    [74, 0.95, 0.15, 0.75], [51, 0.62, 0.45, 0.8], [37, 0.44, 0.6, 0.85], [26, 0.27, 0.8, 0.9],
    [18, 0.17, 1.0, 0.9], [12.5, 0.105, 1.2, 0.85], [8.6, 0.062, 1.5, 0.8], [6.1, 0.04, 1.8, 0.7],
    [4.3, 0.024, 2.2, 0.6], [3.1, 0.015, 2.6, 0.5],
  ];
  return spec.map(([l, amp, spread, q], i) => {
    const a = main + (i === 0 ? 0 : r.range(-spread, spread));
    const k = (Math.PI * 2) / l;
    return { dirx: Math.cos(a), dirz: Math.sin(a), k, omega: Math.sqrt(9.81 * k) * 0.82, amp, q, phase: r.range(0, Math.PI * 2) };
  });
}

/** Forskyvning av et punkt i hvilegitteret. */
export function displace(w: Wave[], x: number, z: number, t: number, sea: number): Vec3 {
  let dx = 0, dy = 0, dz = 0;
  for (const v of w) {
    const f = v.k * (v.dirx * x + v.dirz * z) - v.omega * t + v.phase, a = v.amp * sea, s = Math.sin(f) * v.q * a;
    dx -= v.dirx * s; dz -= v.dirz * s; dy += a * Math.cos(f);
  }
  const r = (w as Sea).rogue; if (r) dy += rogueY(r, x, z);
  return [dx, dy, dz];
}

/** Vannhøyde i verdenspunkt (x,z). */
export function waterHeight(w: Wave[], x: number, z: number, t: number, sea: number): number {
  let px = x, pz = z, d: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) { d = displace(w, px, pz, t, sea); px = x - d[0]; pz = z - d[2]; }
  return displace(w, px, pz, t, sea)[1];
}

export function waterNormal(w: Wave[], x: number, z: number, t: number, sea: number, e = 0.6): Vec3 {
  const l = waterHeight(w, x - e, z, t, sea), r = waterHeight(w, x + e, z, t, sea);
  const b = waterHeight(w, x, z - e, t, sea), f = waterHeight(w, x, z + e, t, sea);
  return norm([l - r, 2 * e, b - f]);
}

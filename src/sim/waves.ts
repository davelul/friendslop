import { Rng, type Vec3, norm } from './math';

/**
 * Felles bølger. Samme formel kjøres her (fysikk) og i vannshaderen (grafikk):
 *   fase  = k * (dirx*x + dirz*z) - omega*t + phase      (x,z = hvileposisjon)
 *   a     = amp * swell(sea)
 *   h     = q*a*(sin(fase) - LEAN*cos(fase))              (LEAN skyver kammen frem, så forsida blir brattere enn baksida)
 *   x' = x - dirx*h,  z' = z - dirz*h,  y = sum a*cos(fase)
 * `sea` (0..~2) er sjøgang og kommer fra verten. Frøet gir samme bølger hos alle.
 * Alt kortere enn dette (under et par meter) finnes bare på skjermen, se render/env/spectrum.ts.
 */
export interface Wave { dirx: number; dirz: number; k: number; omega: number; amp: number; q: number; phase: number }
export const WAVE_COUNT = 24, LEAN = 0.32;
/** Fra sjøgang til bølgehøyde. Rolig i havna, store dønninger alt ved 0,45, og så flater det ut så stormen ikke velter alt som flyter. */
export const swell = (sea: number) => { const x = Math.max(sea, 0), p = x * Math.sqrt(x); return (4.7 * p) / (1 + 4.35 * p); };

/**
 * Brottsjø: én enslig, høy rygg som ruller over kartet. Legges oppå de vanlige bølgene, bare i høyden:
 *   u = dx*x + dz*z,  v = -dz*x + dx*z,  s = (u - d) / rogueL(h)
 *   y += h * exp(-((v - c)/ROGUE_W)^2) * (exp(-s*s) - 0.35*exp(-(s-1.9)^2))
 * (x,z = hvileposisjon som ellers.) d øker med tida, så ryggen går i retning (dx,dz) med en dal foran seg.
 */
export interface Rogue { dx: number; dz: number; d: number; c: number; h: number; hit?: boolean; m?: number; a?: number } // m = full høyde, a = alder i sekunder: den reiser seg og legger seg, i stedet for å dukke opp
export const ROGUE_L = 6.5, ROGUE_W = 60;
/** Halv bredde på ryggen. De lave er smalere, ellers blir de bare slake bakker. Samme formel står i render/env/wavecpu.ts. */
export const rogueL = (h: number) => Math.min(ROGUE_L, 0.6 + 3.1 * Math.max(h, 0.6));
/** Bølgene for et hav. Brottsjøen henger på lista så alle som regner ut vannhøyde får den med. pack er samme tall lagt tett for fart. */
export type Sea = Wave[] & { rogue?: Rogue | null; pack?: Pack };
interface Pack { kx: Float64Array; kz: Float64Array; hx: Float64Array; hz: Float64Array; a: Float64Array; ph: Float64Array; t: number; s: number }
export function rogueY(r: Rogue, x: number, z: number): number {
  const s = (r.dx * x + r.dz * z - r.d) / rogueL(r.h); if (s > 5 || s < -3.5) return 0; const v = (-r.dz * x + r.dx * z - r.c) / ROGUE_W;
  return r.h * Math.exp(-v * v) * (Math.exp(-s * s) - 0.35 * Math.exp(-(s - 1.9) * (s - 1.9)));
}

export function makeWaves(seed: number): Wave[] {
  const r = new Rng(seed ^ 0x5eaf00d);
  const main = r.range(0, Math.PI * 2), turn = r.next();
  // Bølgelengde og amplitude. Nesten alt ligger i dønninger på 33-72 m: de løfter båten og reiser seg over horisonten.
  // De på 3-20 m er det som velter den (de er like lange som den er bred og lang), så de er små her. Skjermen får sin egen krappe sjø, se spectrum.ts.
  const spec: [number, number][] = [
    [72, 0.75], [62, 1.0], [54, 0.9], [46, 0.55], [39, 0.32], [33, 0.2], [27.5, 0.15], [23.5, 0.1],
    [20, 0.066], [17, 0.045], [14.4, 0.032], [12.2, 0.024], [10.3, 0.0185], [8.7, 0.0145], [7.4, 0.0115], [6.2, 0.0092],
    [5.3, 0.0076], [4.5, 0.0063], [3.9, 0.0054], [3.35, 0.0046], [2.9, 0.004], [2.5, 0.0034], [2.2, 0.003], [1.9, 0.0026],
  ];
  return spec.map(([l, amp], i) => {
    // Dønningene krysser hverandre, så de blir hauger og ikke murer, og er spisse på toppen (q). Jevnt fordelt så ingen retning blir tom.
    const spread = 0.75 + 0.4 * Math.min(1, Math.max(0, (46 - l) / 42)), a = main + (i ? spread * (((i * 0.61803 + turn) % 1) * 2 - 1 + r.range(-0.12, 0.12)) : 0), k = (Math.PI * 2) / l;
    return { dirx: Math.cos(a), dirz: Math.sin(a), k, omega: Math.sqrt(9.81 * k) * 0.82, amp, q: l > 25 ? 1.45 : 1, phase: r.range(0, Math.PI * 2) };
  });
}

const PHI = Math.atan(LEAN), AMP = Math.sqrt(1 + LEAN * LEAN);
function pack(w: Wave[], t: number, sea: number): Pack {
  const n = w.length, f = ((w as Sea).pack ??= { kx: new Float64Array(n), kz: new Float64Array(n), hx: new Float64Array(n), hz: new Float64Array(n), a: new Float64Array(n), ph: new Float64Array(n), t: NaN, s: NaN });
  if (f.t !== t || f.s !== sea) { f.t = t; f.s = sea; const s = swell(sea); for (let i = 0; i < n; i++) { const v = w[i]!, a = v.amp * s, h = v.q * a * AMP; f.kx[i] = v.k * v.dirx; f.kz[i] = v.k * v.dirz; f.hx[i] = v.dirx * h; f.hz[i] = v.dirz * h; f.a[i] = a; f.ph[i] = v.phase - v.omega * t; } }
  return f;
}

/** Forskyvning av et punkt i hvilegitteret. */
export function displace(w: Wave[], x: number, z: number, t: number, sea: number): Vec3 {
  const { kx, kz, hx, hz, a, ph } = pack(w, t, sea); let dx = 0, dy = 0, dz = 0;
  for (let i = 0; i < a.length; i++) { const f = kx[i]! * x + kz[i]! * z + ph[i]!, s = Math.sin(f - PHI); dx -= hx[i]! * s; dz -= hz[i]! * s; dy += a[i]! * Math.cos(f); }
  const r = (w as Sea).rogue; if (r) dy += rogueY(r, x, z);
  return [dx, dy, dz];
}

/** Vannhøyde i verdenspunkt (x,z). */
export function waterHeight(w: Wave[], x: number, z: number, t: number, sea: number): number {
  const { kx, kz, hx, hz, a, ph } = pack(w, t, sea), n = a.length; let px = x, pz = z;
  for (let j = sea > 0.9 ? -1 : 0; j < 3; j++) { let dx = 0, dz = 0; for (let i = 0; i < n; i++) { const s = Math.sin(kx[i]! * px + kz[i]! * pz + ph[i]! - PHI); dx -= hx[i]! * s; dz -= hz[i]! * s; } px = x - dx; pz = z - dz; }
  let y = 0; for (let i = 0; i < n; i++) y += a[i]! * Math.cos(kx[i]! * px + kz[i]! * pz + ph[i]!);
  const r = (w as Sea).rogue; return r ? y + rogueY(r, px, pz) : y;
}

export function waterNormal(w: Wave[], x: number, z: number, t: number, sea: number, e = 0.6): Vec3 {
  const l = waterHeight(w, x - e, z, t, sea), r = waterHeight(w, x + e, z, t, sea);
  const b = waterHeight(w, x, z - e, t, sea), f = waterHeight(w, x, z + e, t, sea);
  return norm([l - r, 2 * e, b - f]);
}

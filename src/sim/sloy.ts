import { FISH, type FishId } from './content';
import { clamp, damp } from './math';

/** Sløying. Kniven eies av den som holder den, så den aldri lagger. Verten eier fisken og prisen. */
export interface GutView {
  item: number; fish: FishId; kg: number; stage: 'kutt' | 'dra'; // kutt: følg streken. dra: innvollene skal ut
  x: number;        // 0..1 fra gatt til hode
  y: number;        // -1..1 kniven på tvers. Streken ligger på cutLine(seed, x)
  press: number;    // 0..1 hvor hardt og fort det kuttes
  q: number;        // 0..1 kvalitet så langt
  slip: number;     // teller som øker når kniven glipper
  shove: number;    // -1..1 hva båten dytter akkurat nå
  pull: number;     // 0..1 i 'dra'
  seed: number; trail: number[]; // det som er kuttet, y for hver 1/40 av lengden
}
export interface GutWorld { heel: number; speed: number; engine: boolean; gear: number; bump: number /*0..1 støt fra bølger og folk*/; slick: number }
export const N = 40;
/** Streken er buet etter magen, litt forskjellig for hver fisk. */
export const cutLine = (seed: number, x: number) => 0.46 * Math.sin(x * 3.6 + (seed % 7)) + 0.26 * Math.sin(x * 7.3 + (seed % 13) * 1.7) * Math.min(1, x * 4);
export const gutTime = (kg: number) => clamp(2 + Math.cbrt(kg) * 0.95, 2.6, 7);
export interface Grade { min: number; k: number; name: string }
export const GRADES: Grade[] = [
  { min: 0.9, k: 1.7, name: 'Kirurgisk' }, { min: 0.7, k: 1.45, name: 'Pent arbeid' }, { min: 0.46, k: 1.2, name: 'Spiselig' }, { min: 0.22, k: 1, name: 'Tja' }, { min: -1, k: 0.75, name: 'Fiskefarse' },
];
export const grade = (q: number) => GRADES.find((g) => q >= g.min)!;

export class Knife {
  v: GutView; private vy = 0; private err = 0; private n = 0; private slipT = 0; private t = 0; private lastHeel = 0; private jolt = 0; done = false;
  constructor(item: number, fish: FishId, kg: number) { this.v = { item, fish, kg, stage: 'kutt', x: 0, y: cutLine(item, 0), press: 0, q: 1, slip: 0, shove: 0, pull: 0, seed: item, trail: [] }; }
  /** mx, my: musebevegelse siden sist, i omtrent -1..1. */
  step(dt: number, cut: boolean, mx: number, my: number, w: GutWorld) {
    const v = this.v; if (this.done) return; this.t += dt; this.slipT = Math.max(0, this.slipT - dt);
    if (v.stage === 'dra') { v.press = damp(v.press, 0, 8, dt); v.pull = clamp(v.pull + Math.max(0, Math.hypot(mx, my) - 0.01) * 1.1 + (cut ? dt * 0.35 : 0) - dt * 0.12, 0, 1); if (v.pull >= 1) this.done = true; return; }
    // Alt som skjer i båten, havner i kniven
    const roll = (w.heel - this.lastHeel) / Math.max(dt, 1e-3); this.lastHeel = w.heel; this.jolt = Math.max(this.jolt * Math.exp(-5 * dt), w.bump);
    const hum = w.engine ? 0.25 + 0.2 * Math.abs(w.gear) : 0, uro = Math.min(0.75, w.speed * 0.13) + Math.min(0.9, Math.abs(roll) * 2.6 + Math.abs(w.heel) * 1.5), // fart og rulling: hånda går dit båten vil
      vingle = Math.sin(this.t * 4.1 + v.seed) + 0.8 * Math.sin(this.t * 6.7 + v.seed * 2.3), shove = clamp(roll * 2.4 + w.heel * 1.6 + this.jolt * Math.sin(this.t * 19) * 3 + uro * vingle * 1.5 + hum * Math.sin(this.t * 31) * (0.6 + w.speed * 0.2), -5, 5);
    v.shove = damp(v.shove, clamp(shove / 3, -1, 1), 10, dt); v.press = damp(v.press, cut && this.slipT <= 0 ? 1 : 0, cut ? 1.5 : 9, dt);
    this.vy += (shove * (2.4 + v.press * 2.6 + w.slick) - this.vy * 5) * dt; v.y = clamp(v.y + this.vy * dt + my * 0.9, -1.15, 1.15); v.x = Math.min(1, v.x + (v.press * (0.35 + 0.85 * v.press) * dt) / gutTime(v.kg) + (cut ? Math.max(0, mx) * 0.05 * v.press : 0));
    const e = Math.abs(v.y - cutLine(v.seed, v.x)); if (v.press > 0.08) { this.err += Math.max(0, e - 0.07) * v.press * dt; this.n += v.press * dt; }
    v.q = clamp(1 - (this.err / Math.max(0.35, this.n)) * 3.2 - v.slip * 0.12, 0, 1); for (let i = v.trail.length; i <= Math.floor(v.x * N); i++) v.trail.push(v.y);
    if (e > 0.62 && v.press > 0.3) { v.slip++; this.slipT = 0.7; v.press = 0; v.y = cutLine(v.seed, v.x); this.vy = 0; if (v.slip >= 4) { v.q = 0; v.x = 1; } }
    if (v.x >= 1) { v.stage = 'dra'; v.pull = 0; }
  }
}
void FISH;

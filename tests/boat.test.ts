import { describe, expect, it } from 'vitest';
import { Boat } from '../src/sim/boat';
import { makeWaves } from '../src/sim/waves';
import type { Vec3 } from '../src/sim/math';
const w = makeWaves(7), M = { lift: 1, thrust: 1, bail: 0 };
const run = (b: Boat, secs: number, sea: number, loads: { p: Vec3; kg: number }[], f?: (b: Boat, t: number) => void) => {
  let maxHeel = 0; for (let i = 0; i < secs * 60; i++) { f?.(b, i / 60); b.step(1 / 60, w, i / 60, sea, loads, [], M); if (b.overT > 0.4 && !b.capsized) { b.capsize(); return { maxHeel: 9, t: i / 60 }; } maxHeel = Math.max(maxHeel, Math.abs(b.heel)); }
  return { maxHeel, t: secs };
};
const crew = (n: number, x: number) => Array.from({ length: n }, (_, i) => ({ p: [x, 0.4, -0.9 + i * 0.6] as Vec3, kg: 70 }));
describe('jolla', () => {
  it('flyter på vannlinja i flatt vann', () => { const b = new Boat('jolle'); run(b, 5, 0, []); expect(Math.abs(b.p[1])).toBeLessThan(0.04); expect(b.fill).toBeLessThan(0.01); });
  it.each([[1, 0], [1, 0.65], [2, 0.65], [3, 0.65], [4, 0.65], [4, 0]])('mannskap %i ved x=%f', (n, x) => { const b = new Boat('jolle'); const r = run(b, 12, 0.05, crew(n, x)); console.log('mannskap', n, x, 'heel', (r.maxHeel * 57).toFixed(1), 'fill', b.fill.toFixed(2), 'y', b.p[1].toFixed(2), 't', r.t.toFixed(1)); });
  it.each([[0.4], [0.8], [1.2], [1.5]])('60 s i sjø %f med fire om bord', (s) => { for (const n of [1, 4]) { const b = new Boat('jolle'); const r = run(b, 60, s, crew(n, 0)); console.log('sjø', s, 'n', n, 'heel', (r.maxHeel * 57).toFixed(1), 'fill', b.fill.toFixed(2), 't', r.t.toFixed(1)); } });
  it('kjører', () => { for (const k of ['jolle', 'sjark'] as const) { const b = new Boat(k); b.engine = true; b.throttle = 1; run(b, 15, 0.3, crew(2, 0)); const v = b.speed; b.rudder = 1; const h0 = b.heading; run(b, 2, 0.3, crew(2, 0)); console.log(k, 'fart', v.toFixed(1), 'pos', b.p.map((x) => x.toFixed(0)).join(), 'sving', ((b.heading - h0) * 57).toFixed(0), 'heel', (b.heel * 57).toFixed(1), 'fill', b.fill.toFixed(2)); } });
  it('sjark tåler sjø', () => { for (const s of [0.8, 1.5, 1.9]) { const b = new Boat('sjark'); const r = run(b, 60, s, crew(4, 0)); console.log('sjark', s, (r.maxHeel * 57).toFixed(1), b.fill.toFixed(2), r.t); } });
  it('kan velte og rettes opp', () => { const b = new Boat('jolle'); b.capsize(); b.w = [0, 0, 3]; run(b, 6, 0.3, []); console.log('velt', b.p[1].toFixed(2), 'heel', (b.heel * 57).toFixed(0)); b.right(); for (let i = 0; i < 240; i++) b.step(1 / 60, w, 6 + i / 60, 0.3, [], [], M); expect(b.capsized).toBe(false); expect(Math.abs(b.heel)).toBeLessThan(0.4); });
});

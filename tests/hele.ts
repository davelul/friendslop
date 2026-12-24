import { expect } from 'vitest';
import { World } from '../src/sim/world';
import { Bot, simulate } from './bot';
export function hele(seed: number, n: number) {
  const w = new World(seed * 101, n === 1), bots = Array.from({ length: n }, (_, i) => new Bot(w, i)); w.startRun();
  const c: Record<string, number> = {}; let legs = ''; let last = '';
  simulate(w, bots, 60 * 40, (w) => w.phase === 'natt' && w.phaseEnd - w.t < 90, (e) => {
    c[e.k === 'draug' ? 'draug-' + e.what : e.k] = (c[e.k === 'draug' ? 'draug-' + e.what : e.k] ?? 0) + 1;
    if (e.k === 'phase' && e.phase === 'havn') legs += ` [${w.region} ${w.harbor!.reason} salg ${w.harbor!.sale.length}stk ${w.harbor!.total}kr kasse ${w.cash} kvote ${w.harbor!.quota}]`; if (e.k === 'catch') last = e.title;
  });
  for (const i of w.items) expect(i.p.every(Number.isFinite)).toBe(true); expect(w.boat.p.every(Number.isFinite)).toBe(true);
  console.log(`frø ${seed} n${n} → ${w.phase} t=${(w.t / 60).toFixed(1)}min ${legs}\n   `, JSON.stringify(c), Object.keys(w.up).join(), JSON.stringify(w.snapshot()).length, last);
}

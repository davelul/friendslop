import { it } from 'vitest';
import { World } from '../src/sim/world';
import { Bot, simulate } from './bot';
it('kantring', () => { for (const seed of [5, 6, 9]) { const w = new World(seed * 101), bots = [0, 1, 2, 3].map((i) => new Bot(w, i)); w.startRun(); let k = 0; 
  simulate(w, bots, 60 * 8, () => false, (e) => { if (e.k === 'capsize' && k++ < 5) console.log(seed, (w.t).toFixed(0), w.phase, 'sea', w.sea.toFixed(2), 'fill', w.boat.fill.toFixed(2), bots.map((b) => b.b.mode + b.b.p.map((x) => x.toFixed(1)).join('/')).join(' '), 'fisk', w.items.filter((i) => i.frame === 'b').reduce((a, i) => a + i.kg, 0).toFixed(0), w.players.get(0)!.line?.kg); }); console.log(seed, 'kantringer', k); } }, 60000);

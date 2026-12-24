import { it } from 'vitest';
import { World } from '../src/sim/world';
import { Bot, simulate } from './bot';
it('fisk ut', () => { const w = new World(303, true), bots = [new Bot(w, 0)]; w.startRun(); const seen = new Map<number, string>(); let out = 0;
  simulate(w, bots, 200, () => { for (const i of w.items) { if (i.frame === 'w' && i.by < 0 && seen.get(i.id) === 'b' && out++ < 14) console.log('ut', i.fish, 'alder', i.age.toFixed(2), 'levende', i.alive, 'v', i.v.map((x) => x.toFixed(1)).join(), 'lok', w.boat.toLocal(i.p).map((x) => x.toFixed(2)).join(), 'heel', w.boat.heel.toFixed(2), 'hot', i.hot); seen.set(i.id, i.frame); } return false; }); console.log('om bord', w.items.filter((i) => i.frame === 'b').length, 'fanget', w.caught, 'ut', out); });

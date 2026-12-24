import { World } from '../src/sim/world';
import { Bot, simulate } from './bot';
/** Hvor ofte jolla velter på 90 sekunder. Delt på flere filer, så de kjører samtidig. */
export function velter(region: number, phase: 'dag' | 'natt') {
  for (const n of [1, 2, 4]) {
    let cap = 0, water = 0; const M = 8; for (let s = 0; s < M; s++) {
      const w = new World(s * 7 + 3, n === 1), bots = Array.from({ length: n }, (_, i) => new Bot(w, i)); w.startRun(); w.region = region; if (phase === 'natt') { w.phase = 'natt'; w.phaseEnd = w.t + 200; } w.boat.p = [0, 0, -120]; w.departed = true; w.spots[0]!.p = [0, 0, -120]; w.sea = 0.8;
      let c = 0, mx = 0; for (let k = 0; k < 9; k++) { simulate(w, bots, 10, () => false, (e) => { if (e.k === 'capsize') c++; }); mx = Math.max(mx, w.boat.fill); } if (c) cap++; water += mx;
    } console.log(`farvann ${region} ${phase} n=${n}: veltet ${cap}/${M} på 90 s, mest vann snitt ${(water / M * 100).toFixed(0)} %`);
  }
}

import { expect, it } from 'vitest';
import { FISH, type FishId } from '../src/sim/content';
import { DT, World } from '../src/sim/world';
import { Bot, simulate } from './bot';
/** Én kamp mot én fisk. react: sekunder fra signalet til spilleren gjør noe. follow=false bryr seg ikke om målingen. */
function fight(id: FishId, kg: number, seed: number, follow: boolean, react: number) {
  const w = new World(seed, true); w.join(0, { name: 'A', hat: 'ingen' }, 'a'); w.startRun(); (w as any).evT = 1e9; const p = w.players.get(0)!; p.tool = 'stang';
  p.line = { s: 'kamp', power: 0, dir: 1, p: [8, 0, 0], v: [0, 0, 0], wait: 0, win: 0, fish: FISH[id], loot: null, mut: null, kg, stam: 1, surge: 0, next: 1.2, ten: 0.25, slack: 0, d: 14, ang: 1.5, land: 0, spot: null, age: 0, jig: 0, sAge: 0, rv: 0, run: 0, lift: 0, from: null } as any;
  const see: boolean[] = [], n = Math.round(react / DT); let t = 0; for (; t < 120 && p.line && p.mode === 'dekk'; t += DT) {
    const l = p.line; see.push(l.surge > 0 || l.next < 0.5 - 0.24 * FISH[id].fight || l.ten > 0.78); const danger = see[Math.max(0, see.length - 1 - n)]!;
    p.use = l.land > 0 ? false : !follow || !danger; p.inT = w.t; p.down = 0; if (l.land > 0 && w.n % 9 === 0) w.cmd(0, { k: 'klepp' }); w.step(DT);
  }
  return { ok: w.takeEvents().some((e) => e.k === 'catch'), t };
}
const N = 16, rate = (id: FishId, kg: number, follow: boolean, react: number) => { let n = 0, t = 0; for (let i = 0; i < N; i++) { const r = fight(id, kg, 100 + i, follow, react); if (r.ok) { n++; t += r.t; } } return { p: n / N, t: t / Math.max(1, n) }; };
it('kampen lønner den som følger med', () => {
  const rows = ([['sild', 0.6], ['torsk', 7], ['laks', 10], ['kveite', 50], ['hakjerring', 180]] as [FishId, number][]).map(([id, kg]) => ({ id, a3: rate(id, kg, true, 0.3), a5: rate(id, kg, true, 0.5), blind: rate(id, kg, false, 0) }));
  for (const r of rows) console.log(r.id.padEnd(11), 'følger .3s', r.a3.p, r.a3.t.toFixed(1) + 's', '| .5s', r.a5.p, '| holder bare inne', r.blind.p);
  const by = Object.fromEntries(rows.map((r) => [r.id, r])); expect(by.torsk!.a3.p).toBeGreaterThan(0.85); expect(by.torsk!.blind.p).toBeLessThan(0.9); expect(by.kveite!.a3.p).toBeGreaterThan(0.6); expect(by.hakjerring!.a3.p).toBeGreaterThan(0.4);
}, 60000);
it('hvor ofte jolla velter', () => {
  for (const [region, phase] of [[0, 'dag'], [1, 'dag'], [2, 'dag'], [2, 'natt']] as const) for (const n of [1, 2, 4]) {
    let cap = 0, water = 0; const M = 8; for (let s = 0; s < M; s++) {
      const w = new World(s * 7 + 3, n === 1), bots = Array.from({ length: n }, (_, i) => new Bot(w, i)); w.startRun(); w.region = region; if (phase === 'natt') { w.phase = 'natt'; w.phaseEnd = w.t + 200; } w.boat.p = [0, 0, -120]; w.departed = true; w.spots[0]!.p = [0, 0, -120]; w.sea = 0.8;
      let c = 0, mx = 0; for (let k = 0; k < 9; k++) { simulate(w, bots, 10, () => false, (e) => { if (e.k === 'capsize') c++; }); mx = Math.max(mx, w.boat.fill); } if (c) cap++; water += mx;
    } console.log(`farvann ${region} ${phase} n=${n}: veltet ${cap}/${M} på 90 s, mest vann snitt ${(water / M * 100).toFixed(0)} %`);
  }
}, 90000);

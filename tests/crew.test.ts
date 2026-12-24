import { expect, it } from 'vitest';
import { DT, World } from '../src/sim/world';
import type { Cmd, PlayerInput } from '../src/sim/types';
const mk = (n: number) => { const w = new World(7); for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.cmd(0, { k: 'start' }); return w; };
const run = (w: World, s: number) => { for (let t = 0; t < s; t += DT) w.step(DT); };
it('stemmer for et annet steg teller ikke', () => {
  const w = mk(1); w.cash = 5000; (w as any).enterHarbor('kai'); const s = () => w.harbor!.stage, L = w.leg; w.cmd(0, { k: 'vote', i: -1, s: L + 'salg' }); expect(s()).toBe('oppgradering');
  w.cmd(0, { k: 'vote', i: -1, s: L + 'salg' }); w.cmd(0, { k: 'vote', i: -1 }); w.cmd(0, { k: 'vote', i: 9 }); expect(s()).toBe('oppgradering'); w.cmd(0, { k: 'vote', i: 1 }); expect(s()).toBe('butikk');
  w.cmd(0, { k: 'buy', id: 'agn', s: L + 'oppgradering' }); expect(w.harbor!.bought).toEqual([]); w.cmd(0, { k: 'buy', id: 'sjark' }); expect(w.harbor!.shop).not.toContain('reparasjon');
});
it('den som drar, holder ikke igjen stemmen', () => { const w = mk(2); w.cash = 5000; (w as any).enterHarbor('kai'); w.cmd(0, { k: 'vote', i: -1 }); expect(w.harbor!.stage).toBe('salg'); w.leave(1); expect(w.harbor!.stage).toBe('oppgradering'); });
it('alle druknet med båten opp ned: båten rettes og noen kommer tilbake', () => { const w = mk(1); (w as any).capsize(); const l = w.lives; expect(l).toBeGreaterThan(0); run(w, 70); expect(w.boat.capsized).toBe(false); expect(w.alive.length).toBe(1); expect(w.lives).toBe(l - 1); });
it('gjenopptatt plass går til riktig person, og en måke forblir måke', () => {
  const w = mk(3); w.players.get(1)!.info.stats.fish = 5; (w as any).die(w.players.get(2)); w.leave(1); w.leave(2); w.join(1, { name: 'P2', hat: 'ingen' }, 'k2'); w.join(2, { name: 'P1', hat: 'ingen' }, 'k1');
  expect(w.players.get(2)!.info.stats.fish).toBe(5); expect(w.players.get(1)!.mode).toBe('maake'); expect(w.players.size).toBe(3);
});
it('gassen slippes når rormannen blir borte, og ødelagte meldinger velter ingenting', () => {
  const w = mk(2), p = w.players.get(0)!; p.helm = true; p.thr = 1; p.inT = w.t; run(w, 0.3); expect(w.boat.throttle).toBe(1); run(w, 1); expect(w.boat.throttle).toBe(0);
  w.input(1, null as unknown as PlayerInput); w.cmd(1, null as unknown as Cmd); w.input(1, { n: 5, p: [40, 0, 0], mode: 'dekk', yaw: 0, pitch: 0, speed: 0, tool: 'stang', use: false, thr: 0, rud: 0, warp: 99 } as PlayerInput); expect(w.players.get(1)!.p[0]).toBeLessThan(2); w.join(3, { name: '', hat: 'x' as never }, 'z'); expect(w.players.get(3)!.info.hat).toBe('ingen');
});

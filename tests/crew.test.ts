import { expect, it } from 'vitest';
import { FISH } from '../src/sim/content';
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
it('giret står når rormannen slipper, og ødelagte meldinger velter ingenting', () => {
  const w = mk(2), p = w.players.get(0)!; p.helm = true; p.thr = 1; p.inT = w.t; run(w, 0.3); expect(w.gear).toBe(1); p.thr = 0; p.helm = false; run(w, 3); expect(w.gear).toBe(1); expect(w.boat.throttle).toBeCloseTo(1 / 3, 2);
  w.input(1, null as unknown as PlayerInput); w.cmd(1, null as unknown as Cmd); w.input(1, { n: 5, p: [40, 0, 0], mode: 'dekk', yaw: 0, pitch: 0, speed: 0, tool: 'stang', use: false, thr: 0, rud: 0, warp: 99 } as PlayerInput); expect(w.players.get(1)!.p[0]).toBeLessThan(2); w.join(3, { name: '', hat: 'x' as never }, 'z'); expect(w.players.get(3)!.info.hat).toBe('ingen');
});
it('storfisk kan faktisk landes med kleppen', () => {
  const w = mk(1), p = w.players.get(0)!; p.tool = 'stang'; p.line = { s: 'kamp', power: 0, dir: 1, p: [2, 0, 0], v: [0, 0, 0], wait: 0, win: 0, fish: FISH.kveite, loot: null, mut: null, kg: 50, stam: 0.2, surge: 0, next: 2, ten: 0.2, slack: 0, d: 1.6, ang: 0, land: 0.02, spot: null, age: 0, jig: 0, sAge: 0, rv: 0, run: 0, lift: 0, from: null } as any;
  for (let i = 0; i < 60 * 12 && p.line; i++) { p.inT = w.t; if (i % 8 === 0) w.cmd(0, { k: 'klepp' }); w.step(DT); } expect(w.items.some((i) => i.fish === 'kveite')).toBe(true);
});
it('kassa gir utstyr, tyvmåka lar seg skremme, brottsjøen passerer', () => {
  const w = mk(1), x = w as any; run(w, 0.5); w.departed = true; x.crate = [...w.boat.p]; w.cmd(0, { k: 'kasse' }); expect(Object.keys(w.up).length).toBe(0); expect(w.state().kasse).toBeTruthy(); w.cmd(0, { k: 'kasse' }); expect(Object.keys(w.up).length).toBe(0); /* for fort */ run(w, 1); x.crate = [...w.boat.p]; w.cmd(0, { k: 'kasse' }); expect(Object.keys(w.up).length).toBe(1); expect(x.crate).toBe(null);
  x.crate = [...w.boat.p]; w.cmd(0, { k: 'kasse' }); run(w, 1); x.crate = [...w.boat.p]; w.cmd(0, { k: 'kasse', nei: true }); expect(Object.keys(w.up).length).toBe(1);
  const it = w.spawnCatch({ fish: FISH.sild, loot: null, mut: null, kg: 1 }, w.players.get(0)!, [0, 0.6, 0]); it.alive = false; x.thief = { p: [0, 3, 0], yaw: 0, st: 'kommer', t: 0, item: it.id }; w.cmd(0, { k: 'honk' }); expect(x.thief.st).toBe('flyr'); run(w, 6); expect(x.thief).toBe(null); expect(w.items).toContain(it);
  x.setRogue({ dx: 0, dz: 1, d: w.boat.p[2] - 40, c: 0, h: 2 }); run(w, 5.5); expect(w.takeEvents().some((e) => e.k === 'brott')).toBe(true); run(w, 9); expect(x.rogue === null || x.rogue.d < 200).toBe(true);
});
it('kvoten låses ved avgang, vinsjen trenger felt, og den som stemmer og går tar stemmen med seg', () => {
  const w = mk(3), x = w as any, q = w.quota; w.leave(2); expect(w.quota).toBe(q); w.join(3, { name: 'Sen', hat: 'ingen' }, 'ny'); expect(w.quota).toBe(q);
  const cols = w.online.map((p) => p.info.color); expect(new Set(cols).size).toBe(cols.length);
  x.departed = true; w.enterHarbor('kai'); run(w, 1); w.cmd(1, { k: 'vote', i: -1 } as any); expect(x.voteT).toBeGreaterThan(0); w.leave(1); expect(x.voteT).toBe(0);
});
it('et kort klikk teller selv om begge pakkene kommer i samme steg', () => {
  const w = mk(1), p = w.players.get(0)!; run(w, 0.2); const i = (n: number, use: boolean) => w.input(0, { n, mode: 'dekk', p: [...p.p], yaw: 0, pitch: 0, speed: 0, tool: 'stang', use, warp: 99, thr: 0, rud: 0 }); p.line = null; i(9000, true); i(9001, false); w.step(DT); expect(p.line).not.toBe(null);
});
it('brottsjøen treffer nøyaktig en gang uansett fart og retning', () => {
  for (const v of [-6, 0, 6]) for (const yaw of [0, Math.PI]) {
    const w = mk(1), x = w as any; run(w, 0.3); w.departed = true; x.evT = x.crateT = 1e9; w.boat.p = [0, 0, -150]; w.boat.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; w.takeEvents(); x.setRogue({ dx: 0, dz: 1, d: -190, c: 0, h: 1.9 });
    let n = 0; for (let i = 0; i < 60 * 25; i++) { w.boat.v[2] = v; w.step(DT); n += w.takeEvents().filter((e) => e.k === 'brott' && e.what === 'treff').length; } expect(n).toBe(1);
  }
});
it('måka stjeler fra stampen, og et tut i tide gir fisken tilbake', () => {
  const w = mk(1), x = w as any, P = w.players.get(0)!; run(w, 0.3); w.departed = true; x.evT = x.crateT = 1e9; w.boat.p = [0, 0, -150]; const it = w.spawnCatch({ fish: FISH.sild, loot: null, mut: null, kg: 1 }, P, [0, 0.6, 0]); w.items = []; w.hold = [it]; x.thief = { p: [0, 3, -150], yaw: 0, st: 'kommer', t: 0, item: -2 };
  for (let i = 0; i < 60 * 12 && x.thief?.st !== 'flyr'; i++) w.step(DT); expect(w.hold.length).toBe(0); run(w, 0.5); w.cmd(0, { k: 'honk' }); expect(w.items).toContain(it);
});

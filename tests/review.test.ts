// Feil som anmelderne fant. Hver av dem har hatt en ekte måte å skje på.
import { expect, it } from 'vitest';
import { FISH } from '../src/sim/content';
import { BOATS } from '../src/sim/boats';
import { DT, World } from '../src/sim/world';
import { Unpacker, frames, pack } from '../src/net/wire';
const run = (w: any, s: number, f?: () => void) => { for (let t = 0; t < s; t += DT) { for (const p of w.players.values()) p.inT = w.t; f?.(); w.step(DT); } };
const mk = (n = 1, far = 150) => { const w = new World(7) as any; for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.cmd(0, { k: 'start' }); w.departed = true; w.evT = w.crateT = 1e9; w.boat.p = [0, 0, -far]; run(w, 0.2); return w; };
const fish = (w: any, kg = 2, id: keyof typeof FISH = 'torsk') => { const i = w.spawnCatch({ fish: FISH[id], loot: null, mut: null, kg }, w.players.get(0), [0, 0.3, 0]); i.age = 1; return i; };

it('samme fisk betaler ikke for seg inn i hylla om og om igjen', () => {
  const w = mk(), p = w.players.get(0), i = fish(w, 0.5, 'sild'); i.alive = false; p.p = [0, 0, -0.9]; w.items = []; w.stow(i); const kr = w.cash, st = w.boat.def.stations.find((s: any) => s.id === 'kasse').pos;
  for (let n = 0; n < 12; n++) { w.cmd(0, { k: 'take' }); expect(p.carry).toBe(i.id); w.cmd(0, { k: 'drop' }); i.p = [st[0], w.boat.def.deckY + 1.1, st[2]]; i.v = [0, -1, 0]; run(w, 0.8); if (!w.hold.includes(i)) { w.items = []; w.stow(i); } } expect(w.cash).toBe(kr);
});
it('ved kaia biter bare yngel, også om natta', () => {
  const w = mk(1, 5), p = w.players.get(0); w.setPhase('natt', 200); w.draugT = 1e9; p.yaw = Math.PI / 2; let n = 0;
  run(w, 45, () => { const l = p.line; w.evT = 1e9; w.boat.p = [0, w.boat.p[1], -5]; if (!l) { p.use = !p.use; } else if (l.s === 'lader') p.use = l.power < 0.5; else if (l.s === 'venter') { p.use = false; l.wait = Math.min(l.wait, 0.3); } else if (l.s === 'napp') p.use = true; else if (l.s === 'kamp') { n++; expect(l.kg).toBeLessThan(0.3); p.use = l.ten < 0.6; } });
  expect(n).toBeGreaterThan(0); for (const i of w.items) expect(i.value).toBeLessThan(6);
});
it('kaia som ikke er en kai, drar i båten, men den som gir gass kommer unna', () => {
  const swallowed = (gas: boolean) => { const w = mk(), b = w.boat; w.deep.cool = 1e9; b.p = [0, 0, -260]; w.deep.spawn('lokk'); const x = w.deep.list[0]; x.p = [b.p[0], 0, b.p[2] + 14]; b.engine = gas; w.stallT = 1e9; w.gear = gas ? 3 : 0; const p = w.players.get(0); p.helm = gas; p.p = [0, 0, 1.3]; let s = false; run(w, 14, () => { s ||= w.deep.slukt > 0; }); return s; };
  expect(swallowed(false)).toBe(true); expect(swallowed(true)).toBe(false);
});
it('armen får båten til å krenge', () => { const w = mk(), b = w.boat; w.deep.cool = 1e9; b.p = [0, 0, -260]; w.sea = 0; w.deep.spawn('arm'); let m = 0; run(w, 7, () => { w.players.get(0).p = [0, 0, 0]; m = Math.max(m, Math.abs(b.heel)); }); expect(m).toBeGreaterThan(0.09); expect(b.capsized).toBe(false); });
it('ferdig sløyd teller selv om noen dytter deg i samme øyeblikk', () => {
  const w = mk(), p = w.players.get(0), i = fish(w, 2); i.alive = false; i.p = [0, 0.05, 0.4]; p.p = [0, 0, 0.8]; w.cmd(0, { k: 'gut', item: i.id }); expect(p.gut).toBe(i.id); run(w, 3); w.push(p, [0.3, 0, 0], 0.2, -1); w.cmd(0, { k: 'gutdone', q: 1, yaw: 0 }); expect(i.sl).toBe(1); expect(p.gut).toBe(0);
});
it('to levende fisk som rømmer samtidig, blir ikke til tre', () => { for (let k = 0; k < 30; k++) { const w = mk(), a = fish(w, 5, 'laks'), b = fish(w, 5, 'laks'); w.items = []; w.stow(a); w.stow(b); a.esc = b.esc = w.t - 1; run(w, 0.1); const ids = [...w.items, ...w.hold].map((i: any) => i.id); expect(new Set(ids).size).toBe(ids.length); } });
it('inkassomannen tar den dyreste fisken i hylla', () => { const w = mk(), a = fish(w, 12, 'laks'), b = fish(w, 0.5, 'sild'); a.alive = b.alive = false; w.items = []; w.stow(a); w.stow(b); expect(w.stealValue()).toBe(a.value); expect(w.hold).toEqual([b]); });
it('draugen og inkassomannen finner veien rundt styrhuset', () => {
  let n = 0; for (let k = 0; k < 10; k++) { const w = mk(1); w.boat = new (w.boat.constructor)('sjark'); w.boat.p = [0, 0, -150]; run(w, 0.5); const p = w.players.get(0); w.phase = 'natt'; w.phaseEnd = w.t + 200; p.p = [k % 2 ? 0.3 : -0.4, BOATS.sjark.deckY, -3.4]; const start = [0.2 * (k % 3 - 1), BOATS.sjark.deckY, 2.6];
    w.draug = { st: 'jakt', p: start, frame: 'b', yaw: 0, copy: 0, reveal: 1, hp: 5, t: 0, goal: [0, 0, 0], victim: -1, hitT: -9, free: 0 }; let grep = false; run(w, 12, () => { w.evT = 1e9; if (w.draug?.st === 'grep') grep = true; }); if (grep) n++; } expect(n).toBeGreaterThanOrEqual(9);
});
it('en måke kan ikke ta fisken noen holder på å sløye', () => { const w = mk(2), i = fish(w, 2); i.alive = false; i.p = [0, 0.05, 0.4]; w.players.get(0).p = [0, 0, 0.8]; w.cmd(0, { k: 'gut', item: i.id }); const g = w.players.get(1); g.mode = 'maake'; g.p = w.boat.toWorld(i.p); w.cmd(1, { k: 'pick', item: i.id }); expect(g.carry).toBe(0); });
it('en ondsinnet bit får ikke verten til å henge', () => { const u = new Unpacker(), t = performance.now(); for (const s of ['#a/400000000/1|x', '#a/4294967294/2|x', '#a/-1/2|x', '#a/0.5/2|x', '#a/x/2|x']) expect(u.read(s)).toBe(null); expect(performance.now() - t).toBeLessThan(50); const big = { a: 'x'.repeat(40000) }; let o: unknown = null; for (const f of frames(pack(big))) o = u.read(f); expect(o).toEqual(big); });
it('de som drar for godt, hoper seg ikke opp', () => { const w = mk(1); for (let i = 0; i < 60; i++) { w.join(1, { name: 'G' + i, hat: 'constructor' }, 'g' + i); expect(w.players.get(1).info.hat).toBe('ingen'); w.leave(1); } expect(w.players.size).toBeLessThan(8); });
it('en båt langt under vann regnes som sunket', () => { const w = mk(); run(w, 2.5, () => { w.boat.p[1] = -1.6; w.boat.v[1] = 0; w.boat.waterKg = Math.min(w.boat.waterKg, 40); }); expect(w.sinking).toBe(true); });
it('etter røket kvote kan mannskapet ta én ting på krita', () => { const w = mk(); w.cash = 0; w.enterHarbor('kai'); w.cmd(0, { k: 'vote', i: -1 }); expect(w.harbor.stage).toBe('butikk'); expect(w.harbor.krita).toBe(true); const g = w.gjeld; w.cmd(0, { k: 'buy', id: 'agn' }); w.cmd(0, { k: 'buy', id: 'livboye' }); expect(w.harbor.bought).toEqual(['agn']); expect(w.gjeld).toBe(g + 240); expect(w.cash).toBe(0); });

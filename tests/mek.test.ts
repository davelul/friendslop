import { describe, expect, it } from 'vitest';
import { FISH } from '../src/sim/content';
import { DT, World } from '../src/sim/world';
import { Knife, cutLine, grade } from '../src/sim/sloy';
const mk = (n = 1, far = 150) => { const w = new World(7) as any; for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.cmd(0, { k: 'start' }); w.departed = true; w.evT = w.crateT = 1e9; w.boat.p = [0, 0, -far]; run(w, 0.2); return w; };
const run = (w: any, s: number, f?: () => void) => { for (let t = 0; t < s; t += DT) { for (const p of w.players.values()) p.inT = w.t; f?.(); w.step(DT); } };
const fish = (w: any, kg = 2, id: keyof typeof FISH = 'torsk') => { const i = w.spawnCatch({ fish: FISH[id], loot: null, mut: null, kg }, w.players.get(0), [0, 0.3, 0]); i.age = 1; return i; };
const swing = (w: any) => { const p = w.players.get(0); p.tool = 'klubbe'; p.swingT = -9; w.cmd(0, { k: 'swing' }); };
it('en stor fisk tåler flere slag, og siste slag mot hylla går i mål', () => {
  const w = mk(), p = w.players.get(0), i = fish(w, 10); expect(i.left).toBe(3); i.left = 2; p.p = [0, 0, 0.55]; p.yaw = 0; i.p = [0, 0.05, 0]; i.v = [0, 0, 0]; swing(w); expect(i.alive).toBe(true); expect(i.left).toBe(1);
  i.p = [0, 0.05, 0]; i.v = [0, 0, 0]; swing(w); expect(i.alive).toBe(false); run(w, 1.5); expect(w.hold).toContain(i); expect(w.state().kjol[0].fish).toBe('torsk');
});
it('for mange slag gir fiskepudding, og tre av dem deler plass', () => {
  const w = mk(), p = w.players.get(0), i = fish(w, 2); p.p = [0, 0, 0.5]; p.yaw = Math.PI; i.alive = false; i.left = 0; const v = i.base; for (let k = 0; k < 4; k++) { i.p = [0, 0.05, 0.9]; i.v = [0, 0, 0]; swing(w); } expect(i.flat).toBe(true); expect(i.base).toBeLessThan(v);
  w.hold = [0, 1, 2].map((n) => ({ ...i, id: 900 + n, slot: n })); expect(w.coolN).toBe(1);
});
it('levende fisk rømmer fra hylla og tar med seg andre', () => {
  const w = mk(), p = w.players.get(0), a = fish(w), b = fish(w); a.alive = false; w.items = []; w.stow(a); w.items = [b]; b.by = 0; p.carry = b.id; p.p = [0, 0, -0.9]; w.cmd(0, { k: 'store' }); expect(w.hold.length).toBe(2); run(w, 5.3); expect(w.hold.length).toBe(0); expect(p.carry).toBe(0);
  w.items = []; w.stow(a); w.cmd(0, { k: 'take' }); expect(p.carry).toBe(a.id);
});
it('død fisk på dekk taper seg, på is gjør den ikke det', () => { const w = mk(), a = fish(w); a.alive = false; const v = a.value; run(w, 70); expect(a.value).toBeLessThan(v); w.stow(a); const u = a.value; run(w, 20); expect(a.value).toBe(u); });
it('båten holder farten når roret slippes, og stopper hvis alle faller av', () => {
  const w = mk(), p = w.players.get(0), b = w.boat; b.engine = true; w.stallT = 1e9; p.helm = true; for (let k = 0; k < 2; k++) { p.thr = 1; run(w, 0.1); p.thr = 0; run(w, 0.1); } expect(w.gear).toBe(2); p.helm = false; run(w, 5); expect(b.speed).toBeGreaterThan(2);
  p.mode = 'uti'; run(w, 3); expect(b.engine).toBe(false); expect(w.gear).toBe(0);
});
it('kvoten kan ryke en gang. Så kommer inkassomannen', () => {
  const w = mk(); w.enterHarbor('kai'); w.cmd(0, { k: 'vote', i: -1 }); expect(w.harbor.stage).toBe('butikk'); w.cmd(0, { k: 'vote', i: -1 }); w.cmd(0, { k: 'vote', i: 0 }); expect(w.phase).toBe('dag'); expect(w.region).toBe(0); expect(w.ink.on).toBe(true); expect(w.quota).toBeGreaterThan(350);
  const g = w.gjeld; w.ink.p = [0.6, 0, 0.3]; for (let k = 0; k < 8 && w.ink.frame === 'b'; k++) { w.ink.hit([1, 0, 0], 1.3, 'x'); run(w, 0.6); } expect(w.ink.frame).toBe('w'); expect(w.gjeld).toBe(g + 40); run(w, 25); expect(w.ink.frame).toBe('b');
  w.enterHarbor('kai'); w.cash = 0; w.cmd(0, { k: 'vote', i: -1 }); expect(w.phase).toBe('tap');
});
it('sløying: rolig hånd gir mer, kniven glipper i uvær, og prisen følger', () => {
  const go = (heel: (t: number) => number, skill: number) => { const k = new Knife(5, 'torsk', 6); let t = 0; for (; t < 30 && !k.done; t += DT) { const e = k.v.y - cutLine(5, Math.min(1, k.v.x + 0.02)); k.step(DT, true, 0, k.v.stage === 'dra' ? 0.05 : Math.max(-0.05, Math.min(0.05, -e * skill)), { heel: heel(t), speed: 2, engine: false, gear: 0, bump: 0, slick: 0 }); } return { q: k.v.q, t }; };
  const calm = go(() => 0.02, 0.4), rough = go((t) => 0.35 * Math.sin(t * 2.2), 0.05); console.log(calm, rough); expect(calm.q).toBeGreaterThan(0.72); expect(rough.q).toBeLessThan(calm.q - 0.1); expect(calm.t).toBeLessThan(9);
  const w = mk(), p = w.players.get(0), i = fish(w, 6); i.alive = false; i.p = [0, 0.1, 0]; p.p = [0, 0, 0.3]; const v = i.value; w.cmd(0, { k: 'gut', item: i.id }); expect(p.gut).toBe(i.id); w.cmd(0, { k: 'gutdone', q: 1, yaw: 0 }); expect(i.sl).toBeUndefined(); w.cmd(0, { k: 'gut', item: i.id }); run(w, 4); w.cmd(0, { k: 'gutdone', q: 0.95, yaw: 0 }); expect(i.value).toBeGreaterThan(v * 1.5); expect(grade(0.95).name).toBe('Kirurgisk');
});
it('alt langt ute dukker opp, tar slutt og velter ikke spillet', () => {
  for (const k of ['arm', 'lokk', 'hval', 'orm', 'tlf']) for (const seed of [0, 1]) {
    const w = mk(2, 300), D = w.deep, p = w.players.get(0); if (seed) { w.boat = new (w.boat.constructor)('sjark'); w.boat.p = [0, 0, -300]; for (const q of w.players.values()) w.place(q); } run(w, 0.3); w.stow(Object.assign(fish(w), { alive: false })); D.spawn(k); let left = 0, water = 0;
    const what = new Set<string>(); for (let t = 0; t < 130; t += DT) { D.cool = 99; w.draugT = 1e9; for (const q of w.players.values()) q.inT = w.t; if (k === 'lokk' && t < 20 && D.list[0]) { w.boat.p[0] += (D.list[0].p[0] - w.boat.p[0]) * 0.01; w.boat.p[2] += (D.list[0].p[2] - w.boat.p[2]) * 0.01; } if (k === 'arm' && w.n % 40 === 0) for (const x of D.list) { p.p = [Math.sign(x.p[0]) * 0.2, w.boat.def.deckY, x.p[2] + 0.4]; p.yaw = x.p[0] > 0 ? -1.2 : 1.2; swing(w); } if (k === 'lokk' && D.slukt > 0.5 && w.n % 40 === 0) swing(w); w.step(DT); for (const e of w.takeEvents()) if (e.k === 'beist') what.add(e.what); w.takeOrders(); water = Math.max(water, w.boat.fill); expect(Number.isFinite(w.boat.p[1])).toBe(true); w.boat.waterKg = Math.min(w.boat.waterKg, w.boat.def.capacity * 0.3); if (!D.list.length) { left = t; break; } }
    console.log(k, w.boat.kind, 'ferdig', left.toFixed(0) + 's', [...what].join(' '), 'kantret', w.boat.capsized, 'vann', water.toFixed(2)); expect(left).toBeGreaterThan(0);
  }
}, 60000);
it('sløyingen slipper taket når noen stjeler fisken', () => {
  const w = new World(5, true) as any; w.join(0, { name: 'A', hat: 'ingen' }, 'a'); w.startRun(); const p = w.players.get(0); w.spawnCatch({ fish: FISH.torsk, loot: null, mut: null, kg: 5 }, p, [p.p[0], p.p[1] + 0.3, p.p[2]]);
  const i = w.items.at(-1); i.alive = false; i.left = 0; i.by = -1; p.carry = 0; i.p = [...p.p]; w.cmd(0, { k: 'gut', item: i.id }); expect(p.gut).toBe(i.id); w.items = []; w.step(DT); expect(p.gut).toBe(0);
});

describe('ripa på jolla', () => {
  it('holder på fisken når den klubbes', () => {
    for (const [id, kg] of [['torsk', 7], ['steinbit', 12], ['kveite', 50]] as const) for (let s = 1; s <= 12; s++) {
      const w = new World(s, true) as any; w.join(0, { name: 'A', hat: 'ingen' }, 'a'); w.startRun(); w.departed = true; w.evT = w.crateT = 1e9; w.deep.cool = 1e9; w.boat.p = [0, 0, -120];
      const p = w.players.get(0); p.tool = 'klubbe'; const i = w.spawnCatch({ fish: FISH[id], loot: null, mut: null, kg }, p, [0, 0.3, -0.2]);
      for (let n = 0; n < 60 * 12; n++) {
        p.inT = w.t; p.mode = 'dekk'; if (Math.hypot(i.p[0] - p.p[0], i.p[2] - p.p[2]) > 0.7) p.p = [i.p[0] * 0.5, p.p[1], i.p[2] + 0.5];
        p.yaw = Math.atan2(-(i.p[0] - p.p[0]), -(i.p[2] - p.p[2])); if (n % 45 === 0 && i.alive) { p.swingT = -9; w.cmd(0, { k: 'swing' }); } w.step(DT);
        expect(i.frame, `${id} frø ${s} gikk over ripa`).toBe('b');
      }
      expect(i.alive, `${id} frø ${s} overlevde`).toBe(false);
    }
  }, 60000);
});

import { describe, expect, it } from 'vitest';
import { FISH } from '../src/sim/content';
import { KAI } from '../src/sim/kai';
import { newBody, stepBody, type Ctl } from '../src/sim/player';
import { DT, World } from '../src/sim/world';

/** Spillerne kjører sin egen kropp, slik klientene gjør. */
function kai(n = 2) {
  const w = new World(5) as any; w.brygge = true; for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.cmd(0, { k: 'start' });
  const ks = Array.from({ length: n }, () => ({ b: newBody([0, 0, 0]), c: { x: 0, z: 0, jump: false, run: false, lock: false } as Ctl, tool: 'stang', use: false, warp: 0, n: 0 }));
  const step = (s: number, f?: () => void) => { for (let t = 0; t < s; t += DT) {
    f?.(); for (const o of w.takeOrders()) { const k = ks[o.pid]!; k.warp = o.o.warp; if (o.o.mode) k.b.mode = o.o.mode; if (o.o.p) k.b.p = [...o.o.p] as [number, number, number]; if (o.o.yaw !== undefined) k.b.yaw = o.o.yaw; if (o.o.down !== undefined) k.b.down = o.o.down; if (o.o.push) { k.b.v = o.o.p ? ([...o.o.push] as [number, number, number]) : [k.b.v[0] + o.o.push[0], k.b.v[1] + o.o.push[1], k.b.v[2] + o.o.push[2]]; if (o.o.push[1] > 0.5) { k.b.ground = false; k.b.p[1] += 0.02; } } }
    ks.forEach((k, i) => { if (!w.players.get(i)) return; stepBody(k.b, k.c, { p: w.boat.p, q: w.boat.q, capsized: false, def: w.boat.def, v: w.boat.v }, [], { speed: 1, restless: 0, heavy: false, carryKg: 0 }, () => 0, w.t, DT); w.input(i, { n: ++k.n, mode: k.b.mode, p: [...k.b.p], yaw: k.b.yaw, pitch: k.b.pitch, speed: 0, tool: k.tool, use: k.use, warp: k.warp, thr: 0, rud: 0 }); });
    w.step(DT);
  } };
  step(0.3); return { w, ks, step };
}
const til = (k: any, p: number[], yaw = 0) => { k.b.p = [p[0], KAI.y, p[2]]; k.b.v = [0, 0, 0]; k.b.yaw = yaw; };
const selmer = [KAI.selmer[0], KAI.y, KAI.selmer[2] + 1.4];

describe('brygga', () => {
  it('alle starter på plankene og faller ikke gjennom', () => { const { w, ks, step } = kai(4); expect(w.phase).toBe('brygge'); step(3); for (const k of ks) { expect(k.b.mode).toBe('land'); expect(k.b.p[1]).toBeCloseTo(KAI.y, 2); } expect(w.state().sel.steg).toBe('vent'); });
  it('hele introduksjonen kan spilles: snakk, klubb, kasse, stang, avgang', () => {
    const { w, ks, step } = kai(2); const s = () => w.state().sel; til(ks[0], selmer); step(0.1); w.cmd(0, { k: 'snakk' }); expect(s().steg).toBe('prat');
    for (let i = 0; i < 40 && s().steg === 'prat'; i++) { if (s().valg) w.cmd(0, { k: 'valg', i: 2 }); else w.cmd(0, { k: 'snakk' }); step(0.2); } expect(s().steg).toBe('klubb'); step(4); expect(w.items.filter((i: any) => i.frame === 'k').length).toBe(2);
    ks[0]!.tool = 'klubbe'; for (let i = 0; i < 40 && s().steg === 'klubb'; i++) { const f = w.items.find((x: any) => x.alive); if (f) til(ks[0], [f.p[0], 0, f.p[2] + 0.5]); step(0.5); w.cmd(0, { k: 'swing' }); } expect(['kasse', 'stang']).toContain(s().steg); step(2);
    if (s().steg === 'kasse') { const d = w.items.find((x: any) => !x.alive); til(ks[0], [d.p[0], 0, d.p[2] + 0.4]); step(0.1); w.cmd(0, { k: 'pick', item: d.id }); expect(w.players.get(0).carry).toBe(d.id); til(ks[0], [KAI.kasse[0], 0, KAI.kasse[2] + 1]); step(0.1); w.cmd(0, { k: 'store' }); } expect(s().steg).toBe('stang');
    const k = ks[1]!; til(k, [KAI.x0 + 0.3, 0, -7], Math.PI / 2); k.b.pitch = 0.1; step(0.2); k.use = true; step(0.6); k.use = false; step(0.1); let landed = false;
    for (let i = 0; i < 60 * 60 && !landed; i++) { const l = w.players.get(1).line; if (l?.s === 'napp') k.use = i % 4 < 2; else if (l?.s === 'kamp') k.use = l.surge <= 0 && l.ten < 0.8; else k.use = false; if (!l && i > 60 && i % 200 < 40) k.use = true; step(DT); landed = s().fanget.includes(1); }
    expect(landed).toBe(true); expect(s().steg).toBe('klar'); expect(w.items.some((i: any) => i.frame === 'k' && i.catcher === 'P1')).toBe(true); step(3);
    k.use = false; for (const [i, z] of [[0, 0.4], [1, -0.3]] as const) { til(ks[i], [KAI.x0 + 0.5, 0, z]); } step(0.1); w.cmd(0, { k: 'hopp' }); w.cmd(1, { k: 'hopp' }); step(1.6); expect(ks.map((x) => x.b.mode)).toEqual(['dekk', 'dekk']); const at = [...ks[0]!.b.p];
    step(6); expect(w.phase).toBe('dag'); expect(w.leg).toBe(1); expect(w.cash).toBe(0); expect(w.caught).toBe(0); expect(Math.hypot(ks[0]!.b.p[0] - at[0]!, ks[0]!.b.p[2] - at[2]!)).toBeLessThan(0.6);
  }, 60000);
  it('å gå utfor kanten gir bad, og stigen tar deg opp', () => { const { w, ks, step } = kai(1); til(ks[0], [KAI.x0 + 0.3, 0, 6], Math.PI / 2); ks[0]!.c.z = -1; step(1.4); expect(ks[0]!.b.mode).toBe("uti"); ks[0]!.c.z = 0; w.cmd(0, { k: 'hopp' }); step(0.6); expect(ks[0]!.b.mode).toBe('land'); expect(ks[0]!.b.p[1]).toBeCloseTo(KAI.y, 1); });
  it('løpende sprang når båten, og én mann om bord kan dra uten å vente', () => {
    const { w, ks, step } = kai(2); til(ks[0], [6, 0, 0.3], Math.PI / 2); ks[0]!.c.z = -1; ks[0]!.c.run = true; step(2, () => { ks[0]!.c.jump = ks[0]!.b.p[0] < KAI.x0 + 0.35 && ks[0]!.b.mode === 'land'; if (ks[0]!.b.mode === 'dekk') ks[0]!.c.z = 0; }); expect(ks[0]!.b.mode).toBe('dekk');
    ks[0]!.c.jump = false; w.cmd(0, { k: 'loss' }); expect(w.state().sel.steg).toBe('loss'); step(6); expect(w.phase).toBe('dag'); step(0.2); expect(ks[1]!.b.mode).toBe('dekk');
  });
  it('Selmer slår tilbake etter fem slag', () => { const { w, ks, step } = kai(1); ks[0]!.tool = 'klubbe'; til(ks[0], [KAI.selmer[0] - 0.2, 0, KAI.selmer[2] + 1.2]); for (let i = 0; i < 5; i++) { step(0.5); w.cmd(0, { k: 'swing' }); } step(2.5); expect(w.state().sel.slagN).toBe(1); expect(ks[0]!.b.mode).toBe('uti'); });
  it('tåler at folk kommer, går og sender tull', () => { const { w, step } = kai(3); w.leave(1); step(0.5); w.join(1, { name: 'Ny', hat: 'ingen' }, 'ny'); step(0.5); expect(w.players.get(1).mode).toBe('land'); for (const c of [{ k: 'valg', i: 99 }, { k: 'valg', i: NaN }, { k: 'store' }, { k: 'pick', item: 1e9 }, { k: 'gut', item: 1 }, { k: 'dock' }, { k: 'loss' }]) w.cmd(1, c); step(1); expect(w.phase).toBe('brygge'); });
  it('en ny tur etter tap starter også på brygga', () => { const { w, step } = kai(1); w.phase = 'tap'; w.cmd(0, { k: 'again' }); step(0.3); expect(w.phase).toBe('brygge'); const p = w.players.get(0); expect(p.mode).toBe('land'); });
  void FISH;
});
it('E virker også mens Selmer mumler for seg selv', () => { const { w, ks, step } = kai(1); til(ks[0], selmer); step(0.1); w.sel.innskudd('Hallo! Her borte.', 'rolig'); step(0.1); w.cmd(0, { k: 'snakk' }); expect(w.state().sel.steg).toBe('prat'); });
it('prater ikke seg selv fast når ingen svarer', () => { const { w, ks, step } = kai(1); til(ks[0], selmer); step(0.1); w.cmd(0, { k: 'snakk' }); step(75); expect(w.state().sel.steg).not.toBe('prat'); }, 20000);

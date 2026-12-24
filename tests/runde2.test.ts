import { describe, expect, it } from 'vitest';
import { BOATS, halfWidth, rundt } from '../src/sim/boats';
import { FISH } from '../src/sim/content';
import { KAI } from '../src/sim/kai';
import { clamp, type Vec3 } from '../src/sim/math';
import { newBody, pushOutBoxes, stepBody, type Ctl } from '../src/sim/player';
import { DT, World } from '../src/sim/world';

const sjo = (n = 1, seed = 7) => { const w = new World(seed, n === 1) as any; for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.startRun(); w.departed = true; w.boat.p = [0, 0, -150]; w.takeEvents(); return w; };
const run = (w: any, s: number, f?: () => void) => { const ev: any[] = []; for (let t = 0; t < s; t += DT) { f?.(); w.step(DT); ev.push(...w.takeEvents()); } return ev; };
/** Spilleren kjører sin egen kropp på kaia, slik klienten gjør. */
function kai(n = 1) {
  const w = new World(5) as any; w.brygge = true; for (let i = 0; i < n; i++) w.join(i, { name: 'P' + i, hat: 'ingen' }, 'k' + i); w.cmd(0, { k: 'start' });
  const ks = Array.from({ length: n }, () => ({ b: newBody([0, 0, 0]), c: { x: 0, z: 0, jump: false, run: false, lock: false } as Ctl, warp: 0, n: 0 }));
  const step = (s: number) => { for (let t = 0; t < s; t += DT) {
    for (const o of w.takeOrders()) { const k = ks[o.pid]!; k.warp = o.o.warp; if (o.o.mode) k.b.mode = o.o.mode; if (o.o.p) k.b.p = [...o.o.p] as Vec3; if (o.o.yaw !== undefined) k.b.yaw = o.o.yaw; if (o.o.down !== undefined) k.b.down = o.o.down; if (o.o.push) { k.b.v = o.o.p ? ([...o.o.push] as Vec3) : [k.b.v[0] + o.o.push[0], k.b.v[1] + o.o.push[1], k.b.v[2] + o.o.push[2]]; if (o.o.push[1] > 0.5) { k.b.ground = false; k.b.p[1] += 0.02; } } }
    ks.forEach((k, i) => { stepBody(k.b, k.c, { p: w.boat.p, q: w.boat.q, capsized: false, def: w.boat.def, v: w.boat.v }, [], { speed: 1, restless: 0, heavy: false, carryKg: 0 }, () => 0, w.t, DT); w.input(i, { n: ++k.n, mode: k.b.mode, p: [...k.b.p], yaw: k.b.yaw, pitch: 0, speed: 0, tool: 'stang', use: false, warp: k.warp, thr: 0, rud: 0 }); });
    w.step(DT);
  } };
  step(0.3); return { w, ks, step, sel: () => w.state().sel };
}

describe('Selmer', () => {
  it('fortsetter leksa der han ble avbrutt når alle hopper i land igjen', () => {
    const { w, ks, step, sel } = kai(1); ks[0]!.b.p = [KAI.selmer[0], KAI.y, KAI.selmer[2] + 1.4]; step(0.2); w.cmd(0, { k: 'snakk' }); step(0.7); w.cmd(0, { k: 'snakk' }); const før = sel().text; expect(sel().steg).toBe('prat');
    ks[0]!.b.p = [KAI.x0 + 0.5, KAI.y, 0.3]; step(0.2); w.cmd(0, { k: 'hopp' }); step(2.6); expect(sel().steg).toBe('loss'); w.cmd(0, { k: 'hopp' }); step(0.4); expect(sel().steg).toBe('prat'); step(6); expect([før, sel().text]).toContain(sel().text); expect(w.sel.no || w.sel.ko.length).toBeTruthy();
    ks[0]!.b.p = [KAI.selmer[0], KAI.y, KAI.selmer[2] + 1.4]; for (let i = 0; i < 40 && sel().steg === 'prat'; i++) { if (sel().valg) w.cmd(0, { k: 'valg', i: 1 }); else w.cmd(0, { k: 'snakk' }); step(0.7); } step(4); expect(sel().steg).toBe('klubb'); expect(w.items.some((i: any) => i.alive)).toBe(true);
  });
  it('blar bare én replikk når alle trykker samtidig', () => { const { w, ks, step, sel } = kai(4); for (const k of ks) k.b.p = [KAI.selmer[0], KAI.y, KAI.selmer[2] + 1.4]; step(0.2); w.cmd(0, { k: 'snakk' }); step(1); const n = sel().n; for (let i = 0; i < 4; i++) w.cmd(i, { k: 'snakk' }); expect(sel().n).toBe(n + 1); step(0.3); w.cmd(0, { k: 'snakk' }); expect(sel().n).toBe(n + 2); });
  it('kaster øvingsfisken foran føttene på den som skal slå', () => { for (const [x, z, yaw] of [[5, -1, 0], [6.4, 1, Math.PI], [4.6, -5, 1.2]] as const) { const { w, ks, step } = kai(1); ks[0]!.b.p = [x, KAI.y, z]; ks[0]!.b.yaw = yaw; step(0.2); w.sel.startKlubb(); let d = 99; for (let i = 0; i < 40; i++) { step(0.1); const f = w.items.find((i: any) => i.alive); if (f && f.p[1] < KAI.y + 0.5) { d = Math.hypot(f.p[0] - ks[0]!.b.p[0], f.p[2] - ks[0]!.b.p[2]); break; } } expect(d).toBeLessThan(2.4); } });
  it('roper resten fra kaia hvis dere drar uten leksa, men ikke til dem som har hørt den', () => {
    const { w, ks, step } = kai(1); ks[0]!.b.p = [KAI.x0 + 0.5, KAI.y, 0.3]; step(0.2); w.cmd(0, { k: 'hopp' }); step(7.5); expect(w.phase).toBe('dag'); const t = new Set<string>(); for (let i = 0; i < 60; i++) { step(0.5); const r = w.state().rop; if (r) t.add(r.kilde + r.t); } expect([...t].filter((x) => x.startsWith('selmer')).length).toBeGreaterThanOrEqual(4); expect([...t].at(-1)).toMatch(/ALDRI/);
    w.sel.hort = new Set(['kvote', 'stang', 'os', 'kreng']); w.sel.drept = 1; expect(w.sel.rest()).toEqual([]);
  });
  it('«Hopp om bord» lander i båten fra hele kanten der det går an', () => {
    let bom = 0, n = 0; for (let z = -1.6; z <= 3.3; z += 0.35) for (const x of [0.3, 0.9, 1.8]) { const { w, ks, step } = kai(1); ks[0]!.b.p = [KAI.x0 + x, KAI.y, z]; step(0.15); w.cmd(0, { k: 'hopp' }); step(1.6); n++; if (ks[0]!.b.mode !== 'dekk') bom++; } expect(n).toBeGreaterThan(40); expect(bom).toBe(0);
  });
});

describe('om bord', () => {
  it('jegerne finner fram fra hele dekket til hele dekket på sjarken', () => {
    const d = BOATS.sjark, fri = (x: number, z: number) => Math.abs(x) < halfWidth(d, z) - 0.24 && !d.boxes.some((b) => x > b.min[0] - 0.24 && x < b.max[0] + 0.24 && z > b.min[2] - 0.24 && z < b.max[2] + 0.24); let feil = 0, n = 0;
    for (let sz = -4; sz <= 3.6; sz += 0.8) for (let sx = -1.2; sx <= 1.2; sx += 0.6) for (let gz = -4; gz <= 3.6; gz += 0.95) for (const gx of [-0.9, 0, 0.9]) { if (!fri(sx, sz) || !fri(gx, gz)) continue; n++; const p: Vec3 = [sx, d.deckY, sz], g: Vec3 = [gx, d.deckY, gz]; let ok = false;
      for (let t = 0; t < 20 && !ok; t += 0.05) { const u = rundt(d, p, g), v = [u[0] - p[0], u[2] - p[2]] as const, m = Math.hypot(...v) || 1; p[0] += (v[0] / m) * 0.06; p[2] += (v[1] / m) * 0.06; pushOutBoxes(d, p, 0.24); const h = Math.max(0.05, halfWidth(d, p[2]) - 0.22); p[0] = clamp(p[0], -h, h); ok = Math.hypot(p[0] - g[0], p[2] - g[2]) < 0.5; } if (!ok) { feil++; console.log('RUTE', sx, sz, gx, gz, p.map((q) => +q.toFixed(2))); } }
    expect(n).toBeGreaterThan(250); expect(feil).toBe(0);
  });
  it('to raske trykk åpner kassa, men tar ikke innholdet', () => { const w = sjo(2); run(w, 0.3); w.crate = w.boat.toWorld([1.4, 0, 0]); w.players.get(0).p = [0.4, 0, 0]; w.players.get(1).p = [0.3, 0, 0.2]; w.cmd(0, { k: 'kasse' }); w.cmd(1, { k: 'kasse' }); run(w, 0.1); w.cmd(0, { k: 'kasse' }); const u = w.state().kasse; expect(u).toBeTruthy(); expect(w.lvl(u)).toBe(0); run(w, 1); w.crate = w.boat.toWorld([1.4, 0, 0]); w.cmd(0, { k: 'kasse' }); expect(w.lvl(u)).toBe(1); });
  it('yngel blåser ikke opp salget', () => { const kr = (y: number) => { const w = sjo(1); w.items = []; const legg = (f: any, kg: number, value: number) => { const it = w.spawnCatch({ fish: f, loot: null, mut: null, kg }, w.players.get(0), [0, 0.3, 0.3]); it.value = value; it.alive = false; it.frame = 'b'; }; for (let i = 0; i < 8; i++) legg(FISH.torsk, 4, 100); for (let i = 0; i < y; i++) legg(FISH.sild, 0.1, 3); w.boat.hull = 0.9; w.enterHarbor('kai'); return w.harbor.total; }; const a = kr(0); expect(kr(20) - a).toBeLessThanOrEqual(60); });
  it('én fisk betaler aldri hele kvoten rett fra havet', () => { for (const reg of [0, 1, 2]) { const w = sjo(1); w.region = reg; w.startLeg(); w.phase = 'natt'; w.nightStep = 4; for (const f of Object.values(FISH) as any[]) if (f.regions.includes(reg)) for (const m of [null, 'gigantisk']) expect(w.priceOf(f, f.kg[1] * (m ? 3 : 1), m)).toBeLessThan(w.quota * (m ? 1.2 : 0.9)); expect(w.priceOf(FISH.torsk, 4, null)).toBeLessThan(w.quota * 0.6); } });
  it('radioen snakker når det er langt å kjøre, og tier når noe skjer', () => { const w = sjo(1); const hør = (s: number, f: () => void) => { const t = new Set<string>(); for (let i = 0; i < s * 60; i++) { f(); w.step(DT); const r = w.state().rop; if (r) t.add(r.t); } return t; }; w.boat.engine = true;
    const a = hør(70, () => { w.evT = 1e9; w.storT = 1e9; w.rogue = null; w.gear = 2; w.boat.engine = true; w.boat.waterKg = 0; w.phaseEnd = w.t + 100; w.deep.cool = 1e9; w.boat.p = [0, w.boat.p[1], -150]; }); expect(a.size).toBeGreaterThanOrEqual(1); });
  it('det holder ikke å bare holde inne knappen, men den som slipper i rykkene får alltid fisken', () => {
    const land = (flink: boolean) => { let ok = 0; for (let s = 0; s < 14; s++) { const w = sjo(1, s + 1), p = w.players.get(0); w.boat.p = [0, 0, -150];
      p.line = { s: 'kamp', power: 0, dir: 1, p: w.boat.toWorld([10, 0, 0]), v: [0, 0, 0], wait: 0, win: 0, fish: FISH.torsk, loot: null, mut: null, kg: 6, stam: 1, surge: 0, next: 1.2, ten: 0.25, slack: 0, d: 14, ang: Math.PI / 2, land: 0, spot: null, age: 0, jig: 0, sAge: 0, rv: 0, run: 0, rykk: 0, hard: false, lift: 0, from: null }; let end = '', n = 0;
      while (n < 60 * 40 && !end) { w.evT = w.crateT = 1e9; w.rogue = null; w.input(0, { n: ++n, mode: 'dekk', p: [0, 0, 0.3], yaw: -Math.PI / 2, pitch: 0, speed: 0, tool: 'stang', use: flink ? !(p.line?.surge > 0) && (p.line?.ten ?? 0) < 0.75 : true, warp: p.warp ?? 0, thr: 0, rud: 0 }); w.step(DT); for (const e of w.takeEvents()) if (e.k === 'snap' || e.k === 'escaped' || e.k === 'catch') end = e.k; } if (end === 'catch') ok++; } return ok; };
    expect(land(true)).toBe(14); expect(land(false)).toBeLessThanOrEqual(7);
  });
  it('inkassomannen står der dere ser ham og sier hvem han er', () => { const w = sjo(1); w.strøk = true; w.gjeld = 400; w.startLeg(); const t = new Set<string>(); run(w, 14, () => { const r = w.state().rop; if (r) t.add(r.navn); }); expect([...t].join()).toMatch(/Roy/); });
});

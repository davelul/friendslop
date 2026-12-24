import { expect, it } from 'vitest';
import { World, DT } from '../src/sim/world';
import { ViewBuffer } from '../src/client/view';
import { LocalPlayer } from '../src/client/local';
import { pack, frames, Unpacker } from '../src/net/wire';
import { makeWaves } from '../src/sim/waves';
import { insideHull, BOATS } from '../src/sim/boats';
import { FISH } from '../src/sim/content';
import type { GameState, HostMsg, Order, Snapshot } from '../src/sim/types';
import { Rng, dist, type Vec3 } from '../src/sim/math';

/** Den største risikoen: fire spillere og løs fisk på en gyngende båt, gjennom et elendig nett. */
it.each([[40, 10], [90, 40], [160, 80]])('fire om bord med %i ms lagg og %i ms jitter', (lag, jit) => {
  const w = new World(4242), r = new Rng(9), waves = makeWaves(w.seed); w.join(0, { name: 'Vert', hat: 'ingen' }, 'v');
  const q: { at: number; to: number; d: string }[] = []; let now = 0; const post = (to: number, m: unknown) => { for (const f of frames(pack(m))) q.push({ at: now + (lag + r.next() * jit) / 1000, to, d: f }); };
  const cl = [1, 2, 3].map((id) => { w.join(id, { name: 'Venn' + id, hat: 'ingen' }, 'k' + id); return { id, v: new ViewBuffer(0.09), l: new LocalPlayer(id), g: null as GameState | null, rx: new Unpacker(), hrx: new Unpacker(), last: null as Snapshot | null }; });
  w.startRun(); w.sea = 0.9; let bytes = 0, snaps = 0, worstItem = 0, worstMe = 0, meN = 0, meSum = 0, backwards = 0, sunkFish = 0, jumps = 0, maxStep = 0;
  for (let i = 0; i < 40 * 60; i++) {
    now += DT; if (i % 90 === 0 && w.items.length < 14) (w as unknown as { spawnCatch: Function }).spawnCatch({ fish: FISH.torsk, loot: null, mut: null, kg: 6 }, w.players.get(0), [0, 1, 0]);
    w.phase = 'dag'; w.phaseEnd = w.t + 100; w.sea = 0.9; w.boat.waterKg = 0; w.step(DT);
    for (const o of w.takeOrders()) if (o.pid) post(o.pid, { m: 'o', o: o.o }); w.takeEvents(); if (i % 30 === 0) for (const c of cl) post(c.id, { m: 'g', g: w.state() });
    if (i % 3 === 0) { const s = pack({ m: 's', s: w.snapshot() }); bytes += s.length; snaps++; for (const c of cl) post(c.id, JSON.parse(s)); }
    for (const m of q.filter((m) => m.at <= now)) {
      q.splice(q.indexOf(m), 1); if (m.to < 0) { const c = cl[-m.to - 1]!, x = c.hrx.read(m.d) as { i: never }; if (x) w.input(c.id, x.i); continue; }
      const c = cl[m.to - 1]!, x = c.rx.read(m.d) as HostMsg | null; if (!x) continue; if (x.m === 's') c.v.push(x.s, now); if (x.m === 'g') c.g = x.g; if (x.m === 'o') c.l.order(x.o as Order);
    }
    for (const c of cl) {
      if (!c.g || !c.v.ready) continue; const s = c.v.sample(DT); if (c.last && s.t < c.last.t - 1e-6) backwards++;
      c.l.ctl.x = Math.sin(now * 1.3 + c.id); c.l.ctl.z = Math.cos(now * 0.9 + c.id * 2); c.l.body.yaw = now * 0.4; const before = [...c.l.body.p] as Vec3, mode = c.l.body.mode;
      c.l.step(DT, s, c.g, waves, [0, 0, 0], false, 0); const p = c.l.packet(DT); if (p) post(-c.id, { m: 'i', i: p }); if (mode === c.l.body.mode && mode === 'dekk') maxStep = Math.max(maxStep, dist(before, c.l.body.p));
      for (const it of s.it) if (it.frame === 'b' && it.by < 0) { if (it.p[1] < BOATS.jolle.deckY - 0.02) sunkFish++; if (!insideHull(BOATS.jolle, it.p[0], it.p[2], -0.3)) worstItem++; const o = c.last?.it.find((x) => x.id === it.id && x.frame === 'b'); if (o && dist(o.p, it.p) > 0.25) jumps++; }
      const hp = w.players.get(c.id)!; if (hp.mode === c.l.body.mode && hp.mode === 'dekk') { const e = dist(hp.p, c.l.body.p); worstMe = Math.max(worstMe, e); meSum += e; meN++; } c.last = s;
    }
  }
  console.log(`lagg ${lag}±${jit}: snitt ${(bytes / snaps).toFixed(0)} byte, egen feil snitt ${(meSum / meN).toFixed(3)} m verst ${worstMe.toFixed(2)}, tid bakover ${backwards}, fisk under dekk ${sunkFish}, hopp ${jumps}, forsinkelse ${((w.t - cl[0]!.v.clock) * 1000).toFixed(0)} ms`);
  expect(backwards).toBe(0); expect(sunkFish).toBe(0); expect(jumps).toBeLessThan(5); expect(meSum / meN).toBeLessThan(0.08 + 2.6 * (lag + jit) / 1000) /* ganghastighet ganger lagg */; expect(maxStep).toBeLessThan(0.3);
}, 60000);
it('deler og samler store meldinger', () => { const big = { a: 'x'.repeat(50000), n: 1.23456 }; const u = new Unpacker(); let out: unknown; for (const f of frames(pack(big)).reverse()) out = u.read(f) ?? out; expect(out).toEqual({ ...big, n: 1.235 }); });

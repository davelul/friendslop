import { insideHull, halfWidth } from './boats';
import { FISH } from './content';
import { add, clamp, dist, distXZ, lerp, qrot, scale, smooth, sub, wrapAngle, type Vec3 } from './math';
import type { BeastSnap, Pid } from './types';
import { waterHeight } from './waves';
import type { World } from './world';

export type BeastKind = BeastSnap['k'];
interface Beast { id: number; k: BeastKind; frame: 'b' | 'w'; p: Vec3; yaw: number; a: number; b: number; n: number; t: number; st: number; hp: number; T: number }
/** Hvor langt ute det begynner å bli rart, og hvor det slutter å være normalt. */
export const DEEP = [185, 330] as const;
export const deepAt = (d: number) => smooth(DEEP[0], DEEP[1], d);

const CALLS = ['mamma', 'draug', 'lodd', 'feil', 'deg', 'kundeservice'] as const;

/** Det som bor utafor. Én ting om gangen, og alt kan overleves hvis noen gjør noe dumt nok. */
export class Deep {
  ormN = 0; list: Beast[] = []; dyp = 0; slukt = 0; cool = 16; last = ''; seen = new Set<string>(); private hush = 0; private honks = 0; private out = false;
  constructor(private w: World) {}
  reset() { this.ormN = 0; this.list = []; this.dyp = this.slukt = 0; this.cool = 16; this.hush = 0; this.out = false; }
  get busy() { return this.list.some((x) => x.k !== 'tlf'); }
  snaps(): BeastSnap[] { return this.list.map((x) => ({ id: x.id, k: x.k, frame: x.frame, p: x.p, yaw: x.yaw, a: x.a, b: x.b, n: x.n })); }
  private y(x: number, z: number) { return waterHeight(this.w.waves, x, z, this.w.t, this.w.sea); }
  private make(k: BeastKind, frame: 'b' | 'w', p: Vec3, yaw = 0, hp = 1): Beast { const b: Beast = { id: this.w.newId(), k, frame, p, yaw, a: 0, b: 0, n: 0, t: 0, st: 0, hp, T: 0 }; this.list.push(b); return b; }
  private say(x: Beast, what: string) { this.w.emit({ k: 'beist', id: x.k, what, p: x.frame === 'b' ? this.w.boat.toWorld(x.p) : x.p }); }

  step(dt: number) {
    const w = this.w, b = w.boat, r = w.rng; const d = distXZ(b.p, [0, 0, 0]); this.dyp = deepAt(d);
    if (!this.out && this.dyp > 0.25) { this.out = true; w.toast('Herfra er kartet tegnet av noen som ikke kom hjem. Fisken er bedre her ute', 'rar'); }
    if (this.dyp < 0.02) this.out = false;
    for (const x of [...this.list]) { x.t += dt; this[x.k](x, dt); }
    if (!this.list.some((x) => x.k === 'lokk' && x.st === 3)) this.slukt = Math.max(0, this.slukt - dt * 1.5);
    if (b.capsized || w.sinking || this.busy || this.dyp < 0.2 || w.draug?.frame === 'b' || (w.rogue && !w.rogue.hit)) return;
    if ((this.cool -= dt * (0.6 + this.dyp)) > 0) return; this.cool = r.range(30, 48);
    const k = r.weighted(['arm', 'lokk', 'hval', 'orm', 'tlf'] as const, (e) => (e === this.last ? 0.1 : this.seen.has(e) ? 1 : 2.2) * (e === 'tlf' ? 0.9 : 1)); this.spawn(k);
  }
  spawn(k: BeastKind) {
    const w = this.w, b = w.boat, r = w.rng, a = r.range(0, 6.283); this.last = k; this.seen.add(k);
    if (k === 'arm') { const n = clamp(w.alive.length, 1, 3), sides = r.shuffle([-1, 1, -1]); for (let i = 0; i < n; i++) { const z = b.def.length * (-0.12 + 0.24 * i), s = sides[i]!; const x = this.make('arm', 'b', [s * (halfWidth(b.def, z) + 0.45), 0, z], s > 0 ? Math.PI / 2 : -Math.PI / 2, 4 + (b.kind === 'sjark' ? 1 : 0)); x.t = -i * 0.8; } this.say(this.list[this.list.length - 1]!, 'kommer'); w.toast('Noe holder fast i båten. KLUBB DET', 'ille'); }
    else if (k === 'lokk') { const p: Vec3 = [b.p[0] + Math.cos(a) * 62, 0, b.p[2] + Math.sin(a) * 62]; const x = this.make('lokk', 'w', p, Math.atan2(-(b.p[0] - p[0]), -(b.p[2] - p[2]))); w.addDeepSpot(p); this.say(x, 'kommer'); w.toast('En koselig liten kai! Med gratis kaffe! Midt på havet!', 'bra'); }
    else if (k === 'hval') { const x = this.make('hval', 'w', [b.p[0], b.p[1] - 9, b.p[2]], b.heading); this.honks = 0; this.say(x, 'kommer'); w.toast('Havet under dere ble plutselig veldig mørkt', 'rar'); }
    else if (k === 'orm') { const x = this.make('orm', 'w', [b.p[0] + Math.cos(a) * 34, -2, b.p[2] + Math.sin(a) * 34]); x.b = a; x.hp = 1 + Math.min(2, this.ormN); this.say(x, 'kommer'); }
    else { const p: Vec3 = [b.p[0] + Math.cos(a) * 36, 0, b.p[2] + Math.sin(a) * 36]; this.say(this.make('tlf', 'w', p, r.range(0, 6)), 'kommer'); w.toast('Det ringer. Ute på havet. Det er til dere', 'rar'); }
  }
  private drop(x: Beast) { this.list = this.list.filter((y) => y !== x); if (!this.busy) this.cool = Math.max(this.cool, 22); }

  // ---------- blekkspruten: en arm per fisker, opptil tre ----------
  arm(x: Beast, dt: number) {
    const w = this.w, b = w.boat; if (x.t < 0) return; if (b.capsized) { this.drop(x); return; }
    if (x.st === 0) { x.a = Math.min(1, x.a + dt / 2.2); if (x.a >= 1) { x.st = 1; x.T = w.t + 4; } }
    else if (x.st === 1) {
      x.b = Math.min(1, x.b + dt / 1.5); const side = Math.sign(x.p[0]);
      w.pulls.push({ at: [side * b.def.beam * 0.5, 0.2, x.p[2]], f: [0, -b.def.mass * (b.kind === 'jolle' ? 1.25 : 0.7) * x.b * (0.75 + 0.25 * Math.sin(w.t * 2.3 + x.id)), 0] });
      if (w.t > x.T) { x.T = w.t + 6; const f = w.stealFish(); if (f) { w.toast(`Armen forsynte seg med ${f}`, 'ille'); this.say(x, 'tar'); } else { const v = w.alive.filter((p) => p.mode === 'dekk').sort((p, q) => dist(p.p, x.p) - dist(q.p, x.p))[0]; if (v && dist(v.p, x.p) < 2.2) { w.push(v, [-side * 2.2, 2.4, 0], 0.7, -1); this.say(x, 'dask'); } } }
      if (x.t > 32) x.st = 2;
    } else { x.a -= dt / 0.9; x.b = Math.max(0, x.b - dt * 3); if (x.a <= 0) { this.drop(x); if (!this.list.some((y) => y.k === 'arm') && x.hp <= 0) { w.money(40 + 30 * w.region, 'Blekksprutringer'); w.toast('Den slapp. Dere tok med smaksprøver', 'bra'); } } }
  }
  /** Slag på dekk. true hvis noe ble truffet. */
  hit(by: Pid, front: (q: Vec3, r: number) => boolean, power: number): boolean {
    const w = this.w; if (this.slukt > 0.5) { const x = this.list.find((y) => y.k === 'lokk'); if (x) { x.n += power; this.say(x, 'kile'); return true; } }
    for (const x of this.list) if (x.k === 'arm' && x.st === 1) {
      const s = Math.sign(x.p[0]), q: Vec3 = [x.p[0] - s * 0.75, w.boat.def.deckY + 0.5, x.p[2]]; if (!front(q, 1.9)) continue;
      x.n++; x.hp -= power; x.T = Math.max(x.T, w.t + 2.5); this.say(x, x.hp <= 0 ? 'slipper' : 'au'); if (x.hp <= 0) x.st = 2; return true;
    }
    return false;
  }

  // ---------- kaia som ikke er en kai ----------
  lokk(x: Beast, dt: number) {
    const w = this.w, b = w.boat, d = distXZ(b.p, x.p); x.p[1] = this.y(x.p[0], x.p[2]) * 0.5;
    if (x.st === 0) { x.yaw += wrapAngle(Math.atan2(-(b.p[0] - x.p[0]), -(b.p[2] - x.p[2])) - x.yaw) * dt * 0.6; if (d < 15 && !b.capsized) { x.st = 1; x.t = 0; this.say(x, 'avslort'); } else if (d > 170 || x.t > 110) this.drop(x); }
    else if (x.st === 1) { // gaper og suger
      x.a = Math.min(1, x.a + dt / 1.6); x.b = smooth(0.8, 3, x.t); const to = sub(x.p, b.p), l = Math.max(0.5, Math.hypot(to[0], to[2])), m = b.def.mass + 300;
      const f = m * (1.5 + 1.1 * smooth(2, 8, x.t)) * x.b; w.pulls.push({ at: [0, 0, 0], f: [(to[0] / l) * f, 0, (to[2] / l) * f] });
      if (d < 4.2 && !b.capsized) { x.st = 3; x.t = 0; x.n = 0; this.say(x, 'svelger'); }
      else if (d > 27 || x.t > 13) { x.st = 2; if (d > 27) { w.money(60 + 40 * w.region, 'Kom dere unna'); w.toast('Den ga opp. Kaffen var kald uansett', 'bra'); } else w.toast('Den gikk lei. Dere var ikke verdt å svelge', 'rar'); x.t = 0; }
    } else if (x.st === 2) { x.b = Math.max(0, x.b - dt * 2); x.a -= dt / 2; if (x.a <= -0.2) this.drop(x); }
    else { // inne i gapet
      this.slukt = Math.min(1, this.slukt + dt * 1.8); x.a = 1; x.b = Math.max(0.05, 1 - x.t * 1.6); b.v = scale(b.v, Math.exp(-3 * dt)); b.p[0] = lerp(b.p[0], x.p[0], dt * 3); b.p[2] = lerp(b.p[2], x.p[2], dt * 3);
      const need = 7 + 4 * w.alive.length, out = x.n >= need; if (!out && Math.floor(x.t / 2.6) !== Math.floor((x.t - dt) / 2.6) && w.hold.length) { w.stealFish(); w.toast(w.rng.pick(['Magesyra tok en fisk. Slå fortere!', 'Den svelget en fisk til', 'Noe løste seg opp. Det var middagen']), 'ille'); }
      if (!out && x.t < 24) return;
      const a = w.rng.range(0, 6.283); b.p[0] = x.p[0] + Math.cos(a) * 16; b.p[2] = x.p[2] + Math.sin(a) * 16; b.v = [Math.cos(a) * 9, 5.5, Math.sin(a) * 9]; this.slukt = 0.4;
      for (const p of w.alive) if (p.mode === 'dekk') w.push(p, [w.rng.range(-0.8, 0.8), 3.2, w.rng.range(-0.8, 0.8)], 1.1, -1);
      this.say(x, 'spytter'); w.emit({ k: 'splash', p: [...b.p], big: 7 }); x.st = 2; x.t = 0;
      if (out) { w.toast('Den HARKET dere opp. Med litt ekstra', 'bra'); { const o = w.alive[0]; if (o) w.spawnCatch({ fish: null, loot: 'vrakgods', mut: null, kg: w.rng.range(6, 15) }, o, [w.rng.range(-0.3, 0.3), 1.4, w.rng.range(-0.4, 0.6)]); } }
      else { const n = Math.ceil(w.hold.length / 3); for (let i = 0; i < n; i++) w.stealFish(); w.toast(n ? `Den spyttet ut båten og beholdt ${n} fisk` : 'Den spyttet dere ut. Dere smakte vondt', 'ille'); }
    }
  }

  // ---------- hvalen ----------
  hval(x: Beast, dt: number) {
    const w = this.w, b = w.boat; if (b.capsized) { x.st = 2; }
    if (x.st < 2) { x.p[0] = b.p[0]; x.p[2] = b.p[2]; x.yaw = b.heading; }
    const wy = this.y(x.p[0], x.p[2]);
    if (x.st === 0) { x.a = Math.min(1, x.a + dt / 5); if (x.a >= 1) { x.st = 1; x.t = 0; this.say(x, 'oppe'); w.toast('Dere er parkert på en hval. Tut til den, eller hold dere fast', 'rar'); } }
    else if (x.st === 1 && x.t > 13) { // nys
      x.n++; x.st = 2; x.t = 0; this.say(x, 'blaast'); b.v[1] = 5.2; b.waterKg += b.def.capacity * 0.1; w.emit({ k: 'splash', p: [b.p[0], wy + 1, b.p[2]], big: 6 }); w.toast('Den NØS', 'ille');
      for (const p of w.alive) if (p.mode === 'dekk') w.push(p, [w.rng.range(-0.7, 0.7), 4.4, w.rng.range(-0.7, 0.7)], 0.8, -1); for (const i of w.items) if (i.frame === 'b' && i.by < 0) i.v = add(i.v, [0, 3.4, 0]);
    } else if (x.st === 2) { x.a -= dt / 3; if (x.a <= 0) { this.drop(x); return; } }
    const lift = smooth(0.35, 1, x.a) * 1.7; x.p[1] = lerp(wy - 9, wy + 1.35, smooth(0, 1, x.a));
    if (x.st < 2 && lift > 0.05) { b.steady = 2; const want = wy + 0.25 + lift; if (b.p[1] < want) { b.v[1] += clamp((want - b.p[1]) * 26 - b.v[1] * 7, -20, 30) * dt; b.v[0] *= Math.exp(-1.6 * dt); b.v[2] *= Math.exp(-1.6 * dt); } }
  }

  // ---------- sjøormen ----------
  orm(x: Beast, dt: number) {
    const w = this.w, b = w.boat; const R = b.def.length / 2 + (x.st === 0 ? Math.max(6, 30 - x.t * 6) : 6);
    if (x.st < 2) {
      x.b += dt * (7.2 / R); const p: Vec3 = [b.p[0] + Math.cos(x.b) * R, 0, b.p[2] + Math.sin(x.b) * R]; p[1] = this.y(p[0], p[2]) + 0.7 + Math.sin(w.t * 1.7) * 0.7; x.yaw = Math.atan2(-(p[0] - x.p[0]), -(p[2] - x.p[2])); x.p = p;
      if (x.st === 0 && x.t > 5) { x.st = 1; x.t = 0; } x.a = x.st === 1 ? smooth(8, 26, x.t) : 0;
      if (x.st === 1) for (const o of w.alive) if (o.line?.s === 'kamp' && o.line.d < 14 && o.line.d > 4 && w.rng.chance(dt * 0.12)) { w.toast(`Ormen spiste fisken til ${o.info.name}. Den teller ikke`, 'ille'); w.emit({ k: 'splash', p: o.line.p, big: 3 }); w.loseLine(o); }
      if (x.st === 1 && x.t > 28) { x.st = 3; x.t = 0; this.say(x, 'angrep'); w.toast('Ingen middag. DA TAR DEN BÅTEN', 'ille'); }
    } else if (x.st === 3) { // rett i skutesida
      const to = sub(b.p, x.p), l = Math.hypot(to[0], to[2]) || 1; x.a = 1; x.p = [x.p[0] + (to[0] / l) * 9 * dt, this.y(x.p[0], x.p[2]) + 0.8, x.p[2] + (to[2] / l) * 9 * dt]; x.yaw = Math.atan2(-to[0], -to[2]);
      if (l < b.def.beam * 0.5 + 0.7) { const loc = b.toLocal(x.p), s = Math.sign(loc[0]) || 1; b.waterKg += b.def.capacity * 0.28; b.hull = Math.max(0.15, b.hull - 0.18); { const f = w.stealFish(); if (f) w.toast(`Den tok ${f} selv`, 'ille'); } b.w[2] += s * 0.7; w.emit({ k: 'leak' }); w.emit({ k: 'splash', p: x.p, big: 5 }); this.say(x, 'treff'); for (const p of w.alive) if (p.mode === 'dekk') w.push(p, [-s * 2.4, 2, 0], 0.7, -1); x.st = 2; x.t = 0; }
    } else { x.p = add(x.p, [-Math.sin(x.yaw) * 7 * dt, -1.1 * dt, -Math.cos(x.yaw) * 7 * dt]); if (x.t > 6) this.drop(x); }
  }
  /** Noe gikk på sjøen. Noen der nede er sultne. */
  offer(p: Vec3, value: number, name: string): boolean {
    const w = this.w, x = this.list.find((y) => y.k === 'orm' && (y.st === 1 || y.st === 0 || y.st === 3)); if (x && --x.hp > 0) { x.st = 1; x.t = Math.min(x.t, 6); this.say(x, 'mett'); w.emit({ k: 'splash', p, big: 3 }); w.toast(x.hp > 1 ? `Ormen svelget ${name}. Den er like sulten` : 'Ormen vil ha dessert også. En fisk til!', 'ille'); return true; }
    if (x) { this.ormN++; x.st = 2; x.t = 0; const kr = Math.round(value * 0.5 + 10); this.say(x, 'mett'); w.emit({ k: 'splash', p, big: 3 }); w.money(kr, 'Takk for maten'); w.toast(`Ormen likte ${name}. Den la igjen tips`, 'bra'); return true; }
    const l = this.list.find((y) => y.k === 'lokk' && y.st === 1); if (l && distXZ(p, l.p) < 16) { l.st = 2; l.t = 0; w.toast('Den tok fisken i stedet for dere. Kjør!', 'bra'); this.say(l, 'mett'); w.money(80, 'Avledning'); return true; }
    return false;
  }
  /** Tuting. megafon 0..2 */
  honk(mega: number) {
    const w = this.w; if (w.t - this.hush < 0.4) return; this.hush = w.t; const h = this.list.find((x) => x.k === 'hval' && x.st === 1);
    if (h && ++this.honks >= 3) { h.st = 2; h.t = 0; this.say(h, 'synger'); w.shoal(32); w.toast('Hvalen sang tilbake. Den tilkalte en hel stim', 'bra'); }
    if (mega) for (const x of this.list) if (x.k === 'arm' && x.st === 1) { x.n++; x.hp -= mega * 0.5; if (x.hp <= 0) x.st = 2; }
  }

  // ---------- telefonen ----------
  tlf(x: Beast) { x.p[1] = this.y(x.p[0], x.p[2]); x.b = x.st === 0 ? 1 : 0; const d = distXZ(x.p, this.w.boat.p); if (d > 150 || (x.st === 0 && x.t > 90) || (x.st === 1 && x.t > 40)) this.drop(x); }
  answer(at: Vec3): boolean {
    const w = this.w, x = this.list.find((y) => y.k === 'tlf' && y.st === 0); if (!x || dist(x.p, at) > 5.2) return false; x.st = 1; x.t = 0; this.say(x, 'svar');
    const c = w.rng.pick(CALLS.filter((k) => k !== 'draug' || w.phase === 'natt')), m = 1 + w.region;
    if (c === 'mamma') { w.money(75 * m, 'Mamma vippset'); w.toast('Mamma: Har du ull på deg? Hun vippset litt', 'bra'); }
    else if (c === 'draug') { w.callDraug(); w.toast('«Jeg er allerede om bord.»', 'ille'); }
    else if (c === 'lodd') { w.toast('Du har vunnet! Premien kommer med sjøveien', 'bra'); w.dropCrate(); }
    else if (c === 'feil') { w.toast('«Er dette Peppes?» Du sa ja. De betalte', 'rar'); w.money(110 * m, 'Én stor med skinke'); }
    else if (c === 'deg') { w.toast('Det var deg selv om ti minutter. «Se bak deg.»', 'rar'); w.shoal(26); }
    else { w.toast('Kundeservice: Du er nummer 4 812 i køen. Båten lekker litt mens du venter', 'ille'); w.boat.waterKg += w.boat.def.capacity * 0.12; w.emit({ k: 'leak' }); }
    return true;
  }
}
void FISH; void insideHull; void qrot;

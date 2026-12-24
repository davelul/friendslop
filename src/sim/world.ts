import { type Rogue, type Sea } from './waves';
import { Boat, type Load, type Pull } from './boat';
import { halfWidth, insideHull, holdMax } from './boats';
import {
  BIG_FISH_KG, HATS, FISH, FISH_IDS, MISSIONS, REGIONS, SHOP, UPGRADES, UPGRADE_IDS, fishTitle, MUTATIONS,
  type FishDef, type LootId, type MissionId, type Mutation, type RouteId, type ShopId, type UpgradeId,
} from './content';
import { Rng, add, clamp, dist, distXZ, lerp, norm, qheading, qrot, scale, smooth, sub, wrapAngle, type Vec3 } from './math';
import { boardingPoint, floorAt, pushOutBoxes } from './player';
import type {
  Award, Cmd, DraugSnap, GameEvent, GameState, HarborState, ItemSnap, LineState, MissionView, Order, PInfo, PMode, PStats,
  Phase, Pid, PlayerInput, Profile, SaleLine, Snapshot, Spot, Tool,
} from './types';
import { makeWaves, waterHeight, waterNormal, type Wave } from './waves';

export const DT = 1 / 60;
const STIFF = 2, warnT = (l: { fish: FishDef | null }) => 0.5 - 0.24 * (l.fish?.fight ?? 0); // store slåsskjemper varsler kortere
const DAY = 240, EVE = 55, NIGHT = 210, PLAYER_KG = 70, MAX_ITEMS = 36;
const zeroStats = (): PStats => ({ fish: 0, kr: 0, overboard: 0, pushed: 0, slaps: 0, lost: 0, bails: 0, snapped: 0, deaths: 0, stolen: 0, honks: 0, hurt: 0 });

interface Line {
  s: LineState; power: number; dir: number; p: Vec3; v: Vec3; wait: number; win: number;
  fish: FishDef | null; loot: LootId | null; mut: Mutation | null; kg: number; stam: number; surge: number; next: number; ten: number; slack: number; d: number; ang: number; land: number; spot: Spot | null; age: number; jig: number; sAge: number;
}
const TUB = -2;
interface Item extends Omit<ItemSnap, 'by'> { by: Pid | -1; v: Vec3; r: number; flop: number; age: number; catcher: string; hot: number; hitT: number; night: boolean; bite: number; thrower: Pid | -1; slip: number }
interface P {
  info: PInfo; key: string; mode: PMode; p: Vec3; yaw: number; pitch: number; speed: number; tool: Tool; use: boolean; carry: number; helm: boolean;
  swing: number; swingT: number; down: number; hp: number; air: number; hurtT: number; warp: number; ack: number; orders: Order[]; n: number;
  thr: number; rud: number; line: Line | null; deadT: number; lastPush: Pid | -1; pushT: number; mission: MissionId | null; mN: number; mDone: boolean; honkT: number; cast: boolean; inT: number;
}
interface Draug { st: 'svommer' | 'ombord' | 'jakt' | 'grep' | 'flykt'; p: Vec3; frame: 'b' | 'w'; yaw: number; copy: Pid; reveal: number; hp: number; t: number; goal: Vec3; victim: Pid; hitT: number; free: number }

export class World {
  t = 0; n = 0; seed: number; rng: Rng; waves: Wave[]; boat: Boat; sea = 0.25; storm = 0; day = 0.1;
  players = new Map<Pid, P>(); items: Item[] = []; hold: Item[] = []; draug: Draug | null = null; events: GameEvent[] = []; dirty = true;
  phase: Phase = 'lobby'; phaseEnd = 0; private phaseLen = 1; region = 0; leg = 0; overtime = 0; cash = 0; earned = 0; caught = 0; lives = 0;
  route: RouteId = 'fiskefelt'; up: Partial<Record<UpgradeId, number>> = {}; spots: Spot[] = []; harbor: HarborState | null = null; awards: Award[] = [];
  best: { title: string; kr: number } | null = null; mystery: 'gull' | 'draug' | 'miner' | null = null; allDeadT = 0; bait = 0; extraLives = 0;
  private id = 1; private v = 1; private sunk = 0; private rightN = 0; private evT = 40; private lastEv = ''; private rogue: Rogue | null = null; private thief: { p: Vec3; yaw: number; st: 'kommer' | 'sitter' | 'flyr'; t: number; item: number; fish?: FishDef['id']; loot?: Item } | null = null; private crate: Vec3 | null = null; private crateT = 25; private crates = 0; private stim = 0; private leakT = 0; private unionN = 0; private taxed = 0; private nightStep = 0; private stallT = 60; private gullRight = 0; private draugT = 1e9; private thunderT = 20; private winchT = 0; private voteT = 0; private spotId = 1; departed = false;
  constructor(seed: number, public solo = false) {
    this.seed = seed; this.rng = new Rng(seed); this.waves = makeWaves(seed); this.boat = new Boat('jolle');
  }

  // ---------- spillere ----------
  join(pid: Pid, pr0: Profile, key: string) {
    let nm = clean(pr0.name); for (let i = 2; [...this.players.values()].some((p) => p.key !== key && p.info.name === nm); i++) nm = `${clean(pr0.name).slice(0, 12)} ${i}`;
    const pr: Profile = { name: nm, hat: pr0.hat in HATS ? pr0.hat : 'ingen' };
    const sq = this.players.get(pid); if (sq && sq.key !== key) { let id = 100; while (this.players.has(id)) id++; this.players.delete(pid); sq.info.id = id; this.players.set(id, sq); } // plassen er opptatt av en som falt av
    const old = [...this.players.values()].find((p) => p.key === key && !p.info.online);
    if (old) { this.players.delete(old.info.id); for (let c = 0; c < 4 && this.online.some((o) => o.info.color === old.info.color); c++) old.info.color = c; old.info.id = pid; old.info.online = true; old.info.name = clean(pr.name); old.info.hat = pr.hat; this.players.set(pid, old); old.n = 0; old.ack = -1; if (old.mode === 'maake') this.order(old, { mode: 'maake', p: old.p, push: [0, 0, 0], down: 0 }); else this.enter(old); if (this.running && old.mission) this.missionOut.push({ pid, m: { id: old.mission, n: old.mN, done: old.mDone } }); this.dirty = true; return; }
    const used = new Set(this.online.map((p) => p.info.color)); let color = 0; while (used.has(color)) color++;
    const p: P = {
      info: { id: pid, name: clean(pr.name), hat: pr.hat, color: color % 4, ready: pid === 0, online: true, stats: zeroStats() }, key,
      mode: 'dekk', p: [0, 0, 0], yaw: 0, pitch: 0, speed: 0, tool: 'stang', use: false, carry: 0, helm: false, swing: 0, swingT: 0, down: 0, hp: 100, air: 1, hurtT: 0,
      warp: 0, ack: 0, orders: [], n: 0, thr: 0, rud: 0, line: null, deadT: 0, lastPush: -1, pushT: 0, mission: null, mN: 0, mDone: false, honkT: 0, cast: false, inT: 0,
    };
    this.players.set(pid, p); this.enter(p); if (this.running) this.giveMission(p);
    if (this.phase !== 'lobby') this.toast(`${p.info.name} kom svømmende`, 'rar'); this.dirty = true;
  }
  /** Kommer noen til mens båten ligger opp ned, havner de i sjøen ved siden av. */
  private enter(p: P) { this.place(p); if (this.running && (this.boat.capsized || this.sunk)) { const w = this.boat.p; this.order(p, { mode: 'uti', p: [w[0] - 2.2, w[1] + 0.2, w[2]], yaw: 0, push: [0, 0, 0], down: 0 }); } }
  leave(pid: Pid) {
    const p = this.players.get(pid); if (!p) return;
    this.release(p); p.info.online = false; p.line = null; this.dirty = true; if (this.harbor) delete this.harbor.votes[pid];
    if (this.phase === 'lobby') this.players.delete(pid); else { this.toast(`${p.info.name} forsvant i tåka`, 'ille'); if (this.harbor && !this.online.some((o) => this.harbor!.votes[o.info.id] !== undefined)) this.voteT = 0; if (this.online.length) this.checkVotes(); }
  }
  get online() { return [...this.players.values()].filter((p) => p.info.online); }
  get alive() { return this.online.filter((p) => p.mode !== 'maake'); }
  get running() { return this.phase === 'dag' || this.phase === 'kveld' || this.phase === 'natt'; }
  get crewN() { return Math.max(1, this.online.length); }
  lvl(u: UpgradeId) { return this.up[u] ?? 0; }
  private place(p: P) { const s = this.boat.def.spawns[p.info.color % 4]!; p.hp = 100; p.air = 1; p.down = 0; p.deadT = 0; this.order(p, { mode: 'dekk', p: [...s], yaw: 0, push: [0, 0, 0], down: 0 }); }
  private order(p: P, o: Omit<Order, 'warp'>) {
    p.warp++; p.orders.push({ warp: p.warp, ...o });
    if (o.mode) p.mode = o.mode; if (o.p) p.p = [...o.p]; if (o.yaw !== undefined) p.yaw = o.yaw; if (o.down !== undefined) p.down = o.down;
  }
  private release(p: P) { p.helm = false; const it = this.items.find((i) => i.id === p.carry); if (it) this.dropItem(p, it, [0, 0, 0]); p.carry = 0; }

  input(pid: Pid, i: PlayerInput) {
    const p = this.players.get(pid); if (!p || !i || !(i.n > p.n)) return; p.n = i.n; p.inT = this.t;
    const nums = [i.yaw, i.pitch, i.speed, i.thr, i.rud, ...(i.p ?? [])]; if (i.p?.length !== 3 || !nums.every(Number.isFinite)) return;
    p.yaw = i.yaw; p.pitch = clamp(i.pitch, -1.6, 1.6); p.speed = clamp(i.speed, 0, 20); if (p.use && !i.use && !this.prevUse.get(pid)) this.tapped.add(pid); p.use = !!i.use; p.thr = clamp(i.thr, -1, 1); p.rud = clamp(i.rud, -1, 1);
    if (!p.carry && !p.helm && (i.tool === 'stang' || i.tool === 'oese' || i.tool === 'klubbe')) p.tool = i.tool;
    if (i.warp < p.warp) return; // ordren er ikke utført ennå, så posisjonen er gammel
    p.ack = i.warp; if (i.mode === 'dekk') { const d = this.boat.def; i.p = [clamp(i.p[0], -d.beam / 2 - 0.4, d.beam / 2 + 0.4), clamp(i.p[1], -1, 6), clamp(i.p[2], -d.length / 2 - 0.4, d.length / 2 + 0.4)]; }
    if (p.mode === 'dekk' && i.mode === 'uti') { p.mode = 'uti'; p.p = [...i.p]; this.wentOver(p); }
    else if (p.mode === i.mode) p.p = [...i.p];
  }
  private wentOver(p: P) {
    p.info.stats.overboard++; p.air = 1; this.release(p); this.emit({ k: 'overboard', pid: p.info.id, p: this.wpos(p) });
    const by = this.t - p.pushT < 3 ? this.players.get(p.lastPush) : null;
    if (by && by !== p) { by.info.stats.pushed++; this.progress(by, 'dytt'); this.toast(`${by.info.name} sendte ${p.info.name} på bading`, 'rar'); }
    else if (p.down <= 0 && !this.boat.capsized) this.progress(p, 'tisse');
    if (by || p.down > 0) this.union(p); this.dirty = true;
  }
  private union(p: P) { const n = this.lvl('fagforening'); if (n && this.running && this.t - p.hurtT > 1.5) { p.hurtT = this.t; if (++this.unionN <= 6) this.money(40 * n, 'Skademelding godkjent'); else if (this.unionN === 7) this.toast('Fagforeninga har sluttet å ta telefonen i dag', 'ille'); } }
  wpos(p: P): Vec3 { return p.mode === 'dekk' ? this.boat.toWorld(p.p) : p.p; }
  private wyaw(p: P) { return p.yaw + (p.mode === 'dekk' ? this.boat.heading : 0); }
  private eye(p: P): Vec3 { return p.mode === 'dekk' ? this.boat.toWorld(add(p.p, [0, 1.35, 0])) : add(p.p, [0, 1.35, 0]); }

  // ---------- kommandoer ----------
  cmd(pid: Pid, c: Cmd) {
    const p = this.players.get(pid); if (!p || !p.info.online || !c) return;
    if (c.k === 'ready') {
      if (this.phase === 'seier' && pid === 0 && c.v) { this.overtime++; this.phase = 'havn'; this.nextStageAfterQuota(); }
      else p.info.ready = c.v; this.dirty = true; return;
    }
    if (c.k === 'start') { if (pid === 0 && this.phase === 'lobby') this.startRun(); return; }
    if (c.k === 'again') { if (pid === 0 && (this.phase === 'tap' || this.phase === 'seier')) this.startRun(); return; }
    if (c.k === 'vote') { const h = this.harbor, ch = h?.stage === 'oppgradering' ? h.offers.length : h?.stage === 'rute' ? h.routes.length : -1; if (h && this.phase === 'havn' && Number.isInteger(c.i) && (!c.s || c.s === this.leg + h.stage) && (ch < 0 ? c.i === -1 : c.i >= (ch ? 0 : -1) && c.i < Math.max(1, ch))) { h.votes[pid] = c.i; if (!this.voteT) this.voteT = this.t; this.dirty = true; this.checkVotes(); } return; }
    if (c.k === 'buy') { if (!c.s || c.s === this.leg + (this.harbor?.stage ?? '')) this.buy(c.id); return; }
    if (!this.running) return;
    if (p.mode === 'maake') { this.gullCmd(p, c); return; }
    if (c.k === 'honk') { if (this.t - p.honkT > 0.35) { p.honkT = this.t; p.info.stats.honks++; this.progress(p, 'tut'); this.emit({ k: 'honk', pid, p: this.wpos(p) }); if (this.thief && dist(this.thief.p, this.wpos(p)) < 16) { const h = this.thief, l = h.loot; if (h.st !== 'flyr') this.shoo(); else if (l && h.t < 1.8) { h.loot = h.fish = undefined; l.frame = 'b'; l.by = -1; l.p = [0, this.boat.def.deckY + 2.4, 0.3]; l.v = [0, 0, 0]; l.age = 0; this.items.push(l); this.toast('Den mistet fisken. Rett i dekk', 'bra'); this.emit({ k: 'squawk', pid: -1, p: h.p }); } } this.draugT -= 1.5; } return; }
    if (this.draug?.st === 'grep' && this.draug.victim === pid && c.k === 'swing') { if (this.t - p.swingT > 0.09) { p.swingT = this.t; this.draug.free += 0.15; if (this.draug.free >= 1) { this.toast(`${p.info.name} vred seg løs`, 'bra'); this.hitDraug(1, [Math.sin(p.yaw) * -1, 0, Math.cos(p.yaw) * -1], p); } } return; }
    if (p.down > 0) return;
    if (c.k === 'kasse') { this.openCrate(p); return; }
    if (p.mode === 'uti') {
      if (c.k === 'climb') this.climb(p); else if (c.k === 'right') this.rightBoat(p); return;
    }
    switch (c.k) {
      case 'swing': this.swing(p); break;
      case 'drop': { if (p.line && p.line.s === 'venter') { p.line = null; p.cast = false; break; } const it = this.carried(p); if (it) this.dropItem(p, it, [0, 0.5, 0]); break; }
      case 'throw': this.throwItem(p); break;
      case 'pick': this.pick(p, c.item); break;
      case 'motor': this.motor(p); break;
      case 'helm': {
        const st = this.boat.def.stations[0]!;
        if (c.on && dist(p.p, [st.pos[0], p.p[1], st.pos[2]]) < st.radius + 0.4 && ![...this.players.values()].some((o) => o.helm)) { this.release(p); p.helm = true; p.line = null; }
        else p.helm = false; break;
      }
      case 'store': {
        const it = this.carried(p), st = this.boat.def.stations.find((s) => s.id === 'kasse');
        if (it && st && it.kind !== 'mine') {
          if (it.kg > this.boat.def.holdKg) { this.toast('Den er større enn stampen', 'rar'); break; } if (this.hold.length >= holdMax(this.boat.def, this.crew)) { this.toast('Stampen er stappfull', 'rar'); break; }
        }
        if (it && st && it.kind !== 'mine' && dist(p.p, [st.pos[0], p.p[1], st.pos[2]]) < st.radius + 0.4) { this.items = this.items.filter((i) => i !== it); this.hold.push(it); p.carry = 0; this.emit({ k: 'hit', p: this.wpos(p), by: pid, what: 'luft' }); }
        break;
      }
      case 'winch': this.winch(p); break;
      case 'pull': { const o = this.players.get(c.pid); if (o && o.mode === 'uti' && dist(this.wpos(p), o.p) < 3.6) this.aboard(o); break; }
      case 'klepp': if (p.line?.s === 'kamp' && p.line.land > 0) this.gaff(p.line, 0.055); else { const l = this.nearLanding(p); if (l) this.gaff(l, 0.1); } break;
      case 'dock': if (this.canDock) this.enterHarbor('kai'); break;
    }
  }
  private gullCmd(p: P, c: Cmd) {
    if (c.k === 'honk' || c.k === 'swing') { if (this.t - p.honkT > 0.4) { p.honkT = this.t; this.emit({ k: 'squawk', pid: p.info.id, p: p.p }); } if (c.k === 'swing' && p.carry) c = { k: 'drop' }; }
    if (c.k === 'drop' || c.k === 'throw') { const it = this.carried(p); if (it) { it.by = -1; it.frame = 'w'; it.p = [...p.p]; it.v = [0, 0, 0]; p.carry = 0; } }
    if (c.k === 'pick' && !p.carry) {
      const it = this.items.find((i) => i.id === (c as { item: number }).item);
      if (it && it.by < 0 && it.kg < 14 && dist(this.ipos(it), p.p) < 2.6) { it.by = p.info.id; p.carry = it.id; p.info.stats.stolen++; this.toast(`En måke som ligner på ${p.info.name} stjal ${it.fish ? FISH[it.fish].name.toLowerCase() : 'noe'}`, 'ille'); }
    }
  }
  private carried(p: P) { return p.carry ? this.items.find((i) => i.id === p.carry) : undefined; }
  private ipos(i: Item): Vec3 {
    if (i.by >= 0) { const p = this.players.get(i.by); if (p) return add(this.wpos(p), [0, 0.7, 0]); }
    return i.frame === 'b' ? this.boat.toWorld(i.p) : i.p;
  }
  private pick(p: P, id: number) {
    const it = this.items.find((i) => i.id === id); if (!it || p.carry || it.by >= 0 || p.helm) return;
    if (dist(this.ipos(it), this.wpos(p)) > 2.9) return;
    if (it.frame === 'w') { it.frame = 'b'; }
    it.by = p.info.id; p.carry = it.id; p.line = null; it.slip = this.rng.range(1.2, 3.2); it.v = [0, 0, 0];
  }
  private dropItem(p: P, it: Item, extra: Vec3) {
    it.by = -1; p.carry = 0; it.hitT = 0; it.thrower = p.info.id;
    const f: Vec3 = [-Math.sin(p.yaw) * 0.45, 0.7, -Math.cos(p.yaw) * 0.45];
    if (p.mode === 'dekk') { it.frame = 'b'; it.p = add(p.p, f); it.v = [...extra]; } else { it.frame = 'w'; it.p = add(p.p, f); it.v = [...extra]; }
  }
  private throwItem(p: P) {
    const it = this.carried(p); if (!it) return;
    const can = it.kind === 'fisk' ? this.lvl('torskboks') : 0, sp = (8.5 / (1 + it.kg / 45)) * (1 + 1.5 * can), cp = Math.cos(p.pitch);
    const d: Vec3 = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch) + 0.16, -Math.cos(p.yaw) * cp];
    this.dropItem(p, it, scale(d, sp)); it.p = add(p.p, add(scale(d, 0.55), [0, 1.05, 0])); it.hot = 1 + can; it.thrower = p.info.id; p.swing++;
    if (can) { this.emit({ k: 'boom', p: this.boat.toWorld(it.p) }); this.push(p, scale([d[0], -0.5, d[2]], -2.6 * can), 0.2, p.info.id); }
  }
  private climb(p: P) {
    if (this.boat.capsized || this.sunk) return;
    const l = this.boat.toLocal(p.p); if (!insideHull(this.boat.def, l[0], l[2], -1.6) || (this.lvl('blyhyre') && p.air < 0.75)) return;
    this.aboard(p);
  }
  private aboard(p: P) {
    if (this.boat.capsized) return; const bp = boardingPoint(this.boat.def, this.boat.toLocal(p.p));
    p.air = 1; this.order(p, { mode: 'dekk', p: bp, yaw: wrapAngle(p.yaw - this.boat.heading), push: [0, 0, 0], down: 0.35 }); this.emit({ k: 'climb', pid: p.info.id, p: this.boat.toWorld(bp) }); this.dirty = true;
  }
  private rightBoat(p: P) {
    if (!this.boat.capsized || this.boat.righting > 0 || dist(p.p, this.boat.p) > this.boat.def.length * 0.5 + 2.2) return;
    this.rightN += 1 / (this.boat.kind === 'jolle' ? 9 : 16); if (this.rightN >= 1) { this.boat.right(); this.rightN = 0; this.emit({ k: 'righted' }); }
  }
  private motor(p: P) {
    const st = this.boat.def.stations[0]!, b = this.boat; if (dist(p.p, [st.pos[0], p.p[1], st.pos[2]]) > st.radius + 0.4) return;
    if (b.engine) { b.engine = false; b.throttle = 0; return; }
    p.swing++;
    const ok = b.fill < 0.6 && this.rng.chance((b.kind === 'jolle' ? 0.34 : 0.55) + 0.25 * this.lvl('naboensmotor'));
    if (ok) { b.engine = true; this.stallT = this.rng.range(60, 140); } this.emit({ k: 'engine', ok, p: b.toWorld(st.pos) });
  }
  private winch(p: P) {
    const spot = this.departed ? this.spotAt(this.boat.p) : null;
    const st = this.boat.def.stations.find((s) => s.id === 'winsj'); if (!st || dist(p.p, [st.pos[0], p.p[1], st.pos[2]]) > st.radius + 0.5) return;
    if (this.winchT > this.t) { this.toast(`Garnet står ute. Klart om ${Math.ceil(this.winchT - this.t)} s`, 'rar'); return; }
    if (!this.boat.engine) { this.toast('Vinsjen trenger motor', 'ille'); return; }
    if (this.winchT === 0 && !spot) { this.toast('Garnet må settes på et felt. Finn måker', 'rar'); return; }
    if (this.winchT === 0) { this.winchT = this.t + 30; this.toast('Garnet er satt. Kom tilbake om 30 sekunder', 'bra'); return; }
    this.winchT = 0; if (!spot) { this.toast('Garnet kom opp tomt. Du dro fra feltet', 'ille'); return; } const n = this.rng.int(1, 3); spot.rich = Math.max(0, spot.rich - 0.08 * n); this.dirty = true;
    for (let i = 0; i < n; i++) { const c = this.roll(spot, 0.15); const it = this.spawnCatch(c, p, [this.boat.def.beam / 2 + 0.2, 1.7, 0.6 + i * 0.5]); it.v = [-2.4, 1.5, this.rng.range(-0.6, 0.6)]; }
  }
  private push(p: P, v: Vec3, down: number, by: Pid | -1) {
    if (this.lvl('blyhyre') && by !== p.info.id) { v = scale(v, 0.25); down *= 0.4; }
    if (by !== p.info.id) { p.lastPush = by; p.pushT = this.t; }
    p.helm = p.helm && down < 0.3; if (down > 0.5 && p.carry) { const it = this.carried(p); if (it) this.dropItem(p, it, scale(v, 0.6)); } if (down > 0.5) p.line = null;
    this.order(p, { push: v, down: Math.max(p.down, down) });
  }
  hurt(p: P, n: number, v: Vec3 | null, down: number, by: Pid | -1) {
    if (p.mode === 'maake') return; p.hp -= n; p.info.stats.hurt += n; this.emit({ k: 'hurt', pid: p.info.id, n }); this.union(p); if (v) this.push(p, v, down, by);
    if (p.hp <= 0) this.die(p);
  }
  private die(p: P) {
    if (p.mode === 'maake') return; const w = this.wpos(p); this.release(p); p.line = null; p.info.stats.deaths++; p.deadT = this.t;
    this.order(p, { mode: 'maake', p: add(w, [0, 2.5, 0]), push: [0, 3, 0], down: 0 }); this.emit({ k: 'death', pid: p.info.id, p: w }); this.dirty = true;
  }
  private revive(p: P) { this.place(p); this.emit({ k: 'revive', pid: p.info.id, p: this.wpos(p) }); this.dirty = true; }

  private swing(p: P) {
    if (this.t - p.swingT < 0.38) return; p.swingT = this.t; p.swing++;
    const b = this.boat, f: Vec3 = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], front = (q: Vec3, r: number) => { const d = sub(q, p.p), l = Math.hypot(d[0], d[2]); return l < r && (l < 0.55 || (d[0] * f[0] + d[2] * f[2]) / l > 0.45) && Math.abs(d[1]) < 1.6; };
    if (p.tool === 'oese') {
      const friend = this.alive.find((o) => o !== p && o.mode === 'dekk' && front(o.p, 1.3));
      if (b.waterKg > 1) { b.waterKg = Math.max(0, b.waterKg - (b.kind === 'jolle' ? 24 : 120)); p.info.stats.bails++; this.progress(p, 'bad'); this.emit({ k: 'bail', pid: p.info.id, p: this.wpos(p) }); if (friend) this.push(friend, scale(f, 1.2), 0.15, p.info.id); }
      else if (friend) { this.push(friend, add(scale(f, 1.6), [0, 0.6, 0]), 0.2, p.info.id); this.emit({ k: 'hit', p: this.wpos(friend), by: p.info.id, what: 'spiller' }); }
      return;
    }
    if (this.thief?.st === 'sitter' && dist(this.thief.p, this.wpos(p)) < 2.4) { this.emit({ k: 'hit', p: this.thief.p, by: p.info.id, what: 'fisk' }); this.shoo(); this.money(25, 'Fjærpant'); return; }
    const land = this.nearLanding(p); if (land) { this.gaff(land, 0.36); this.emit({ k: 'hit', p: land.p, by: p.info.id, what: 'fisk' }); return; }
    if (this.draug && this.draug.frame === 'b' && front(this.draug.p, 1.7)) { this.hitDraug(1, f, p); return; }
    const o = this.alive.find((o) => o !== p && o.mode === 'dekk' && front(o.p, 1.45));
    if (o) { p.info.stats.slaps++; this.progress(p, 'slapp'); this.emit({ k: 'hit', p: add(this.wpos(o), [0, 1, 0]), by: p.info.id, what: 'spiller' }); this.push(o, add(scale(f, 3.4), [0, 2.7, 0]), 0.9, p.info.id); this.union(o); return; }
    const it = this.items.filter((i) => i.by < 0 && i.frame === 'b' && i.age > 0.75 && front(i.p, 1.65)).sort((a, b) => +b.alive - +a.alive || dist(a.p, p.p) - dist(b.p, p.p))[0];
    if (it) { this.emit({ k: 'hit', p: this.ipos(it), by: p.info.id, what: 'fisk' }); this.clubItem(it, p); return; }
    this.emit({ k: 'hit', p: this.wpos(p), by: p.info.id, what: 'luft' });
  }
  private clubItem(it: Item, p: P) {
    if (it.kind === 'mine') { it.fuse = 0.05; return; }
    if (it.mut === 'eksplosiv' && it.alive) { this.explode(this.ipos(it), 0.55, p.info.id); it.mut = null; it.value = Math.round(it.value * 0.6); it.alive = false; it.stun = true; return; }
    const st = this.boat.def.stations.find((x) => x.id === 'kasse'), fresh = it.alive; this.stun(it); it.v = [this.rng.range(-0.5, 0.5), 1, this.rng.range(-0.5, 0.5)];
    if (fresh && it.kind === 'fisk' && it.frame === 'b' && it.kg < 6 && st && !this.lvl('kjedelyn') && distXZ(it.p, st.pos) < 2.6 && this.hold.length < holdMax(this.boat.def, this.crew)) { this.items = this.items.filter((i) => i !== it); this.hold.push(it); this.toast('Klask! Rett i stampen', 'bra'); return; } // småfisk trenger ikke bæres
    const n = this.lvl('kjedelyn'); if (!n) return;
    const from = this.ipos(it), hit: Vec3[] = [];
    for (const o of this.items) if (o !== it && o.by < 0 && o.frame === 'b' && o.alive && dist(o.p, it.p) < 1.6 + n) { this.stun(o); hit.push(this.ipos(o)); }
    for (const o of this.alive) if (o !== p && o.mode === 'dekk' && dist(o.p, it.p) < 0.8 + n * 0.3) { hit.push(this.wpos(o)); this.push(o, [0, 2.2, 0], 0.7, p.info.id); }
    this.emit({ k: 'zap', from, to: hit });
  }
  private stun(it: Item) { if (it.kind !== 'fisk' || !it.alive) return; it.alive = false; it.stun = true; it.value = Math.round(it.value * (1 + 0.2 * this.lvl('kjedelyn'))); }
  explode(w: Vec3, power: number, by: Pid | -1) {
    this.emit({ k: 'boom', p: w });
    for (const p of this.alive) {
      const q = this.wpos(p), d = dist(q, w); if (d > 4.5) continue; const k = 1 - d / 4.5; let dir = p.mode === 'dekk' ? sub(p.p, this.boat.toLocal(w)) : sub(q, w); dir = norm([dir[0] + 0.01, 0, dir[2]]);
      this.hurt(p, 55 * power * k, add(scale(dir, 6 * k * (0.5 + power)), [0, 3.5 * k + 1, 0]), 1.3, by);
    }
    const bd = dist(w, this.boat.p); if (bd < 5) { this.boat.hull = Math.max(0.1, this.boat.hull - 0.4 * power * (this.boat.kind === 'jolle' ? 1 : 0.6)); this.emit({ k: 'leak' }); const l = this.boat.toLocal(w); this.boat.w[2] += clamp(l[0], -1, 1) * -1.2 * power; this.boat.v[1] += 1.4 * power; }
    for (const i of this.items) if (i.by < 0 && dist(this.ipos(i), w) < 4) { this.stun(i); i.v = add(i.v, [this.rng.range(-3, 3), this.rng.range(2, 4.5), this.rng.range(-3, 3)]); }
  }

  // ---------- fiske ----------
  spotAt(w: Vec3): Spot | null { let best: Spot | null = null, bd = 1e9; for (const s of this.spots) { const d = distXZ(w, s.p); if (d < s.r && d < bd) { bd = d; best = s; } } return best; }
  private roll(spot: Spot | null, lootBonus = 0): { fish: FishDef | null; loot: LootId | null; mut: Mutation | null; kg: number } {
    const r = this.rng, night = this.phase === 'natt', mag = this.lvl('magnetkrok');
    const wreck = spot?.kind === 'vrak' || this.route === 'vrak';
    if (r.chance(0.02 + 0.16 * mag + (spot?.kind === 'vrak' ? 0.45 : wreck ? 0.15 : 0) + lootBonus)) return { fish: null, loot: r.chance(this.mystery === 'miner' ? 0.5 : mag ? 0.24 : 0.12) ? 'mine' : 'vrakgods', mut: null, kg: r.range(6, 22) };
    const reg = Math.min(2, this.region), luck = 1 + 0.75 * this.lvl('flaks') + (spot ? 0.5 * spot.rich : -0.25) + (night ? 0.35 : 0);
    const w = [100, 40, 13, 3.2], pool = FISH_IDS.map((i) => FISH[i]).filter((f) => f.regions.includes(reg));
    const fish = r.weighted(pool, (f) => w[f.rarity]! * Math.pow(Math.max(0.6, luck), f.rarity) * (night ? f.night : 1));
    const mp = Math.min(0.6, (this.mystery === 'gull' ? 0.35 : 0.07) * Math.pow(2.4, this.lvl('gullagn')));
    let mut: Mutation | null = null;
    if (r.chance(mp)) mut = this.mystery === 'gull' ? 'gyllen' : r.weighted<Mutation>(['gyllen', 'gigantisk', 'eksplosiv', 'spokelse'], (m) => (m === 'spokelse' ? (night ? 6 : 1) : m === 'gyllen' ? 3 : 4));
    let kg = lerp(fish.kg[0], fish.kg[1], Math.pow(r.next(), 1.7)); if (mut) kg *= MUTATIONS[mut].kg;
    return { fish, loot: null, mut, kg: Math.round(kg * 10) / 10 };
  }
  get nightMul() { return 2 + 0.5 * this.nightStep + 0.6 * this.lvl('maneskinn'); }
  private priceOf(f: FishDef, kg: number, m: Mutation | null) {
    const night = this.phase === 'natt' ? this.nightMul : 1, route = this.route === 'storm' ? 1.5 : 1;
    return Math.max(5, Math.round((8 + Math.pow(kg, 0.92) * f.price) * (m ? MUTATIONS[m].value : 1) * night * route * (1 + this.region * 0.12)));
  }
  spawnCatch(c: { fish: FishDef | null; loot: LootId | null; mut: Mutation | null; kg: number }, p: P, at: Vec3): Item {
    const night = this.phase === 'natt', loot = c.loot;
    const value = c.fish ? this.priceOf(c.fish, c.kg, c.mut) : loot === 'vrakgods' ? Math.round(this.rng.range(60, 260) * (1 + this.region * 0.6)) : 0;
    const it: Item = {
      id: this.id++, kind: loot ?? 'fisk', fish: c.fish?.id, mut: c.mut, kg: c.kg, value, frame: 'b', p: at, yaw: this.rng.range(-3, 3), roll: 0, alive: !!c.fish, stun: false, by: -1, fuse: loot === 'mine' ? 14 : undefined,
      v: [0, 0, 0], r: clamp(0.07 + Math.cbrt(c.kg) * 0.045, 0.09, 0.32), flop: 0.6, age: 0, catcher: p.info.name, hot: 0, hitT: 0, night, bite: this.t + 2, thrower: -1, slip: 9,
    };
    if (this.items.length >= MAX_ITEMS) { const o = this.items.findIndex((i) => i.by < 0 && i.frame === 'w'); if (o >= 0) this.items.splice(o, 1); }
    this.items.push(it);
    const title = c.fish ? fishTitle(c.fish.id, c.mut) : loot === 'mine' ? 'SJØMINE' : 'Vrakgods';
    p.info.stats.fish += c.fish ? 1 : 0; if (c.fish) { this.caught++; this.progress(p, 'sildekonge'); }
    this.emit({ k: 'catch', pid: p.info.id, item: it.id, title, kg: c.kg, kr: value, rarity: c.fish ? c.fish.rarity : 1, fish: c.fish?.id, mut: c.mut, p: this.boat.toWorld(at) });
    if (c.fish && (!this.best || value > this.best.kr)) this.best = { title: `${title}, ${c.kg.toFixed(1).replace('.', ',')} kg`, kr: value };
    if (loot === 'mine') this.toast('MINE OM BORD! Kast den på sjøen!', 'ille'); this.dirty = true; return it;
  }
  private rodTip(p: P): Vec3 { const f: Vec3 = [-Math.sin(p.yaw) * 1.1, 1.75, -Math.cos(p.yaw) * 1.1]; return this.boat.toWorld(add(p.p, f)); }
  private stepLine(p: P, dt: number, edge: boolean, rel: boolean) {
    const r = this.rng;
    if (p.mode !== 'dekk' || p.tool !== 'stang' || p.carry || p.helm || p.down > 0.5 || this.boat.capsized) { if (p.line && p.line.s === 'kamp') this.emit({ k: 'escaped', pid: p.info.id }); p.line = null; p.cast = false; return; }
    let l = p.line; const tip = this.rodTip(p);
    if (!l) {
      if (edge) p.cast = true; if (!p.use) p.cast = false; if (!p.cast) return;
      p.line = l = { s: 'lader', power: 0, dir: 1, p: tip, v: [0, 0, 0], wait: 0, win: 0, fish: null, loot: null, mut: null, kg: 0, stam: 1, surge: 0, next: 0, ten: 0, slack: 0, d: 0, ang: 0, land: 0, spot: null, age: 0, jig: 0, sAge: 0 };
    }
    l.age += dt; if (l.s !== 'kamp') l.d = dist(tip, l.p);
    if (l.s === 'lader') {
      l.p = tip; l.power += l.dir * dt * 1.05; if (l.power > 1) { l.power = 1; l.dir = -1; } if (l.power < 0.05) { l.power = 0.05; l.dir = 1; }
      if (rel || !p.use) {
        const y = this.wyaw(p), up = clamp(p.pitch * 0.6 + 0.5, 0.15, 1), sp = 5 + l.power * 13, c = Math.cos(up);
        l.s = 'flyr'; l.v = add([-Math.sin(y) * c * sp, Math.sin(up) * sp, -Math.cos(y) * c * sp], scale(this.boat.v, 0.8)); l.age = 0;
      }
      return;
    }
    const wy = waterHeight(this.waves, l.p[0], l.p[2], this.t, this.sea);
    if (l.s === 'flyr') {
      l.v[1] -= 9.81 * dt; l.p = add(l.p, scale(l.v, dt)); const loc = this.boat.toLocal(l.p);
      if (l.p[1] <= wy) { if (insideHull(this.boat.def, loc[0], loc[2])) { p.line = null; p.cast = false; return; } l.p[1] = wy; l.s = 'venter'; l.spot = this.spotAt(l.p); l.wait = this.biteTime(l.spot); this.emit({ k: 'splash', p: l.p, big: 0.25 }); }
      else if (l.age > 5) p.line = null; return;
    }
    if (l.s === 'venter' || l.s === 'napp') {
      l.p[1] = wy; if (l.d > 48) { p.line = null; p.cast = false; return; }
      if (edge && l.s === 'venter') { const early = this.t - l.jig < 0.55; l.jig = this.t; l.wait += early ? 0.8 : -1.2; this.emit({ k: 'splash', p: l.p, big: early ? 0.3 : 0.12 }); if (l.wait <= 0) l.wait = 0.25; return; } // rykk lokker, hamring skremmer
      // Snøret følger etter når båten driver
      if (l.d > 24) { const d = norm(sub(tip, l.p)); l.p[0] += d[0] * dt * 3; l.p[2] += d[2] * dt * 3; }
      if (l.s === 'venter') {
        l.wait -= dt * (this.boat.speed > 2.5 ? 0.25 : 1) * (this.stim > 0 ? 3.5 : 1);
        if (l.wait <= 0) { l.s = 'napp'; l.win = 1.15; Object.assign(l, this.roll(l.spot)); this.emit({ k: 'bite', pid: p.info.id }); this.emit({ k: 'splash', p: l.p, big: 0.3 }); }
        return;
      }
      l.win -= dt;
      if (edge) {
        l.s = 'kamp'; l.stam = 1; l.ten = 0.25; l.next = r.range(0.8, 1.8); l.ang = Math.atan2(l.p[0] - tip[0], l.p[2] - tip[2]); l.d = Math.max(4, l.d); this.emit({ k: 'hooked', pid: p.info.id });
        if (l.spot) { l.spot.rich -= 0.055; this.dirty = true; }
      } else if (l.win <= 0) { l.s = 'venter'; l.wait = r.range(2, 6); }
      return;
    }
    // Kamp
    const f = l.fish, fight = f ? f.fight : 0.15, size = clamp(l.kg / 60, 0, 1), big = l.kg >= BIG_FISH_KG && !!f, tough = 1 + 0.5 * this.lvl('staltrad'), reel = 1 + 0.5 * this.lvl('turbosveiv');
    if (l.surge > 0) { l.surge -= dt; l.sAge += dt; }
    else { const was = l.next; l.next -= dt; if (was > warnT(l) && l.next <= warnT(l)) this.emit({ k: 'splash', p: [l.p[0], wy, l.p[2]], big: 0.5 + size }); if (l.next <= 0) { l.surge = r.range(0.55, 0.85 + fight * 0.8); l.sAge = 0; l.next = r.range(1.7, 3.4) - fight * 0.5; if (l.stam < 0.2) l.surge *= 0.6; } }
    const sur = l.surge > 0, bite = 0.3 + 0.7 * fight, pull = (sur ? bite : fight * 0.35) * (0.35 + 0.65 * l.stam);
    const heave = (big ? 60 + l.kg * 2.4 : l.kg * 5) * (sur ? 1.5 : 0.6) * (0.5 + 0.5 * l.stam) * (1 + 0.15 * this.lvl('staltrad'));
    const out = norm(sub(l.p, tip)); this.pulls.push({ at: add(p.p, [0, 0.45, 0]), f: [out[0] * heave * 1.6, -Math.min(900, heave * 2.1), out[2] * heave * 1.6] });
    if (l.land > 0) { // storfisken ligger ved ripa
      if (l.land >= 1) { this.landFish(p, l); return; }
      l.d = 1.6; l.ten = 0.35 + (sur ? 0.2 : 0); l.land = Math.max(0.01, l.land - dt * 0.03);
      const loc = this.boat.toLocal(l.p), hw = halfWidth(this.boat.def, p.p[2]) + 0.5; const side = Math.sign(loc[0]) || 1; const want = this.boat.toWorld([side * hw, 0, p.p[2]]);
      l.p = [lerp(l.p[0], want[0], 1 - Math.exp(-5 * dt)), wy - 0.05, lerp(l.p[2], want[2], 1 - Math.exp(-5 * dt))];
      if (sur && r.chance(dt * 2)) this.emit({ k: 'splash', p: l.p, big: 1.2 });
      return;
    }
    if (p.use) {
      const g = sur ? (0.5 + 0.85 * bite * (0.55 + 0.45 * l.stam)) * Math.min(1, l.sAge / 0.35) : 0.09 + 0.1 * fight + 0.04 * size; l.ten += (g / tough) * dt * (1 + 0.12 * this.lvl('turbosveiv')); if (!sur) l.ten -= 0.17 * dt * (1 - fight * 0.5);
      l.d -= (sur ? 0.35 : 3.4) * reel * (1 - pull * 0.7) * dt; l.stam = Math.max(0, l.stam - (0.42 / (1 + l.kg * 0.035)) * reel * dt); l.slack = 0;
    } else {
      l.ten -= 0.62 * dt; l.d += pull * (sur ? 3.4 : 1.1) * dt; if (l.ten <= 0.02) l.slack += dt * (sur ? 0 : 1);
    }
    l.ten = Math.max(0, l.ten);
    if (l.ten >= 1) { p.info.stats.snapped++; this.emit({ k: 'snap', pid: p.info.id }); p.line = null; p.cast = false; this.dirty = true; return; }
    if (l.slack > 2.6 || l.d > 60) { this.emit({ k: 'escaped', pid: p.info.id }); p.line = null; p.cast = false; return; }
    l.ang += Math.sin(this.t * 0.9 + p.info.id * 2) * fight * 0.5 * dt * (sur ? 2 : 1);
    const want: Vec3 = [tip[0] + Math.sin(l.ang) * l.d, 0, tip[2] + Math.cos(l.ang) * l.d];
    l.p = [want[0], wy - (sur ? 0 : 0.25), want[2]]; if (sur && r.chance(dt * 3)) this.emit({ k: 'splash', p: [want[0], wy, want[2]], big: 0.4 + size * 2 });
    if (l.d < 2.6) { if (big) { l.land = 0.02; l.d = 1.6; } else this.landFish(p, l); }
  }
  private biteTime(s: Spot | null) { const r = this.rng; let k = s ? r.range(3, 8) / (0.6 + 0.6 * clamp(s.rich, 0, 1)) : r.range(13, 26); if (this.route === 'fiskefelt') k *= 0.55; if (this.bait) k *= 0.6; if (this.phase === 'natt') k *= 0.8; return k; }
  private landFish(p: P, l: Line) {
    p.line = null; p.cast = false; let at = this.boat.toLocal(l.p); const near = sub(at, p.p), nl = Math.hypot(near[0], near[2]) || 1, reach = Math.min(1, 1.6 / nl); at = [p.p[0] + near[0] * reach, at[1], p.p[2] + near[2] * reach]; at[1] = Math.max(at[1], this.boat.def.gunwaleY + 0.25); const make = (c: Parameters<World['spawnCatch']>[0], o: number) => {
      const it = this.spawnCatch(c, p, add(at, [0, o * 0.3, o * 0.2])); const d = sub(p.p, it.p), s = 1 + 0.35 * this.lvl('turbosveiv'); const T = 0.72 / s;
      it.v = [d[0] / T * 1.05, Math.min(5, (p.p[1] + 0.5 - it.p[1]) / T + 4.9 * T), d[2] / T * 1.05];
      if (this.lvl('turbosveiv') && this.rng.chance(0.22)) { this.hurt(p, 5, [0, 1.8, 0], 0.5, -1); this.emit({ k: 'hit', p: this.eye(p), by: -1, what: 'spiller' }); }
    };
    make(l, 0); for (let i = 0; i < this.lvl('dobbelkrok'); i++) if (this.rng.chance(0.35)) { const c = this.roll(l.spot); if (c.kg < 40) make(c, i + 1); }
    if (l.kg > BIG_FISH_KG) this.emit({ k: 'splash', p: l.p, big: 2.2 });
  }
  private gaff(l: Line, n: number) { l.land = Math.min(1, l.land + n * (l.kg > 100 ? 0.7 : 1)); }
  private nearLanding(p: P): Line | null { for (const o of this.players.values()) if (o.line && o.line.land > 0 && dist(o.line.p, this.wpos(p)) < 3.2) return o.line; return null; }
  private pulls: Pull[] = [];

  // ---------- løse ting ----------
  private stepItems(dt: number) {
    const b = this.boat, def = b.def, g = [0, 0, 0] as Vec3; { const q: [number, number, number, number] = [-b.q[0], -b.q[1], -b.q[2], b.q[3]]; const gg = qrot(q, [0, -9.81, 0]); g[0] = gg[0]; g[1] = gg[1]; g[2] = gg[2]; }
    const tilt = Math.hypot(g[0], g[2]) / 9.81; const gone = new Set<Item>();
    for (const i of this.items) {
      i.age += dt;
      if (i.fuse !== undefined) { i.fuse -= dt; if (i.fuse <= 0) { this.explode(this.ipos(i), 1, i.thrower); gone.add(i); const h = this.players.get(i.by); if (h) h.carry = 0; continue; } }
      if (i.by >= 0) {
        const p = this.players.get(i.by); if (!p || p.carry !== i.id) { i.by = -1; continue; }
        i.p = add(p.p, [0, 0.7, 0]); i.frame = p.mode === 'dekk' ? 'b' : 'w'; i.yaw = p.yaw;
        if (i.alive && (i.slip -= dt) <= 0 && p.mode === 'dekk') { this.dropItem(p, i, [this.rng.range(-1.4, 1.4), 2.4, this.rng.range(-1.4, 1.4)]); this.emit({ k: 'hit', p: this.ipos(i), by: -1, what: 'fisk' }); }
        continue;
      }
      if (i.frame === 'w') {
        const wy = waterHeight(this.waves, i.p[0], i.p[2], this.t, this.sea);
        if (i.p[1] > wy + 0.1) { i.v[1] -= 9.81 * dt; i.p = add(i.p, scale(i.v, dt)); i.roll += dt * 5;
          if (i.p[1] <= wy + 0.1) { this.emit({ k: 'splash', p: i.p, big: 0.4 + i.r * 3 }); if (i.alive) { gone.add(i); continue; } }
        } else { i.p[1] = lerp(i.p[1], wy, 1 - Math.exp(-6 * dt)); i.v = scale(i.v, Math.exp(-2 * dt)); i.p[0] += i.v[0] * dt; i.p[2] += i.v[2] * dt; }
        if (i.age > 0 && (i.hitT += dt) > 50) gone.add(i);
        continue;
      }
      // Om bord, i båtens eget rom
      if (b.capsized) { this.spill(i); continue; }
      const fl = floorAt(def, i.p[0], i.p[2], i.p[1] - i.r) + i.r * 0.8, on = i.p[1] <= fl + 0.01;
      i.v[1] += Math.min(g[1], -3) * dt;
      if (on) {
        const mu = i.alive ? 0.12 : i.kind === 'mine' ? 0.05 : 0.3, k = Math.exp(-(i.alive ? 2.2 : i.kind === 'mine' ? 0.7 : 4.5) * dt); i.v[0] *= k; i.v[2] *= k;
        if (tilt > mu) { i.v[0] += g[0] * dt * 0.8; i.v[2] += g[2] * dt * 0.8; }
        if (i.alive && i.mut !== 'spokelse' && (i.flop -= dt) <= 0) { const e = clamp(1.5 - i.age / 40, 0.45, 1) / (1 + i.kg / 160); i.v = add(i.v, [this.rng.range(-1.5, 1.5) * e, this.rng.range(1.9, 3.7) * e, this.rng.range(-1.5, 1.5) * e]); i.flop = this.rng.range(0.45, 1.3); }
      } else { i.v[0] += g[0] * dt * 0.7; i.v[2] += g[2] * dt * 0.7; }
      i.p = add(i.p, scale(i.v, dt));
      const f2 = floorAt(def, i.p[0], i.p[2], i.p[1] - i.r) + i.r * 0.8;
      if (i.p[1] < f2) { i.p[1] = f2; if (i.v[1] < -1.5 && i.hot > 0) i.hot = 0; i.v[1] = i.v[1] < -1.2 ? -i.v[1] * 0.28 : 0; }
      if (i.age < 0.95) { /* på vei inn over ripa */ }
      else if (i.p[1] - i.r < def.gunwaleY) pushOutBoxes(def, i.p, i.r * 0.8, i.r);
      if (i.age < 0.95 && !insideHull(def, i.p[0], i.p[2])) { if (i.p[1] < def.gunwaleY + i.r) { i.p[1] = def.gunwaleY + i.r; i.v[1] = Math.max(i.v[1], 0); } }
      else if (i.p[1] < def.gunwaleY + i.r * 0.35) {
        const e = def.length / 2 - i.r * 0.6; if (Math.abs(i.p[2]) > e) { i.p[2] = Math.sign(i.p[2]) * e; i.v[2] *= -0.35; }
        const hw = Math.max(0.03, halfWidth(def, i.p[2]) - i.r * 0.6); if (Math.abs(i.p[0]) > hw) { i.p[0] = Math.sign(i.p[0]) * hw; i.v[0] *= -0.35; }
      } else if (!insideHull(def, i.p[0], i.p[2])) { this.spill(i); continue; }
      const sp = Math.hypot(i.v[0], i.v[2]); i.yaw += (i.alive ? Math.sin(i.age * 9 + i.id) * 2 : sp * 0.4) * dt; i.roll = i.alive ? Math.sin(i.age * 11 + i.id) * 0.5 : lerp(i.roll, 1.35, 1 - Math.exp(-4 * dt));
      // Kastet fisk og bitende fisk
      if (i.hot > 0 && Math.hypot(...i.v) > 3) {
        if (this.draug && this.draug.frame === 'b' && dist(i.p, add(this.draug.p, [0, 0.8, 0])) < 0.9) { this.hitDraug(i.hot >= 2 ? 2 : 1, norm([i.v[0], 0, i.v[2]]), this.players.get(i.thrower) ?? null); i.hot = 0; }
        for (const p of this.alive) if (i.hot > 0 && p.info.id !== i.thrower && p.mode === 'dekk' && dist(i.p, add(p.p, [0, 0.8, 0])) < 0.75) {
          const th = this.players.get(i.thrower); if (th) { th.info.stats.slaps++; this.progress(th, 'slapp'); } this.emit({ k: 'hit', p: this.ipos(i), by: i.thrower, what: 'spiller' });
          this.push(p, add(scale(norm([i.v[0], 0, i.v[2]]), 2.4 + i.hot * 1.4), [0, 2.2, 0]), 0.7, i.thrower); i.v = scale(i.v, -0.2); i.hot = 0;
        }
        if (i.mut === 'eksplosiv' && i.hot === 0) { this.explode(this.ipos(i), 0.5, i.thrower); i.mut = null; }
      }
      if (i.alive && i.fish && FISH[i.fish].bites && this.t > i.bite) for (const p of this.alive) if (p.mode === 'dekk' && dist(p.p, i.p) < 0.62 + i.r) {
        i.bite = this.t + 2.2; this.hurt(p, 9, add(scale(norm(sub(p.p, i.p)), 1.6), [0, 1.6, 0]), 0.4, -1); this.emit({ k: 'hit', p: this.ipos(i), by: -1, what: 'spiller' }); break;
      }
      if (i.mut === 'spokelse' && i.age > 75) { this.toast('Spøkelsesfisken gikk gjennom dørken', 'rar'); gone.add(i); }
    }
    // Enkle dytt mellom ting
    for (let a = 0; a < this.items.length; a++) for (let c = a + 1; c < this.items.length; c++) {
      const i = this.items[a]!, j = this.items[c]!; if (i.by >= 0 || j.by >= 0 || i.frame !== 'b' || j.frame !== 'b') continue;
      const d = sub(i.p, j.p), l = Math.hypot(d[0], d[1], d[2]), m = (i.r + j.r) * 0.85; if (l > m || l < 1e-4) continue;
      const s = ((m - l) / l) * 0.25, mi = j.kg / (i.kg + j.kg); i.p = add(i.p, scale(d, s * mi)); j.p = add(j.p, scale(d, -s * (1 - mi)));
    }
    if (gone.size) this.items = this.items.filter((i) => !gone.has(i));
  }
  private spill(i: Item) {
    const w = this.boat.toWorld(i.p), v = add(qrot(this.boat.q, i.v), this.boat.v); i.frame = 'w'; i.p = w; i.v = v; i.hitT = 0;
    const th = this.players.get(i.thrower); if (th && i.kind === 'fisk') { if (i.hot > 0 || this.t) th.info.stats.lost++; this.progress(th, 'kast'); }
  }

  // ---------- Draugen ----------
  private hitDraug(n: number, f: Vec3, by: P | null) {
    const d = this.draug; if (!d || this.t - d.hitT < 0.3) return; d.hitT = this.t; d.hp -= n; const at = add(this.boat.toWorld(d.p), [0, 1, 0]); this.emit({ k: 'hit', p: at, by: by?.info.id ?? -1, what: 'draug' });
    if (d.reveal < 1) { d.reveal = 1; this.emit({ k: 'draug', what: 'avslort' }); }
    if (d.st === 'grep') { const v = this.players.get(d.victim); if (v) this.order(v, { down: 0.2 }); } d.st = 'jakt'; d.t = 0;
    d.p = add(d.p, scale(f, 0.5)); pushOutBoxes(this.boat.def, d.p, 0.25);
    if (d.hp <= 0) { this.emit({ k: 'draug', what: 'borte' }); this.emit({ k: 'splash', p: at, big: 3 }); this.money(150 + 100 * this.region, 'Draugpant'); this.draug = null; this.draugT = this.rng.range(60, 110) * (1 - 0.12 * this.nightStep); }
  }
  private stepDraug(dt: number) {
    if (this.phase !== 'natt' && this.mystery !== 'draug') { if (this.draug) { this.draug = null; this.emit({ k: 'draug', what: 'borte' }); } return; }
    const b = this.boat, def = b.def, r = this.rng; let d = this.draug;
    if (!d) {
      this.draugT -= dt * (b.engine ? 1.25 + 0.3 * this.lvl('naboensmotor') : 1) * (1 + 0.5 * this.lvl('maneskinn')); if (this.draugT > 0 || b.capsized || !this.alive.length) return;
      const a = r.range(0, 6.28), c = r.pick(this.alive);
      this.draug = { st: 'svommer', p: [b.p[0] + Math.cos(a) * 24, 0, b.p[2] + Math.sin(a) * 24], frame: 'w', yaw: 0, copy: c.info.id, reveal: 0, hp: 3 + (this.crewN > 2 ? 1 : 0) + this.overtime, t: 0, goal: [0, 0, 0], victim: -1, hitT: 0, free: 0 };
      this.emit({ k: 'draug', what: 'kommer' }); return;
    }
    d.t += dt; if (b.capsized && d.frame === 'b') { d.p = b.toWorld(d.p); d.frame = 'w'; d.st = 'flykt'; d.t = 0; }
    if (d.st === 'svommer' || d.st === 'flykt') {
      const to = sub(b.p, d.p), l = Math.hypot(to[0], to[2]), s = d.st === 'flykt' ? -4 : Math.max(2.4, Math.min(9, b.speed + 1.2));
      d.p[0] += (to[0] / l) * s * dt; d.p[2] += (to[2] / l) * s * dt; d.p[1] = waterHeight(this.waves, d.p[0], d.p[2], this.t, this.sea) - (d.st === 'flykt' ? 1.1 + d.t : 1.05); d.yaw = Math.atan2(-to[0], -to[2]);
      if (d.st === 'flykt') { if (d.t > 3) { this.draug = null; this.draugT = r.range(45, 90) * (1 - 0.12 * this.nightStep); this.emit({ k: 'draug', what: 'borte' }); } return; }
      const loc = b.toLocal(d.p); if (insideHull(def, loc[0], loc[2], -0.7) && !b.capsized) { d.p = boardingPoint(def, loc); d.frame = 'b'; d.st = 'ombord'; d.t = 0; d.goal = d.p; this.emit({ k: 'splash', p: b.toWorld(d.p), big: 0.6 }); } return;
    }
    d.p[1] = floorAt(def, d.p[0], d.p[2], d.p[1] + 0.3);
    const deck = this.alive.filter((p) => p.mode === 'dekk');
    const walk = (g: Vec3, sp: number) => { const v = sub(g, d!.p), l = Math.hypot(v[0], v[2]); if (l > 0.12) { d!.p[0] += (v[0] / l) * sp * dt; d!.p[2] += (v[2] / l) * sp * dt; d!.yaw = Math.atan2(-v[0], -v[2]); pushOutBoxes(def, d!.p, 0.22); const h = Math.max(0.05, halfWidth(def, d!.p[2]) - 0.22); d!.p[0] = clamp(d!.p[0], -h, h); d!.p[2] = clamp(d!.p[2], -def.length / 2 + 0.3, def.length / 2 - 0.3); } return l; };
    if (d.st === 'ombord') {
      d.reveal = clamp((d.t - 9) / 22, 0, 0.55);
      if (walk(d.goal, 1.1) < 0.2 && r.chance(dt * 0.5)) d.goal = [r.range(-0.8, 0.8) * def.beam * 0.4, 0, r.range(-0.35, 0.4) * def.length];
      if (d.t > (deck.length > 1 ? 24 : 12)) { d.st = 'jakt'; d.t = 0; d.reveal = 1; this.emit({ k: 'draug', what: 'avslort' }); } return;
    }
    if (d.st === 'jakt') {
      d.reveal = 1; if (!deck.length) { d.st = 'flykt'; d.t = 0; d.p = b.toWorld(d.p); d.frame = 'w'; return; }
      const v = deck.slice().sort((a, c) => dist(a.p, d!.p) - dist(c.p, d!.p))[0]!; if (this.t - d.hitT < 0.8) return;
      if (walk(v.p, 1.55 + 0.15 * this.region) < 0.62) { d.st = 'grep'; d.t = 0; d.free = 0; d.victim = v.info.id; v.helm = false; this.order(v, { push: [0, 0, 0], down: 2.3 }); this.emit({ k: 'draug', what: 'grep' }); } return;
    }
    if (d.st === 'grep') {
      const v = this.players.get(d.victim); if (!v || v.mode !== 'dekk') { d.st = 'jakt'; d.t = 0; return; }
      if (d.t > 2.2) { const side = Math.sign(v.p[0] || r.range(-1, 1)); v.lastPush = -1; this.hurt(v, 38 + 6 * this.nightStep, [side * 6.5, 4.6, 0], 0.8, -1); d.st = 'flykt'; d.t = 0; d.p = b.toWorld([side * (halfWidth(def, d.p[2]) + 0.6), 0, d.p[2]]); d.frame = 'w'; const loot = this.items.find((i) => i.by < 0 && i.frame === 'b' && i.kind === 'fisk'); if (loot) { this.items = this.items.filter((i) => i !== loot); this.toast('Draugen tok med seg en fisk på vei ut', 'ille'); } }
    }
  }

  // ---------- tur og havn ----------
  startRun() {
    this.region = 0; this.leg = 0; this.overtime = 0; this.cash = 0; this.earned = 0; this.caught = 0; this.up = {}; this.route = 'fiskefelt'; this.awards = []; this.best = null; this.bait = 0; this.extraLives = 0; this.harbor = null; this.mystery = null;
    this.boat = new Boat('jolle'); for (const p of [...this.players.values()]) if (!p.info.online) this.players.delete(p.info.id); else p.info.stats = zeroStats(); this.startLeg();
  }
  /** Hvor mange kvoten gjelder for. Låses ved avgang, så ingen gjør det dyrere ved å komme eller billigere ved å gå. */
  private crew = 1;
  get quota() { const o = this.overtime; return Math.round((REGIONS[Math.min(2, this.region)]!.quota * (1 + 0.33 * (this.crew - 1)) * Math.pow(1.55, o) + this.taxed) / 10) * 10; }
  startLeg() {
    this.leg++; this.crew = this.crewN; this.taxed = Math.min(this.cash * 0.4, REGIONS[Math.min(2, this.region)]!.quota * (1 + 0.33 * (this.crewN - 1)) * 0.5); /* inkassoen har sett kassa */ this.evT = 38; this.lastEv = ''; this.setRogue(null); this.thief = null; this.crate = null; this.crateT = 22; this.crates = 0; this.stim = this.leakT = this.unionN = this.nightStep = 0; this.items = []; this.hold = []; this.draug = null; this.harbor = null; this.departed = false; this.sunk = 0; this.winchT = 0; this.allDeadT = 0; this.rightN = 0;
    this.lives = (this.solo || this.crewN === 1 ? 2 : 1) + this.extraLives; this.extraLives = 0;
    this.mystery = this.route === 'mysterium' ? this.rng.pick(['gull', 'draug', 'miner'] as const) : null;
    this.boat.reset([0, 0, 0], 0); this.spots = []; const n = 5; for (let i = 0; i < n; i++) this.addSpot(i);
    for (const p of this.players.values()) { p.line = null; p.carry = 0; p.helm = false; this.place(p); this.giveMission(p); }
    this.draugT = this.mystery === 'draug' ? 30 : 1e9; this.setPhase('dag', DAY);
    if (this.leg === 1) this.toast('Rykk i gang motoren, ta roret og kjør mot måkene', 'bra');
    if (this.mystery) this.toast({ gull: 'Mysteriet: Alt her nede er av gull', draug: 'Mysteriet: Noen står bak deg', miner: 'Mysteriet: Noen har ryddet opp i minene. Her.' }[this.mystery], 'rar');
  }
  private addSpot(i: number) {
    const r = this.rng, near = i === 0, a = near ? r.range(-0.5, 0.3) : r.range(-1.75, 0.75), d = near ? r.range(55, 75) : r.range(90, 240);
    const vrak = this.route === 'vrak' ? r.chance(0.6) : !near && r.chance(0.2); this.spots.push({ id: this.spotId++, p: [Math.sin(a) * d, 0, -Math.cos(a) * d], r: 24, rich: near ? 0.6 : clamp(0.55 + d / 400 + r.range(-0.1, 0.2), 0, 1), kind: vrak ? 'vrak' : 'fisk' }); this.dirty = true;
  }
  private setPhase(p: Phase, len: number) { this.phase = p; this.phaseLen = len; this.phaseEnd = this.t + len; this.emit({ k: 'phase', phase: p }); this.dirty = true; if (p === 'natt' && this.draugT > 1e6) this.draugT = this.rng.range(28, 60); }
  get canDock() { return this.running && this.departed && distXZ(this.boat.p, [0, 0, 0]) < 13 && this.boat.speed < 3.5 && !this.boat.capsized; }
  enterHarbor(reason: HarborState['reason']) {
    const got: Item[] = []; if (reason !== 'sank' && reason !== 'dode') { got.push(...this.hold); for (const i of this.items) if (i.kind !== 'mine' && (i.frame === 'b' || (i.by >= 0 && this.players.get(i.by)?.mode === 'dekk'))) got.push(i); }
    got.sort((a, b) => a.value - b.value); const f = reason === 'slept' ? 0.65 : 1;
    let total = 0; const sale: SaleLine[] = got.map((i, n) => { const combo = 1 + Math.min(1, n * 0.05), kr = Math.round(i.value * combo * f); total += kr; const o = [...this.players.values()].find((p) => p.info.name === i.catcher); if (o) o.info.stats.kr += kr; return { title: i.fish ? fishTitle(i.fish, i.mut) : 'Vrakgods', kg: i.kg, kr, combo, rarity: i.fish ? FISH[i.fish].rarity : 1, fish: i.fish, mut: i.mut, by: i.catcher }; });
    const bonus: HarborState['bonus'] = []; if (reason === 'kai' && this.phase === 'natt') bonus.push({ text: 'Overtidstillegg natt', kr: 60 + 60 * this.region }); if (got.length >= 10) bonus.push({ text: 'Mengderabatt, men motsatt', kr: 10 * got.length }); if (reason === 'kai' && this.boat.hull > 0.98) bonus.push({ text: 'Båten er hel. Mistenkelig', kr: 40 });
    for (const b of bonus) total += b.kr; const before = this.cash; this.cash += total; this.earned += total; const q = this.quota;
    this.harbor = { stage: 'salg', sale, bonus, total, cashBefore: before, quota: q, taxed: Math.round(this.taxed), offers: [], routes: [], shop: [], bought: [], votes: {}, reason };
    this.setRogue(null); this.thief = null; this.crate = null; this.items = []; this.hold = []; this.draug = null; this.voteT = 0; this.bait = 0; this.boat.reset([0, 0, 0], 0); this.sunk = 0;
    for (const p of this.players.values()) { p.line = null; p.carry = 0; p.helm = false; this.place(p); } this.setPhase('havn', 1e6);
  }
  private checkVotes(force = false) {
    const h = this.harbor; if (!h || this.phase !== 'havn') return; const on = this.online; const vs = on.map((p) => h.votes[p.info.id]); if (!force && vs.some((v) => v === undefined)) return;
    const tally = (n: number) => { const c = new Array<number>(n).fill(0); for (const v of vs) if (v !== undefined && v >= 0 && v < n) c[v]!++; const m = Math.max(...c); return this.rng.pick(c.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0)); };
    h.votes = {}; this.voteT = 0; this.dirty = true;
    if (h.stage === 'salg') {
      if (this.cash < h.quota) { this.finish('tap'); return; } this.cash -= h.quota;
      if (this.region >= 2 && this.overtime === 0) { this.finish('seier'); return; } if (this.region >= 2) this.overtime++; this.nextStageAfterQuota();
    } else if (h.stage === 'oppgradering') {
      const u = h.offers[tally(h.offers.length)]; if (u) { this.up[u] = this.lvl(u) + 1; this.toast(`Dere fikk ${UPGRADES[u].name}`, 'bra'); }
      h.stage = 'butikk'; h.shop = (['sjark', 'reparasjon', 'agn', 'livboye'] as ShopId[]).filter((s) => !(s === 'sjark' && this.boat.kind === 'sjark') && !(s === 'reparasjon' && this.boat.hull > 0.98));
    } else if (h.stage === 'butikk') { h.stage = 'rute'; h.routes = this.rng.shuffle<RouteId>(['fiskefelt', 'vrak', 'storm', 'mysterium']).slice(0, 3); }
    else { this.route = h.routes[tally(h.routes.length)] ?? 'fiskefelt'; if (this.region < 2) this.region++; this.startLeg(); }
  }
  private nextStageAfterQuota() {
    const h = this.harbor; if (!h) return; const pool = UPGRADE_IDS.filter((u) => this.lvl(u) < UPGRADES[u].max); h.offers = []; for (let i = 0; i < 3 && pool.length; i++) { const u = this.rng.weighted(pool, (x) => [10, 8, 5, 3][UPGRADES[x].rarity]!); h.offers.push(u); pool.splice(pool.indexOf(u), 1); }
    h.stage = 'oppgradering'; h.votes = {}; this.dirty = true;
  }
  private buy(id: ShopId) {
    const h = this.harbor; if (!h || h.stage !== 'butikk' || !h.shop.includes(id) || h.bought.includes(id) || this.cash < SHOP[id].price) return; this.cash -= SHOP[id].price; h.bought.push(id);
    if (id === 'sjark') { this.boat = new Boat('sjark'); h.shop = h.shop.filter((s) => s !== 'reparasjon'); for (const p of this.players.values()) this.place(p); this.toast('Dere eier en sjark. Jolla gråter', 'bra'); } if (id === 'reparasjon') this.boat.hull = 1; if (id === 'agn') this.bait = 1; if (id === 'livboye') this.extraLives++; this.dirty = true;
  }
  private finish(p: 'tap' | 'seier') { this.awards = this.makeAwards(); this.setPhase(p, 1e6); }
  private makeAwards(): Award[] {
    const ps = [...this.players.values()], out: Award[] = []; const top = (k: keyof PStats, title: string, text: (n: number) => string) => { const b = ps.slice().sort((a, c) => c.info.stats[k] - a.info.stats[k])[0]; const n = b?.info.stats[k] ?? 0; if (b && n > 0) out.push({ title, name: b.info.name, text: text(Math.round(n)) }); };
    top('fish', 'Årets fisker', (n) => `${n} fisk. Noen var med vilje`); top('overboard', 'Mest over bord', (n) => `${n} bad. Vannet var fint`); top('pushed', 'Dårligste venn', (n) => `Dyttet ${n} folk i sjøen`); top('snapped', 'Snørets fiende', (n) => `Røyk ${n} snører`); top('stolen', 'Falskeste måke', (n) => `Stjal ${n} fisk fra egne venner`); top('lost', 'Dyreste tabbe', (n) => `Mistet ${n} fisk på sjøen`); top('bails', 'Øsemester', (n) => `${n} bøtter vann`); top('honks', 'Trafikkfare', (n) => `Tutet ${n} ganger. Til hvem?`); top('hurt', 'HMS-ansvarlig', (n) => `${n} skadepoeng`); top('slaps', 'Fiskeslapperen', (n) => `${n} klask`); return out.slice(0, 7);
  }

  // ---------- oppdrag, penger, hendelser ----------
  missionOut: { pid: Pid; m: MissionView | null }[] = [];
  private giveMission(p: P) { const solo = this.crewN < 2; const pool = (Object.keys(MISSIONS) as MissionId[]).filter((m) => !(solo && (m === 'dytt' || m === 'slapp')) && m !== p.mission); p.mission = this.rng.pick(pool); p.mN = 0; p.mDone = false; this.missionOut.push({ pid: p.info.id, m: { id: p.mission, n: 0, done: false } }); }
  private progress(p: P, id: MissionId) { if (!this.running || p.mission !== id || p.mDone) return; p.mN++; const m = MISSIONS[id]; if (p.mN >= m.goal) { p.mDone = true; this.money(m.reward * (1 + this.region), 'Et hemmelig oppdrag ble fullført'); } this.missionOut.push({ pid: p.info.id, m: { id, n: p.mN, done: p.mDone } }); }
  private money(n: number, text: string) { this.cash += n; this.earned += n; this.emit({ k: 'kr', n, text }); this.dirty = true; }
  private toast(text: string, tone: 'bra' | 'ille' | 'rar') { this.emit({ k: 'toast', text, tone }); }
  private emit(e: GameEvent) { this.events.push(e); }

  // ---------- klokke ----------
  private prevUse = new Map<Pid, boolean>(); private tapped = new Set<Pid>();
  step(dt = DT) {
    this.t += dt; this.n++; const b = this.boat, reg = REGIONS[Math.min(2, this.region)]!, left = this.phaseEnd - this.t, k = clamp(1 - left / this.phaseLen, 0, 1);
    let sea = reg.sea[0], storm = 0;
    if (this.phase === 'dag') { this.day = k * 0.42; sea = lerp(reg.sea[0], reg.sea[1], k); if (left <= 0) this.setPhase('kveld', EVE); }
    else if (this.phase === 'kveld') { this.day = 0.42 + k * 0.13; sea = reg.sea[1]; storm = k * 0.25; if (left <= 0) this.setPhase('natt', NIGHT); }
    else if (this.phase === 'natt') { this.day = 0.55 + k * 0.42; const c = smooth(0, 0.2, k) * (1 - smooth(0.88, 1, k) * 0.5); const step = Math.min(4, Math.floor((this.phaseLen - left) / 42)); if (step > this.nightStep) { this.nightStep = step; this.dirty = true; this.toast(`Nattprisen stiger til ×${String(this.nightMul).replace('.', ',')}. Noe annet stiger også`, 'rar'); } sea = lerp(reg.sea[1], reg.night, c) + 0.05 * this.nightStep; storm = 0.25 + 0.75 * c * [0.6, 0.85, 1][Math.min(2, this.region)]!; if (left <= 0 && !this.sunk) { this.toast('Kystvakta tauet dere inn. De tok sin del', 'ille'); this.enterHarbor('slept'); return; } }
    else { this.day = lerp(this.day, this.phase === 'havn' ? 0.4 : this.phase === 'tap' ? 0.62 : 0.12, 0.01); sea = 0.22; }
    if (this.running && this.route === 'storm') { sea += 0.25; storm = Math.max(storm, 0.6); }
    const near = this.running ? smooth(6, 42, distXZ(b.p, [0, 0, 0])) : 0; sea *= lerp(0.55, 1, near); // lunt i havna
    this.sea += (sea - this.sea) * (1 - Math.exp(-0.25 * dt)); this.storm += (storm - this.storm) * (1 - Math.exp(-0.3 * dt));
    if (this.harbor && this.phase === 'havn' && this.voteT && this.t - this.voteT > (this.harbor.stage === 'salg' ? 25 : 40)) this.checkVotes(true);

    // Vekt om bord
    this.pulls = []; const loads: Load[] = []; let helm: P | null = null;
    for (const p of this.players.values()) {
      if (!p.info.online) continue; if (this.t - p.inT > 0.7) { p.thr = p.rud = p.speed = 0; p.use = false; if (this.t - p.inT > 3) p.helm = false; } if (this.tapped.delete(p.info.id)) p.use = true; const edge = p.use && !this.prevUse.get(p.info.id), rel = !p.use && !!this.prevUse.get(p.info.id); this.prevUse.set(p.info.id, p.use); p.down = Math.max(0, p.down - dt);
      if (p.mode === 'dekk') loads.push({ p: add(p.p, [0, 0.4, 0]), kg: PLAYER_KG });
      if (this.running) this.stepLine(p, dt, edge, rel); if (p.helm) { if (p.mode !== 'dekk' || p.down > 0.3) p.helm = false; else helm = p; }
    }
    for (const i of this.items) if (i.frame === 'b' || (i.by >= 0 && this.players.get(i.by)?.mode === 'dekk')) loads.push({ p: i.p, kg: Math.min(i.kg, 260) });
    if (this.hold.length) { let kg = 0; for (const i of this.hold) kg += i.kg; const st = b.def.stations.find((s) => s.id === 'kasse'); if (st) loads.push({ p: [st.pos[0], b.def.deckY - 0.2, st.pos[2]], kg }); }
    if (this.draug?.frame === 'b') loads.push({ p: add(this.draug.p, [0, 0.4, 0]), kg: PLAYER_KG });
    b.throttle = helm ? helm.thr : 0; b.rudder += ((helm ? helm.rud : 0) - b.rudder) * (1 - Math.exp(-6 * dt));
    b.step(dt, this.waves, this.t, this.sea, loads, this.pulls, { stiff: Math.max(0, loads.length ? this.crewN - 1 : 0) * STIFF, lift: 1 + 0.22 * this.lvl('flytekork') + 0.05 * (this.crewN - 1), thrust: 1 + 0.6 * this.lvl('naboensmotor'), bail: this.lvl('lensepumpe') * (b.kind === 'jolle' ? 11 : 60) });
    if (!this.running) { // fortøyd
      b.p[0] = lerp(b.p[0], 0, dt * 2); b.p[2] = lerp(b.p[2], 0, dt * 2); b.w[1] -= wrapAngle(b.heading) * dt * 2; b.waterKg = 0; return;
    }
    this.collide(); if (!this.departed && distXZ(b.p, [0, 0, 0]) > 32) { this.departed = true; this.dirty = true; }
    if (b.engine) { this.stallT -= dt * (this.sea > 0.9 ? 1.6 : 0.8) * (b.kind === 'jolle' ? 1 : 0.6); if (b.fill > 0.62 || this.stallT <= 0) { b.engine = false; this.emit({ k: 'stall' }); this.stallT = 80; } }
    if (b.overT > 0.35 && !b.capsized) this.capsize();
    if (b.fullT > 1.2 && !this.sunk) { this.sunk = this.t; this.emit({ k: 'sink' }); for (const p of this.alive) if (p.mode === 'dekk') { const w = this.boat.toWorld(p.p); this.release(p); p.line = null; this.order(p, { mode: 'uti', p: w, yaw: p.yaw + b.heading, push: [0, 1, 0], down: 0 }); } for (const i of this.items) if (i.frame === 'b') this.spill(i); }
    if (this.sunk) { b.waterKg = b.def.capacity; b.p[1] -= (this.t - this.sunk) * 0.6 * dt; b.v[1] = Math.min(b.v[1], -0.5); if (this.t - this.sunk > 7) { this.toast('Båten ligger på bunnen. Fangsten også', 'ille'); b.hull = 0.6; this.enterHarbor('sank'); return; } }
    this.stepEvents(dt); this.stepItems(dt); this.stepDraug(dt); this.stepPlayers(dt);
    if (this.storm > 0.55 && (this.thunderT -= dt) <= 0) { this.thunderT = this.rng.range(7, 22); this.emit({ k: 'thunder' }); }
    for (const s of this.spots) if (s.rich < 0.25) { this.spots = this.spots.filter((x) => x !== s); this.addSpot(1); this.toast('Feltet er tomt. Fisken fikk nok', 'rar'); break; }
    if (this.lvl('lensepumpe') && this.rng.chance(dt * 0.006 * this.lvl('lensepumpe')) && b.fill > 0.02) { const it = this.spawnCatch({ fish: FISH.sild, loot: null, mut: null, kg: 0.5 }, this.online[0]!, [0, 0.9, 0]); it.v = [0, 2, 0]; }
    const al = this.alive; if (!al.length && this.online.length && this.lives <= 0) { this.allDeadT += dt; if (this.allDeadT > 4) { this.toast('Alle er måker. Turen er over', 'ille'); this.enterHarbor('dode'); } } else this.allDeadT = 0;
    if (!al.length && b.capsized && this.lives > 0 && !this.sunk && b.righting <= 0) { this.gullRight += dt; if (this.gullRight > 4) { this.gullRight = 0; b.right(); this.toast('Måkene løftet båten på rett kjøl. Ikke spør', 'rar'); } } else this.gullRight = 0;
  }
  // ---------- hendelser til sjøs ----------
  private setRogue(r: Rogue | null) { this.rogue = r; (this.waves as Sea).rogue = r; }
  private shoo() { const h = this.thief; if (!h) return; h.st = 'flyr'; h.t = 0; h.fish = undefined; this.emit({ k: 'squawk', pid: -1, p: h.p }); }
  /** Noe skal skje hvert halve minutt, ellers er det bare venting. */
  private stepEvents(dt: number) {
    const b = this.boat, r = this.rng; if (this.stim > 0) { this.stim -= dt; if (r.chance(dt * 9)) { const a = r.range(0, 6.28), d = r.range(3, 13), x = b.p[0] + Math.cos(a) * d, z = b.p[2] + Math.sin(a) * d; this.emit({ k: 'splash', p: [x, waterHeight(this.waves, x, z, this.t, this.sea), z], big: 0.35 }); } }
    if (this.leakT > 0) { this.leakT -= dt; b.waterKg += b.def.capacity * 0.02 * dt; }
    // Brottsjø
    const w = this.rogue && { ...this.rogue, d: this.rogue.d + 8.5 * dt }; if (w) {
      const u = w.dx * b.p[0] + w.dz * b.p[2]; this.setRogue(w.d > u + 75 ? null : w);
      if (w.d >= u && !w.hit) { // treffer en gang, samme hvilken vei båten kjører
        w.hit = true; if (!b.capsized) {
          const f = qrot(b.q, [0, 0, -1]), raw = this.broad(w), stern = f[0] * w.dx + f[2] * w.dz > 0, bow = Math.abs(raw) < 0.5 && !stern, aft = Math.abs(raw) < 0.5 && stern;
          const side = aft ? (raw < 0 ? -0.65 : 0.65) : raw, a = Math.abs(side), k = Math.min(1.1, w.h / 2.2); b.waterKg += b.def.capacity * (0.04 + 0.3 * a * a) * k * (1 - 0.3 * Math.min(2, this.lvl('flytekork'))); this.emit({ k: 'brott', what: 'treff', side: raw });
          if (!bow) { const push: Vec3 = aft ? [0, 1.2, -1.6] : [-Math.sign(side) * 2.2 * a, 1.2, 0]; for (const p of this.alive) if (p.mode === 'dekk') this.push(p, push, 0.6, -1); }
          for (const i of this.items) if (i.frame === 'b' && i.by < 0) i.v = add(i.v, [aft ? 0 : -Math.sign(side) * 1.6 * a, 2.2, 0]);
          this.toast(bow ? 'Rett i baugen. Som om dere kunne dette' : aft ? 'Den tok dere bakfra. ØS!' : 'Bredsiden til. ØS!', bow ? 'bra' : 'ille'); if (bow) this.money(30 + 20 * this.region, 'Sjømannskap');
        }
      }
    }
    // Tyvmåka
    const h = this.thief; if (h) {
      h.t += dt; const tub = h.item === TUB, st = b.def.stations.find((x) => x.id === 'kasse'), it = tub ? this.hold[this.hold.length - 1] : this.items.find((i) => i.id === h.item);
      if (h.st !== 'flyr' && (!it || (!tub && (it.by >= 0 || it.frame !== 'b')))) this.shoo();
      if (h.st === 'flyr') { h.p = add(h.p, [-Math.sin(h.yaw) * 9 * dt, 4.5 * dt, -Math.cos(h.yaw) * 9 * dt]); if (h.t > 5) this.thief = null; }
      else if (it) {
        const g = tub && st ? b.toWorld([st.pos[0], b.def.deckY + 0.62, st.pos[2]]) : add(this.ipos(it), [0, it.r, 0]), d = sub(g, h.p), l = Math.hypot(...d); if (h.st === 'kommer') { h.yaw = Math.atan2(-d[0], -d[2]); h.p = add(h.p, scale(d, Math.min(1, (8.5 * dt) / Math.max(l, 0.01)))); if (l < 0.4) { h.st = 'sitter'; h.t = 0; this.emit({ k: 'squawk', pid: -1, p: h.p }); } }
        else { h.p = g; if (h.t > 5) { h.st = 'flyr'; h.t = 0; h.fish = it.fish; h.loot = it; if (tub) this.hold.pop(); else this.items = this.items.filter((i) => i !== it); this.toast(`Måka stakk med ${it.fish ? FISH[it.fish].name.toLowerCase() : 'fangsten'} til ${it.value} kr. TUT, så mister den den!`, 'ille'); this.emit({ k: 'squawk', pid: -1, p: h.p }); } }
      }
    }
    if (!this.departed) return;
    // Kasse med utstyr
    if (this.crate) { this.crate[1] = waterHeight(this.waves, this.crate[0], this.crate[2], this.t, this.sea); }
    else if (this.crates < 2 && (this.crateT -= dt) <= 0) {
      for (let i = 0; i < 20; i++) { const a = r.range(0, 6.28), d = r.range(42, 75), x = b.p[0] + Math.cos(a) * d, z = b.p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > 380 || (x > -18 && z > -40)) continue; this.crate = [x, 0, z]; this.crates++; this.toast('En kasse med utstyr driver forbi. Se etter flagget', 'bra'); break; }
      this.crateT = 8;
    }
    if (b.capsized || this.sunk || (this.evT -= dt) > 0) return; if (this.draug?.st === 'grep' || (this.alive.length === 1 && this.alive[0]!.line?.s === 'kamp')) { this.evT = 6; return; } // en ting om gangen
    const night = this.phase === 'natt'; this.evT = r.range(30, 46) * (night ? 0.85 : 1);
    const loot = this.items.filter((i) => i.kind === 'fisk' && i.by < 0 && i.frame === 'b' && !i.alive && i.kg < 14);
    const ev = r.weighted(['brott', 'tyv', 'stim', 'lekk'] as const, (e) => (e === this.lastEv ? 0.25 : 1) * (e === 'brott' ? 2 + this.region + (night ? 1 : 0) : e === 'tyv' ? ((loot.length || this.hold.length) && !night ? 3.5 : 0) : e === 'stim' ? 2 : 1.4)); this.lastEv = ev;
    if (ev === 'stim') { this.stim = 20; this.toast('STIM UNDER BÅTEN! Snøret uti, nå', 'bra'); }
    else if (ev === 'lekk') { this.leakT = 14; b.waterKg += b.def.capacity * 0.06; this.emit({ k: 'leak' }); this.toast('Noe gnagde hull i båten. ØS!', 'ille'); }
    else if (ev === 'tyv') { const a = r.range(0, 6.28); this.thief = { p: add(b.p, [Math.cos(a) * 26, 12, Math.sin(a) * 26]), yaw: 0, st: 'kommer', t: 0, item: loot.length ? r.pick(loot).id : TUB }; this.toast('MÅKE! Tut (G) eller klubb den før den tar fisken', 'ille'); }
    else { const a = r.range(0, 6.28), dx = Math.cos(a), dz = Math.sin(a); this.setRogue({ dx, dz, d: dx * b.p[0] + dz * b.p[2] - 78, c: -dz * b.p[0] + dx * b.p[2], h: [1.9, 2.3, 2.7][Math.min(2, this.region)]! * (this.storm > 0.6 ? 1.1 : 1) }); const s = this.broad(this.rogue!), front = qrot(b.q, [0, 0, -1]), f = front[0] * dx + front[2] * dz; this.emit({ k: 'brott', what: 'kommer', side: s }); this.toast(`BROTTSJØ ${Math.abs(s) < 0.5 ? (f < 0 ? 'FORFRA! Hold den der' : 'BAKFRA! Snu, nå') : s < 0 ? 'FRA BABORD! Sving babord, møt den med baugen' : 'FRA STYRBORD! Sving styrbord, møt den med baugen'}`, 'ille'); }
  }
  /** Hvor mye av siden båten viser til bølgen. Minus: den kommer fra babord. */
  private broad(w: Rogue) { const s = qrot(this.boat.q, [1, 0, 0]); return -(s[0] * w.dx + s[2] * w.dz); }
  private openCrate(p: P) {
    if (!this.crate || dist(this.crate, this.wpos(p)) > 5) return; const pool = UPGRADE_IDS.filter((u) => this.lvl(u) < UPGRADES[u].max); if (!pool.length) { this.crate = null; this.crateT = 80; this.money(150 * (1 + this.region), 'Kassa var full av kontanter'); return; }
    const u = this.rng.weighted(pool, (x) => [10, 8, 5, 3][UPGRADES[x].rarity]!); this.up[u] = this.lvl(u) + 1; this.emit({ k: 'splash', p: this.crate, big: 1.2 }); this.crate = null; this.crateT = 80; this.emit({ k: 'utstyr', id: u, pid: p.info.id }); this.dirty = true;
  }
  private capsize() {
    const b = this.boat; b.capsize(); this.emit({ k: 'capsize' }); this.rightN = 0; this.dirty = true;
    for (const p of this.alive) if (p.mode === 'dekk') { const w = b.toWorld(p.p), a = this.rng.range(0, 6.28); this.release(p); p.line = null; this.order(p, { mode: 'uti', p: [w[0] + Math.cos(a) * 0.8, Math.max(w[1], b.p[1]) + 0.3, w[2] + Math.sin(a) * 0.8], yaw: p.yaw + b.heading, push: [Math.cos(a) * 2, 2, Math.sin(a) * 2], down: 0.5 }); p.mode = 'uti'; p.info.stats.overboard++; p.air = 1; this.union(p); }
    for (const i of this.items) if (i.frame === 'b' && i.by < 0) this.spill(i); if (this.hold.length > 1) { const lost = this.hold.splice(0, Math.ceil(this.hold.length / 3)); this.toast(`${lost.length} fisk forlot kassa`, 'ille'); }
  }
  private collide() { // brygga og skjæret bak
    const b = this.boat, r = b.def.beam / 2; if (b.p[0] > 3 - r && b.p[0] < 60 && Math.abs(b.p[2]) < 26) { const pen = Math.min(b.p[0] - (3 - r), 0.3); if (b.p[0] < 9) { b.p[0] -= pen; if (b.v[0] > 1.8 && this.departed) { b.hull = Math.max(0.1, b.hull - 0.05 * b.v[0]); this.emit({ k: 'leak' }); this.toast('Brygga var der i går også', 'ille'); } if (b.v[0] > 0) b.v[0] *= -0.2; } else { const s = Math.sign(b.p[2]) || 1; b.p[2] += s * pen; if (b.v[2] * s < 0) b.v[2] *= -0.2; } }
    const d = Math.hypot(b.p[0], b.p[2]); if (d > 420) { b.v[0] -= (b.p[0] / d) * 0.2; b.v[2] -= (b.p[2] / d) * 0.2; }
  }
  private stepPlayers(dt: number) {
    for (const p of this.players.values()) {
      if (!p.info.online) continue;
      if (p.mode === 'maake') { if (this.lives > 0 && this.t - p.deadT > 7 && !this.boat.capsized && !this.sunk) { this.lives--; this.revive(p); this.toast(`${p.info.name} ble fisket opp igjen. ${this.lives} redning${this.lives === 1 ? '' : 'er'} igjen`, 'rar'); } continue; }
      if (this.t - p.hurtT > 5) p.hp = Math.min(100, p.hp + (this.phase === 'natt' ? 0.8 : 2.5) * dt);
      if (p.mode === 'uti') { p.air -= dt / (this.lvl('blyhyre') ? 7 : 42 - 6 * Math.min(2, this.region)); if (p.air <= 0 && !this.sunk) { p.hp = 0; this.die(p); } } else p.air = Math.min(1, p.air + dt * 0.3);
      if (p.mode === 'dekk' && this.sea > 0.85 && Math.abs(this.boat.heel) > 0.5 && p.down <= 0 && !this.lvl('blyhyre') && this.rng.chance(dt * 0.35)) this.push(p, [Math.sign(this.boat.heel) * 1.6, 0.8, 0], 0.7, -1);
    }
  }

  // ---------- utdata ----------
  snapshot(): Snapshot {
    const b = this.boat; const pl = this.online.map((p) => ({ id: p.info.id, mode: p.mode, p: p.p, yaw: p.yaw, pitch: p.pitch, tool: p.tool, carry: p.carry, helm: p.helm, swing: p.swing, down: p.down, hp: Math.max(0, p.hp), air: clamp(p.air, 0, 1), speed: p.speed }));
    const ln = this.online.filter((p) => p.line).map((p) => { const l = p.line!; return { pid: p.info.id, s: l.s, p: l.p, tension: l.ten, power: l.power, dist: l.d, big: l.kg >= BIG_FISH_KG && !!l.fish, surge: l.surge > 0 && l.s === 'kamp', warn: l.s === 'kamp' && l.surge <= 0 && l.next < warnT(l) && l.land <= 0, land: l.land, ...(l.s === 'kamp' ? { fish: l.fish?.id, mut: l.mut, kg: l.kg, loot: l.loot ?? undefined } : {}) }; });
    const it: ItemSnap[] = this.items.map((i) => ({ id: i.id, kind: i.kind, fish: i.fish, mut: i.mut, kg: i.kg, value: i.value, frame: i.frame, p: i.p, yaw: i.yaw, roll: i.roll, alive: i.alive, stun: i.stun, by: i.by, fuse: i.fuse }));
    const d = this.draug; const dr: DraugSnap | null = d ? { p: d.p, frame: d.frame, yaw: d.yaw, copy: d.copy, reveal: d.reveal, hp: d.hp, grab: d.st === 'grep', victim: d.victim, free: d.free } : null;
    return { hk: Math.round(this.hold.reduce((a, i) => a + i.kg, 0)), n: this.n, t: this.t, sea: this.sea, day: this.day, storm: this.storm, boat: { p: b.p, q: b.q, water: clamp(b.fill, 0, 1), hull: b.hull, engine: b.engine, throttle: b.throttle, rudder: b.rudder, capsized: b.capsized, right: b.righting > 0 ? 1 : this.rightN, heel: b.heel, hold: this.hold.length }, pl, ln, it, dr, rw: this.rogue, tv: this.thief && { p: this.thief.p, yaw: this.thief.yaw, st: this.thief.st, fish: this.thief.fish }, ka: this.crate };
  }
  state(): GameState {
    return { crew: this.crew, taxed: Math.round(this.taxed), nattpris: this.phase === 'natt' ? this.nightMul : 1, departed: this.departed, v: this.v++, phase: this.phase, phaseEnd: this.phaseEnd, seed: this.seed, region: this.region, leg: this.leg, overtime: this.overtime, cash: this.cash, quota: this.harbor?.stage === 'salg' ? this.harbor.quota : this.quota, boat: this.boat.kind, lives: this.lives, route: this.route, upgrades: { ...this.up }, players: [...this.players.values()].map((p) => ({ ...p.info, stats: { ...p.info.stats } })), spots: this.spots.map((s) => ({ ...s })), harborPos: [0, 0, 0], harbor: this.harbor ? structuredClone(this.harbor) : null, awards: this.awards, caught: this.caught, best: this.best, earned: this.earned };
  }
  takeEvents() { const e = this.events; this.events = []; return e; }
  takeOrders() { const o: { pid: Pid; o: Order }[] = []; for (const p of this.players.values()) { for (const x of p.orders) o.push({ pid: p.info.id, o: x }); p.orders = []; } return o; }
  normal(x: number, z: number) { return waterNormal(this.waves, x, z, this.t, this.sea); }
}
const clean = (s: string) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Navnløs';
export { qheading };

import { BOATS, halfWidth, insideHull } from '../sim/boats';
import { FISH, MUTATIONS, fishTitle } from '../sim/content';
import { add, dist, dot, norm, qrot, sub, type Vec3 } from '../sim/math';
import type { Cmd, GameState, ItemSnap, Snapshot } from '../sim/types';
import type { LocalPlayer } from './local';
import { toLocal, toWorld } from '../sim/player';

export interface Action { key: string; text: string; cmd: Cmd; hold?: boolean }
const kr = (n: number) => `${Math.round(n)} kr`;
export const itemName = (i: ItemSnap) => (i.kind === 'mine' ? 'sjømine' : i.kind === 'vrakgods' ? 'vrakgods' : (i.flat ? 'fiskepudding av ' : i.sl !== undefined ? 'sløyd ' : '') + fishTitle(i.fish!, i.mut).toLowerCase());
export const GEARS = ['Bakk', 'Fri', 'Sakte', 'Halv', 'Full fart'] as const;
const canGut = (i: ItemSnap) => i.kind === 'fisk' && !i.alive && !i.flat && i.sl === undefined && i.gut === undefined && i.frame === 'b';
const kgText = (n: number) => `${n < 10 ? n.toFixed(1).replace('.', ',') : Math.round(n)} kg`;

/** Hva E og F gjør akkurat nå. Verten sjekker alltid på nytt. */
export function actions(lp: LocalPlayer, s: Snapshot, g: GameState, look: Vec3, eyeW: Vec3, canDock: boolean): Action[] {
  const out: Action[] = [], b = lp.body, me = s.pl.find((p) => p.id === lp.me), def = BOATS[g.boat], pl = lp.place(s, g); if (!me) return out;
  const wp = (i: ItemSnap): Vec3 => (i.frame === 'b' ? toWorld(pl, i.p) : i.p);
  const pickable = (r: number, max = 1e9) => {
    let best: ItemSnap | null = null, bs = 0.55; const feet = b.mode === 'dekk' ? toWorld(pl, b.p) : b.p;
    for (const i of s.it) { if (i.by >= 0 || i.kg > max || i.gut !== undefined) continue; const w = wp(i); if (dist(w, feet) > r) continue; const d = sub(w, eyeW), c = dot(norm(d), look), near = dist(w, feet) < 0.9 ? 0.2 : 0; const sc = c + near + (i.kind === 'mine' ? 0.15 : 0); if (sc > bs) { bs = sc; best = i; } }
    return best;
  };
  if (b.mode === 'maake') { const i = me.carry ? null : pickable(2.4, 14); if (i) out.push({ key: 'E', text: `Stjel ${itemName(i)}`, cmd: { k: 'pick', item: i.id } }); if (me.carry) out.push({ key: 'Q', text: 'Slipp byttet', cmd: { k: 'drop' } }); if (!out.length) out.push({ key: 'W', text: 'Fly dit du ser', cmd: { k: 'honk' } }, { key: 'G', text: 'Skrik', cmd: { k: 'honk' } }); return out; }
  const box = s.ka && dist(s.ka, b.mode === 'dekk' ? toWorld(pl, b.p) : b.p) < 4.6; const boxA: Action = { key: 'E', text: 'Fisk opp kassa', cmd: { k: 'kasse' } };
  if (b.mode === 'uti') {
    if (box) { out.push(boxA); return out; }
    if (s.boat.capsized) { if (dist(b.p, s.boat.p) < def.length / 2 + 2) out.push({ key: 'E', text: s.boat.right >= 1 ? 'Den kommer rundt!' : `Vipp båten rundt! ${Math.round(s.boat.right * 100)} %`, cmd: { k: 'right' } }); }
    else { const l = toLocal(pl, b.p); if (insideHull(def, l[0], l[2], -1.45)) out.push(g.upgrades.blyhyre && me.air < 0.75 ? { key: '!', text: 'Blyhyret er for tungt. Rop på noen', cmd: { k: 'honk' } } : { key: 'E', text: 'Klatre om bord', cmd: { k: 'climb' } }); }
    return out;
  }
  if (s.dr?.grab && s.dr.victim === lp.me) return [{ key: 'KLIKK', text: `Vri deg løs! ${Math.round(s.dr.free * 100)} %`, cmd: { k: 'swing' } }];
  if (b.down > 0.1) return out;
  if (me.gut) { const v = lp.knife?.v; return [{ key: 'KLIKK', text: v?.stage === 'dra' ? 'Rist musa: dra ut innvollene' : 'Hold for å kutte. Følg streken med musa', cmd: { k: 'honk' } }, { key: 'Q', text: 'Gi opp', cmd: { k: 'gutstop' } }]; }
  const tlf = s.be?.find((x) => x.k === 'tlf' && x.b > 0); if (tlf && dist(tlf.p, toWorld(pl, b.p)) < 5) out.push({ key: 'E', text: 'Svar telefonen', cmd: { k: 'svar' } });
  const line = s.ln.find((l) => l.pid === lp.me && l.s !== 'hjem'), motor = def.stations[0]!, near = (p: Vec3, r: number) => Math.hypot(p[0] - b.p[0], p[2] - b.p[2]) < r;
  const carry = me.carry ? s.it.find((i) => i.id === me.carry) : null;
  if (canDock) out.push({ key: 'R', text: 'Legg til kai og selg', cmd: { k: 'dock' } }); // egen tast, så ingen avslutter turen på refleks
  if (line && line.land > 0) { out.push({ key: 'E', text: 'Hold: hal storfisken over ripa', cmd: { k: 'klepp' }, hold: true }); return out; }
  if (box) out.push(boxA);
  if (!me.helm && !carry) for (const l of s.ln) if (l.pid !== lp.me && l.land > 0 && dist(l.p, toWorld(pl, b.p)) < 3) { out.push({ key: 'E', text: `Hold: klepp fisken til ${g.players.find((p) => p.id === l.pid)?.name ?? 'vennen'}`, cmd: { k: 'klepp' }, hold: true }); break; }
  if (!me.helm) for (const p of s.pl) if (p.id !== lp.me && p.mode === 'uti' && dist(p.p, toWorld(pl, b.p)) < 3.3) { out.push({ key: 'E', text: `Dra opp ${g.players.find((x) => x.id === p.id)?.name ?? 'vennen'}`, cmd: { k: 'pull', pid: p.id } }); break; }
  if (carry) {
    const st = def.stations.find((x) => x.id === 'kasse'); if (st && carry.kind !== 'mine' && near(st.pos, st.radius + 0.3)) out.push(carry.kg > def.holdKg ? { key: '!', text: 'For stor for kjølehylla', cmd: { k: 'honk' } } : s.boat.hold >= (g.kmax ?? 8) && !carry.flat ? { key: '!', text: 'Fullt. Den må ligge løst', cmd: { k: 'honk' } } : { key: 'E', text: `${carry.alive ? 'Legg den LEVENDE i kjølehylla' : 'Legg på is'} (${s.boat.hold}/${g.kmax ?? 8})`, cmd: { k: 'store' } });
    if (canGut(carry)) out.push({ key: 'F', text: 'Sløy den', cmd: { k: 'gut', item: carry.id } });
    out.push({ key: 'Q', text: 'Slipp', cmd: { k: 'drop' } }); return out;
  }
  if (!me.helm) { const i = pickable(2.3); if (i && !(line && line.s !== 'venter')) out.push({ key: 'E', text: i.kind === 'mine' ? 'Ta mina. Fort!' : `Ta ${itemName(i)} (${kgText(i.kg)}, ${kr(i.value)})`, cmd: { k: 'pick', item: i.id } }); if (i && canGut(i) && !line) out.push({ key: 'F', text: `Sløy ${itemName(i)}`, cmd: { k: 'gut', item: i.id } }); }
  const w = def.stations.find((x) => x.id === 'winsj'); if (w && !me.helm && near(w.pos, w.radius)) out.push({ key: 'E', text: 'Bruk vinsjen', cmd: { k: 'winch' } });
  const aim = (p: Vec3) => { const d = sub(toWorld(pl, p), eyeW); return dot(norm([d[0], 0, d[2]]), norm([look[0], 0, look[2]])) > 0.35 || Math.hypot(p[0] - b.p[0], p[2] - b.p[2]) < 0.45; };
  if (near(motor.pos, motor.radius) && (me.helm || (!line && aim(motor.pos)))) { out.push({ key: 'E', text: s.boat.engine ? 'Stopp motoren' : g.boat === 'jolle' ? 'Rykk i startsnora' : 'Start motoren', cmd: { k: 'motor' } }); if (!me.helm && !s.pl.some((p) => p.helm)) out.push({ key: 'F', text: 'Ta roret', cmd: { k: 'helm', on: true } }); }
  if (line?.s === 'venter' && !out.some((a) => a.key === 'E')) out.push({ key: 'KLIKK', text: 'Rykk i snøret av og til', cmd: { k: 'honk' } }, { key: 'Q', text: 'Sveiv inn', cmd: { k: 'drop' } });
  const ks = def.stations.find((x) => x.id === 'kasse')!; if (!me.helm && !line && s.boat.hold > 0 && near(ks.pos, ks.radius) && aim(ks.pos) && !out.some((a) => a.key === 'E')) out.push({ key: 'E', text: 'Ta ut en fisk', cmd: { k: 'take' } });
  if (me.helm) out.push({ key: 'W/S', text: `Gir: ${GEARS[Math.round(gearOf(s.boat.throttle)) + 1]}. Det står når du går`, cmd: { k: 'honk' } }, { key: 'F', text: 'Slipp roret', cmd: { k: 'helm', on: false } });
  const seen = new Set<string>(); return out.filter((a) => !seen.has(a.key) && seen.add(a.key));
}
export const gearOf = (thr: number) => (thr < -0.2 ? -1 : thr < 0.15 ? 0 : thr < 0.5 ? 1 : thr < 0.83 ? 2 : 3);
export function carryText(i: ItemSnap | undefined | null): string | null { return i ? (i.kind === 'mine' ? 'SJØMINE. Kast den!' : `${itemName(i)[0]!.toUpperCase()}${itemName(i).slice(1)}, ${kgText(i.kg)}`) : null; }
export { FISH, MUTATIONS, add, qrot, halfWidth };

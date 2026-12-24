import type { Action } from './client/interact';
import { actions, carryText } from './client/interact';
import { LocalPlayer } from './client/local';
import { clientKey, loadMeta, saveMeta } from './client/save';
import { HostSession, JoinSession, type Session } from './client/session';
import { Stage } from './client/stage';
import { GameAudio } from './audio/audio';
import { FISH, FISH_IDS } from './sim/content';
import { qheading, wrapAngle } from './sim/math';
import type { GameEvent, Snapshot, Tool } from './sim/types';
import { World } from './sim/world';
import { cleanCode } from './net/net';
import { Ui } from './ui/ui';

const canvas = document.getElementById('hav') as HTMLCanvasElement, uiRoot = document.getElementById('ui')!, meta = loadMeta(), audio = new GameAudio();
let session: Session | null = null, lp: LocalPlayer | null = null, solo = false, mode: 'meny' | 'kobler' | 'lobby' | 'spill' = 'meny', acts: Action[] = [], holdE = false, holdT = 0, lastLeg = -1, recorded = false, runKr = -1, phaseSeen = '', lastSnap: Snapshot | null = null;
const keys = new Set<string>();
const backdrop = new World(20261224, true); backdrop.join(0, meta.profile, 'bak'); // havet bak menyen
const stage = new Stage(canvas, backdrop.seed, meta.settings.quality); audio.setVolume(meta.settings.volume);

const ui = new Ui(uiRoot, {
  solo: () => { solo = true; begin(vert(meta.profile, clientKey(), true, { open: () => {}, error: fail })); session!.cmd({ k: 'start' }); go('spill'); lock(); },
  host: () => { solo = false; go('kobler', 'Gjør klar båten ...'); begin(vert(meta.profile, clientKey(), false, { open: () => { if (mode === 'kobler') go('lobby'); }, error: fail })); },
  join: (c) => join(c),
  leave: () => leave(), cmd: (c) => { audio.unlock(); session?.cmd(c); if (c.k === 'start' || c.k === 'again') lock(); },
  profile: (p) => { meta.profile = p; saveMeta(meta); },
  settings: (s) => { const q = s.quality !== stage.quality; meta.settings = s; saveMeta(meta); audio.setVolume(s.volume); if (q) stage.setQuality(s.quality); }, resume: () => lock(),
}, meta);

function vert(...a: ConstructorParameters<typeof HostSession>) { const s = new HostSession(...a); s.world.brygge = !new URLSearchParams(location.search).has('rett'); return s; } // ?rett hopper over brygga
function go(m: typeof mode, text?: string) { mode = m; ui.screen(m, text ? { text } : undefined); }
function begin(s: Session) { session?.close(); session = s; lp = s.me >= 0 ? new LocalPlayer(s.me) : null; lastLeg = -1; recorded = false; runKr = -1; phaseSeen = ''; stage.clear(); audio.unlock(); }
function join(c: string) { const code = cleanCode(c); if (code.length !== 5) { ui.error('Romkoden har fem bokstaver.'); return; } solo = false; go('kobler', `Ror mot ${code} ...`); begin(new JoinSession(code, meta.profile, clientKey(), { ready: () => { lp = new LocalPlayer(session!.me); go('lobby'); }, error: fail })); }
function leave() { session?.close(); session = null; lp = null; stage.clear(); document.exitPointerLock?.(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); go('meny'); }
function fail(t: string) { session?.close(); session = null; lp = null; stage.clear(); document.exitPointerLock?.(); mode = 'meny'; ui.error(t); }
function lock() { audio.unlock(); if (navigator.webdriver) return; /* automatiske prøver skal aldri ta den ekte musa */ try { const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* noen nettlesere krever et nytt klikk */ } }
const locked = () => document.pointerLockElement === canvas || test;
const test = new URLSearchParams(location.search).has('test');
const running = () => { const p = session?.g?.phase; return p === 'dag' || p === 'kveld' || p === 'natt' || p === 'brygge'; };

document.addEventListener('pointerlockchange', () => { if (!locked()) { keys.clear(); if (lp) lp.use = false; holdE = false; } if (mode === 'spill' && running()) ui.paused(!locked()); });
canvas.addEventListener('click', () => { if (mode === 'spill' && running() && !locked()) lock(); });
document.addEventListener('mousemove', (e) => { if (lp && locked() && running()) lp.look(e.movementX, e.movementY, meta.settings.sens, meta.settings.invertY); });
document.addEventListener('mousedown', (e) => { if (e.button !== 0 || !lp || !session || !locked() || !running()) return; primary(true); });
document.addEventListener('mouseup', (e) => { if (e.button === 0) primary(false); });
document.addEventListener('contextmenu', (e) => { if (mode === 'spill') e.preventDefault(); });
document.addEventListener('wheel', (e) => { if (lp && locked() && running()) { const t: Tool[] = ['stang', 'oese', 'klubbe']; lp.tool = t[(t.indexOf(lp.tool) + (e.deltaY > 0 ? 1 : 2)) % 3]!; } }, { passive: true });
function primary(down: boolean) {
  if (!lp) return; if (!down) { lp.use = false; return; } const me = lastSnap?.pl.find((p) => p.id === lp!.me); if (lastSnap?.dr?.grab && lastSnap.dr.victim === lp.me) { session!.cmd({ k: 'swing' }); return; } if (!me || lp.body.down > 0) return;
  if (me.gut) { lp.use = true; return; } if (me.carry && me.mode !== 'maake') { flush(); session!.cmd({ k: 'throw' }); return; } if (me.helm) return;
  if (lp.tool === 'stang' && (me.mode === 'dekk' || me.mode === 'land')) { lp.use = true; return; } flush(); session!.cmd({ k: 'swing' });
}
const flush = () => { const p = lp?.packet(1); if (p) session?.input(p); };
document.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT' || !lp || !session || !running() || !locked()) return; if (['Space', 'Tab', 'KeyF', 'Digit1', 'Digit2', 'Digit3'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  const svar = acts.find((a) => a.cmd.k === 'valg' && e.code === 'Digit' + a.key); if (svar) { session.cmd(svar.cmd); return; }
  if (e.code === 'Digit1') lp.tool = 'stang'; else if (e.code === 'Digit2') lp.tool = 'oese'; else if (e.code === 'Digit3') lp.tool = 'klubbe';
  else if (e.code === 'KeyG') session.cmd({ k: 'honk' }); else if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'KeyQ' || e.code === 'KeyR') { const k = e.code[3]!; const a = acts.find((x) => x.key === k); if (a) { flush(); session.cmd(a.cmd); if (a.hold) { holdE = true; holdT = 0.14; } } else if (k === 'Q') session.cmd({ k: 'drop' }); }
});
document.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE') holdE = false; });
const letGo = () => { keys.clear(); if (lp) { lp.use = false; lp.thr = lp.rud = 0; } holdE = false; flush(); }; // ellers står gassen på når fanen skjules
window.addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
window.addEventListener('hashchange', () => { const c = cleanCode(location.hash.slice(1)); if (c.length === 5 && mode === 'meny') ui.screen('meny', { text: c }); });
window.addEventListener('pagehide', () => session?.close());
window.addEventListener('beforeunload', (e) => { if (session && !solo && running() && !test) e.preventDefault(); });
window.addEventListener('resize', () => stage.resize());

function onEvent(e: GameEvent, s: Snapshot) {
  stage.event(e, s, lp!.me); ui.event(e, lp!.me); audio.event(e, lp!.me, stage.eyeW, lp!.body.yaw + (lp!.body.mode === 'dekk' ? qheading(s.boat.q) : 0));
  if (e.k === 'catch' && e.pid === lp!.me && e.fish) { const l = (meta.lexicon[e.fish] ??= { n: 0, maxKg: 0, muts: [] }); l.n++; l.maxKg = Math.max(l.maxKg, e.kg); if (e.mut && !l.muts.includes(e.mut)) l.muts.push(e.mut); saveMeta(meta); }
  if (e.k === 'klask' && e.by === lp!.me) lp!.shake = Math.min(0.6, lp!.shake + (e.dead ? 0.35 : 0.22)); if (e.k === 'beist' && ['svelger', 'spytter', 'treff', 'blaast'].includes(e.what)) lp!.shake = 1; if (e.k === 'sloyd' && e.hit === lp!.me) lp!.shake = 0.6; if (e.k === 'hurt' && e.pid === lp!.me) lp!.shake = Math.min(1, lp!.shake + 0.4); if (e.k === 'boom') lp!.shake = 1; if (e.k === 'brott' && e.what === 'treff') lp!.shake = 0.5 + 0.5 * Math.abs(e.side); if (e.k === 'thunder') lp!.shake = Math.max(lp!.shake, 0.25);
}
let last = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop); step(Math.min(0.1, Math.max(0.0005, (now - last) / 1000))); last = now;
}
function step(dt: number) {
  if (session) session.paused = solo && mode === 'spill' && running() && !locked();
  const s = session?.frame(dt), g = session?.g;
  if (!session || !lp || !s || !g) {
    if (session) lastSnap = null; for (let a = dt; a > 0; a -= 1 / 60) backdrop.step(Math.min(a, 1 / 60)); backdrop.takeEvents(); backdrop.takeOrders(); backdrop.missionOut = []; backdrop.boat.hull = 1; const b = backdrop.snapshot(), bg = backdropState; stage.frame(b, bg, 0, null, dt, 0);
    audio.update({ s: b, g: bg, me: 0, ear: stage.eyeW, earYaw: 0, line: null, reeling: false, underwater: false, menu: true }, dt); return;
  }
  lastSnap = s; { const q = session.orders.splice(0); q.forEach((o, i) => lp!.order(q.length > 4 && i < q.length - 2 && !o.p ? { ...o, push: undefined } : o)); } // fanen har sovet: ikke ta igjen alle dyttene på en gang
  if (mode === 'lobby' || mode === 'kobler') { if (g.phase !== 'lobby') { go('spill'); if (!locked()) ui.paused(true); } else { if (mode === 'kobler' && !solo && session.code) go('lobby'); ui.lobby({ code: session.code, link: session.code ? `${location.origin}${location.pathname}#${session.code}` : null, g, me: lp.me }); } }
  if (g.phase !== phaseSeen) { const was = phaseSeen; phaseSeen = g.phase; if (!running()) { document.exitPointerLock?.(); keys.clear(); lp.use = false; ui.paused(false); } else if (['', 'havn', 'lobby', 'tap', 'seier', 'brygge'].includes(was)) { recorded = false; if (mode === 'spill' && !locked()) { lock(); setTimeout(() => { if (running() && !locked()) ui.paused(true); }, 350); } } }
  if (g.leg !== lastLeg) { if (g.leg < lastLeg) runKr = -1; lastLeg = g.leg; }
  if ((g.phase === 'tap' || g.phase === 'seier') && !recorded) { recorded = true; if (runKr < 0) meta.runs++; if (g.phase === 'seier') meta.wins++; meta.earned += Math.max(0, g.earned - Math.max(0, runKr)); runKr = g.phase === 'tap' ? -1 : g.earned; /* overtid etter seier er samme tur */ meta.bestKr = Math.max(meta.bestKr, g.earned); saveMeta(meta); }
  const me = s.pl.find((p) => p.id === lp!.me); const b = lp.body, helm = !!me?.helm, k = (c: string) => (keys.has(c) ? 1 : 0), fwd = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), str = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
  lp.ctl.x = str; lp.ctl.z = -fwd; lp.ctl.jump = keys.has('Space'); lp.ctl.run = keys.has('ShiftLeft') || keys.has('ShiftRight'); lp.thr = helm ? Math.max(-1, Math.min(1, fwd)) : 0; lp.rud = helm ? Math.max(-1, Math.min(1, str)) : 0;
  const carry = me?.carry ? s.it.find((i) => i.id === me.carry) : null;
  if (running() && me) {
    const cut = lp.gut(dt, s, stage.boatV, s.boat.throttle); if (cut === 'glipp') session.cmd({ k: 'gutslip' }); else if (cut === 'ferdig') session.cmd({ k: 'gutdone', q: lp.knife!.v.q, yaw: b.yaw });
    lp.step(dt, s, g, stage.waves, stage.boatV, helm, carry?.kg ?? 0); if (lp.plask) { lp.plask = false; stage.env.splash([b.p[0], stage.water(b.p[0], b.p[2], s), b.p[2]], 1.6); } const p = lp.packet(dt); if (p) session.input(p);
  } else { b.p = me ? [...me.p] : b.p; if (session.orders.length === 0) { const p = lp.packet(dt); if (p) session.input(p); } }
  stage.frame(s, g, lp.me, lp, dt, meta.settings.tilt);
  const line = s.ln.find((l) => l.pid === lp!.me) ?? null, dist = Math.hypot(s.boat.p[0], s.boat.p[2]); const speed = Math.hypot(stage.boatV[0], stage.boatV[2]), canDock = running() && !!g.departed && dist < 12.5 && speed < 3.4 && !s.boat.capsized;
  acts = running() ? actions(lp, s, g, stage.look, stage.eyeW, canDock) : []; if (holdE) { holdT -= dt; const a = acts.find((x) => x.key === 'E' && x.hold); if (!a) holdE = false; else if (holdT <= 0) { holdT = 0.14; session.cmd(a.cmd); } }
  const yawW = b.yaw + (b.mode === 'dekk' ? qheading(s.boat.q) : 0), at = stage.eyeW, brg = Math.atan2(-(0 - at[0]), -(0 - at[2])), earU = at[1] < stage.water(at[0], at[2], s) - 0.05;
  let kg = s.hk ?? 0; for (const i of s.it) if (i.frame === 'b') kg += i.kg; for (const p of s.pl) if (p.mode === 'dekk') kg += 70; if (s.ik?.frame === 'b') kg += 95; if (s.dr?.frame === 'b') kg += 70; // vekta lyver ikke om hvem som er om bord
  if (mode === 'spill') ui.hud({ me: lp.me, s, g, pl: { ...(me ?? s.pl[0]!), tool: lp.tool }, line, draug: s.dr, prompt: acts.map((a) => ({ key: a.key, text: a.text })), mission: session.mission, knife: lp.knife?.v ?? null, code: solo ? null : session.code, turn: turnOf(line, yawW, at), carryText: carryText(carry), carryKr: carry?.value ?? 0, heading: -yawW, wave: waveIn(s, yawW), harborBearing: wrapAngle(yawW - brg), harborDist: Math.hypot(at[0], at[2]), sonar: helm ? g.spots.map((x) => ({ a: wrapAngle(qheading(s.boat.q) - Math.atan2(-(x.p[0] - s.boat.p[0]), -(x.p[2] - s.boat.p[2]))), d: Math.hypot(x.p[0] - s.boat.p[0], x.p[2] - s.boat.p[2]), kind: x.kind })) : null, field: running() && !!g.departed && speed < 3 && b.mode === 'dekk' ? fieldText(g, s) : null, weight: kg, ping: session.ping, canDock, locked: locked() || !running() });
  for (const e of session.events.splice(0)) onEvent(e, s);
  audio.update({ s, g, me: lp.me, ear: at, earYaw: yawW, line, reeling: lp.use, underwater: earU, menu: mode !== 'spill' }, dt);
}
/** Hvilken vei man bør legge stanga: mot den veien fisken løper. */
function turnOf(l: Snapshot['ln'][number] | null, yaw: number, at: number[]) { if (!l || l.s !== 'kamp' || !l.surge || !l.run) return 0; const off = wrapAngle(yaw - Math.atan2(-(l.p[0] - at[0]!), -(l.p[2] - at[2]!))); return off * l.run > 0.32 ? 0 : -l.run; }
function waveIn(s: Snapshot, yaw: number) { const w = s.rw; if (!w || w.hit) return null; return { a: wrapAngle(yaw - Math.atan2(w.dx, w.dz)), s: (w.dx * s.boat.p[0] + w.dz * s.boat.p[2] - w.d) / 8.5 }; }
function fieldText(g: { spots: { p: number[]; r: number; rich: number; kind: string }[] }, s: Snapshot) {
  const f = g.spots.find((x) => Math.hypot(x.p[0]! - s.boat.p[0], x.p[2]! - s.boat.p[2]) < x.r + 6); if (!f) return 'Dødt vann. Finn måker';
  return (f.kind === 'vrak' ? 'Vrak' : 'Fiskefelt') + (f.rich > 0.75 ? '. Det koker' : f.rich > 0.45 ? '. God fangst' : '. Snart tomt');
}
const backdropState = backdrop.state(); go('meny');
const hash = cleanCode(location.hash.slice(1)); if (hash.length === 5) { ui.screen('meny', { text: hash }); }
if (test) Object.assign(window, { sh: { get session() { return session; }, get lp() { return lp; }, stage, ui, keys, step, meta, FISH, FISH_IDS, join, primary, get acts() { return acts; }, get snap() { return lastSnap; } } });
requestAnimationFrame(loop);

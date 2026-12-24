// Testside for UI og lyd: /dev-ui.html?s=<skjerm>&bg=lys|storm&n=<spillere>. Brukes ikke av spillet.
import { Ui } from './ui';
import type { HudData, MetaSave, UiCallbacks } from './api';
import type { Cmd, GameEvent, GameState, LineSnap, PInfo, PlayerSnap, SaleLine, Snapshot } from '../sim/types';
import { FISH, FISH_IDS, fishTitle, type FishId, type Mutation } from '../sim/content';

const q = new URLSearchParams(location.search), s = q.get('s') ?? 'meny', n = +(q.get('n') ?? 3), dark = q.get('bg') === 'storm' || s === 'natt';
const cv = document.getElementById('hav') as HTMLCanvasElement, c = cv.getContext('2d')!; cv.width = 960; cv.height = 540;
{ const g = c.createLinearGradient(0, 0, 0, 540), k = dark ? ['#0a1118', '#1d2a33', '#0b2029', '#04131a'] : ['#4d9ddb', '#e4f5f7', '#1f86a0', '#0a5a6c']; g.addColorStop(0, k[0]!); g.addColorStop(.37, k[1]!); g.addColorStop(.375, k[2]!); g.addColorStop(1, k[3]!); c.fillStyle = g; c.fillRect(0, 0, 960, 540);
  for (let i = 0; i < 900; i++) { const y = 205 + 335 * Math.random() ** .8, w = (y - 195) * .12 * Math.random(); c.fillStyle = dark ? `rgba(150,190,200,${Math.random() * .12})` : `rgba(255,252,220,${Math.random() * .8})`; c.fillRect(Math.random() * 960, y, w, 1 + w * .1); } }

const names = ['Kåre', 'Bjørn-Tore', '<b>Hacker</b>', 'Ane'], hats = ['sydvest', 'badeand', 'bøtte', 'krone'] as const;
const stat = (i: number) => ({ fish: 7 - i, kr: 812 - i * 190, overboard: i * 2, pushed: i === 1 ? 4 : 0, slaps: 3 + i * 5, lost: i, bails: 22 - i * 6, snapped: i, deaths: i === 2 ? 2 : 0, stolen: i === 2 ? 3 : 0, honks: 12 * i, hurt: 3 });
const players: PInfo[] = Array.from({ length: n }, (_, i) => ({ id: i, name: names[i]!, hat: hats[i]!, color: i, ready: i !== 2, online: true, stats: stat(i) }));
const snapP = (i: number, o: Partial<PlayerSnap> = {}): PlayerSnap => ({ id: i, mode: 'dekk', p: [0, 0, i], yaw: 0, pitch: 0, tool: 'stang', carry: 0, helm: false, swing: 0, down: 0, hp: 100 - i * 30, air: 1, speed: 0, ...o });
const line = (o: Partial<LineSnap>): LineSnap => ({ pid: 0, s: 'kamp', p: [0, 0, -12], tension: .4, power: 0, dist: 14, big: false, surge: false, land: 0, ...o });
const sale = (): SaleLine[] => (['torsk', 'sild', 'sei', 'uer', 'makrell', 'kveite', 'torsk', 'breiflabb', 'manefisk', 'laks'] as FishId[]).map((f, i) => { const m: Mutation | null = i === 3 ? 'gyllen' : null, kg = (FISH[f].kg[0] + FISH[f].kg[1]) / 2; return { title: fishTitle(f, m), kg, kr: Math.round(kg * FISH[f].price * (m ? 5 : 1) * (1 + i * .05) / 4), combo: 1 + i * .05, rarity: FISH[f].rarity, fish: f, mut: m, by: names[i % n]! }; });

const g: GameState = { v: 1, phase: 'dag', phaseEnd: 200, seed: 42, region: 0, leg: 0, overtime: 0, cash: 212, quota: 350, boat: q.has('sjark') ? 'sjark' : 'jolle', lives: 1, route: 'fiskefelt', upgrades: { dobbelkrok: 1 }, players, spots: [], harborPos: [0, 0, 0], harbor: null, awards: [], caught: 14, best: { title: 'Gyllen uer', kr: 788 }, earned: 2388 };
const snap: Snapshot = { n: 1, t: 8, sea: .5, day: .3, storm: dark ? .9 : 0, boat: { p: [0, 0, 0], q: [0, 0, 0, 1], water: .28, hull: .82, engine: true, throttle: .5, rudder: 0, capsized: false, right: 0, heel: .2, hold: 4 }, pl: players.map((p) => snapP(p.id, p.id === 1 ? { mode: 'uti', air: .3 } : {})), ln: [], it: [{ id: 1, kind: 'fisk', fish: 'torsk', kg: 8, value: 96, frame: 'b', p: [0, 0, 0], yaw: 0, roll: 0, alive: true, stun: false, by: -1 }], dr: null };
const d: HudData = { me: 0, s: snap, g, pl: snap.pl[0]!, line: null, draug: null, prompt: [], mission: null, carryText: null, carryKr: 0, heading: .4, harborBearing: .5, harborDist: 243, sonar: null, weight: 312, ping: 40, canDock: false, locked: true };
const meta: MetaSave = { profile: { name: s === 'ny' ? '' : 'Kåre', hat: 'sydvest' }, settings: { sens: 1, volume: .8, quality: 'middels', tilt: .5, invertY: false }, earned: s === 'ny' ? 0 : 3400, runs: s === 'ny' ? 0 : 6, wins: s === 'ny' ? 0 : 1, bestKr: 4120, lexicon: {} };
if (s !== 'ny') for (const f of FISH_IDS.slice(0, q.has('alle') ? 12 : 8)) if (f !== 'uer') meta.lexicon[f] = { n: 1 + FISH_IDS.indexOf(f), maxKg: FISH[f].kg[1] * .8, muts: f === 'torsk' ? ['gyllen', 'eksplosiv'] : [] };

const log: unknown[] = []; const call = (k: string) => (...a: unknown[]) => { log.push([k, ...a]); console.log(k, JSON.stringify(a)); };
const cb: UiCallbacks = { solo: call('solo'), host: call('host'), join: call('join'), leave: () => { call('leave')(); ui.screen('meny'); }, profile: call('profile'), settings: call('settings'), resume: () => { call('resume')(); d.locked = true; },
  cmd: (x: Cmd) => { call('cmd')(x); const H = g.harbor; if (H && x.k === 'vote') H.votes = { ...H.votes, 0: x.i }; if (H && x.k === 'buy') { H.bought = [...H.bought, x.id]; g.cash -= 80; } } };
const ui = new Ui(document.getElementById('ui')!, cb, meta); if (s === 'invitert') ui.screen('meny', { text: 'TORSK' });
Object.assign(window, { ui, g, d, log, snap });
const ev = (e: GameEvent, ms = 0) => setTimeout(() => ui.event(e, 0), ms);
const grab = (fish: FishId, mut: Mutation | null, kg: number, kr: number, pid = 0): GameEvent => ({ k: 'catch', pid, item: 1, title: fishTitle(fish, mut), kg, kr, rarity: FISH[fish].rarity, fish, mut, p: [0, 0, 0] });
const harbor = (stage: 'salg' | 'oppgradering' | 'butikk' | 'rute') => { g.phase = 'havn'; const sl = sale(), total = sl.reduce((a, l) => a + l.kr, 0) + 120; g.harbor = { stage, sale: sl, bonus: [{ text: 'Fagforening: Bjørn-Tore falt', kr: 40 }, { text: 'Hemmelig oppdrag', kr: 80 }], total, cashBefore: 212, quota: q.has('fail') ? 9000 : 1100, offers: ['dobbelkrok', 'kjedelyn', 'flytekork'], routes: ['fiskefelt', 'storm', 'mysterium'], shop: ['sjark', 'reparasjon', 'agn', 'livboye'], bought: stage === 'butikk' ? ['agn'] : [], votes: stage === 'salg' ? {} : { 1: 1, 2: 1 }, reason: 'kai' }; if (stage !== 'salg') g.cash = 640; };

switch (s) {
  case 'meny': case 'ny': case 'invitert': break;
  case 'plansje': case 'instruks': case 'spaker': setTimeout(() => ([...document.querySelectorAll('.strimler button')] as HTMLElement[])[{ plansje: 0, instruks: 1, spaker: 2 }[s]]!.click()); break;
  case 'kobler': ui.screen('kobler', { text: 'Leter etter verten i skodda' }); break;
  case 'lobby': case 'gjest': g.phase = 'lobby'; ui.screen('lobby'); ui.lobby({ code: q.get('kode') ?? 'TORSK', link: location.href, g, me: s === 'gjest' ? 1 : 0 }); break;
  case 'feil': ui.screen('spill'); ui.error('Verten forsvant. Antakelig over bord.'); break;
  default: ui.screen('spill');
}
if (s === 'hud') { d.prompt = [{ key: 'E', text: 'Start motoren' }, { key: 'F', text: 'Ta roret' }]; d.mission = { id: 'dytt', n: 0, done: false }; ev({ k: 'toast', text: 'Lekkasje. Finn øsekaret', tone: 'ille' }); ev({ k: 'toast', text: 'Bjørn-Tore er om bord igjen. Våt', tone: 'bra' }, 200); ev(grab('torsk', null, 8.2, 115, 1), 200); ev(grab('kveite', null, 88, 1320, 2), 300); }
if (s === 'ror') { d.pl = snapP(0, { helm: true }); d.sonar = [{ a: .5, d: 30, kind: 'fisk' }, { a: -1.2, d: 62, kind: 'fisk' }, { a: 2.6, d: 48, kind: 'vrak' }]; d.canDock = true; d.prompt = [{ key: 'E', text: 'Legg til kai' }]; g.boat = 'sjark'; d.harborBearing = -1.9; }
if (s === 'lader') d.line = line({ s: 'lader', power: .7 });
if (s === 'napp') d.line = line({ s: 'napp' });
if (s === 'kamp') d.line = line({ tension: .42 });
if (s === 'brott') d.wave = { a: 1.2, s: 5.2 };
if (s === 'varsel') d.line = line({ tension: .3, warn: true });
if (s === 'surge') d.line = line({ tension: .86, surge: true });
if (s === 'klepp') { d.line = line({ tension: .6, big: true, dist: 3, land: .45 }); }
if (s === 'fangst') { ev(grab((q.get('f') as FishId) ?? 'uer', (q.get('m') as Mutation) ?? null, 5.2, 218), 100); d.carryText = 'Uer, 5,2 kg'; d.carryKr = 218; }
if (s === 'natt') { g.phase = 'natt'; g.phaseEnd = 100; d.draug = { p: [0, 0, 0], frame: 'b', yaw: 0, copy: 1, reveal: .4, hp: 1, grab: false, victim: -1, free: 0 }; ev({ k: 'phase', phase: 'natt' }, 50); ev({ k: 'draug', what: 'kommer' }, 100); ev({ k: 'kr', n: 40, text: 'Fagforening' }, 700); }
if (s === 'kveld') { g.phase = 'kveld'; g.phaseEnd = 23; ev({ k: 'phase', phase: 'kveld' }, 50); }
if (s === 'maake') { d.pl = snapP(0, { mode: 'maake', hp: 0 }); d.prompt = [{ key: 'Klikk', text: 'Skrik' }, { key: 'E', text: 'Stjel fisk' }]; }
if (s === 'kantret') { Object.assign(snap.boat, { capsized: true, right: .35, heel: 2.8, water: .8, hull: .3 }); d.pl = snapP(0, { mode: 'uti', air: .25, hp: 28 }); d.prompt = [{ key: 'E', text: 'Vend båten' }]; }
if (s === 'salg' || s === 'oppgradering' || s === 'butikk' || s === 'rute') harbor(s);
if (s === 'tap' || s === 'seier') { g.phase = s; g.awards = [{ title: 'Årets anker', name: names[0]!, text: 'Mistet mest, klaget mest' }, { title: 'Klaskekongen', name: names[1]!, text: 'Slo venner 8 ganger. Fisken slapp unna' }, { title: 'Sjøsyk', name: names[2]!, text: 'Fire turer i vannet, ingen med vilje' }, { title: 'Tutemester', name: names[n - 1]!, text: 'Tutet 24 ganger. Alle hørte det' }].slice(0, Math.max(2, n + 1)); }
if (s === 'pause') d.locked = false;
const loop = () => { if (!q.has('frys')) { snap.t = 8 + performance.now() / 1000; if (!snap.boat.capsized) snap.boat.heel = Math.sin(performance.now() / 900) * .3; } ui.hud(d); requestAnimationFrame(loop); };
if (!['meny', 'ny', 'invitert', 'plansje', 'instruks', 'spaker', 'kobler', 'lobby', 'gjest', 'feil'].includes(s)) loop();

// ---------- lydtest: rendrer lyder uten høyttaler og måler dem. Kjør window.lydtest() ----------
interface Maal { navn: string; topp: number; rms: number; sek: number; hopp: number; feil: string }
async function lydtest(): Promise<Maal[]> {
  const { GameAudio } = await import('../audio/audio'), { Synth } = await import('../audio/synth'), out: Maal[] = [], sr = 44100;
  const meas = (navn: string, b: AudioBuffer, wantEnd = true) => {
    let topp = 0, sum = 0, last = 0, hopp = 0, bad = 0; for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); let p = 0; for (let i = 0; i < x.length; i++) { const v = x[i]!; if (!Number.isFinite(v)) { bad++; continue; } const a = Math.abs(v); if (a > topp) topp = a; if (a > .003) last = Math.max(last, i); sum += v * v; if (i > x.length - 60 || i < 60) hopp = Math.max(hopp, Math.abs(v - p)); p = v; } }
    const sek = last / sr, dur = b.length / sr; out.push({ navn, topp: +topp.toFixed(3), rms: +Math.sqrt(sum / (last * 2 || 1)).toFixed(4), sek: +sek.toFixed(2), hopp: +hopp.toFixed(3), feil: [bad ? 'NaN' : '', topp > .99 ? 'KLIPP' : '', topp < .02 ? 'STILLE' : '', wantEnd && sek > dur - .05 ? 'SLUTTER IKKE' : ''].filter(Boolean).join(' ') });
  };
  const one: [string, number, (s: InstanceType<typeof Synth>, t: number) => void][] = [
    ['klikk', 1, (s, t) => s.klikk(s.ui, t)], ['feil', 1, (s, t) => s.feil(s.ui, t)], ['kasse0', 1, (s, t) => s.kasse(s.ui, t, 0)], ['kasse12', 1, (s, t) => s.kasse(s.ui, t, 12)], ['storkasse', 3, (s, t) => s.storkasse(s.ui, t, 6)], ['stempel', 1.5, (s, t) => s.stempel(s.ui, t)], ['fanfare', 4, (s, t) => s.fanfare(s.ui, t)], ['tap', 4, (s, t) => s.tap(s.ui, t)],
    ['napp', 1.5, (s, t) => s.napp(s.ui, t)], ['sitter', 1, (s, t) => s.hooked(s.ui, t)], ['ryk', 2, (s, t) => s.snap(s.ui, t)], ['stakk', 2, (s, t) => s.escaped(s.ui, t)], ['fangst0', 2, (s, t) => s.catch(s.ui, t, 0, false)], ['fangst3', 4, (s, t) => s.catch(s.ui, t, 3, true)], ['kast', 1, (s, t) => s.whoosh(s.ui, t, .4, true)],
    ['plopp', 1, (s, t) => s.splash(s.world, t, .25)], ['plask8', 5, (s, t) => s.splash(s.world, t, 8)], ['slag venn', 1, (s, t) => s.hit(s.world, t, 'spiller')], ['slag fisk', 1, (s, t) => s.hit(s.world, t, 'fisk')], ['slag draug', 2, (s, t) => s.hit(s.world, t, 'draug')], ['sprell', 1, (s, t) => s.flop(s.world, t, 1)], ['skrik', 1.5, (s, t) => s.hurt(s.world, t, 0)], ['over bord', 1.5, (s, t) => s.overboard(s.world, t, 1)],
    ['tut0', 2, (s, t) => s.honk(s.world, t, 0)], ['tut2', 2, (s, t) => s.honk(s.world, t, 2)], ['måke', 2, (s, t) => s.squawk(s.world, t)], ['øs', 1.5, (s, t) => s.bail(s.world, t)], ['motor på', 2, (s, t) => s.engineTry(s.world, t, true)], ['motor nei', 3, (s, t) => s.engineTry(s.world, t, false)], ['stopp', 3, (s, t) => s.stall(s.world, t)], ['knirk', 2, (s, t) => s.creak(s.world, t, .5)], ['kantring', 6, (s, t) => s.capsize(s.world, t)], ['synker', 5, (s, t) => s.sink(s.world, t)], ['lekkasje', 1.5, (s, t) => s.leak(s.world, t)],
    ['torden', 8, (s, t) => s.thunder(s.world, t)], ['smell', 5, (s, t) => s.boom(s.world, t)], ['strøm', 1.5, (s, t) => s.zap(s.world, t)], ['bjelle', 3, (s, t) => s.bell(s.world, t)], ['tåkelur', 4, (s, t) => s.fog(s.world, t)], ['hvisk', 4, (s, t) => s.whisper(s.world, t)], ['hyl', 2.5, (s, t) => s.shriek(s.world, t)], ['knurr', 4, (s, t) => s.growl(s.world, t)], ['hjerte', 1.5, (s, t) => s.heart(s.ui, t, .6)], ['død', 4, (s, t) => s.death(s.ui, t)],
  ];
  for (const [navn, sek, f] of one) { const c = new OfflineAudioContext(2, sr * sek, sr), s = new Synth(c); f(s, .02); meas(navn, await c.startRendering()); }
  const scene = async (navn: string, sek: number, set: (o: Parameters<InstanceType<typeof GameAudio>['update']>[0], t: number, a: InstanceType<typeof GameAudio>) => void) => {
    const c = new OfflineAudioContext(2, sr * sek, sr), a = new GameAudio(c); a.setVolume(1); const gg = structuredClone(g), ss = structuredClone(snap); ss.boat.engine = false; ss.it = []; const o = { s: ss, g: gg, me: 0, ear: [0, 1.6, 0] as [number, number, number], earYaw: 0, line: null as LineSnap | null, reeling: false, underwater: false, menu: false };
    for (let t = 0; t < sek; t += 1 / 60) { a.clock = t; ss.t = t; ss.boat.heel = Math.sin(t * 1.3) * (.1 + ss.storm * .4); set(o, t, a); a.update(o, 1 / 60); } meas(navn, await c.startRendering(), false);
  };
  await scene('stille dag', 8, (o) => { o.s.storm = 0; o.s.sea = .35; }); await scene('dag med motor', 8, (o) => { o.s.storm = 0; o.s.sea = .5; o.s.boat.engine = true; o.s.boat.throttle = 1; });
  await scene('kamp mot ryk', 6, (o, t) => { o.s.storm = 0; o.reeling = true; o.line = line({ tension: t / 6 }); }); await scene('meny', 16, (o) => { o.menu = true; o.s.storm = 0; }); await scene('havn', 16, (o) => { o.g.phase = 'havn'; o.s.storm = 0; });
  await scene('natt draug', 12, (o) => { o.g.phase = 'natt'; o.s.storm = .4; o.s.dr = { p: [1, 0, 2], frame: 'b', yaw: 0, copy: 1, reveal: 0, hp: 1, grab: false, victim: -1, free: 0 }; }); await scene('under vann', 6, (o) => { o.underwater = true; o.s.pl[0]!.mode = 'uti'; o.s.pl[0]!.air = .1; });
  await scene('alt på en gang', 10, (o, t, a) => { o.g.phase = 'natt'; o.s.storm = 1; o.s.sea = 1; o.s.boat.engine = true; o.s.boat.throttle = 1; o.s.boat.water = .8; o.line = line({ tension: .9 }); o.reeling = true; const p: [number, number, number] = [1, 0, -1]; if (Math.floor(t * 60) % 6 === 0) for (const e of [{ k: 'boom', p }, { k: 'thunder' }, { k: 'capsize' }, { k: 'honk', pid: 1, p }, { k: 'honk', pid: 2, p }, { k: 'hit', p, by: 0, what: 'spiller' }, { k: 'splash', p, big: 8 }, grab('hakjerring', 'gyllen', 200, 4000)] as GameEvent[]) a.event(e, 0, o.ear, 0); });
  return out;
}
Object.assign(window, { lydtest });

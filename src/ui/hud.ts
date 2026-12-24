// HUD i spill. update() kalles hver bilderute, så alt går via B-klassen som bare rører DOM ved endring.
import type { HudData } from './api';
import { grade } from '../sim/sloy';
import { GEARS, gearOf } from '../client/interact';
import { MISSIONS, PLAYER_COLORS, REGIONS } from '../sim/content';
import { icon } from './art';
import { B, b, clock, h, kg, kick, kr, num } from './dom';

const DEG = 180 / Math.PI, STEP = .22; // rem per grad på målebåndet
const DIR: [number, string][] = [[0, 'N'], [45, 'NØ'], [90, 'Ø'], [135, 'SØ'], [180, 'S'], [225, 'SV'], [270, 'V'], [315, 'NV']];
const arc = (r: number, a0: number, a1: number, cx = 100, cy = 100) => { const p = (a: number) => `${(cx + Math.sin(a / DEG) * r).toFixed(2)} ${(cy - Math.cos(a / DEG) * r).toFixed(2)}`; return `M${p(a0)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${p(a1)}`; };
const ticks = (r0: number, r1: number, from: number, to: number, step: number) => { let s = ''; for (let a = from; a <= to; a += step) { const l = a % 30 === 0 ? r1 - 6 : r1; s += `M${(100 + Math.sin(a / DEG) * r0).toFixed(1)} ${(100 - Math.cos(a / DEG) * r0).toFixed(1)}L${(100 + Math.sin(a / DEG) * l).toFixed(1)} ${(100 - Math.cos(a / DEG) * l).toFixed(1)}`; } return s; };

const HTML = `
<div class="skygge hurt"></div><div class="skygge lavt"></div><div class="skygge vann"></div><div class="skygge draug"></div>
<div class="sikte"><i></i></div>
<svg class="lading" viewBox="0 0 200 200"><path class="bak" d="${arc(62, 120, 240)}" pathLength="100"/><path class="fyll" d="${arc(62, 240, 120)}" pathLength="100"/></svg>
<div class="napp"><b>Napp!</b><span>Klikk nå</span></div>
<div class="kamp">
  <svg viewBox="0 0 200 118"><path class="bak" d="${arc(84, -88, 88)}"/><path class="spor" d="${arc(84, -88, 88)}"/><path class="fare" d="${arc(84, 44, 88)}"/><path class="fyll" d="${arc(84, -88, 88)}" pathLength="100"/><g class="nål"><path d="M100 104L95 30L100 10L105 30Z"/></g><circle cx="100" cy="100" r="9"/></svg>
  <b class="ord"></b><span class="dist"></span>
  <div class="klepp"><span></span><i></i></div><div class="mot"><i></i><b></b></div>
</div>
<div class="vipp"><i></i><b></b></div><section class="prat"><b class="hvem">Selmer</b><p><span></span><i></i></p></section><section class="gjøremål"><h3>Før dere drar</h3><ol></ol><small></small></section><div class="sløy"><h4></h4><div class="stang"><i></i></div><p><b></b><span></span></p></div>
<section class="seddel">
  <h3 class="sted"></h3><div class="fase"><span class="ik"></span><b class="tid"></b><small class="til"></small></div>
  <div class="kvote"><p><b class="kasse-kr"></b><span class="av-kr"></span></p><div class="stang"><i class="dekk"></i><i class="har"></i></div><small class="ombord"></small></div><div class="pluss"></div>
</section>
<section class="oppdrag"><small>Hemmelig</small><p></p><span></span></section>
<section class="neste"><small></small><b></b><p></p></section>
<div class="kompass"><div class="band"></div><i class="pil"></i><div class="fyr"><span>${icon('havn')}</span></div><small class="havnavstand"></small></div><div class="felt"></div><div class="brott"><i></i><b></b></div>
<ul class="folk"></ul>
<section class="kropp-båt">
  <svg class="lodd" viewBox="0 0 200 200">
    <circle class="ring" cx="100" cy="100" r="96"/><circle class="glass" cx="100" cy="100" r="80"/><clipPath id="sh-glass"><circle cx="100" cy="100" r="80"/></clipPath>
    <path class="rød" d="${arc(88, 28, 60)}${arc(88, -60, -28)}"/><path class="strek" d="${ticks(94, 86, -60, 60, 10)}"/>
    <g clip-path="url(#sh-glass)"><path class="sjø" d="M-20 108q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0V220H-20z"/>
      <g class="båt"><path class="mast" d="M100 100V26"/><path class="vimpel" d="M101 27l20 7-20 7z"/><g class="hus"><path d="M74 88V54h52v34z"/><path class="rute" d="M82 62h14v12H82zM104 62h14v12h-14z"/></g>
        <path class="skrog" d="M44 82H156Q152 130 100 136 48 130 44 82z"/><clipPath id="sh-skrog"><path d="M53 86H147Q142 124 100 128 58 124 53 86z"/></clipPath><path class="innside" d="M53 86H147Q142 124 100 128 58 124 53 86z"/>
        <g clip-path="url(#sh-skrog)"><g class="inni"><path d="M-20 100q15-5 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0V280H-20z"/></g></g><path class="ripe" d="M42 82H158"/></g></g>
    <circle class="kant" cx="100" cy="100" r="80"/>
  </svg>
  <dl><div class="v"><dt>Vann</dt><dd></dd></div><div class="s"><dt>Skrog</dt><dd></dd></div><div class="l"><dt>Last</dt><dd></dd></div><div class="k"><dt>På is</dt><dd></dd></div><div class="m"><dt>Motor</dt><dd></dd></div></dl>
</section>
<div class="bunn"><div class="tips"></div>
  <div class="kropp"><div class="måler hp"><span>Kropp</span><i></i></div><div class="måler luft"><span>Luft</span><i></i></div></div>
  <ol class="belte">${[['stang', 'Stang'], ['oese', 'Øsekar'], ['klubbe', 'Klubbe']].map(([k, t], i) => `<li data-t="${k}"><em>${i + 1}</em><span class="ik">${icon(k!)}</span><b>${t}</b></li>`).join('')}</ol>
  <div class="måkeskilt"><b>Du er en måke nå</b><p>Det var ikke planen. Vennene dine kan fortsatt berge dagen. Du kan fortsatt skrike.</p></div>
</div>
<div class="høyre"><section class="ekko"><canvas width="220" height="220"></canvas><span class="dymo">Ekkolodd</span></section><section class="prislapp"><b></b><span></span></section></div>
<div class="kantret"><b>Båten ligger opp ned</b><span>Svøm til kjølen og vend den sammen</span><div class="stang"><i></i></div></div>`;

export class Hud {
  el = h('div', { class: 'hud av', html: HTML });
  private q = <T extends Element = HTMLElement>(s: string) => b<T>(this.el, s);
  private n = {
    hurt: this.q('.hurt'), low: this.q('.lavt'), sea: this.q('.skygge.vann'), draug: this.q('.skygge.draug'), sikte: this.q('.sikte'), lad: this.q('.lading'), ladF: this.q('.lading .fyll'),
    nes: this.q('.neste'), nesN: this.q('.neste small'), nesB: this.q('.neste b'), nesP: this.q('.neste p'), prat: this.q('.prat'), pratB: this.q('.prat .hvem'), pratT: this.q('.prat span'), pratR: this.q('.prat i'), gj: this.q('.gjøremål'), gjL: this.q('.gjøremål ol'), gjS: this.q('.gjøremål small'),
    napp: this.q('.napp'), kamp: this.q('.kamp'), kF: this.q('.kamp .fyll'), nål: this.q('.kamp .nål'), ord: this.q('.ord'), dist: this.q('.dist'), klepp: this.q('.klepp'), kleppT: this.q('.klepp span'), kleppF: this.q('.klepp i'),
    seddel: this.q('.seddel'), sted: this.q('.sted'), fase: this.q('.fase'), fik: this.q('.fase .ik'), tid: this.q('.tid'), til: this.q('.til'), har: this.q('.kasse-kr'), av: this.q('.av-kr'), fHar: this.q('.har'), fDekk: this.q('.dekk'), omb: this.q('.ombord'), kvote: this.q('.kvote'),
    opp: this.q('.oppdrag'), oppT: this.q('.oppdrag p'), oppN: this.q('.oppdrag span'), band: this.q('.band'), fyr: this.q('.fyr'), havn: this.q('.havnavstand'), felt: this.q('.felt'), br: this.q('.brott'), brI: this.q('.brott i'), brB: this.q('.brott b'), komp: this.q('.kompass'), folk: this.q('.folk'),
    båt: this.q('.båt'), inni: this.q('.inni'), hus: this.q('.hus'), lodd: this.q('.kropp-båt'), v: this.q('.v dd'), vb: this.q('.v'), s: this.q('.s dd'), sb: this.q('.s'), l: this.q('.l dd'), k: this.q('.k dd'), kb: this.q('.k'), m: this.q('.m dd'), mb: this.q('.m'),
    tips: this.q('.tips'), mot: this.q('.mot'), vi: this.q('.vipp'), viB: this.q('.vipp b'), viI: this.q('.vipp i'), motB: this.q('.mot b'), sl: this.q('.sløy'), slH: this.q('.sløy h4'), slF: this.q('.sløy i'), slB: this.q('.sløy b'), slS: this.q('.sløy p span'), hp: this.q('.hp'), hpF: this.q('.hp i'), luft: this.q('.luft'), luftF: this.q('.luft i'), ekko: this.q('.ekko'), pris: this.q('.prislapp'), prisT: this.q('.prislapp b'), prisK: this.q('.prislapp span'),
    kant: this.q('.kantret'), kantF: this.q('.kantret i'), kantB: this.q('.kantret b'), kantS: this.q('.kantret span'), all: new B(this.el),
  };
  private slots = [...this.el.querySelectorAll('.belte li')].map((e) => new B(e as HTMLElement));
  private crew = new Map<number, { e: HTMLElement; navn: B; st: B; hp: B; all: B }>();
  private extra = new B(h('li', { class: 'telling' }));
  private cv = this.el.querySelector('canvas')!.getContext('2d')!; private slow = 0; private tipSig = ''; private shownKr = -1; private icoKey = ''; private lastPing = 0;

  constructor() {
    let s = ''; for (const o of [-360, 0, 360]) for (const [d, t] of DIR) { const a = o + d; if (a >= -180 && a <= 540) s += `<span class="${t.length === 1 ? 'stor' : ''}" style="left:${((a + 180) * STEP).toFixed(2)}rem">${t}</span>`; }
    this.n.band.e.innerHTML = s;
  }
  show(on: boolean) { this.n.all.show(on).c('tom', true); if (!on) { this.crew.clear(); this.n.folk.e.replaceChildren(); this.shownKr = -1; } }

  private steg = 0; private stegRun = 0; private lært = (() => { try { return localStorage.getItem('sh-laert') === '1'; } catch { return false; } })();
  /** Første tur: ett råd om gangen, og det blir stående til noen har gjort det. */
  private neste(d: HudData) {
    const { n } = this, { s, g } = d, på = !this.lært && g.leg === 1 && g.region === 0 && (g.phase === 'dag' || g.phase === 'kveld' || g.phase === 'natt'); if (g.seed !== this.stegRun || g.phase === 'brygge') { this.stegRun = g.seed; this.steg = 0; } n.nes.show(på && d.pl.mode === 'dekk' && !s.boat.capsized && !d.knife); if (!på) return;
    const dekk = s.it.filter((i) => i.kind === 'fisk' && (i.frame === 'b' || i.by >= 0)), F: [string, string, boolean][] = [
      ['Start motoren', 'Den står bakerst i båten. Gå bort til den og trykk E til den våkner.', s.boat.engine],
      ['Ta roret', 'Trykk F ved motoren. W og S girer, A og D svinger. Giret står når du slipper.', s.pl.some((p) => p.helm)],
      ['Kjør mot måkene', 'De svever over fisken. Skiltet oppe sier fra når dere er framme.', !!d.field && !d.field.startsWith('Dødt')],
      ['Kast ut', 'Slipp roret med F og ta stanga med 1. Hold venstre museknapp, og slipp.', s.ln.some((l) => l.s === 'venter' || l.s === 'napp' || l.s === 'kamp')],
      ['Få den om bord', 'Klikk når duppen går under. Hold for å sveive, slipp når nåla går i rødt.', dekk.length > 0],
      ['Klubb den', 'Ta klubba med 3 og slå til den sover. Treff i lufta gir bedre pris.', dekk.some((i) => !i.alive) || s.boat.hold > 0],
      ['Legg den på is', 'Bær den til kjølehylla med E. Sløyer du den med F først, får dere mer.', s.boat.hold > 0],
      ['Fyll kvoten, og kjør hjem', 'Fyret på kompasset viser veien. Trykk R ved kaia, helst før natta.', d.canDock && s.boat.hold > 0],
    ];
    while (this.steg < F.length && F[this.steg]![2]) this.steg++; if (this.steg >= F.length) { this.lært = true; try { localStorage.setItem('sh-laert', '1'); } catch { /* privat modus */ } n.nes.show(false); return; }
    n.nesN.t(`Første tur ${this.steg + 1}/${F.length}`); n.nesB.t(F[this.steg]![0]); n.nesP.t(F[this.steg]![1]);
  }
  private landF = 0; private landT = 0; private pratN = -1; private pratAt = 0; private gjSig = '';
  /** Selmers replikker (og radioen, og inkassomannen) skrives fram, og lista viser hva som gjenstår før avgang. */
  private brygge(d: HudData, now: number) {
    const { n } = this, x = d.g.phase === 'brygge' ? d.g.sel : null; const rop = d.g.rop; n.all.c('brygge', !!x); n.gj.show(!!x); n.prat.show(!!(x?.text || rop)); n.prat.c('radio', rop?.kilde === 'radio').c('rar', rop?.kilde === 'radio' && rop.m === 'sjokk').c('langt', rop?.kilde === 'selmer'); n.pratB.t(rop?.navn ?? 'Selmer');
    if (!x) { this.gjSig = ''; if (rop) { if (-rop.n !== this.pratN) { this.pratN = -rop.n; this.pratAt = now; } const k = Math.max(1, Math.floor((now - this.pratAt) / 24)); n.pratT.t(rop.t.slice(0, k)); n.pratR.t(rop.t.slice(k)); n.prat.c('sur', false); } return; }
    if (x.n !== this.pratN) { this.pratN = x.n; this.pratAt = now; } if (x.text) { const k = Math.max(1, Math.floor((now - this.pratAt) / 24)); n.pratT.t(x.text.slice(0, k)); n.pratR.t(x.text.slice(k)); } n.prat.c('sur', x.mood === 'sur' || x.mood === 'sjokk');
    const on = d.g.players.filter((p) => p.online).length, inne = d.s.pl.filter((p) => p.mode === 'dekk').length, sent = x.steg === 'klar' || x.steg === 'loss', fl = on > 1;
    const L: [string, boolean][] = [['Snakk med Selmer', x.steg !== 'vent' && x.steg !== 'prat'], [`Klubb fisken${fl ? ` (${x.drept})` : ''}`, x.drept > 0], ['Legg den i kassa hans', x.lagt > 0], [`Fang en fisk fra kanten${fl ? ` (${x.fanget.length} av ${on})` : ''}`, x.fanget.length > 0], [fl ? `Alle om bord (${inne} av ${on})` : 'Hopp om bord', inne === on]];
    const sig = JSON.stringify([L, sent, d.code]); if (sig === this.gjSig) return; this.gjSig = sig; const nå = L.findIndex((l) => !l[1]);
    n.gjL.e.replaceChildren(...L.map(([t, ok], i) => h('li', { class: ok ? 'ok' : i === (sent ? 4 : nå) ? 'nå' : '' }, t))); n.gjS.t((d.code ? `Romkode ${d.code}. ` : '') + 'Kan dere dette? Hopp rett i båten.');
  }
  update(d: HudData) {
    const { n } = this, { s, g, pl, line } = d, boat = s.boat, gull = pl.mode === 'maake', fish = line && line.pid === d.me ? line : null, now = performance.now();
    n.all.c('tom', false).c('måke', gull).c('ror', pl.helm).c('kampmodus', !!fish && fish.s === 'kamp').c('klepper', !!fish && fish.s === 'kamp' && fish.land > 0).c('bærer', !!pl.carry).c('mørkt', g.phase === 'natt' || s.storm > .6);

    this.brygge(d, now); this.neste(d);
    // --- midt i bildet ---
    const st = fish?.s;
    n.sikte.c('av', !!pl.helm || st === 'napp');
    n.lad.show(st === 'lader'); if (st === 'lader') { n.ladF.s('stroke-dashoffset', (100 - fish!.power * 100).toFixed(0)); n.lad.c('full', fish!.power > .96); }
    const kn = d.knife; n.sl.show(!!kn); n.all.c('sløyer', !!kn); if (kn) { const g = grade(kn.q), pull = kn.stage === 'dra'; n.slH.t(pull ? 'DRA!' : kn.slip ? 'Pass fingrene' : Math.abs(kn.shove) > .55 ? 'Båten er ikke enig' : 'Hold streken'); n.slF.s('transform', `scaleX(${(pull ? kn.pull : kn.x).toFixed(2)})`); n.slB.t(g.name); n.slS.t(`×${String(g.k).replace('.', ',')}${kn.slip ? ` · ${kn.slip} plaster` : ''}`); n.sl.c('ille', kn.q < .48); }
    n.mot.show(st === 'kamp' && !!d.turn && !(fish!.land > 0)); if (d.turn) { n.motB.t(d.turn < 0 ? 'Legg stanga mot VENSTRE' : 'Legg stanga mot HØYRE'); n.mot.c('h', d.turn > 0); }
    n.napp.show(st === 'napp');
    n.kamp.show(st === 'kamp');
    if (st === 'kamp') {
      const f = fish!, t = Math.min(1, Math.max(0, f.tension)), lvl = t > .78 || (f.surge && !d.turn && t > .4) ? 2 : f.surge || f.warn || t > .52 ? 1 : 0;
      n.kF.s('stroke-dashoffset', (100 - t * 100).toFixed(1)); n.nål.a('transform', `rotate(${(t * 176 - 88).toFixed(1)} 100 100)`);
      n.kamp.c('gul', lvl === 1).c('rød', lvl === 2).c('rykk', f.surge).c('straks', !!f.warn && !f.surge).c('stor', !!f.big && (f.land > 0 || f.dist < 6));
      n.ord.t(lvl === 2 ? 'SLIPP!' : f.surge ? (d.turn ? 'Slipp knappen, legg imot' : 'Bra, hold imot') : f.warn ? 'Nå kommer den ...' : lvl === 1 ? 'Rolig' : 'Sveiv'); n.dist.t(Math.max(0, Math.round(f.dist)) + ' m igjen' + (f.big ? '. Storfisk' : ''));
      const kl = f.big && (f.land > 0 || f.dist < 6); n.klepp.show(kl);
      if (kl) { n.kleppF.s('transform', `scaleX(${Math.min(1, f.land).toFixed(2)})`); const opp = f.land > this.landF + 1e-4; if (opp) this.landT = now; this.landF = f.land; n.kleppT.t(now - this.landT < 250 && f.land > .03 ? 'Klepper ...' : g.players.filter((p) => p.online).length > 1 ? 'Få en venn til å klubbe den, eller hold E' : 'Hold E for å kleppe'); }
    }
    const lost = boat.water >= .999 && !boat.capsized; n.kant.show(boat.capsized || lost).c('tapt', lost); n.kantB.t(lost ? 'Båten går ned' : 'Båten ligger opp ned'); n.kantS.t(lost ? 'Den er tapt. Alt om bord også' : pl.mode === 'uti' ? 'Svøm til kjølen og hamre på E' : 'Svøm til kjølen og vend den sammen'); if (boat.capsized) n.kantF.s('transform', `scaleX(${boat.right.toFixed(2)})`);

    // Båten er på vei rundt: si hvilken vei man skal løpe, sett fra der man står
    const tip = !boat.capsized && pl.mode === 'dekk' && Math.abs(boat.heel) > .4; n.vi.show(tip);
    if (tip) { const side = -Math.sign(boat.heel), r = side * Math.cos(pl.yaw), f = -side * Math.sin(pl.yaw), a = Math.atan2(r, f); n.viB.t(Math.abs(boat.heel) > .62 ? 'VI GÅR RUNDT!' : `LØP ${Math.abs(r) > .45 ? (r > 0 ? 'TIL HØYRE' : 'TIL VENSTRE') : f > 0 ? 'FRAM' : 'BAKOVER'}!`); n.viI.s('transform', `rotate(${(a * DEG).toFixed(0)}deg)`); }

    // --- kompass ---
    n.br.show(!!d.wave && !gull); if (d.wave) { n.br.c('nær', d.wave.s < 3).c('foran', Math.abs(d.wave.a) < .5); n.brI.s('transform', `rotate(${(d.wave.a * DEG).toFixed(1)}deg)`); n.brB.t(`Brottsjø ${Math.max(0, Math.ceil(d.wave.s))} s`); }
    const deg = ((d.heading * DEG) % 360 + 360) % 360;
    n.band.s('transform', `translateX(${(-(deg + 180) * STEP).toFixed(2)}rem)`);
    const hx = d.harborBearing * DEG * STEP, lim = 14.6, off = Math.abs(hx) > lim; // positiv er mot høyre
    n.fyr.s('transform', `translateX(${Math.max(-lim, Math.min(lim, hx)).toFixed(2)}rem)`).c('ute-v', off && hx < 0).c('ute-h', off && hx > 0).c('kan', d.canDock);
    n.havn.s('transform', `translateX(${Math.max(-lim + 1, Math.min(lim - 1, hx)).toFixed(2)}rem)`);

    // --- båtlodd ---
    const heel = (boat.heel * DEG).toFixed(1);
    n.båt.a('transform', `translate(0 ${(boat.water * 20).toFixed(1)}) rotate(${heel} 100 100)`);
    n.inni.a('transform', `rotate(${(-boat.heel * DEG).toFixed(1)} 100 104) translate(0 ${(30 - boat.water * 46).toFixed(1)})`);

    // --- spiller ---
    n.hpF.s('transform', `scaleX(${(Math.max(0, pl.hp) / 100).toFixed(2)})`); n.hp.c('ille', pl.hp < 35).c('hel', pl.hp > 99);
    n.luft.show(pl.mode === 'uti'); n.luftF.s('transform', `scaleX(${Math.max(0, pl.air).toFixed(2)})`); n.luft.c('ille', pl.air < .35);
    n.low.c('på', pl.hp < 35 && !gull); n.sea.c('på', pl.mode === 'uti').s('--luft', (1 - pl.air).toFixed(1));
    for (const q of this.slots) q.c('på', q.e.dataset.t === pl.tool && !pl.carry && !pl.helm);
    const sig = d.prompt.map((p) => p.key + '\u0001' + p.text).join('\u0002');
    if (sig !== this.tipSig) { this.tipSig = sig; n.tips.e.replaceChildren(...d.prompt.map((p) => h('p', null, h('kbd', null, p.key), h('span', null, p.text)))); }
    n.pris.show(!!d.carryText && !gull); if (d.carryText) { n.prisT.t(d.carryText); n.prisK.t(d.carryKr > 0 ? kr(d.carryKr) : 'Verdi ukjent'); }

    if (now - this.slow < 90) return; this.slow = now;
    // --- det som tåler å oppdateres ti ganger i sekundet ---
    const left = g.phaseEnd - s.t, ph = g.phase;
    n.sted.t(g.overtime > 0 ? `Overtid ${g.overtime}` : REGIONS[g.region]?.name ?? 'Ukjent farvann');
    if (this.icoKey !== ph) { this.icoKey = ph; n.fik.e.innerHTML = icon(ph === 'natt' ? 'mane' : ph === 'kveld' ? 'kveld' : 'sol'); }
    n.tid.t(clock(left)); n.til.t(ph === 'dag' ? 'til kvelden' : ph === 'kveld' ? 'til natta' : ph === 'natt' ? `til gry. Pris ×${String(Math.round((g.nattpris ?? 2) * 10) / 10).replace('.', ',')}` : ''); n.fase.c('haster', left < 20 && left > 0);
    let deck = 0; for (const i of g.kjol ?? []) deck += i.value; for (const i of s.it) if (i.kind !== 'mine' && (i.frame === 'b' || i.by >= 0)) deck += i.value;
    n.har.t(kr(g.cash)); n.av.t('av ' + num(g.quota)); const q = Math.max(1, g.quota);
    n.fHar.s('transform', `scaleX(${Math.min(1, g.cash / q).toFixed(3)})`); n.fDekk.s('transform', `scaleX(${Math.min(1, (g.cash + deck) / q).toFixed(3)})`);
    n.omb.t(deck >= 1 ? (g.cash + deck >= q ? `+${kr(deck)} om bord. Det holder` : `+${kr(deck)} om bord`) : g.cash >= q ? 'Kvoten er i boks' : 'Ingenting om bord'); n.kvote.c('nok', g.cash + deck >= q);
    if (this.shownKr >= 0 && g.cash > this.shownKr) kick(n.har.e, 'hopp'); this.shownKr = g.cash;
    n.opp.show(!!d.mission && !gull); if (d.mission) { const m = MISSIONS[d.mission.id]; n.oppT.t(m.text); n.oppN.t(d.mission.done ? `Utført. +${m.reward * (1 + g.region)} kr` : `${d.mission.n} av ${m.goal} · ${m.reward * (1 + g.region)} kr`); n.opp.c('utført', d.mission.done); }
    n.felt.t(d.field ?? '').c('av', !d.field || gull).c('dødt', !!d.field?.startsWith('Død'));
    n.havn.t(d.canDock ? 'Trykk R' : num(d.harborDist) + ' m');
    n.v.t(Math.round(boat.water * 100) + ' %'); n.vb.c('ille', boat.water > .45); n.s.t(Math.round(boat.hull * 100) + ' %'); n.sb.c('ille', boat.hull < .4); n.l.t(num(d.weight) + ' kg');
    const full = g.kmax ?? 8; n.k.t(`${boat.hold} av ${full}`); n.kb.c('ille', boat.hold >= full); n.m.t((boat.engine ? '' : 'Av, ') + GEARS[gearOf(boat.throttle) + 1]!.toLowerCase()); n.mb.c('går', boat.engine); n.lodd.c('synker', boat.water > .7); n.hus.show(g.boat === 'sjark');
    this.folk(d); this.sonar(d, now);
    const dr = d.draug; n.draug.s('opacity', dr ? (.35 + .5 * dr.reveal).toFixed(2) : g.phase === 'natt' ? '.14' : '0');
  }

  private folk(d: HudData) {
    const { g, s } = d; let aboard = 0;
    for (const p of g.players) {
      const q = s.pl.find((v) => v.id === p.id); if (q?.mode === 'dekk' && p.online) aboard++;
      if (p.id === d.me) continue;
      let r = this.crew.get(p.id);
      if (!r) { const e = h('li', null, h('i', { class: 'bøye' }), h('b'), h('small'), h('span', { class: 'liv' }, h('i'))); r = { e, navn: b(e, 'b'), st: b(e, 'small'), hp: b(e, '.liv i'), all: new B(e) }; this.crew.set(p.id, r); this.n.folk.e.append(e); }
      r.navn.t(p.name || 'Navnløs'); r.all.s('--c', PLAYER_COLORS[p.color % 4] ?? '#fff').c('borte', !p.online).c('nød', !!q && p.online && (q.mode === 'uti' || q.hp < 35 && q.mode === 'dekk'));
      r.st.t(!p.online ? 'Falt av nettet' : !q ? '' : q.mode === 'maake' ? 'Måke' : q.mode === 'uti' ? (q.air < .4 ? 'Drukner' : 'I sjøen') : q.down > 0 ? 'Ligger' : q.helm ? 'Ved roret' : q.gut ? 'Sløyer' : q.carry ? 'Bærer' : { stang: 'Fisker', oese: 'Øser', klubbe: 'Har klubbe' }[q.tool]);
      r.hp.s('transform', `scaleX(${q ? (Math.max(0, q.hp) / 100).toFixed(2) : 0})`);
    }
    for (const [id, r] of this.crew) if (!g.players.some((p) => p.id === id)) { r.e.remove(); this.crew.delete(id); }
    // Den som teller, oppdager at det er én for mye.
    const ghost = !!d.draug && d.draug.frame === 'b' && d.draug.reveal >= 1, tot = g.players.filter((p) => p.online).length, slow = d.ping > 160;
    const txt = ghost ? `Om bord: ${aboard + 1} av ${tot}` : slow ? `Treig linje: ${Math.round(d.ping / 10) * 10} ms` : '';
    this.extra.t(txt).c('av', !txt).c('feiltall', ghost); if (this.extra.e.parentElement !== this.n.folk.e || this.extra.e.nextSibling) this.n.folk.e.append(this.extra.e);
  }

  private sonar(d: HudData, now: number) {
    this.n.ekko.show(!!d.sonar && !this.el.classList.contains('måke')); if (!d.sonar) return;
    const c = this.cv, R = 110, far = Math.max(1, ...d.sonar.map((o) => o.d)), rng = [40, 80, 160, 320].find((r) => r >= Math.min(320, far)) ?? 320;
    c.fillStyle = 'rgba(38,16,4,.3)'; c.fillRect(0, 0, 220, 220); c.strokeStyle = 'rgba(255,160,50,.3)'; c.lineWidth = 1.5;
    for (const r of [34, 68, 102]) { c.beginPath(); c.arc(R, R, r, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(R, 8); c.lineTo(R, 212); c.moveTo(8, R); c.lineTo(212, R); c.stroke();
    const sw = now / 700 % (Math.PI * 2); c.strokeStyle = 'rgba(255,190,90,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.sin(sw) * 102, R - Math.cos(sw) * 102); c.stroke();
    for (const o of d.sonar) {
      const r = Math.min(1, o.d / rng) * 100, x = R + Math.sin(o.a) * r, y = R - Math.cos(o.a) * r; c.fillStyle = o.kind === 'fisk' ? '#ffd27a' : '#ff6b3d';
      if (o.kind === 'fisk') { c.beginPath(); c.ellipse(x, y, 10, 5.5, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 7, y); c.lineTo(x + 16, y - 6); c.lineTo(x + 16, y + 6); c.fill(); } else { c.save(); c.translate(x, y); c.rotate(.8); c.fillRect(-10, -3, 20, 6); c.fillRect(-3, -10, 6, 20); c.restore(); }
    }
    c.fillStyle = '#ffe0a0'; c.beginPath(); c.moveTo(R, R - 10); c.lineTo(R + 7, R + 8); c.lineTo(R - 7, R + 8); c.fill(); c.font = "20px 'Hal Preg'"; c.fillText(rng + ' M', 170, 208);
  }
  hurt() { kick(this.n.hurt.e, 'blink'); }
  coin(text: string) { const e = h('span', null, text); this.el.querySelector('.pluss')!.append(e); setTimeout(() => e.remove(), 1900); kick(this.n.seddel.e, 'dunk'); }
}

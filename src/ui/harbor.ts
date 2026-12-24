// Havna: sluttseddel, utstyr, butikk og rute. Pluss inkassobrevet og seiersdiplomet.
import type { GameState, HarborStage, HarborState, Pid, PInfo, PStats } from '../sim/types';
import { HATS, HAT_IDS, PLAYER_COLORS, RARITY_NAME, REGIONS, ROUTES, SHOP, UPGRADES } from '../sim/content';
import { fishSvg, icon } from './art';
import { burst, calm, h, kg, kick, kr, num, pick } from './dom';
import { btn, face, ic, type Ctx } from './menu';
import { countUp } from './cards';
import { sfx } from './sfx';

const STAGES: [HarborStage, string][] = [['salg', 'Salg'], ['oppgradering', 'Utstyr'], ['butikk', 'Butikk'], ['rute', 'Rute']];
const WHY: Record<HarborState['reason'], string> = {
  kai: 'Lagt til kai for egen maskin. Mottaket er imponert.', slept: 'Slept inn. Kystvakta tok 35 %. Hele bygda så på.',
  sank: 'Båten sank. Noen dro den opp. Ikke spør hvem.', dode: 'Alle om bord døde. Måkene leverte papirene.',
};
const online = (g: GameState) => g.players.filter((p) => p.online);
const list = (a: string[]) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' og ' + a[a.length - 1];

export class Harbor {
  el = h('div', { class: 'havn av' });
  private steps = h('ol', { class: 'steg' }); private cash = h('b'); private board = h('div', { class: 'kontanter' }, h('small', null, 'Kassa'), this.cash);
  private main = h('div', { class: 'disk' }); private wait = h('p', { class: 'venter' }); private marks = h('div', { class: 'stemmer' }); private next = btn('planke gul stor', () => this.done(), 'Videre'); private foot = h('footer', null, this.marks, this.wait, this.next);
  private key = ''; private sig = ''; private last = 0; private run = 0; private busy = false; private skip: (() => void) | null = null; private live: { g: GameState; me: Pid } | null = null;
  constructor(private x: Ctx, menu: () => void) {
    this.el.append(h('header', null, this.steps, this.board, btn('dymo', menu, 'Meny')), this.main, this.foot);
  }
  get open() { return !this.el.classList.contains('av'); }
  hide() { if (!this.open && !this.key) return; this.el.classList.add('av'); this.key = this.sig = ''; this.run++; this.busy = false; this.main.replaceChildren(); }
  private stageAt = 0; private stage = '';
  /** Et dobbeltklikk skal ikke velge noe på neste side. */
  private get early() { return performance.now() - this.stageAt < 450; }
  private vote(i: number) { if (!this.early) this.x.cb.cmd({ k: 'vote', i, s: this.stage }); }
  private done() { if (this.busy) { this.skip?.(); return; } this.vote(-1); }

  update(g: GameState, me: Pid) {
    const H = g.harbor; if (!H) { this.hide(); return; }
    this.live = { g, me };
    const key = [g.seed, g.region, g.leg, g.overtime, H.stage].join('.');
    if (key !== this.key) {
      this.stageAt = performance.now(); this.stage = g.leg + H.stage; this.key = key; this.sig = ''; this.run++; this.busy = false; this.el.classList.remove('av'); this.el.dataset.stage = H.stage;
      this.steps.replaceChildren(...STAGES.map(([s, t], i) => h('li', { class: s === H.stage ? 'på' : i < STAGES.findIndex((q) => q[0] === H.stage) ? (s === 'oppgradering' && H.krita ? 'hoppet' : 'ferdig') : '' }, t)));
      if (H.stage === 'salg') void this.sale(g, H); else if (H.stage === 'oppgradering') this.upgrades(g, H); else if (H.stage === 'butikk') this.shop(g, H); else this.routes(H);
      kick(this.main, 'inn'); this.last = 0;
    }
    const now = performance.now(); if (now - this.last < 100) return; this.last = now;
    const sig = JSON.stringify([H.votes, H.bought, g.cash, g.boat, me, online(g).map((p) => [p.id, p.name, p.hat])]); if (sig === this.sig) return; this.sig = sig; this.refresh(g, H, me);
  }
  private refresh(g: GameState, H: HarborState, me: Pid) {
    const ps = online(g), mine = H.votes[me], left = ps.filter((p) => H.votes[p.id] === undefined), choice = H.stage === 'oppgradering' || H.stage === 'rute';
    if (H.stage !== 'salg') this.cash.textContent = kr(g.cash);
    this.main.querySelectorAll<HTMLElement>('[data-i]').forEach((c) => {
      const i = +c.dataset.i!; c.classList.toggle('min', mine === i); c.setAttribute('aria-pressed', String(mine === i));
      c.querySelector('.pins')?.replaceChildren(...ps.filter((p) => H.votes[p.id] === i).map((p) => h('i', { style: `--c:${PLAYER_COLORS[p.color % 4]}`, title: p.name }, face(p.color, p.hat))));
    });
    if (H.stage === 'butikk') this.main.querySelectorAll<HTMLElement>('[data-id]').forEach((c) => {
      const id = c.dataset.id as keyof typeof SHOP, has = H.bought.includes(id) || id === 'sjark' && g.boat === 'sjark', dear = H.krita ? H.bought.length > 0 : g.cash < SHOP[id].price;
      if (has && !c.classList.contains('kjøpt') && this.sig) burst(c, 16, ['#ffd02e', '#fffdf2'], .7);
      c.classList.toggle('kjøpt', has); c.classList.toggle('dyrt', !has && dear); c.setAttribute('aria-disabled', String(has || dear)); c.querySelector('.pris')!.textContent = has ? (H.krita ? 'Skrevet opp' : 'Kjøpt') : kr(SHOP[id].price * (H.krita ? 2 : 1)); c.querySelector('.rest')!.textContent = has ? '' : H.krita ? (dear ? 'Én ting på krita holder' : 'Ta på krita') : dear ? `Mangler ${kr(SHOP[id].price - g.cash)}` : 'Kjøp';
    });
    this.marks.replaceChildren(...ps.map((p) => h('span', { class: H.votes[p.id] === undefined ? '' : 'ok', title: p.name }, face(p.color, p.hat))));
    this.next.classList.toggle('av', choice); this.next.classList.toggle('grå', mine !== undefined && !this.busy); if (!this.busy) this.next.textContent = mine !== undefined ? 'Klar' : 'Videre';
    this.wait.textContent = !left.length ? 'Alle er enige. Det blir rart.' : left.length === 1 && left[0]!.id === me ? (ps.length === 1 ? (choice ? 'Velg én. Du må bestemme selv.' : '') : 'Alle venter på deg') : mine === undefined ? (choice ? 'Velg én. Flest stemmer vinner.' : '') : 'Venter på ' + list(left.filter((p) => p.id !== me).map((p) => p.name || 'Navnløs'));
  }

  private async sale(g: GameState, H: HarborState) {
    const id = ++this.run, live = () => id === this.run; let fast = calm(); this.busy = true; this.skip = () => { fast = true; wake?.(); }; let wake: (() => void) | null = null;
    const nap = (ms: number) => new Promise<void>((r) => { if (fast) return r(); const t = setTimeout(r, ms); wake = () => { clearTimeout(t); r(); }; });
    this.cash.textContent = kr(H.cashBefore); this.next.textContent = 'Hopp over'; this.next.classList.remove('grå');
    const rows = h('div', { class: 'linjer' }), tot = h('strong', null, '0 kr'), combo = h('div', { class: 'kombo av' }, h('b'), h('span', null, 'seriebonus')), stamp = h('div', { class: 'dom' }), kvot = h('span', null, kr(H.quota) + (H.gjeld ? ` (${num(H.gjeld)} er gjeld)` : H.taxed ? ` (${num(H.taxed)} fordi inkassoen har sett kassa)` : ''));
    const paper = h('div', { class: 'ark sluttseddel' },
      h('header', null, h('div', null, h('h2', null, 'Sluttseddel'), h('p', null, WHY[H.reason])), h('dl', null, h('dt', null, 'Mottak'), h('dd', null, REGIONS[g.region]?.name ?? 'Overtid'), h('dt', null, 'Nr.'), h('dd', null, String(1000 + (g.seed * 7 + g.region * 131 + g.leg * 17 + g.overtime * 53) % 9000 | 0)))),
      h('div', { class: 'rad hode' }, h('span'), h('span', null, 'Vare'), h('span', null, 'Levert av'), h('span', null, 'Vekt'), h('span', null, 'Kroner')), rows,
      h('footer', null, h('div', null, h('span', null, 'Kassa fra før'), h('span', null, kr(H.cashBefore))), h('div', { class: 'sum' }, h('span', null, 'Dagens salg'), tot), h('div', null, h('span', null, 'Kvote til inkassoen'), kvot)), stamp);
    this.main.replaceChildren(h('div', { class: 'salgsplass' }, paper, combo)); let sum = 0;
    if (!H.sale.length) rows.append(h('p', { class: 'tomt' }, 'Ingenting levert. Ført opp for ordens skyld.'));
    await nap(550);
    for (let i = 0; i < H.sale.length; i++) {
      if (!live()) return; const l = H.sale[i]!, big = l.rarity >= 2 || l.kr >= Math.max(150, H.quota * .18);
      const row = h('div', { class: `rad r${l.rarity}${big ? ' svær' : ''}` }, h('span', { class: 'fisk', html: l.fish ? fishSvg(l.fish, l.mut) : icon('vrak') }), h('b', null, l.title), h('span', null, l.by), h('span', null, kg(l.kg)), h('em', null, num(l.kr)));
      rows.append(row); rows.scrollTop = rows.scrollHeight; sum += l.kr; tot.textContent = kr(sum);
      if (!fast) { kick(tot, 'dunk'); kick(paper, big ? 'rist' : 'dytt'); sfx(big ? 'storkasse' : 'kasse', i); if (big) burst(row, 22, ['#ffd02e', '#fffdf2', '#e2402a'], .9); if (l.combo > 1) { combo.classList.remove('av'); combo.firstChild!.textContent = `+${Math.round((l.combo - 1) * 100)} %`; combo.style.setProperty('--k', String(Math.min(1.75, 1 + i * .06))); kick(combo, 'dunk'); } }
      await nap(Math.max(110, 470 * .91 ** i) + (big ? 330 : 0));
    }
    for (const q of H.bonus) { if (!live()) return; rows.append(h('div', { class: 'rad bonus' }, h('span', null, '+'), h('b', null, q.text), h('em', null, (q.kr > 0 ? '+' : '') + num(q.kr)))); rows.scrollTop = rows.scrollHeight; sum += q.kr; tot.textContent = kr(sum); if (!fast) { kick(tot, 'dunk'); sfx('kasse', H.sale.length + 2); } await nap(420); }
    if (!live()) return; combo.classList.add('av'); if (Math.round(sum) !== Math.round(H.total)) countUp(tot, sum, H.total, fast ? 0 : 300, kr);
    const have = H.cashBefore + H.total, ok = have >= H.quota; countUp(this.cash, H.cashBefore, have, fast ? 0 : 500, kr); await nap(800); if (!live()) return;
    stamp.append(h('b', { class: ok ? 'ok' : 'nei' }, ok ? 'Godkjent' : H.siste ? 'Ikke godkjent' : 'Siste sjanse')); kick(paper, 'smell'); sfx('stempel'); if (ok) burst(stamp, 34, ['#ffd02e', '#fffdf2', '#5fe0b0', '#e2402a'], 1.3);
    paper.append(h('p', { class: 'slutt' }, ok ? pick(['Kvoten er betalt. Inkassoen går motvillig hjem.', 'Betalt. Inkassoen virker skuffet.', 'Det holdt. Ingen er mer overrasket enn mottaket.']) : H.siste ? `Mangler ${kr(H.quota - have)}. Inkassoen har allerede satt seg i båten.` : `Mangler ${kr(H.quota - have)}. Inkassoen tar kassa, og en mann blir med på neste tur. Ryker det igjen, tar de båten.`));
    await nap(450); if (!live()) return; sfx(ok ? 'fanfare' : 'tap'); this.busy = false; this.skip = null; this.sig = '';
    if (this.live?.g.harbor && this.live.g.harbor.stage === 'salg') this.refresh(this.live.g, this.live.g.harbor, this.live.me);
  }

  private upgrades(g: GameState, H: HarborState) {
    this.main.replaceChildren(h('div', { class: 'tittel' }, h('h2', null, 'Velg utstyr'), h('p', null, 'Gratis. Mottaket vil bare bli kvitt det.')),
      h('div', { class: 'kasser' }, H.offers.map((id, i) => {
        const u = UPGRADES[id], lv = g.upgrades[id] ?? 0;
        const c = btn(`kassekort r${u.rarity}`, () => this.vote(i), h('span', { class: 'spiler', 'aria-hidden': 'true' }), h('small', { class: 'sjelden' }, RARITY_NAME[u.rarity]), ic(id), h('h3', { class: u.name.length > 14 ? 'lang' : '' }, u.name),
          h('span', { class: 'god' }, u.good), h('span', { class: 'dårlig' }, u.bad), h('span', { class: 'nivå', 'aria-label': `Nivå ${lv + 1} av ${u.max}` }, Array.from({ length: u.max }, (_, k) => h('i', { class: k < lv ? 'har' : k === lv ? 'ny' : '' })), h('em', null, lv ? `Nivå ${lv + 1}` : 'Ny')), h('span', { class: 'pins' }));
        c.dataset.i = String(i); c.style.setProperty('--n', String(i)); return c;
      })));
  }
  private shop(_g: GameState, H: HarborState) {
    this.main.replaceChildren(h('div', { class: 'tittel' }, h('h2', null, 'Havnebutikken'), h('p', null, H.krita ? 'Tom kasse? Én ting på krita, til dobbel pris. Den legges på gjelda.' : 'Åpent. Ingen retur, ingen garanti, ingen blikkontakt.')),
      h('div', { class: 'hylle' }, H.shop.map((id, i) => { const s = SHOP[id], c = btn('vare', () => { if (this.early) return; sfx('kasse', 5); this.x.cb.cmd({ k: 'buy', id, s: this.stage }); }, h('span', { class: 'bildeplass' }, ic(id)), h('h3', null, s.name), h('p', null, s.text), h('span', { class: 'pris' }, kr(s.price)), h('span', { class: 'rest' }, 'Kjøp')); c.dataset.id = id; c.style.setProperty('--n', String(i)); return c; })));
  }
  private routes(H: HarborState) {
    this.main.replaceChildren(h('div', { class: 'tittel' }, h('h2', null, 'Hvor drar vi?'), h('p', null, 'Kartet er fra 1974. Inkassoen titter i kassa ved avgang. Jo mer dere sparer, jo høyere kvote.')),
      h('div', { class: 'kart' }, H.routes.map((id, i) => { const r = ROUTES[id], c = btn('kurs', () => this.vote(i), h('span', { class: 'led', 'aria-hidden': 'true' }), ic(id), h('h3', null, r.name), h('p', null, r.text), h('span', { class: 'pins' })); c.dataset.i = String(i); c.style.setProperty('--n', String(i)); return c; })));
  }
}

const COLS: [keyof PStats, string][] = [['fish', 'Fisk'], ['kr', 'Kroner'], ['overboard', 'I sjøen'], ['pushed', 'Dytt'], ['slaps', 'Klask'], ['bails', 'Øst'], ['snapped', 'Røket'], ['lost', 'Mistet'], ['stolen', 'Stjålet'], ['honks', 'Tut'], ['deaths', 'Død']];
export class EndScreen {
  el = h('div', { class: 'slutten av' }); private key = '';
  constructor(private x: Ctx) {}
  get open() { return !this.el.classList.contains('av'); }
  hide() { if (this.key) { this.key = ''; this.el.classList.add('av'); this.el.replaceChildren(); } }
  private nextHat() { const e = this.x.meta.earned, n = HAT_IDS.map((i) => HATS[i]).filter((q) => q.needKr > e).sort((a, b) => a.needKr - b.needKr)[0]; return n ? `${kr(n.needKr - e)} igjen til hatten «${n.name}». Pengene teller selv om dere tapte.` : 'Du har alle hattene. Gå ut og ta litt luft.'; }
  update(g: GameState, me: Pid) {
    const key = [g.phase, g.seed, g.overtime, g.awards.length, me].join('.'); if (key === this.key) return; const first = !this.key; this.key = key;
    const win = g.phase === 'seier', { cb } = this.x, host = me === 0, ps = g.players, by = (n: string): PInfo | undefined => ps.find((p) => p.name === n);
    const max = Object.fromEntries(COLS.map(([k]) => [k, Math.max(1, ...ps.map((p) => p.stats[k]))]));
    const skipper = ps.find((p) => p.id === 0)?.name || 'Skipper';
    this.el.className = 'slutten ' + (win ? 'seier' : 'tap'); this.el.replaceChildren(
      win ? h('section', { class: 'ark diplom' }, h('div', { class: 'stråler' }), h('h2', null, 'Dere overlevde'), h('p', null, `${list(ps.map((p) => p.name || 'Navnløs'))} har fullført siste hal og skylder ingen noe. Det er aldri skjedd før.`), h('div', { class: 'segl stort' }, h('strong', null, kr(g.earned))), h('p', { class: 'under' }, g.best ? `Beste fangst: ${g.best.title}, ${kr(g.best.kr)}` : 'Beste fangst: ingen. Imponerende'), h('span', { class: 'stempel ok stor' }, 'Bestått'))
        : h('section', { class: 'ark inkasso' }, h('header', null, h('b', null, 'Kyst Inkasso AS'), h('small', null, 'Vi finner deg. Også på sjøen')), h('p', null, `Til ${skipper} med mannskap`), h('h2', null, 'Vi tar båten'), h('p', null, `Kvoten var ${kr(g.quota)}. Dere hadde ${kr(g.cash)}. Vi har regnet på det flere ganger, mest for moro skyld.`), h('p', null, 'Oljehyrene kan dere beholde. De lukter.'),
          h('dl', null, h('dt', null, 'Tjent på turen'), h('dd', null, kr(g.earned)), h('dt', null, 'Fisk fanget'), h('dd', null, num(g.caught) + ' stk'), h('dt', null, 'Beste fangst'), h('dd', null, g.best ? `${g.best.title}, ${kr(g.best.kr)}` : 'Ingen')), h('p', { class: 'nestehatt' }, this.nextHat()), h('span', { class: 'stempel nei stor' }, 'Beslaglagt')),
      h('section', { class: 'heder' },
        g.awards.length > 0 && h('ul', { class: 'priser' }, g.awards.slice(0, 6).map((a, i) => { const p = by(a.name); return h('li', { style: `--n:${i};--c:${p ? PLAYER_COLORS[p.color % 4] : '#fffdf2'}` }, p ? face(p.color, p.hat, !win) : ic('krone'), h('div', null, h('small', null, a.name), h('b', null, a.title), h('p', null, a.text))); })),
        h('div', { class: 'ark logg' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Logg'), COLS.map(([, t]) => h('th', null, t)))), h('tbody', null, ps.map((p) => h('tr', { style: `--c:${PLAYER_COLORS[p.color % 4]}` }, h('th', null, h('i', { class: 'bøye' }), p.name || 'Navnløs'), COLS.map(([k]) => h('td', { class: ps.length > 1 && p.stats[k] > 0 && p.stats[k] === max[k] ? 'mest' : '' }, num(p.stats[k])))))))),
        h('footer', null, host ? btn('planke gul stor', () => cb.cmd({ k: 'again' }), 'En tur til') : h('p', { class: 'venter' }, `${skipper} bestemmer om det blir en tur til`), win && host && btn('planke stor', () => cb.cmd({ k: 'ready', v: true }), 'Overtid'), btn('dymo', () => cb.leave(), 'Til menyen'))));
    if (first) { sfx(win ? 'fanfare' : 'tap'); if (win) setTimeout(() => { const d = this.el.querySelector('.diplom'); if (d) burst(d, 60, ['#ffd02e', '#fffdf2', '#e2402a', '#5fe0b0'], 1.7); }, 350); }
  }
}

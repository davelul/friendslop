// Meny på akterspeilet, fiskeplansje, instruks, justeringer, lobby, kobler, pause og feil.
import type { MetaSave, Settings, UiCallbacks } from './api';
import type { GameState, Pid, Profile } from '../sim/types';
import { FISH, FISH_IDS, HATS, HAT_IDS, MUTATIONS, PLAYER_COLORS, RARITY_NAME, REGIONS, type HatId } from '../sim/content';
import { avatar, fishSvg, icon } from './art';
import { h, kg, kick, kr, num, pick, type Kid } from './dom';
import { sfx } from './sfx';

export interface Ctx { root: HTMLElement; cb: UiCallbacks; meta: MetaSave; prof: Profile; set: Settings }
const NAMES = ['Fisker-Finn', 'Tante Torsk', 'Reidar Røkla', 'Styrmann Slapp', 'Kaptein Kvalm', 'Solveig Slo', 'Onkel Ål', 'Lars Lekk', 'Berit Bøye', 'Harald Halvtørr'];

/** Knapp med lyd. kind: 'planke' (malt), 'dymo' (merkestrimmel), 'lapp' */
export function btn(cls: string, on: () => void, ...kids: Kid[]) {
  const e = h('button', { class: cls, type: 'button', onclick: () => { if (e.getAttribute('aria-disabled') === 'true') { sfx('feil'); kick(e, 'nekt'); return; } sfx('klikk'); on(); }, onpointerenter: () => sfx('hover') }, ...kids);
  return e;
}
export const ic = (id: string, cls = '') => h('span', { class: 'ik ' + cls, html: icon(id) });
export const face = (color: number, hat: HatId, dead = false) => h('span', { class: 'fjes', html: avatar(color, hat, dead) });
const hatOpen = (m: MetaSave, id: HatId) => m.earned >= HATS[id].needKr;

export function settingsPanel(x: Ctx): HTMLElement {
  const push = () => x.cb.settings({ ...x.set });
  const range = (label: string, key: 'sens' | 'volume' | 'tilt', min: number, max: number, step: number, show: (v: number) => string, note?: string) => {
    const out = h('output', null, show(x.set[key]));
    const i = h('input', { type: 'range', min, max, step, value: x.set[key], 'aria-label': label });
    const fill = () => i.style.setProperty('--f', String((+i.value - min) / (max - min)));
    i.addEventListener('input', () => { x.set[key] = +i.value; out.textContent = show(+i.value); fill(); push(); });
    if (key === 'volume') i.addEventListener('change', () => sfx('kasse', 3));
    fill();
    return h('label', { class: 'spak' }, h('span', { class: 'dymo' }, label), i, out, note && h('small', null, note));
  };
  const seg = h('div', { class: 'velger', role: 'radiogroup', 'aria-label': 'Grafikk' });
  const segs = (['lav', 'middels', 'hoy'] as const).map((q) => btn('', () => { x.set.quality = q; x.set.valgt = true; mark(); push(); }, { lav: 'Lav', middels: 'Middels', hoy: 'Høy' }[q]));
  const mark = () => segs.forEach((s, i) => { const on = x.set.quality === (['lav', 'middels', 'hoy'] as const)[i]; s.classList.toggle('på', on); s.setAttribute('role', 'radio'); s.setAttribute('aria-checked', String(on)); });
  mark(); seg.append(...segs);
  const inv = btn('vippe', () => { x.set.invertY = !x.set.invertY; im(); push(); }, h('i'), h('b'));
  const im = () => { inv.classList.toggle('på', x.set.invertY); inv.setAttribute('role', 'switch'); inv.setAttribute('aria-checked', String(x.set.invertY)); inv.setAttribute('aria-label', 'Opp er ned'); inv.lastChild!.textContent = x.set.invertY ? 'Ja' : 'Nei'; };
  im();
  const pct = (v: number) => Math.round(v * 100) + ' %';
  return h('div', { class: 'spaker' },
    range('Musefart', 'sens', .2, 3, .05, (v) => v.toFixed(2).replace('.', ',')),
    range('Lyd', 'volume', 0, 1, .01, pct),
    range('Båtvipp', 'tilt', 0, 1, .05, pct, 'Hvor mye blikket vipper med båten. Blir du sjøsyk, dra ned. Det er ingen skam. Litt skam.'),
    h('div', { class: 'spak' }, h('span', { class: 'dymo' }, 'Grafikk'), seg, h('small', null, 'Går det tregt, gå ned et hakk. Havet blir like vått.')),
    h('div', { class: 'spak' }, h('span', { class: 'dymo' }, 'Opp er ned'), inv, h('small', null, 'For deg som har fløyet fly. Eller påstår det.')));
}

const KEYS: [string, string][] = [
  ['W A S D', 'gå'], ['Mus', 'se deg om'], ['Mellomrom', 'hopp'], ['Shift', 'løp'],
  ['Venstre museknapp', 'bruk det du holder: kast, sveiv, øs, slå'], ['E', 'gjør ting: motor, plukk opp, klatre'], ['R', 'legg til kai'],
  ['F', 'ta eller slipp roret, sløy fisk'], ['W S', 'gir når du står ved roret'], ['Q', 'slipp det du bærer'], ['1 2 3', 'stang, øsekar, klubbe'], ['G', 'tut'], ['Esc', 'pause'],
];
export const keyTable = () => h('dl', { class: 'taster' }, KEYS.map(([k, t]) => h('div', null, h('dt', null, (k.length > 9 ? [k] : k.split(' ')).map((q) => h('kbd', null, q))), h('dd', null, t))));

function howTo() {
  const step = (ico: string, t: string, d: string) => h('li', null, ic(ico), h('div', null, h('b', null, t), h('p', null, d)));
  return h('div', { class: 'ark instruks' },
    h('header', null, h('span', { class: 'varsel' }, '!'), h('div', null, h('h2', null, 'Instruks om bord'), h('p', null, 'Skal leses før avgang. Ingen har gjort det til nå.'))),
    h('ol', null,
      step('stang', 'Fisk', 'Hold inne for å lade, slipp for å kaste. Klikk når det står NAPP. Hold inne for å sveive, slipp når den rykker, eller legg stanga mot pila så den slites ut.'),
      step('klubbe', 'Klubb', 'Fisken lever når den kommer om bord. Slå til den sover. Treff i lufta gir mer. For mange slag gir fiskepudding. Storfisk klubbes over ripa, eller hold E.'),
      step('dypfryser', 'Sløy og kjøl', 'Fisk på dekk blir gammel. Siste slag mot kjølehylla går i mål. Trykk F for å sløye: pent kutt gir nesten dobbel pris. Kjør rolig så lenge.'),
      step('naboensmotor', 'Sett gir', 'W og S ved roret. Giret står når du går fra det. Det gjør kursen ikke.'),
      step('oese', 'Øs', 'Vann hører hjemme utenfor båten. Fisk er tungt. Tung båt tar inn vann. Kommer det en brottsjø, møt den med baugen.'),
      step('vrak', 'Se etter flagget', 'Kasser med utstyr driver forbi. Kjør bort og trykk E. Tyvmåker jages med G.'),
      step('havn', 'Kom hjem', 'Selg fangsten før natta er over og betal kvoten med R ved kaia. Ryker den, får dere en mann på slep. Ryker den igjen, tar de båten.'),
      step('mysterium', 'Langt ute', 'Forbi tåka er fisken større og bedre betalt. Det er en grunn til at ingen andre er der.'),
      step('mane', 'Tell dere', 'Natta gir dobbel pris og mer utover natta. Er dere én for mange om bord, klubb den som ikke hilser.')),
    keyTable());
}

function poster(m: MetaSave) {
  const got = FISH_IDS.filter((id) => m.lexicon[id]);
  return h('div', { class: 'ark plansje' },
    h('header', null, h('h2', null, 'Fisk i norske farvann'), h('p', null, got.length === 12 ? '12 av 12. Havet er tomt. Bra jobba.' : `${got.length} av 12 tatt. Resten ler av deg.`)),
    h('ul', null, FISH_IDS.map((id) => {
      const f = FISH[id], l = m.lexicon[id];
      const where = f.regions.map((r) => REGIONS[r]!.name);
      return h('li', { class: l ? 'r' + f.rarity : 'ukjent' }, h('div', { class: 'bilde', html: fishSvg(id) }),
        h('b', null, l ? f.name : '?????'),
        l ? h('p', null, f.blurb) : h('p', null, f.night >= 2 ? 'Helst om natta. ' : '', 'Sett ved ' + where[0] + '.'),
        h('small', null, l ? `${num(l.n)} stk · størst ${kg(l.maxKg)}` : RARITY_NAME[f.rarity]),
        l && l.muts.length > 0 && h('div', { class: 'muter' }, l.muts.map((q) => { const d = MUTATIONS[q as keyof typeof MUTATIONS]; return d && h('i', { style: `background:${d.color}`, title: d.name }); })));
    })));
}

export class Menu {
  el = h('div', { class: 'meny av' });
  private side = h('div', { class: 'side av' });
  private open = ''; private tabs: Record<string, HTMLElement> = {};
  private code!: HTMLInputElement; private name!: HTMLInputElement; private hats = h('div', { class: 'hatter', role: 'radiogroup', 'aria-label': 'Hatt' }); private hatNote = h('p', { class: 'hattenavn' }); private tally = h('p', { class: 'merittavle' });
  constructor(private x: Ctx) { this.build(); }

  private save() { this.x.cb.profile({ ...this.x.prof }); }
  private build() {
    const { x } = this;
    if (!x.prof.name) { x.prof.name = pick(NAMES); queueMicrotask(() => this.save()); }
    this.name = h('input', { id: 'sh-navn', maxlength: 16, autocomplete: 'off', spellcheck: 'false', value: x.prof.name });
    this.name.addEventListener('input', () => { x.prof.name = this.name.value.trim(); if (x.prof.name) this.save(); });
    this.name.addEventListener('blur', () => { if (!this.name.value.trim()) { this.name.value = x.prof.name = pick(NAMES); this.save(); } });
    this.code = h('input', { maxlength: 300, placeholder: 'KODE', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Romkode' });
    this.code.addEventListener('input', () => { const v = this.code.value; this.code.value = (v.includes('#') ? v.slice(v.lastIndexOf('#') + 1) : v).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); }); // tåler hele lenka
    const join = () => { const c = this.code.value.trim().toUpperCase(); if (!c) { sfx('feil'); kick(this.code.parentElement!, 'nekt'); this.code.focus(); return; } this.flush(); x.cb.join(c); };
    const form = h('form', { class: 'bli-med', onsubmit: (e: Event) => { e.preventDefault(); sfx('klikk'); join(); } }, this.code, h('button', { type: 'submit', class: 'planke liten' }, 'Bli med'));
    const tab = (id: string, t: string) => this.tabs[id] = btn('dymo', () => this.panel(this.open === id ? '' : id), t);
    this.el.append(
      h('main', { class: 'speil' },
        h('div', { class: 'speilplate', 'aria-hidden': 'true' }),
        h('h1', { class: 'logo' }, h('span', null, 'Siste'), h('span', null, 'hal')),
        h('p', { class: 'hjemsted' }, 'Skvulpefjorden'),
        h('div', { class: 'teip navn' }, h('label', { for: 'sh-navn' }, 'Fører'), this.name),
        this.hats, this.hatNote,
        h('nav', null, btn('planke gul', () => { this.flush(); x.cb.solo(); }, 'Spill alene'), btn('planke', () => { this.flush(); x.cb.host(); }, 'Lag tur med venner'), form),
        h('div', { class: 'strimler' }, tab('plansje', 'Fiskeplansje'), tab('instruks', 'Instruks'), tab('spaker', 'Justeringer')),
        this.tally),
      this.side);
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) { this.panel(''); e.stopPropagation(); } });
  }
  /** Kom via lenke fra en venn. */
  invite(code: string) { this.code.value = code; this.code.parentElement!.classList.add('kall'); this.tally.textContent = 'Du er invitert om bord. Skriv navnet ditt og trykk Bli med.'; }
  private flush() { if (!this.x.prof.name) this.x.prof.name = pick(NAMES); this.save(); }
  private drawHats() {
    const { prof, meta } = this.x; if (!hatOpen(meta, prof.hat)) prof.hat = 'ingen';
    const say = (id: HatId) => { this.hatNote.textContent = hatOpen(meta, id) ? HATS[id].name : `${HATS[id].name}: tjen ${kr(HATS[id].needKr)}. Du har ${kr(meta.earned)}`; };
    this.hats.replaceChildren(...HAT_IDS.map((id) => {
      const ok = hatOpen(meta, id), b = btn('hatt' + (id === prof.hat ? ' på' : '') + (ok ? '' : ' låst'), () => { prof.hat = id; this.save(); this.drawHats(); }, face(0, id), !ok && h('em', null, num(HATS[id].needKr)));
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === prof.hat)); b.setAttribute('aria-label', HATS[id].name); if (!ok) b.setAttribute('aria-disabled', 'true');
      b.addEventListener('pointerenter', () => say(id)); b.addEventListener('pointerleave', () => say(prof.hat)); b.addEventListener('focus', () => say(id));
      return b;
    })); say(prof.hat);
  }
  show(on: boolean) {
    this.el.classList.toggle('av', !on); if (!on) return;
    this.drawHats(); this.panel(this.open);
    const m = this.x.meta; this.tally.textContent = m.runs ? `${num(m.runs)} ${m.runs === 1 ? 'tur' : 'turer'}, ${m.wins ? num(m.wins) + ' overlevd' : 'ingen overlevd'}. Rekord ${kr(m.bestKr)}` : 'Ingen turer. Ingen tap. Bra statistikk.';
  }
  panel(id: string) {
    this.open = id; for (const k in this.tabs) { this.tabs[k]!.classList.toggle('på', k === id); this.tabs[k]!.setAttribute('aria-expanded', String(k === id)); }
    this.side.classList.toggle('av', !id); this.el.classList.toggle('delt', !!id); if (!id) return;
    const body = id === 'plansje' ? poster(this.x.meta) : id === 'instruks' ? howTo() : h('div', { class: 'ark panel' }, h('header', null, h('h2', null, 'Justeringer'), h('p', null, 'Rør forsiktig. Noe her holder motoren sammen.')), settingsPanel(this.x));
    this.side.replaceChildren(btn('lukk', () => this.panel(''), 'Lukk'), body); kick(this.side, 'inn');
  }
}

export class Lobby {
  el = h('div', { class: 'lobby av' }); private sig = '';
  constructor(private x: Ctx) {}
  show(on: boolean) { this.el.classList.toggle('av', !on); if (!on) this.sig = ''; }
  update(o: { code: string | null; link: string | null; g: GameState; me: Pid }) {
    const sig = JSON.stringify([o.code, o.link, o.me, o.g.players.map((p) => [p.id, p.name, p.hat, p.color, p.ready, p.online])]); if (sig === this.sig) return; this.sig = sig;
    const { cb } = this.x, ps = o.g.players.filter((p) => p.online), me = ps.find((p) => p.id === o.me), host = o.me === 0, slow = ps.filter((p) => p.id !== 0 && !p.ready);
    const copied = h('span', { 'aria-live': 'polite' }, 'Kopier lenke');
    const copy = btn('planke liten blå', async () => {
      const t = o.link ?? o.code ?? '';
      try { await navigator.clipboard.writeText(t); } catch { const i = h('textarea', { style: 'position:fixed;opacity:0' }); i.value = t; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); }
      copied.textContent = 'Kopiert. Lim inn på Discord'; setTimeout(() => { copied.textContent = 'Kopier lenke'; }, 2200);
    }, copied);
    const slots = [0, 1, 2, 3].map((i) => {
      const p = ps[i];
      return p ? h('li', { style: `--c:${PLAYER_COLORS[p.color % 4]}` }, face(p.color, p.hat), h('div', null, h('b', null, p.name || 'Navnløs'), h('small', null, p.id === 0 ? 'Skipper. Eier båten og skylda' : p.id === o.me ? 'Det er deg' : 'Mannskap')), h('span', { class: 'stempel ' + (p.id === 0 || p.ready ? 'ok' : 'nei') }, p.id === 0 ? 'Skipper' : p.ready ? 'Klar' : 'Somler'))
        : h('li', { class: 'tom' }, h('span', { class: 'fjes' }), h('div', null, h('b', null, 'Ledig plass'), h('small', null, 'Kan ikke svømme? Søk likevel')));
    });
    this.el.replaceChildren(
      h('section', { class: 'ark mannskap' }, h('header', null, h('h2', null, 'Mannskapsliste'), h('p', null, `${REGIONS[0]!.name}. Avgang når alle er klare, eller når skipper er lei.`)), h('ol', null, slots),
        h('footer', null,
          host ? btn('planke gul stor', () => cb.cmd({ k: 'start' }), slow.length ? 'Dra uten å vente' : ps.length > 1 ? 'Kast loss' : 'Dra alene') : btn('planke stor ' + (me?.ready ? 'grå' : 'gul'), () => cb.cmd({ k: 'ready', v: !me?.ready }), me?.ready ? 'Vent litt' : 'Jeg er klar'),
          h('p', null, host ? (slow.length ? `Venter på ${slow.map((p) => p.name || 'Navnløs').join(', ')}` : ps.length > 1 ? 'Alle er klare. Det går nok bra.' : 'Ingen andre her ennå. Send lenka.') : me?.ready ? 'Skipper bestemmer når dere drar.' : 'Trykk når du har pakket matpakke.'),
          btn('dymo', () => cb.leave(), 'Til menyen'))),
      o.code !== null && h('section', { class: 'kasse' }, h('small', null, 'Romkode'), h('strong', { class: o.code.length > 6 ? 'lang' : '' }, o.code), h('p', null, 'Ferskfisk. Holdes kald.'), copy) || '');
  }
}

export class Boards { // kobler, pause, feil
  kobler = h('div', { class: 'tavle av' }); pause = h('div', { class: 'tavle pause av', role: 'dialog', 'aria-label': 'Pause' }); feil = h('div', { class: 'tavle feil av', role: 'alertdialog' });
  private kt = h('p'); private ft = h('p'); private built = false;
  constructor(private x: Ctx, private backFromPause: () => void) {
    this.kobler.append(h('div', { class: 'ark' }, h('div', { class: 'dupp', 'aria-hidden': 'true' }, h('i')), h('h2', null, 'Kobler til'), this.kt, btn('dymo', () => x.cb.leave(), 'Avbryt')));
    this.feil.append(h('div', { class: 'ark' }, h('span', { class: 'stempel nei stor' }, 'Havarert'), h('h2', null, 'Dette gikk ikke'), this.ft, btn('planke gul', () => { this.feil.classList.add('av'); x.cb.leave(); }, 'Til menyen')));
  }
  connect(t?: string) { this.kt.textContent = t || 'Kaster ut snøret og håper noen tar det.'; }
  error(t: string) { this.ft.textContent = t || 'Noe røyk. Vi vet ikke hva.'; this.feil.classList.remove('av'); (this.feil.querySelector('button') as HTMLElement).focus(); }
  solo = false;
  setPause(on: boolean, sea: boolean) {
    this.pause.classList.toggle('av', !on); if (!on) { this.built = false; return; } if (this.built) return; this.built = true;
    this.pause.replaceChildren(h('div', { class: 'ark' },
      h('header', null, h('h2', null, 'Pause'), h('p', null, sea ? this.solo ? 'Havet venter på deg. Det er tålmodig.' : 'Bare for deg. Havet fortsetter.' : 'Fiskemottaket venter.')),
      btn('planke gul stor', () => this.backFromPause(), sea ? 'Klikk for å fortsette' : 'Tilbake'),
      h('div', { class: 'to' }, h('div', { class: 'panel' }, settingsPanel(this.x)), keyTable()),
      btn('dymo rød', () => this.x.cb.leave(), 'Forlat båten')));
  }
}

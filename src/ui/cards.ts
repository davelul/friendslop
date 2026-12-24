// Fangstkort (hermetikketikett), teiplapper, skilt og treff.
import type { GameEvent, GameState, Pid } from '../sim/types';
import type { MetaSave } from './api';
import { FISH, MUTATIONS, RARITY_NAME, REGIONS, UPGRADES } from '../sim/content';
import { fishSvg, icon } from './art';
import { burst, calm, h, kg, kick, kr, pick } from './dom';
import type { Hud } from './hud';

type CatchE = Extract<GameEvent, { k: 'catch' }>;
/** Teller tall opp raskt. Returnerer stoppfunksjon. */
export function countUp(e: HTMLElement, from: number, to: number, ms: number, f: (n: number) => string) {
  let on = true; const t0 = performance.now();
  if (calm() || ms <= 0) { e.textContent = f(to); return () => {}; }
  const step = (t: number) => { if (!on) return; const u = Math.min(1, Math.max(0, (t - t0) / ms)); e.textContent = f(from + (to - from) * (1 - (1 - u) ** 3)); if (u < 1) requestAnimationFrame(step); };
  e.textContent = f(from); requestAnimationFrame(step); return () => { on = false; };
}
const BURST = [['#fffdf2', '#b9d2d6'], ['#5fe0b0', '#fffdf2', '#1f8a6b'], ['#6fb4ff', '#fffdf2', '#ffd02e'], ['#ffc84a', '#fff3c0', '#e2402a', '#fffdf2']];

export class Cards {
  el = h('div', { class: 'kort', 'aria-live': 'polite' });
  private toasts = h('div', { class: 'lapper' }); private signs = h('div', { class: 'skilt' }); private mid = h('div', { class: 'midtord' }); private tin = h('div', { class: 'boks-plass' }); private mini = h('div', { class: 'mini' });
  private hits = 0; private known = new Map<string, number>(); private tinT = 0; private signT = 0; private bathT = 0; private lastToast = ''; private lastToastE: HTMLElement | null = null; private n = 1;
  constructor(meta: MetaSave, private hud: Hud, private state: () => GameState | null) {
    for (const [k, v] of Object.entries(meta.lexicon)) this.known.set(k, v.maxKg);
    this.el.append(this.mid, this.signs, this.tin, this.mini, this.toasts);
  }
  clear() { for (const e of [this.toasts, this.signs, this.mid, this.tin, this.mini]) e.replaceChildren(); }

  toast(text: string, tone: 'bra' | 'ille' | 'rar' = 'rar') {
    if (text === this.lastToast && this.lastToastE?.isConnected) { this.n++; this.lastToastE.querySelector('em')!.textContent = '×' + this.n; kick(this.lastToastE, 'igjen'); return; }
    const e = h('div', { class: 'teip lapp ' + tone, style: `--v:${(Math.random() * 2.4 - 1.2).toFixed(2)}deg` }, h('span', null, text), h('em')); this.lastToast = text; this.lastToastE = e; this.n = 1;
    if (tone === 'ille' && /BROTT|MÅKE|ØS/.test(text)) { clearTimeout(this.signT); this.signs.replaceChildren(); } // varsler går foran skilt
    this.toasts.append(e); while (this.toasts.children.length > 4) this.toasts.firstElementChild!.remove();
    const ms = 2600 + text.length * 38; setTimeout(() => e.classList.add('ut'), ms); setTimeout(() => e.remove(), ms + 350);
  }
  word(text: string, cls = '') { const e = h('b', { class: cls }, text); this.mid.replaceChildren(e); setTimeout(() => e.remove(), 1100); }
  sign(title: string, sub: string, cls = '', ms = 4200, ico = '') {
    clearTimeout(this.signT);
    const e = h('div', { class: 'planke-skilt ' + cls }, ico && h('span', { class: 'ik', html: icon(ico) }), h('b', null, title), h('p', null, sub)); this.signs.replaceChildren(e);
    this.signT = window.setTimeout(() => { e.classList.add('ut'); setTimeout(() => e.remove(), 500); }, ms);
  }

  private catchCard(e: CatchE) {
    const f = e.fish ? FISH[e.fish] : null, old = e.fish ? this.known.get(e.fish) : undefined, fresh = !!e.fish && old === undefined, best = !fresh && old !== undefined && e.kg > old;
    if (e.fish) this.known.set(e.fish, Math.max(old ?? 0, e.kg));
    const w = h('span', null, kg(e.kg)), p = h('strong', null, kr(e.kr)), r = Math.min(3, Math.max(0, e.rarity));
    const m = e.mut ? MUTATIONS[e.mut] : null;
    const card = h('article', { class: `etikett r${r}${m ? ' mut' : ''}`, style: m ? `--mut:${m.color}` : '' },
      h('div', { class: 'stråler' }), h('header', null, f ? RARITY_NAME[r] : 'Vrakgods'), h('div', { class: 'fisk', html: e.fish ? fishSvg(e.fish, e.mut) : icon('vrak') }),
      h('h3', { class: e.title.length > 13 ? 'lang' : '' }, e.title), h('p', null, f ? f.blurb : 'Noen savner sikkert dette.'),
      h('footer', null, h('div', null, h('small', null, 'Netto'), w), h('div', { class: 'segl' }, p)),
      m && h('i', { class: 'merke mutm' }, m.name === 'Spøkelses' ? 'Spøkelse' : m.name), fresh ? h('i', { class: 'merke ny' }, 'Ny art!') : best ? h('i', { class: 'merke pers' }, 'Pers!') : null);
    this.tin.replaceChildren(card); countUp(w, 0, e.kg, 500, kg); countUp(p, 0, e.kr, 750, kr);
    setTimeout(() => burst(card, 10 + r * 14 + (m ? 12 : 0), [...BURST[r]!, ...(m ? [m.color] : [])], .8 + r * .25), 180);
    clearTimeout(this.tinT); this.tinT = window.setTimeout(() => { card.classList.add('ut'); setTimeout(() => card.remove(), 450); }, 3400 + r * 700 + (fresh ? 900 : 0));
  }

  event(e: GameEvent, me: Pid) {
    const g = this.state(), name = (id: Pid) => g?.players.find((p) => p.id === id)?.name || 'Noen', solo = (g?.players.length ?? 1) < 2;
    switch (e.k) {
      case 'catch':
        if (e.pid === me) this.catchCard(e);
        else { const m = h('div', { class: 'r' + e.rarity }, h('span', { class: 'fisk', html: e.fish ? fishSvg(e.fish, e.mut) : icon('vrak') }), h('p', null, h('b', null, e.title), h('small', null, `${name(e.pid)} · ${kg(e.kg)} · ${kr(e.kr)}`))); this.mini.append(m); while (this.mini.children.length > 3) this.mini.firstElementChild!.remove(); setTimeout(() => m.classList.add('ut'), 3600); setTimeout(() => m.remove(), 4000); }
        break;
      case 'hooked': if (e.pid === me) this.word('Den sitter!', 'bra'); break;
      case 'snap': if (e.pid === me) { this.word('Røk!', 'ille'); this.toast('Snøret røk. Fisken forteller om deg nå', 'ille'); } break;
      case 'escaped': if (e.pid === me) this.word('Den stakk', 'grå'); break;
      case 'klask': {
        if (e.by !== me) { if (e.flat) this.toast(`${name(e.by)} laget fiskepudding`, 'rar'); break; }
        if (e.flat) { this.word('FISKEPUDDING!', 'ille'); break; } if (e.dead && !e.combo) { this.word(pick(['Den er død', 'Slutt', 'Hva har den gjort deg?', 'Mamma ser deg']), 'grå'); break; }
        this.hits++; this.word(e.dead ? (e.air ? `GOD NATT! +${e.pst ?? 12} %` : pick(['GOD NATT!', 'KLASK!', 'SOV GODT!', 'FERDIG!', 'BOINK!'])) : e.air ? `I LUFTA! +${e.pst ?? 12} %` : `${pick(['KLASK', 'SMAKK', 'DUNK', 'SPLATT', 'BONK'])}!${e.left > 1 ? ` ${e.left} igjen` : ' En til'}`, e.dead ? 'bra' : ''); break;
      }
      case 'sloyd': if (e.pid === me) { this.word(e.name, e.mul >= 1.3 ? 'bra' : 'ille'); this.toast(`Sløyd: pris ×${String(e.mul).replace('.', ',')}${e.kr > 0 ? `, +${kr(e.kr)}` : ''}${e.hit >= 0 ? `. ${name(e.hit)} fikk innvollene` : ''}`, e.mul >= 1.3 ? 'bra' : 'ille'); } else if (e.hit === me) this.word('INNVOLLER!', 'ille'); else this.toast(`${name(e.pid)} sløyde: ${e.name}`, 'rar'); break;
      case 'is': if (e.what === 'rømning') this.word('RØMNING!', 'ille'); break;
      case 'inkasso': if (e.what === 'kommer') this.sign('Kyst Inkasso AS', 'Han er med på turen. Han veier 95 kilo og tar betalt i fisk.', 'ille', 5500); break;
      case 'beist': if (e.what === 'kommer' || e.what === 'avslort' || e.what === 'svelger') this.toasts.replaceChildren(); if (e.id === 'lokk' && e.what === 'avslort') this.sign('IKKE EN KAI', 'Full gass vekk, eller kast noe i gapet.', 'natt', 4200); else if (e.id === 'orm' && e.what === 'kommer') this.sign('Sjøormen', 'Den er sulten. Kast en fisk på sjøen.', 'natt', 4500); else if (e.id === 'lokk' && e.what === 'svelger') this.sign('Svelget', 'Slå på alt. Den er kilen.', 'natt', 4500); else if (e.what === 'kile') this.word(pick(['HIHI', 'HÆ-HÆ', 'IKKE DER', 'HO-HO']), 'bra'); else if (e.what === 'au') this.word('AU!', 'bra'); break;
      case 'hurt': if (e.pid === me) this.hud.hurt(); break;
      case 'overboard': clearTimeout(this.bathT); this.bathT = window.setTimeout(() => this.toast(e.pid === me ? 'Du er i sjøen. Svøm mot båten' : `${name(e.pid)} gikk over bord`, 'ille'), 70); break; // verten sier selv fra når noen ble dyttet
      case 'climb': if (e.pid !== me) this.toast(`${name(e.pid)} er om bord igjen. Våt`, 'bra'); break;
      case 'death': if (e.pid === me) this.sign('Du døde', solo ? 'Det var i det minste sjøluft.' : 'Vær en måke så lenge. Det er lov å stjele.', 'natt', 4500); else this.toast(`${name(e.pid)} er død og har blitt måke`, 'ille'); break;
      case 'revive': this.toast(e.pid === me ? 'Du er et menneske igjen. Gratulerer' : `${name(e.pid)} er tilbake fra de døde`, 'bra'); break;
      case 'stall': this.toast('Motoren gav opp', 'ille'); break;
      case 'capsize': this.signs.replaceChildren(); break; // HUD-en har et eget skilt så lenge båten ligger
      case 'righted': this.toast('Riktig vei opp. Ingen snakker om det', 'bra'); break;
      case 'sink': this.sign('Vi synker', 'Kvinner, barn og skipper først.', 'ille', 4500); break;
      case 'leak': this.toast('Lekkasje. Finn øsekaret', 'ille'); break;
      case 'draug': if (e.what === 'kommer') this.toast('Tell hvor mange dere er', 'rar'); else if (e.what === 'avslort') this.sign('Draugen', 'Den der er ikke med oss. Klubb den.', 'natt', 3200); else if (e.what === 'grep') this.toast('Noe holder fast i noen', 'ille'); else this.toast('Draugen dro. Den tok det personlig', 'bra'); break;
      case 'kr': this.hud.coin((e.n > 0 ? '+' : '') + kr(e.n)); if (e.text) this.toast(`${e.text} ${e.n > 0 ? '+' : ''}${kr(e.n)}`, e.n >= 0 ? 'bra' : 'ille'); break;
      case 'toast': if (e.text.includes('på bading')) clearTimeout(this.bathT); this.toast(e.text, e.tone); break;
      case 'utstyr': { const u = UPGRADES[e.id]; if (!e.funn) { this.toast(`${e.pid === me ? 'Du' : name(e.pid)} tok med ${u.name}`, 'bra'); break; } this.sign(u.name, `${e.pid === me ? 'Du' : name(e.pid)} åpnet kassa. ${u.good}${u.bad.startsWith('…') ? ' ' + u.bad.slice(2) : '. ' + u.bad}`, 'dag', 7000, 'vrak'); break; }
      case 'phase': this.phase(e.phase, g); break;
    }
  }
  private phase(p: string, g: GameState | null) {
    const r = REGIONS[g?.region ?? 0];
    if (p === 'dag') this.sign(g && g.overtime > 0 ? `Overtid ${g.overtime}` : r?.name ?? 'Ut på havet', `${g && g.overtime > 0 ? 'Dere kunne dratt hjem' : r?.sub ?? ''}${g ? `. Kvote ${kr(g.quota)}` : ''}`.replace('..', '.'), 'dag', 5000, 'sol');
    else if (p === 'kveld') this.sign('Kveld', 'Til havn, eller bli ute? Fisk tatt om natta er verdt det dobbelte.', 'kveld', 5500, 'kveld');
    else if (p === 'natt') this.sign('Natt', 'Det dere fanger nå, er verdt det dobbelte. Motoren høres langt ned.', 'natt', 5500, 'mane');
    else { this.signs.replaceChildren(); this.tin.replaceChildren(); this.mid.replaceChildren(); }
  }
}

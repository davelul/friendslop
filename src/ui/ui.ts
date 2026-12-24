import './ui.css';
import type { HudData, MetaSave, Screen, UiApi, UiCallbacks } from './api';
import type { GameEvent, GameState, Pid } from '../sim/types';
import { Cards } from './cards';
import { calm, h, kick } from './dom';
import { loadFonts } from './font';
import { EndScreen, Harbor } from './harbor';
import { Hud } from './hud';
import { Boards, Lobby, Menu, type Ctx } from './menu';
import { loadTextures } from './textures';

export class Ui implements UiApi {
  private el = h('div', { class: 'sh' });
  private menu: Menu; private lob: Lobby; private boards: Boards; private hudV = new Hud(); private cards: Cards; private harbor: Harbor; private end: EndScreen;
  private cur: Screen = 'meny'; private g: GameState | null = null; private pausedBy = false; private manual = false; private unlockedAt = 0; private pauseOn = false; private cb: UiCallbacks;

  constructor(root: HTMLElement, cb: UiCallbacks, meta: MetaSave) {
    this.cb = cb;
    const ctx: Ctx = { root, cb, meta, prof: { ...meta.profile }, set: { ...meta.settings } };
    this.menu = new Menu(ctx); this.lob = new Lobby(ctx); this.boards = new Boards(ctx, () => this.unpause());
    this.cards = new Cards(meta, this.hudV, () => this.g); this.harbor = new Harbor(ctx, () => this.toggleManual()); this.end = new EndScreen(ctx);
    this.el.append(this.hudV.el, this.cards.el, this.harbor.el, this.end.el, this.menu.el, this.lob.el, this.boards.kobler, this.boards.pause, this.boards.feil);
    root.append(this.el); void loadFonts(); void loadTextures();
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.cur === 'spill' && this.g && this.ashore(this.g)) this.toggleManual(); });
    this.screen('meny');
  }
  private ashore(g: GameState) { return g.phase === 'havn' || g.phase === 'tap' || g.phase === 'seier'; }
  private toggleManual() { this.manual = !this.manual; if (this.g) this.drawPause(this.manual, !this.ashore(this.g)); }
  private unpause() { this.manual = false; if (this.g && this.ashore(this.g)) { this.drawPause(false, false); return; } this.cb.resume(); }
  private drawPause(on: boolean, sea: boolean) { if (on === this.pauseOn) return; this.pauseOn = on; this.boards.solo = this.g ? this.g.players.length < 2 : false; this.boards.setPause(on, sea); }

  screen(s: Screen, o?: { text?: string }) {
    this.cur = s; this.menu.show(s === 'meny'); this.lob.show(s === 'lobby'); this.boards.kobler.classList.toggle('av', s !== 'kobler'); if (s === 'meny' && o?.text) this.menu.invite(o.text); if (s === 'kobler') this.boards.connect(o?.text);
    this.hudV.show(s === 'spill'); if (s !== 'spill') { this.harbor.hide(); this.end.hide(); this.cards.clear(); this.manual = this.pausedBy = false; this.unlockedAt = 0; this.drawPause(false, true); this.g = null; }
  }
  lobby(o: { code: string | null; link: string | null; g: GameState; me: Pid }) { this.lob.update(o); }

  hud(d: HudData) {
    const { g } = d; this.g = g; if (this.cur !== 'spill') return;
    const land = this.ashore(g); this.el.classList.toggle('land', land); this.el.classList.toggle('grepet', !!d.draug?.grab && d.draug.victim === d.me && d.pl.mode === 'dekk');
    if (land) {
      if (g.phase === 'havn') { this.end.hide(); this.harbor.update(g, d.me); } else { this.harbor.hide(); this.end.update(g, d.me); }
      this.unlockedAt = 0; this.pausedBy = false; if (this.pauseOn && !this.manual) this.drawPause(false, false); return;
    }
    this.harbor.hide(); this.end.hide(); this.manual = false; this.hudV.update(d);
    const now = performance.now(); if (d.locked) { this.unlockedAt = 0; this.pausedBy = false; } else if (!this.unlockedAt) this.unlockedAt = now;
    this.drawPause(!d.locked && (this.pausedBy || now - this.unlockedAt > 220), true);
  }
  event(e: GameEvent, me: Pid) {
    if (this.cur !== 'spill') return; this.cards.event(e, me);
    if (!calm() && (e.k === 'boom' || e.k === 'capsize' || (e.k === 'hurt' && e.pid === me && e.n >= 8))) kick(this.hudV.el, 'riste');
  }
  error(text: string) { this.boards.error(text); }
  paused(p: boolean) { this.pausedBy = p; if (this.cur === 'spill' && !(this.g && this.ashore(this.g))) this.drawPause(p, true); }
  blocksMouse() { return this.cur !== 'spill' || this.pauseOn || this.harbor.open || this.end.open || !this.boards.feil.classList.contains('av'); }
}

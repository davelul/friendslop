import { Peer, type DataConnection } from 'peerjs';
import { PROTOCOL, type ClientMsg, type HostMsg, type Pid, type Profile } from '../sim/types';
import { Unpacker, frames, pack } from './wire';

const NOROOM = 'Fikk ikke kontakt med romtjenesten. Sjekk nettet og prøv igjen.';
const PREFIX = 'siste-hal-v1-', LETTERS = 'ABCDEFGHJKLMNPRSTUVXYZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => LETTERS[b % LETTERS.length]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
interface Link { pid: Pid; key?: string; peer: string; main: DataConnection | null; fast: DataConnection | null; rx: Unpacker; seen: number }

export interface HostHandlers { open(code: string): void; join(pid: Pid, profile: Profile, key: string): void; leave(pid: Pid): void; msg(pid: Pid, m: ClientMsg): void; error(text: string): void; full(): boolean }
/** Verten: tar imot opptil tre venner. */
export class HostNet {
  code = newCode(); private peer!: Peer; private links = new Map<string, Link>(); private tries = 0; private closed = false; private timer = 0; private opened = false;
  constructor(private h: HostHandlers) { this.open(); setTimeout(() => { if (!this.opened && !this.closed) this.h.error(NOROOM); }, 20000); this.timer = window.setInterval(() => this.reap(), 2000); }
  private open() {
    const peer = (this.peer = new Peer(PREFIX + this.code, { debug: 0 }));
    peer.on('open', () => { this.opened = true; this.h.open(this.code); });
    peer.on('connection', (c) => this.accept(c));
    peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    peer.on('error', (e) => {
      if (this.closed) return; const t = (e as { type?: string }).type;
      if (t === 'unavailable-id' && this.tries++ < 5) { peer.destroy(); this.code = newCode(); this.open(); }
      else if (!this.opened) this.h.error(NOROOM); // senere brudd tar 'disconnected' seg av, turen fortsetter
    });
  }
  private accept(c: DataConnection) {
    c.on('open', () => {
      let l = this.links.get(c.peer);
      if (!l) { l = { pid: -1, peer: c.peer, main: null, fast: null, rx: new Unpacker(), seen: performance.now() }; this.links.set(c.peer, l); }
      if (c.label === 'fast') l.fast = c; else l.main = c;
    });
    c.on('data', (d) => {
      const l = this.links.get(c.peer); if (!l) return; l.seen = performance.now(); const m = l.rx.read(d) as ClientMsg | null; if (!m) return;
      if (m.m === 'hei') {
        if (l.pid >= 0) return;
        if (m.ver !== PROTOCOL) { this.raw(c, { m: 'nei', why: 'Dere har ulike versjoner av spillet. Last siden på nytt, begge to.' }); return; }
        const key = String(m.key), gammel = [...this.links.values()].find((x) => x !== l && x.pid >= 0 && x.key === key && performance.now() - x.seen > 1500); if (gammel) this.drop(gammel.peer); // samme spiller kommer igjen før den gamle linja har dødd
        const used = new Set([...this.links.values()].map((x) => x.pid)), pid = [1, 2, 3].find((i) => !used.has(i));
        if (pid === undefined || this.h.full()) { this.raw(c, { m: 'nei', why: 'Båten er full. Det er plass til fire.' }); return; }
        l.pid = pid; l.key = key; this.raw(c, { m: 'hei', pid, ver: PROTOCOL }); this.h.join(pid, { name: String(m.profile?.name ?? ''), hat: m.profile?.hat }, key);
      } else if (l.pid >= 0) { try { this.h.msg(l.pid, m); } catch { /* en ødelagt melding skal ikke velte båten */ } }
    });
    c.on('close', () => { if (c.label !== 'fast') this.drop(c.peer); });
    c.on('error', () => { if (c.label !== 'fast') this.drop(c.peer); });
  }
  private reap() { const now = performance.now(); for (const l of [...this.links.values()]) if (now - l.seen > 25000) { this.raw(l.main, { m: 'nei', why: 'Forbindelsen til båten falt ut. Bruk samme kode for å bli med igjen.' }); this.drop(l.peer); } }
  private drop(peer: string) { const l = this.links.get(peer); if (!l) return; this.links.delete(peer); try { l.main?.close(); l.fast?.close(); } catch { /* allerede lukket */ } if (l.pid >= 0) this.h.leave(l.pid); }
  private raw(c: DataConnection | null, m: HostMsg | string) { if (!c?.open) return; for (const f of frames(typeof m === 'string' ? m : pack(m))) c.send(f); }
  send(pid: Pid, m: HostMsg) { for (const l of this.links.values()) if (l.pid === pid) this.raw(l.main, m); }
  all(m: HostMsg, fast = false) {
    if (!this.links.size) return; const s = pack(m);
    for (const l of this.links.values()) if (l.pid >= 0) { const c = fast && l.fast?.open ? l.fast : l.main; if (fast && (c?.dataChannel?.bufferedAmount ?? 0) > 60000) continue; this.raw(c, s); }
  }
  get count() { return this.links.size; }
  close() { this.closed = true; clearInterval(this.timer); this.peer.destroy(); }
}

export interface JoinHandlers { msg(m: HostMsg): void; error(text: string): void }
/** En venn som blir med via romkode. */
export class JoinNet {
  private peer: Peer; private main: DataConnection | null = null; private fast: DataConnection | null = null; private rx = new Unpacker(); private closed = false; private ok = false; private t0 = 0; private last = performance.now(); private timer: number; private beat: Worker; private url: string;
  constructor(code: string, profile: Profile, key: string, private h: JoinHandlers) {
    this.peer = new Peer({ debug: 0 }); this.t0 = window.setTimeout(() => { if (!this.ok) this.fail('Fant ingen båt. Sjekk koden, eller prøv et annet nett. Noen nett blokkerer direkte forbindelse.'); }, 18000);
    this.peer.on('open', () => {
      const id = PREFIX + cleanCode(code), c = (this.main = this.peer.connect(id, { label: 'main', reliable: true, serialization: 'raw' }));
      c.on('open', () => { for (const f of frames(pack({ m: 'hei', profile, ver: PROTOCOL, key } satisfies ClientMsg))) c.send(f); this.fast = this.peer.connect(id, { label: 'fast', reliable: false, serialization: 'raw' }); this.fast.on('data', (d) => this.read(d)); });
      c.on('data', (d) => this.read(d)); c.on('close', () => this.fail('Verten forlot havna. Turen er over.'));
    });
    this.peer.on('error', (e) => { const t = (e as { type?: string }).type; if (t === 'peer-unavailable' && !this.ok) this.fail('Fant ingen båt med den koden.'); else if (!this.ok) this.fail('Fikk ikke kontakt. Sjekk nettet og prøv igjen.'); });
    // En skjult fane tegner ikke og sender derfor ikke noe. En arbeider sier fra at vi fortsatt er her.
    this.url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),2500)'], { type: 'text/javascript' })); this.beat = new Worker(this.url); this.beat.onmessage = () => { if (this.ok) this.send({ m: 'ping' }); };
    this.timer = window.setInterval(() => { if (this.ok && performance.now() - this.last > 14000) this.fail('Mistet kontakten med verten.'); }, 2000);
  }
  private read(d: unknown) { this.last = performance.now(); const m = this.rx.read(d) as HostMsg | null; if (!m) return; if (m.m === 'nei') { this.fail(m.why); return; } if (m.m === 'hei') this.ok = true; this.h.msg(m); }
  private fail(t: string) { if (this.closed) return; this.close(); this.h.error(t); }
  send(m: ClientMsg, fast = false) { const c = fast && this.fast?.open ? this.fast : this.main; if (c?.open) for (const f of frames(pack(m))) c.send(f); }
  close() { this.closed = true; this.beat.terminate(); URL.revokeObjectURL(this.url); clearTimeout(this.t0); clearInterval(this.timer); this.peer.destroy(); }
}

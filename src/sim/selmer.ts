import { FISH } from './content';
import { KAI } from './kai';
import { clamp, dist, type Vec3 } from './math';
import type { Pid, Rop, SelmerState } from './types';
import type { Item, P, World } from './world';

type Mood = SelmerState['mood'];
interface Linje { id?: string /* leksa: det han roper fra kaia hvis dere drar før dere har hørt det */; t: string; m?: Mood; peker?: SelmerState['peker']; valg?: { t: string; svar: Linje[] }[]; stille?: Linje[] }
export type Steg = 'vent' | 'prat' | 'klubb' | 'kasse' | 'stang' | 'klar' | 'loss';
const kr = (n: number) => `${n} kroner`;

/**
 * Selmer. Kjøper fisk, eier kaia, eier båten og er en sel. Han tar imot gruppa på brygga før første tur.
 * Alt han sier styres av verten, så alle hører det samme. Ingenting er påbudt: hopper alle om bord, drar dere.
 */
export class Selmer {
  steg: Steg = 'vent'; private ko: Linje[] = []; private etter: (() => void) | null = null; private no: Linje | null = null; private noT = 0; private innfall: { l: Linje; til: number } | null = null;
  private n = 0; private look: Pid = -1; private hitN = 0; private kastN = 0; private slagN = 0; private spisN = 0; private sint = 0; private maseT = 8; private kast: { t: number; q: number }[] = []; private igjenT = 0; private lossT = 0; private sagt = new Set<string>(); private slaar: { p: P; t: number } | null = null;
  drept = 0; lagt = 0; fanget = new Set<Pid>(); private igjen = false; private savn = 0;
  constructor(private w: World) {}

  reset(igjen: boolean) {
    this.steg = 'vent'; this.ko = []; this.etter = null; this.no = null; this.innfall = null; this.look = -1; this.sint = 0; this.maseT = 7; this.kast = []; this.lossT = 0; this.sagt.clear(); this.hort.clear(); this.drept = this.lagt = 0; this.fanget.clear(); this.igjen = igjen; this.slaar = null; this.savn = 0;
  }
  get state(): SelmerState {
    const l = this.innfall?.l ?? this.no, valg = !this.innfall && this.no?.valg;
    return { n: this.n, text: l?.t ?? '', mood: l?.m ?? 'rolig', peker: l?.peker ?? null, look: this.look, valg: valg ? valg.map((v) => v.t) : null, videre: !this.innfall && !!this.no && !valg, steg: this.steg, hitN: this.hitN, kastN: this.kastN, slagN: this.slagN, spisN: this.spisN, drept: this.drept, lagt: this.lagt, fanget: [...this.fanget], loss: this.lossT > 0 ? Math.ceil(this.lossT) : 0 };
  }

  // ---------- prat ----------
  private hort = new Set<string>();
  private visT = -1; private blaT: Pid = -1;
  private vis(l: Linje) { this.visT = this.w.t; if (l.id) this.hort.add(l.id); this.n++; this.w.emit({ k: 'prat', len: l.t.length, mood: l.m ?? 'rolig', p: [KAI.selmer[0], KAI.y + 1.25, KAI.selmer[2]] }); this.w.dirty = true; }
  private si(ls: Linje[], etter?: () => void) { this.ko = [...ls]; this.etter = etter ?? null; this.innfall = null; this.neste(); }
  private neste() {
    const l = this.ko.shift() ?? null; this.no = l; this.w.dirty = true; if (l) { this.noT = l.valg ? 14 : 2.8 + l.t.length * 0.062; this.vis(l); return; }
    const f = this.etter; this.etter = null; f?.();
  }
  /** Et innfall avbryter, og så fortsetter han der han var. */
  innskudd(t: string, m: Mood = 'sur') { const l = { t, m }; this.innfall = { l, til: this.w.t + 1.6 + t.length * 0.05 }; this.vis(l); }
  private engang(id: string, t: string, m?: Mood) { if (this.sagt.has(id)) return; this.sagt.add(id); this.innskudd(t, m); }

  snakk(p: P) {
    const nær = dist(p.p, KAI.selmer) <= 3.6; if (!nær && !(this.no && !this.innfall && dist(p.p, KAI.selmer) < 16)) return; this.look = p.info.id;
    if (this.innfall) { this.innfall = null; this.w.dirty = true; if (this.no) { this.n++; return; } }
    if (this.no) { if (!this.no.valg && this.w.t - this.visT > (this.blaT === p.info.id ? 0.12 : 0.7)) { this.blaT = p.info.id; this.neste(); } return; } // trykker alle samtidig, blar han bare én gang. Den som blar, kan bla fort
    if (this.steg === 'vent') { this.steg = 'prat'; this.blaT = p.info.id; this.si(this.igjen ? this.tilbake() : this.hei(), () => (this.igjen ? this.ferdig(false) : this.startKlubb())); return; }
    if (this.steg === 'klar' && this.igjen && !this.sagt.has('øv')) { this.sagt.add('øv'); this.si([{ t: 'Vil dere øve? Greit. Det er jeg som må se på.', m: 'sur' }], () => this.startKlubb()); return; }
    this.innskudd(this.mas(), 'rolig');
  }
  svar(p: P, i: number) {
    const v = this.no?.valg?.[i]; if (!v || this.innfall || dist(p.p, KAI.selmer) > 5) return; this.look = p.info.id; this.ko.unshift(...v.svar); this.neste();
  }
  private hei(): Linje[] {
    const n = this.w.online.length, q = this.w.quota;
    return [
      { t: n > 1 ? `Endelig. ${['', '', 'To', 'Tre', 'Fire'][n]} stykker. Jeg bestilte fagfolk.` : 'Endelig. Bare du? Jeg bestilte et helt mannskap. Jeg sier «dere» likevel, så høres det bedre ut.' },
      { t: 'Jeg heter Selmer. Jeg kjøper fisk, eier kaia og er en sel. Spørsmål tas til slutt.' },
      { t: 'Der nede ligger båten deres. Den er leid. Av meg. Den flyter nesten hele tida.', peker: 'baat', m: 'glad' },
      { t: 'Har noen av dere fisket før?', valg: [
        { t: 'Ja, masse', svar: [{ t: 'Det sa de forrige også. Vi fant en støvel.', m: 'sur' }] },
        { t: 'Nei, aldri', svar: [{ t: 'Ærlig. Det er mer enn jeg fikk av de forrige.', m: 'glad' }] },
        { t: 'Er du en sel?', svar: [{ t: 'Er du fra politiet?', m: 'sjokk' }, { t: 'Da går vi videre.', m: 'sur' }] },
      ], stille: [{ t: 'Stillhet. Det er også et svar.', m: 'sur' }] },
      { id: 'kvote', t: `Dere skal skaffe fisk for ${kr(q)} før natta er over. Det kalles en kvote. Jeg kaller det husleie.` },
      { t: n > 1 ? 'Først en prøve. Ta klubba med 3. Jeg kaster ut litt fisk. Den lever, og den er sint.' : 'Først en prøve. Ta klubba med 3. Jeg kaster ut en torsk. Den lever, og den er sint.', m: 'glad' },
    ];
  }
  private tilbake(): Linje[] {
    const r = this.w.rng;
    return [
      { t: r.pick(['Der er dere jo. Båten fant jeg i fjæra. Dere fant jeg ikke.', 'Dere lever. Da må jeg skrive om talen.', 'Forrige mannskap gjorde det bedre. De druknet, men med fisk.']), m: 'sur' },
      { t: `Ny båt, samme husleie: ${kr(this.w.quota)} før natta er over.`, peker: 'baat' },
      { t: 'Vil dere øve, så snakk med meg igjen. Ellers hopper dere om bord.' },
    ];
  }

  // ---------- øving ----------
  private startKlubb() { this.steg = 'klubb'; this.maseT = 9; const n = Math.min(4, this.w.online.length); for (let i = 0; i < n; i++) this.kast.push({ t: 0.35 + i * 0.7, q: i }); this.w.dirty = true; }
  private slengFisk(q: number) {
    const w = this.w, land = w.online.filter((x) => x.mode === 'land'), p = land[q % Math.max(1, land.length)] ?? w.online[0]; if (!p) return; const at: Vec3 = [KAI.selmer[0] + 0.15, KAI.y + 1.25, KAI.selmer[2] + 0.45], it = w.spawnCatch({ fish: FISH.torsk, loot: null, mut: null, kg: Math.round(w.rng.range(3.2, 6.5) * 10) / 10 }, p, at, true);
    // Den skal lande foran føttene på den som skal slå, så ingen mister den av syne
    const til: Vec3 = p.mode === 'land' ? [clamp(p.p[0] - Math.sin(p.yaw) * 1.3, KAI.x0 + 1, KAI.x1 - 1), KAI.y, clamp(p.p[2] - Math.cos(p.yaw) * 1.3, KAI.z0 + 1.5, KAI.z1 - 1.5)] : [KAI.selmer[0] + 0.7, KAI.y, KAI.selmer[2] + 2.8], T = 0.92;
    it.v = [(til[0] - at[0]) / T, 3.2, (til[2] - at[2]) / T]; it.prove = true;
  }
  klubbet(dead: boolean) {
    if (!dead) { this.engang('slag', 'Det der var et klapp på skulderen. Hardere.'); return; } this.drept++; this.w.dirty = true;
    if (this.steg !== 'klubb') return; this.steg = 'kasse'; this.maseT = 9; this.ko = []; this.no = null; this.etter = null; this.innfall = null;
    this.si([{ t: 'Den er død. Eller veldig skuffet.', m: 'glad' }, { t: 'Ta den opp med E, og legg den i kassa mi. Den blå.', peker: 'kasse' }]);
  }
  bom() { if (this.steg === 'klubb') this.engang('bom' + Math.min(2, this.savn++), ['Du slo planken. Planken var ikke med i avtalen.', 'Den med øyne. Sikt på den med øyne.', 'Fisken ler. Jeg hører det.'][Math.min(2, this.savn - 1)]!); }
  levert(p: P, it: Item) {
    this.lagt++; this.look = p.info.id; this.w.dirty = true; if (it.alive) this.engang('levende', 'Den lever ennå. Nå er det mitt problem. Takk for den.');
    if (this.steg !== 'kasse' && this.steg !== 'klubb') { this.innskudd(this.w.rng.pick(['Takk. Provisjon.', 'Den var strengt tatt min fra før.', 'Mer. Alltid mer.']), 'glad'); return; }
    this.steg = 'stang'; this.maseT = 14; this.ko = []; this.no = null; this.innfall = null;
    this.si([
      { t: 'Pent. Sånn gjør dere om bord også: klubb den, sløy den med F, legg den på is. Sløyd fisk betaler jeg mer for.', m: 'glad' },
      { t: 'Fisk som ligger på dekk, blir dårlig. Da blir jeg også dårlig. Mot dere.', m: 'sur' },
      { id: 'stang', t: 'Så stanga. Ta 1, still dere på kanten, hold museknappen og slipp. Snøret skal i sjøen. Bare snøret.', peker: 'sjo' },
    ]);
  }
  napp(p: P) { this.look = p.info.id; this.engang('napp', 'DET NAPPER! Klikk! Klikk nå!', 'sjokk'); }
  krok(p: P) { this.look = p.info.id; this.engang('krok', 'Hold for å sveive. Rykker den, slipper du knappen og legger stanga mot. Snøret er mitt.', 'sjokk'); }
  rok(p: P) { this.look = p.info.id; this.innskudd(this.w.rng.pick(['Der røk det. 40 kroner. Jeg bare tenker høyt.', 'Når den rykker, slipper du knappen. Det er hele hemmeligheten.', 'Snøret er dødt. Prøv igjen, det er billig ennå.'])); }
  land(p: P) {
    this.fanget.add(p.info.id); this.look = p.info.id; this.w.dirty = true; if (this.steg !== 'stang') return; this.steg = 'klar'; this.maseT = 16; this.ko = []; this.no = null; this.innfall = null;
    this.si([
      { t: 'En fisk! Fra min egen brygge. Den er min. Men teknikken var din.', m: 'glad' },
      { id: 'os', t: 'Tre ting om havet. Én: Renner det vann inn, øser dere med 2.', peker: 'baat' },
      { id: 'kreng', t: 'To: Krenger båten, løper alle til den andre siden. Ikke diskuter. Løp.', peker: 'baat' },
      { t: 'Tre: Om natta betaler jeg dobbelt. Spør ikke hvorfor det er så få som selger da.', peker: 'sjo', m: 'sjokk' },
      { t: `Kom tilbake hit med ${kr(this.w.quota)}. Klarer dere det ikke, sender jeg fetteren min. Han er 95 kilo.`, m: 'sur' },
      { t: 'Hopp om bord. Når alle er i båten, kaster jeg loss.', peker: 'baat', m: 'glad' },
    ], () => this.ferdig(true));
  }
  private ferdig(_ovd: boolean) { this.steg = 'klar'; this.maseT = 14; this.w.dirty = true; }

  // ---------- påfunn ----------
  hit(p: P) {
    this.hitN++; this.sint++; this.look = p.info.id; this.w.dirty = true; const n = p.info.name;
    if (this.sint >= 5) { this.sint = 0; this.innskudd('Så. Da er vi skuls.', 'glad'); this.slagN++; this.slaar = { p, t: 0.32 }; return; }
    this.innskudd(['Au.', `Det der kommer på regninga, ${n}.`, 'Jeg teller, vet du. Det var tre.', `Siste advarsel, ${n}. Jeg har luffer.`][this.sint - 1]!, this.sint > 2 ? 'sur' : 'sjokk');
  }
  /** Fisk kastet mot ansiktet. Han klager aldri på mat. */
  mat(p: P | undefined) { this.spisN++; if (p) this.look = p.info.id; this.innskudd(this.w.rng.pick(['Takk. Det var lunsj.', 'Mmf.', 'Litt salt. Ellers grei.']), 'glad'); }
  kom(name: string) { this.innskudd(`Der kom ${name}. Sent. Det trekkes.`, 'sur'); }
  plask(p: P, dyttet: boolean) { this.look = p.info.id; if (dyttet) this.engang('dytt' + (p.info.id % 4), 'Godt samarbeid. Jeg så ingenting.', 'glad'); else this.engang('plask', `Det var brygga, ${p.info.name}. Den slutter der.`, 'sjokk'); }
  private mas(): string {
    const r = this.w.rng, en = this.w.online.length < 2;
    switch (this.steg) {
      case 'vent': return r.pick(['Hallo! Her borte. Den pene.', 'Jeg står her. Ta den tida dere trenger. Jeg tar betalt for den.', 'Kom hit, så får dere lønn. Nei, vent. Kom hit.']);
      case 'klubb': return r.pick(['Klubba er på 3. Fisken er på planken.', 'Den dør ikke av å bli sett på.', 'Slå den i hodet. Enden med øynene.']);
      case 'kasse': return r.pick(['Ta den opp med E. Den blå kassa er min.', 'Den bærer ikke seg selv. Den prøvde nettopp.']);
      case 'stang': return r.pick(['Stang på 1. Stå på kanten, hold museknappen og slipp.', 'Vent til duppen går under. Så klikker du.', 'Fisken bor i sjøen. Kast dit.']);
      default: return r.pick([en ? 'Båten ligger der. Hopp.' : 'Alle om bord. Den som er sist, betaler.', 'Hopp langt. Eller fall. Begge deler er underholdning.', 'Dere betaler for tida, vet dere.']);
    }
  }

  // ---------- klokka ----------
  step(dt: number) {
    const w = this.w; this.sint = Math.max(0, this.sint - (w.n % 720 === 0 ? 1 : 0));
    if (this.innfall && w.t > this.innfall.til) { this.innfall = null; w.dirty = true; if (this.no) this.n++; }
    else if (!this.innfall && this.no && (this.noT -= dt) <= 0) { if (this.no.stille) this.ko.unshift(...this.no.stille); this.neste(); }
    if (this.slaar && (this.slaar.t -= dt) <= 0) { const p = this.slaar.p; this.slaar = null; if (p.mode === 'land') { w.emit({ k: 'hit', p: [p.p[0], KAI.y + 1, p.p[2]], by: -1, what: 'spiller' }); w.push(p, [-7.5 - Math.max(0, p.p[0] - 5), 4.4, w.rng.range(-0.6, 0.6)], 0.9, -1); } }
    for (const k of [...this.kast]) if ((k.t -= dt) <= 0) { if (k.t > -1) { this.kastN++; k.t = -1; this.w.dirty = true; } else if (k.t < -1.28) { this.kast = this.kast.filter((x) => x !== k); this.slengFisk(k.q); } }
    // Rømte alle øvingsfiskene, kaster han en ny
    if ((this.steg === 'klubb' || this.steg === 'kasse') && !this.kast.length) {
      const har = w.items.some((i) => i.kind === 'fisk' && (i.frame === 'k' || i.by >= 0)); if (har) this.igjenT = 0; else if ((this.igjenT += dt) > 1.6) { this.igjenT = 0; this.innskudd(w.rng.pick(['Den svømte hjem. Her er en ny.', 'Der dro den. Jeg har flere. Dessverre for dem.']), 'sur'); this.kast.push({ t: 0.6, q: 0 }); if (this.steg === 'kasse' && !this.lagt) this.steg = 'klubb'; w.dirty = true; }
    }
    if (!this.no && !this.innfall && this.steg !== 'loss' && (this.maseT -= dt) <= 0) { this.maseT = w.rng.range(15, 24); this.innskudd(this.mas(), 'rolig'); }
    // Avgang
    const on = w.online, inne = on.filter((p) => p.mode === 'dekk').length;
    if (this.steg !== 'loss') { if (on.length && inne === on.length) { if ((this.savn2 += dt) > 1.2) this.loss(null); } else this.savn2 = 0; }
    else {
      if (!inne) { const f = this.før; this.steg = f?.steg ?? 'klar'; if (f) { this.ko = f.no ? [f.no, ...f.ko] : f.ko; this.etter = f.etter; if (this.ko.length) this.neste(); } this.før = null; this.lossT = 0; // han fortsetter der han ble avbrutt
        this.innskudd('Bestem dere.', 'sur'); w.dirty = true; return; }
      const før = Math.ceil(this.lossT); this.lossT -= dt; if (Math.ceil(this.lossT) !== før) w.dirty = true; if (this.lossT <= 0) w.avgang();
    }
  }
  private savn2 = 0; private før: { steg: SelmerState['steg']; no: Linje | null; ko: Linje[]; etter: (() => void) | null } | null = null;
  /** Det de ikke rakk å høre, ropt etter båten. Siste setning kommer aldri fram. */
  rest(): Omit<Rop, 'n'>[] {
    if (this.igjen) return []; const h = this.hort, l: [string, boolean][] = [
      [`DERE SKYLDER MEG ${kr(this.w.quota).toUpperCase()}! FØR NATTA ER OVER!`, !h.has('kvote')], ['STANG PÅ 1! HOLD, SLIPP, OG KLIKK NÅR DET NAPPER!', !h.has('stang') && !this.fanget.size], ['KLUBB FISKEN MED 3! OG SÅ PÅ IS MED DEN!', !this.drept],
      ['RENNER DET INN, ØSER DERE MED 2!', !h.has('os')], ['KRENGER BÅTEN, LØPER DERE TIL DEN ANDRE SIDA!', !h.has('kreng')]];
    const ut = l.filter((x) => x[1]).map((x) => x[0]); if (!ut.length) return []; ut.push('OG DET ALLER VIKTIGSTE! UANSETT HVA SOM SKJER, MÅ DERE ALDRI, ALDRI ...'); return ut.map((t) => ({ navn: 'Selmer roper', t, m: 'sjokk', kilde: 'selmer' }));
  }
  /** by: den som ikke ville vente på de andre. */
  loss(by: P | null) {
    if (this.steg === 'loss') return; const w = this.w, tidlig = this.steg === 'vent' || this.steg === 'prat', borte = w.online.filter((p) => p.mode !== 'dekk'); this.før = { steg: this.steg, no: this.no, ko: this.ko, etter: this.etter }; this.steg = 'loss'; this.lossT = by ? 5 : tidlig && !this.igjen ? 4.2 : 3.4; this.ko = []; this.no = null; this.etter = null; w.dirty = true;
    this.innskudd(by ? `${by.info.name} vil ikke vente. ${borte.map((p) => p.info.name).join(' og ') || 'Ingen'} får hjelp ned i båten av meg.` : tidlig && !this.igjen ? 'Dere skulle snakket med meg først. Men greit. Det er deres begravelse.' : w.rng.pick(['Jeg kaster loss. Ikke kom tilbake uten fisk.', 'Løs fortøyning. God tur. Husleia løper.', 'Da drar dere. Vink pent til båten når den synker.']), tidlig ? 'sur' : 'glad');
  }
}

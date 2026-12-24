import type { Rop } from './types';
import type { World } from './world';

type Linje = Omit<Rop, 'n'>;
const KANAL = 'Kystradioen', RAR = 'Ukjent kanal';
const DAG = [
  'Værmelding: ja.', 'Noen har mistet en ku i Skvulpefjorden. Den henger høyt, sier eieren.', 'Vi minner om at redningsvest er frivillig. Det er flyting også.', 'Til han i gult oljehyre: Du står på feil side av båten.',
  'En jolle er meldt stjålet. Eieren er lettet.', 'Fiskeprisen er god i dag. Fiskerne er omtrent som i går.', 'Det meldes om en sel med slips på kaia. Ikke skriv under på noe.', 'Savnet: én mann, 95 kilo, med koffert. Ikke lån ham noe.',
  'Båten foran dere har forkjørsrett. Den er en holme.', 'Vi spiller nå en sang om torsk. Nei, vi gjør ikke det.', 'Husk at det er promillegrense. Den gjelder også måkene.', 'En lytter spør om båten skal lekke. Svar: litt.',
];
const NATT = (navn: string[], n: number) => [
  `Hvor mange er dere om bord? Vi teller ${n + 1}.`, `Kveldens savnede: ${navn.join(', ')}. Vi oppdaterer lista hver time.`, '... opp ... opp ... nesten oppe ...', 'Dette er Kystradioen. Nei. Det er det ikke.',
  'Fyret dere styrer etter, ble revet i 1962.', `${navn[0]}. Ikke snu deg.`, 'Vi hører motoren deres. Vi hører den nedenfra.', 'Selmer har solgt båten deres før. Den har aldri kommet tilbake.', 'Værmelding: nei.',
];

/** Stemmer om bord: Selmer som roper etter dere, inkassomannen som presenterer seg, og radioen når det er langt å kjøre. */
export class Radio {
  private ko: Linje[] = []; private no: Rop | null = null; private t = 0; private n = 0; private pause = 26; private brukt = new Set<string>(); private stengt = false; ropt = false;
  constructor(private w: World) {}
  get state(): Rop | null { return this.no; }
  /** Ny tur. Vitsene som er brukt, huskes, så de samme ikke kommer hver gang. */
  reset() { this.ko = []; this.no = null; this.pause = 26; this.stengt = false; this.ropt = false; }
  si(l: Linje[]) { this.ko.push(...l); }
  private vis(l: Linje) { const w = this.w; this.no = { ...l, n: ++this.n }; this.t = (l.kilde === 'selmer' ? 1.5 : 2.4) + l.t.length * 0.055; w.emit({ k: 'prat', len: l.t.length, mood: l.m, kilde: l.kilde, p: l.kilde === 'selmer' ? [5.2, 2.4, -2.4] : [...w.boat.p] }); w.dirty = true; }
  private trekk(l: string[]) { let v = l.filter((x) => !this.brukt.has(x)); if (!v.length) { for (const x of l) this.brukt.delete(x); v = l; } const t = this.w.rng.pick(v); this.brukt.add(t); return t; }
  step(dt: number) {
    const w = this.w, b = w.boat, stille = b.capsized || w.sinking || w.deep.busy || w.draug?.frame === 'b' || (w.rogue && !w.rogue.hit);
    if (this.no) { if ((this.t -= dt) <= 0) { this.no = null; w.dirty = true; } if (this.no?.kilde === 'radio' && stille) { this.no = null; w.dirty = true; } return; }
    // Selmer rekker ikke hele leksa før båten er for langt unna
    if (this.ko[0]?.kilde === 'selmer' && this.ko.length > 1 && Math.hypot(b.p[0], b.p[2]) > 48) this.ko = this.ko.slice(-1);
    const l = this.ko.shift(); if (l) { this.vis(l); return; }
    if (w.phase === 'kveld' && !this.stengt && !stille) { this.stengt = true; this.pause = 45; this.vis({ navn: KANAL, kilde: 'radio', m: 'rolig', t: 'Vi stenger for kvelden. Det som snakker på denne kanalen etterpå, er ikke oss.' }); return; }
    if (stille || !w.departed || !b.engine || !w.gear || w.alive.some((p) => p.line?.s === 'kamp' || p.gut)) return; // bare når det er langt å kjøre
    if ((this.pause -= dt) > 0) return; this.pause = w.rng.range(34, 58); const natt = w.phase === 'natt', navn = w.online.map((p) => p.info.name);
    this.vis(natt ? { navn: RAR, kilde: 'radio', m: 'sjokk', t: this.trekk(NATT(navn, w.alive.length)) } : { navn: KANAL, kilde: 'radio', m: 'rolig', t: this.trekk(DAG) });
  }
}

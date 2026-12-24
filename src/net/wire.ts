// Pakking av meldinger: JSON med avrundede tall, delt i biter når de blir for store for en datakanal.
const MAX = 14000;
let nextId = 1;
export const pack = (o: unknown) => JSON.stringify(o, (_, v) => (typeof v === 'number' ? (Number.isInteger(v) ? v : Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0) : v));
export function frames(s: string): string[] {
  if (s.length <= MAX) return [s];
  const id = nextId++, n = Math.ceil(s.length / MAX); return Array.from({ length: n }, (_, i) => `#${id}/${i}/${n}|` + s.slice(i * MAX, (i + 1) * MAX));
}
export class Unpacker {
  private parts = new Map<string, string[]>();
  read(d: unknown): unknown {
    if (typeof d !== 'string' || d.length > 200000) return null;
    try {
      if (d[0] !== '#') return JSON.parse(d);
      const h = d.indexOf('|'), [id, i, n] = d.slice(1, h).split('/'); const N = Number(n), I = Number(i); if (!Number.isInteger(N) || !Number.isInteger(I) || N < 1 || N > 40 || I < 0 || I >= N) return null;
      if (this.parts.size > 20) this.parts.clear();
      const a = this.parts.get(id!) ?? []; a[I] = d.slice(h + 1); this.parts.set(id!, a);
      if (Object.keys(a).length < N) return null; this.parts.delete(id!); return JSON.parse(a.join(''));
    } catch { return null; }
  }
}

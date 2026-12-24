// Små hjelpere. All tekst går gjennom textContent, så navn fra nettet aldri blir HTML.
export type Kid = Node | string | number | null | undefined | false | Kid[];
type Attrs = Record<string, unknown> & { class?: string; html?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, a?: Attrs | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v as string;
    else if (k === 'html') e.innerHTML = v as string; // bare egne, faste SVG-er
    else if (k === 'style') e.style.cssText = v as string;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  put(e, kids); return e;
}
const put = (e: Element, k: Kid) => { if (Array.isArray(k)) for (const x of k) put(e, x); else if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : String(k)); };

/** Element med hukommelse: rører DOM bare når verdien er ny. */
export class B<T extends Element = HTMLElement> {
  private m: Record<string, unknown> = {};
  constructor(public e: T) {}
  t(s: string | number) { if (this.m['#'] !== s) { this.m['#'] = s; this.e.textContent = String(s); } return this; }
  c(n: string, on: boolean) { if (this.m['.' + n] !== on) { this.m['.' + n] = on; this.e.classList.toggle(n, on); } return this; }
  s(p: string, v: string) { if (this.m[p] !== v) { this.m[p] = v; (this.e as unknown as HTMLElement).style.setProperty(p, v); } return this; }
  a(p: string, v: string) { if (this.m['@' + p] !== v) { this.m['@' + p] = v; this.e.setAttribute(p, v); } return this; }
  show(on: boolean) { return this.c('av', !on); }
}
export const b = <T extends Element = HTMLElement>(root: Element, sel: string) => new B(root.querySelector(sel) as unknown as T);

const nf = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 }), n1 = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const num = (n: number) => nf.format(Math.round(n)).replace(/\u00a0|\u202f/g, ' ').replace('−', '-');
export const kr = (n: number) => num(n) + ' kr';
export const kg = (n: number) => (n >= 100 ? num(n) : n1.format(n)) + ' kg';
export const clock = (s: number) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Starter en CSS-animasjon på nytt. */
export const kick = (e: Element, cls: string) => { e.classList.remove(cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); };
export const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]!;

/** Fiskeskjell og mynter som spretter ut. */
export function burst(host: Element, n: number, colors: string[], power = 1) {
  if (calm()) return;
  const box = h('div', { class: 'sprut', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = (6 + Math.random() * 15) * power;
    box.append(h('i', { style: `--x:${(Math.cos(a) * r).toFixed(1)}rem;--y:${(Math.sin(a) * r * .8 - 5 * power).toFixed(1)}rem;--r:${(Math.random() * 900 - 450) | 0}deg;--d:${(Math.random() * .12).toFixed(2)}s;--z:${(.5 + Math.random() * .8).toFixed(2)};background:${pick(colors)}` }));
  }
  host.append(box); setTimeout(() => box.remove(), 1500);
}

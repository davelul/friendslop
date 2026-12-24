// Skriftene i spillet lages her, i nettleseren, fra et felles bokstavskjelett. Ingen filer lastes ned.
// Sjablong = fiskekasser. Pensel = malt båtnavn. Tusj = håndskrift. Preg = Dymo og skilt.
type Pt = [number, number];
interface Style { name: string; hx: number; hy: number; w: number; sb: number; r: number; gap: number; wob: number; soft: number; slant: number }

const CAP = 700, UPM = 1000, ASC = 890, DESC = -190;

// Hver bokstav: bredde, så strøk. «x,y» i 0..1, «r» runder hjørnet, «z» lukker, «c» får sjablongbro, «t» tynt strøk, «o» prikk.
const A = ['0,0 .27,1 .73,1 1,0', 'c .08,.32 .92,.32'];
const E = ['1,1 0,1 0,0 1,0', '0,.52 .82,.52'];
const O = ['z 0,0r 0,1r 1,1r 1,0r'];
const U = ['0,1 0,0r 1,0r 1,1'];
const S: Record<string, [number, ...string[]]> = {
  A: [1.18, ...A], B: [1, 'z 0,.53 0,1 .92,1r .92,.53r', 'z 0,0 0,.53 1,.53r 1,0r'],
  C: [1, '1,.7 1,1r 0,1r 0,0r 1,0r 1,.3'], D: [1.02, 'z 0,0 0,1 1,1r 1,0r'], E: [.9, ...E], F: [.82, '1,1 0,1 0,0', '0,.5 .82,.5'],
  G: [1.02, '1,.72 1,1r 0,1r 0,0r 1,0r 1,.46 .56,.46'], H: [1.04, '0,0 0,1', '1,0 1,1', '0,.52 1,.52'], I: [0, '0,0 0,1'],
  J: [.74, '1,1 1,0r 0,0r 0,.28'], K: [1.1, '0,0 0,1', '1,1 .05,.42', '.36,.6 1,0'], L: [.76, '0,1 0,0 1,0'],
  M: [1.5, '0,0 0,1', '1,0 1,1', '0,1 .5,.25 1,1'], N: [1.12, '0,0 0,1', '1,0 1,1', '0,1 1,0'], O: [1.04, ...O],
  P: [1, 'z 0,.44 0,1 1,1r 1,.44r', '0,0 0,.5'], Q: [1.04, ...O, 't .55,.3 1.1,-.06'], R: [1.04, 'z 0,.45 0,1 1,1r 1,.45r', '0,0 0,.5', '.42,.45 1,0'],
  S: [1, '1,.72 1,1r 0,1r 0,.53r 1,.53r 1,0r 0,0r 0,.28'], T: [1.04, '0,1 1,1', '.5,1 .5,0'], U: [1.04, ...U],
  V: [1.15, '0,1 .42,0 .58,0 1,1'], W: [1.75, '0,1 .25,0', '.25,0 .5,1', '.5,1 .75,0', '.75,0 1,1'], X: [1.12, '0,0 1,1', '0,1 1,0'],
  Y: [1.12, '0,1 .5,.42 1,1', '.5,.5 .5,0'], Z: [1, '0,1 1,1 0,0 1,0'],
  'Æ': [1.8, '0,0 .3,1 1,1', '.54,1 .54,0 1,0', '.54,.52 .94,.52', 'c .1,.32 .54,.32'], 'Ø': [1.04, ...O, 't -.16,-.07 1.16,1.07'],
  'Å': [1.18, ...A, 'zt .36,1.18r .36,1.36r .64,1.36r .64,1.18r'], 'Ä': [1.18, ...A, 'o .25,1.24', 'o .75,1.24'], 'Ö': [1.04, ...O, 'o .15,1.24', 'o .85,1.24'],
  'Ü': [1.04, ...U, 'o .15,1.24', 'o .85,1.24'], 'É': [.9, ...E, 't .4,1.18 .75,1.34'], 'È': [.9, ...E, 't .6,1.18 .25,1.34'],
  '0': [.98, ...O], '1': [.5, '0,1 1,1 1,0'], '2': [.95, '0,.72 0,1r 1,1r 1,.54r 0,.43r 0,0 1,0'], '3': [.95, '0,.72 0,1r 1,1r 1,.53r .3,.53', '.3,.53 1,.53r 1,0r 0,0r 0,.28'],
  '4': [1.05, '.74,0 .74,1', '.7,1 0,.3 1.08,.3'], '5': [.95, '1,1 0,1 0,.57 1,.57r 1,0r 0,0r 0,.26'], '6': [.98, '1,.74 1,1r 0,1r 0,0r 1,0r 1,.56r 0,.56'],
  '7': [.95, '0,1 1,1 .35,0'], '8': [.98, 'z .04,.53r .04,1r .96,1r .96,.53r', 'z 0,0r 0,.53r 1,.53r 1,0r'], '9': [.98, '0,.26 0,0r 1,0r 1,1r 0,1r 0,.44r 1,.44'],
  '.': [0, 'o 0,0'], ',': [0, 'o 0,0', 't .0,0 -.0,-.2'], ':': [0, 'o 0,.12', 'o 0,.68'], ';': [0, 'o 0,.12', 'o 0,.68', 't 0,.1 0,-.1'],
  '!': [0, '0,1 0,.34', 'o 0,0'], '?': [.9, '0,.74 0,1r 1,1r 1,.54r .46,.54 .46,.34', 'o .46,0'], '-': [.5, '0,.46 1,.46'], '–': [.9, '0,.46 1,.46'],
  '+': [.95, '0,.46 1,.46', '.5,.16 .5,.76'], '/': [.8, '0,0 1,1'], '%': [1.5, 'zt 0,.62r 0,1r .3,1r .3,.62r', 'zt .7,0r .7,.38r 1,.38r 1,0r', 't .14,0 .86,1'],
  '(': [.35, '1,1 0,.9r 0,.1r 1,0'], ')': [.35, '0,1 1,.9r 1,.1r 0,0'], "'": [0, 't 0,1 0,.76'], '"': [.35, 't 0,1 0,.74', 't 1,1 1,.74'],
  '×': [.8, 't 0,.16 1,.74', 't 0,.74 1,.16'], '=': [.8, '0,.3 1,.3', '0,.64 1,.64'], '#': [1.1, 't 0,.3 1,.3', 't 0,.68 1,.68', 't .25,0 .35,1', 't .65,0 .75,1'],
  '&': [1.1, '1,0 .1,.72 .1,1r .7,1r .7,.66 0,.36 0,0r .7,0r 1,.36'], '*': [.6, 't 0,.6 1,.96', 't 0,.96 1,.6', 't .5,1 .5,.56'], '_': [1, '0,-.1 1,-.1'], '…': [1.6, 'o 0,0', 'o .5,0', 'o 1,0'],
};

const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.6;
const dedup = (p: Pt[], closed: boolean) => { const o: Pt[] = []; for (const q of p) if (!o.length || !same(o[o.length - 1]!, q)) o.push(q); if (closed && o.length > 1 && same(o[0]!, o[o.length - 1]!)) o.pop(); return o; };
const area = (p: Pt[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

function roundPath(p: { p: Pt; r: boolean }[], closed: boolean, R: number): Pt[] {
  const out: Pt[] = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const c = p[i]!, a = p[(i + n - 1) % n]!, b = p[(i + 1) % n]!;
    if (!c.r || (!closed && (i === 0 || i === n - 1))) { out.push(c.p); continue; }
    const la = Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1]), lb = Math.hypot(b.p[0] - c.p[0], b.p[1] - c.p[1]);
    const ra = Math.min(R, la * (a.r ? .5 : 1)), rb = Math.min(R, lb * (b.r ? .5 : 1));
    const s: Pt = [c.p[0] + (a.p[0] - c.p[0]) / la * ra, c.p[1] + (a.p[1] - c.p[1]) / la * ra];
    const e: Pt = [c.p[0] + (b.p[0] - c.p[0]) / lb * rb, c.p[1] + (b.p[1] - c.p[1]) / lb * rb];
    for (let k = 0; k <= 7; k++) { // kubisk, nesten sirkel
      const t = k / 7, u = 1 - t, m = .55;
      const c1: Pt = [s[0] + (c.p[0] - s[0]) * m, s[1] + (c.p[1] - s[1]) * m], c2: Pt = [e[0] + (c.p[0] - e[0]) * m, e[1] + (c.p[1] - e[1]) * m];
      out.push([u * u * u * s[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * e[0], u * u * u * s[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * e[1]]);
    }
  }
  return dedup(out, closed);
}

/** Fjerner et loddrett bånd rundt x = cx (sjablongbroen). */
function bridge(p: Pt[], closed: boolean, cx: number, g: number): Pt[][] {
  const src = closed ? [...p, p[0]!] : p, a = cx - g / 2, b = cx + g / 2, out: Pt[][] = []; let cur: Pt[] = [];
  for (let i = 0; i + 1 < src.length; i++) {
    const s = src[i]!, e = src[i + 1]!, ts = [0, 1];
    for (const x of [a, b]) { const t = (x - s[0]) / (e[0] - s[0]); if (t > 0 && t < 1) ts.push(t); }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      const at = (t: number): Pt => [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t], m = at((ts[k]! + ts[k + 1]!) / 2);
      if (m[0] > a && m[0] < b) { if (cur.length) out.push(cur); cur = []; } else { if (!cur.length) cur.push(at(ts[k]!)); cur.push(at(ts[k + 1]!)); }
    }
  }
  if (cur.length) out.push(cur);
  if (closed && out.length > 1 && same(out[0]![0]!, out[out.length - 1]![out[out.length - 1]!.length - 1]!)) { const l = out.pop()!; out[0] = [...l, ...out[0]!]; }
  return out.map((q) => dedup(q, false));
}

function outline(p0: Pt[], closed: boolean, hx: number, hy: number, soft: number): Pt[][] {
  const k = hx / hy, p = p0.map(([x, y]): Pt => [x, y * k]), n = p.length;
  if (n < 2) return [];
  const nrm = (i: number): Pt => { const a = p[i]!, b = p[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const side = (s: 1 | -1) => {
    const o: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const c = p[i]!;
      const n1 = closed || i > 0 ? nrm((i + n - 1) % n) : nrm(i), n2 = closed || i < n - 1 ? nrm(i) : n1;
      const mx = n1[0] + n2[0], my = n1[1] + n2[1], ml = Math.hypot(mx, my);
      const d = ml < 1e-6 ? 0 : (mx * n1[0] + my * n1[1]) / ml;
      if (d < .33) { o.push([c[0] + n1[0] * hx * s, c[1] + n1[1] * hx * s], [c[0] + n2[0] * hx * s, c[1] + n2[1] * hx * s]); continue; }
      o.push([c[0] + mx / ml * hx / d * s, c[1] + my / ml * hx / d * s]);
    }
    return o;
  };
  const L = side(1), Rr = side(-1), back = (q: Pt[]) => q.map(([x, y]): Pt => [x, y / k]);
  if (closed) {
    let a = back(L), b = back(Rr); if (Math.abs(area(a)) < Math.abs(area(b))) [a, b] = [b, a];
    if (area(a) > 0) a.reverse(); if (area(b) < 0) b.reverse();
    return [a, b];
  }
  // myke penselender
  const cap = (i: number, j: number, l: Pt, r: Pt): Pt[] => { // fra l til r, ut forbi enden
    if (!soft) return [l, r];
    const a = p[i]!, b = p[j]!, d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / d * hx * soft, uy = (a[1] - b[1]) / d * hx * soft;
    const m = (t: number, o: number): Pt => [l[0] + (r[0] - l[0]) * t + ux * o, l[1] + (r[1] - l[1]) * t + uy * o];
    return [m(0, -1), m(.08, -.25), m(.3, .15), m(.7, .3), m(.93, -.15), m(1, -1)];
  };
  const c = back([...L.slice(1, -1), ...cap(n - 1, n - 2, L[L.length - 1]!, Rr[Rr.length - 1]!), ...Rr.slice(1, -1).reverse(), ...cap(0, 1, Rr[0]!, L[0]!)]);
  if (area(c) > 0) c.reverse();
  return [c];
}

function clipY(p: Pt[], y: number, keepAbove: boolean): Pt[] {
  const o: Pt[] = [], inn = (q: Pt) => keepAbove ? q[1] >= y : q[1] <= y;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    if (inn(a)) o.push(a);
    if (inn(a) !== inn(b)) { const t = (y - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, y]); }
  }
  return o;
}

function glyph(def: [number, ...string[]], st: Style, seed: number): { adv: number; c: Pt[][] } {
  const [gw, ...strokes] = def, W = st.w * gw, X = (x: number) => st.sb + st.hx + x * W, Y = (y: number) => st.hy + y * (CAP - 2 * st.hy), out: Pt[][] = [];
  for (const s of strokes) {
    const m = /^([a-z]*)\s*(.*)$/.exec(s)!, f = m[1]!, pts = m[2]!.split(' ').map((q) => { const [x, y] = q.replace('r', '').split(','); return { p: [X(+x!), Y(+y!)] as Pt, r: q.endsWith('r') }; });
    const thin = f.includes('t') ? .52 : 1, hx = st.hx * thin, hy = st.hy * thin;
    if (f.includes('o')) { const [x, y] = pts[0]!.p, a = st.hx, b = st.hy, q = a * .3; out.push([[x - a, y + b - q], [x - a + q, y + b], [x + a - q, y + b], [x + a, y + b - q], [x + a, y - b + q], [x + a - q, y - b], [x - a + q, y - b], [x - a, y - b + q]]); continue; }
    const closed = f.includes('z');
    let path = roundPath(pts, closed, Math.min(st.r, closed && thin < 1 ? 60 : 999));
    if (!closed) { // skrå ender forlenges og kappes flatt i linja
      const ext = (i: number, j: number) => { const a = path[i]!, b = path[j]!, dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy); if (Math.abs(dx) > 8 && Math.abs(dy) > 8 && thin === 1 && (Math.abs(a[1] - st.hy) < 2 || Math.abs(a[1] - CAP + st.hy) < 2)) path[i] = [a[0] + dx / l * hx * 1.6, a[1] + dy / l * hx * 1.6]; };
      ext(0, 1); ext(path.length - 1, path.length - 2);
    }
    const parts = st.gap && (closed && thin === 1 || f.includes('c')) ? bridge(path, closed, (Math.min(...path.map((q) => q[0])) + Math.max(...path.map((q) => q[0]))) / 2, st.gap).map((q) => ({ q, z: false })) : [{ q: path, z: closed }];
    for (const { q, z } of parts) for (let c of outline(q, z, hx, hy, st.soft)) {
      if (thin === 1 && s.indexOf('-') < 0) { c = clipY(clipY(c, 0, true), CAP, false); }
      if (c.length > 2) out.push(c);
    }
  }
  if (st.wob || st.slant) {
    const s1 = seed * 2.399, s2 = seed * 5.13, a = st.wob;
    for (let i = 0; i < out.length; i++) {
      const src = out[i]!, d: Pt[] = [];
      for (let k = 0; k < src.length; k++) { const p = src[k]!, q = src[(k + 1) % src.length]!, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 55)); for (let t = 0; t < n; t++) d.push([p[0] + (q[0] - p[0]) * t / n, p[1] + (q[1] - p[1]) * t / n]); }
      out[i] = d.map(([x, y]) => [x + y * st.slant + a * (Math.sin(y * .009 + s1) + .45 * Math.sin(y * .045 + x * .02 + s2)), y + a * (.8 * Math.sin(x * .012 + s2) + .4 * Math.sin(x * .05 + y * .013 + s1))]);
    }
  }
  return { adv: Math.round(W + 2 * (st.hx + st.sb)), c: out.map((c) => c.map(([x, y]): Pt => [Math.round(x), Math.round(y)])) };
}

class Buf {
  b: number[] = [];
  u8(...v: number[]) { for (const x of v) this.b.push(x & 255); return this; }
  u16(...v: number[]) { for (const x of v) this.b.push((x >> 8) & 255, x & 255); return this; }
  u32(...v: number[]) { for (const x of v) this.b.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); return this; }
  pad() { while (this.b.length % 4) this.b.push(0); return this; }
}

/** Knip: par som FJ, TK og LT får hull mellom seg uten. Luften mellom to bokstaver måles i bånd nedover og trekkes mot luften mellom to rette stammer. */
function kern(gl: { adv: number; c: Pt[][] }[], st: Style): Buf {
  const N = 14, tak = st.w * 1.05, kant = gl.map((g) => { const l = Array(N).fill(1e4) as number[], r = Array(N).fill(-1e4) as number[]; for (const c of g.c) for (let i = 0; i < c.length; i++) { const a = c[i]!, b = c[(i + 1) % c.length]!, n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 12)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, q = Math.floor((a[1] + (b[1] - a[1]) * k / n) / CAP * N); if (q >= 0 && q < N) { l[q] = Math.min(l[q]!, x); r[q] = Math.max(r[q]!, x); } } } return { l, r }; });
  const par: number[] = []; let n = 0; const rett = 2 * st.sb;
  gl.forEach((g, i) => { if (g.c.length) gl.forEach((h, j) => { if (!h.c.length) return; let sum = 0, min = 1e4; for (let q = 0; q < N; q++) { const luft = g.adv - kant[i]!.r[q]! + kant[j]!.l[q]!; sum += Math.min(tak, Math.max(0, luft)); min = Math.min(min, luft, q ? g.adv - kant[i]!.r[q - 1]! + kant[j]!.l[q]! : 1e4, q < N - 1 ? g.adv - kant[i]!.r[q + 1]! + kant[j]!.l[q]! : 1e4); }
    const k = Math.round(Math.max(-tak * .8, rett * .8 - min, (rett * 1.5 - sum / N) * .75)); if (k < -7) { par.push(i, j, k); n++; } }); });
  const b = new Buf(), s = 6 * 2 ** Math.floor(Math.log2(Math.max(1, n))); b.u16(0, 1, 0, 14 + n * 6, 1, n, s, Math.log2(s / 6), n * 6 - s); for (const x of par) b.u16(x); return b;
}

function build(st: Style): ArrayBuffer {
  const map: [number, number][] = [], gl: { adv: number; c: Pt[][] }[] = [{ adv: 400, c: [] }, { adv: Math.round(st.w * .85 + st.sb), c: [] }];
  map.push([32, 1], [160, 1]);
  let i = 1;
  for (const [ch, def] of Object.entries(S)) {
    const cp = ch.codePointAt(0)!, lo = ch.toLowerCase();
    map.push([cp, gl.length]); gl.push(glyph(def, st, i++));
    if (lo !== ch) { if (st.wob) { map.push([lo.codePointAt(0)!, gl.length]); gl.push(glyph(def, st, i++ * 1.7 + 3)); } else map.push([lo.codePointAt(0)!, gl.length - 1]); }
  }
  map.sort((a, b) => a[0] - b[0]);
  const glyf = new Buf(), loca = new Buf(), hmtx = new Buf(); let maxP = 0, maxC = 0, xMin = 0, yMin = 0, xMax = 0, yMax = 0, maxAdv = 0;
  for (const g of gl) {
    loca.u32(glyf.b.length); maxAdv = Math.max(maxAdv, g.adv);
    if (!g.c.length) { hmtx.u16(g.adv, 0); continue; }
    const all = g.c.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
    xMin = Math.min(xMin, x0); yMin = Math.min(yMin, y0); xMax = Math.max(xMax, x1); yMax = Math.max(yMax, y1); maxP = Math.max(maxP, all.length); maxC = Math.max(maxC, g.c.length);
    hmtx.u16(g.adv, x0); glyf.u16(g.c.length, x0, y0, x1, y1);
    let e = -1; for (const c of g.c) { e += c.length; glyf.u16(e); }
    glyf.u16(0); for (const _ of all) glyf.u8(1);
    let px = 0; for (const p of all) { glyf.u16(p[0] - px); px = p[0]; }
    let py = 0; for (const p of all) { glyf.u16(p[1] - py); py = p[1]; }
    glyf.pad();
  }
  loca.u32(glyf.b.length);
  const n = map.length + 1, sr = 2 * 2 ** Math.floor(Math.log2(n)), cm = new Buf();
  cm.u16(0, 1, 3, 1).u32(12).u16(4, 16 + n * 8, 0, n * 2, sr, Math.log2(sr / 2), n * 2 - sr);
  for (const [c] of map) cm.u16(c); cm.u16(0xffff, 0); for (const [c] of map) cm.u16(c); cm.u16(0xffff);
  for (const [c, g] of map) cm.u16(g - c); cm.u16(1); for (let k = 0; k < n; k++) cm.u16(0);
  const nm = new Buf(), names: [number, string][] = [[1, st.name], [2, 'Regular'], [3, st.name + ' 1'], [4, st.name], [5, 'Version 1.0'], [6, st.name.replace(/ /g, '')]]; let off = 0;
  nm.u16(0, names.length, 6 + names.length * 12); for (const [id, s] of names) { nm.u16(3, 1, 0x409, id, s.length * 2, off); off += s.length * 2; } for (const [, s] of names) for (const ch of s) nm.u16(ch.charCodeAt(0));
  const T: Record<string, Buf> = {
    'OS/2': new Buf().u16(4, 400, 400, 5, 0, 300, 300, 0, 75, 300, 300, 0, 400, 50, 300, 0).u8(2, 0, 5, 0, 0, 0, 0, 0, 0, 0).u32(3, 0, 0, 0).u8(83, 72, 65, 76).u16(0x40, map[0]![0], map[map.length - 1]![0], ASC, DESC, 0, ASC + 60, 260).u32(1, 0).u16(500, CAP, 0, 32, 1),
    cmap: cm, glyf, head: new Buf().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, UPM).u32(0, 0, 0, 0).u16(xMin, yMin, xMax, yMax, 0, 8, 2, 1, 0),
    hhea: new Buf().u32(0x10000).u16(ASC, DESC, 0, maxAdv, 0, 0, xMax, 1, 0, 0, 0, 0, 0, 0, 0, gl.length), hmtx, kern: kern(gl, st), loca,
    maxp: new Buf().u32(0x10000).u16(gl.length, maxP, maxC, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0), name: nm, post: new Buf().u32(0x30000, 0).u16(-100, 50).u32(0, 0, 0, 0, 0),
  };
  const tags = Object.keys(T).sort((a, b) => a < b ? -1 : 1), nt = tags.length, s2 = 16 * 2 ** Math.floor(Math.log2(nt)), hd = new Buf().u32(0x10000).u16(nt, s2, Math.log2(s2 / 16), nt * 16 - s2);
  let o = 12 + nt * 16; const body: number[] = [];
  for (const t of tags) { const len = T[t]!.b.length, b = T[t]!.pad().b; let sum = 0; for (let k = 0; k < b.length; k += 4) sum = (sum + ((b[k]! << 24) | (b[k + 1]! << 16) | (b[k + 2]! << 8) | b[k + 3]!)) >>> 0; hd.u8(...[...t].map((c) => c.charCodeAt(0))).u32(sum, o, len); o += b.length; for (const x of b) body.push(x); }
  return new Uint8Array([...hd.b, ...body]).buffer;
}

const STYLES: Style[] = [
  { name: 'Hal Sjablong', hx: 66, hy: 60, w: 200, sb: 26, r: 128, gap: 40, wob: 0, soft: 0, slant: 0 },
  { name: 'Hal Pensel', hx: 74, hy: 62, w: 232, sb: 20, r: 150, gap: 0, wob: 5.5, soft: .3, slant: .035 },
  { name: 'Hal Tusj', hx: 41, hy: 37, w: 245, sb: 34, r: 150, gap: 0, wob: 11, soft: .55, slant: .07 },
  { name: 'Hal Preg', hx: 43, hy: 41, w: 238, sb: 40, r: 110, gap: 0, wob: 0, soft: 0, slant: 0 },
];
let done: Promise<void> | null = null;
export function loadFonts(): Promise<void> {
  return done ??= (async () => {
    for (const st of STYLES) try { const f = new FontFace(st.name, build(st)); document.fonts.add(f); await f.load(); } catch (e) { console.warn('Skrift feilet', st.name, e); }
  })();
}

import * as THREE from 'three';

/**
 * Fargene i spillet. Nøkler langs døgnet (day 0..1) for Skvulpefjorden, og hvert farvann trekker dem i sin retning.
 * Vil du endre stemning, er det her du skrur.
 */
const COLORS = ['zen', 'mid', 'hor', 'glow', 'cloud', 'shade', 'deep', 'water', 'shal', 'foam', 'sun', 'hemiS', 'hemiG'] as const;
type C = (typeof COLORS)[number];
const NUMS = ['sunI', 'hemiI', 'fog', 'expo', 'warm'] as const; // warm: hvor mye flakene er gull
type N = (typeof NUMS)[number];
type Key = { t: number } & Record<C, string> & Record<N, number>;

const KEYS: Key[] = [
  { t: 0, zen: '#2272cc', mid: '#74bdea', hor: '#dcf0ee', glow: '#ffe0a0', cloud: '#fff3df', shade: '#86a8c8', deep: '#021c1f', water: '#0a5066', shal: '#3cc6b8', foam: '#fff3de', sun: '#ffe2ae', hemiS: '#a4d2f2', hemiG: '#2f8486', sunI: 3.5, hemiI: 1.55, fog: 1, expo: 1, warm: 1 },
  { t: 0.25, zen: '#1163cc', mid: '#51aaee', hor: '#cdeaf4', glow: '#fff0c8', cloud: '#ffffff', shade: '#8fb0d0', deep: '#021b20', water: '#08546c', shal: '#36ccc0', foam: '#fff8ea', sun: '#fff0d0', hemiS: '#a6d6fa', hemiG: '#2f8a8c', sunI: 4, hemiI: 1.6, fog: 0.85, expo: 1, warm: 0.85 },
  { t: 0.42, zen: '#245fb4', mid: '#8fb6d4', hor: '#ffdca6', glow: '#ffb654', cloud: '#ffe6bd', shade: '#8b8fb4', deep: '#03171f', water: '#11465e', shal: '#46c4b0', foam: '#ffeccb', sun: '#ffc777', hemiS: '#b4c4e0', hemiG: '#4a7a78', sunI: 3.8, hemiI: 1.4, fog: 1.1, expo: 1, warm: 1.1 },
  { t: 0.5, zen: '#25408e', mid: '#9c6aa6', hor: '#ffa070', glow: '#ff7430', cloud: '#ffb184', shade: '#66568c', deep: '#050f22', water: '#1c3558', shal: '#36b2a4', foam: '#ffd8c0', sun: '#ff9148', hemiS: '#b494c8', hemiG: '#4c5478', sunI: 3.4, hemiI: 1.4, fog: 1.2, expo: 1.02, warm: 1.25 },
  { t: 0.57, zen: '#111e50', mid: '#40397c', hor: '#b0617c', glow: '#dc5c38', cloud: '#87648e', shade: '#2a2950', deep: '#030a19', water: '#0e2b45', shal: '#23909a', foam: '#d8bccb', sun: '#c090c0', hemiS: '#6a68b0', hemiG: '#2c3c5c', sunI: 1.0, hemiI: 1.5, fog: 1.2, expo: 1.05, warm: 0.6 },
  { t: 0.66, zen: '#040a20', mid: '#0b2244', hor: '#244c70', glow: '#5486b8', cloud: '#5a7ca4', shade: '#0c1a32', deep: '#010810', water: '#06283a', shal: '#1a9c98', foam: '#d2e6ee', sun: '#b4d0ff', hemiS: '#4e7aa8', hemiG: '#1a4450', sunI: 2.3, hemiI: 1.7, fog: 1.15, expo: 1.45, warm: 0 },
  { t: 0.86, zen: '#040a20', mid: '#0c2448', hor: '#28527a', glow: '#5486b8', cloud: '#5a7ca4', shade: '#0c1a32', deep: '#010810', water: '#06283a', shal: '#1a9c98', foam: '#d2e6ee', sun: '#b4d0ff', hemiS: '#4e7aa8', hemiG: '#1a4450', sunI: 2.2, hemiI: 1.65, fog: 1.15, expo: 1.45, warm: 0 },
  { t: 0.94, zen: '#13265e', mid: '#4a5a9a', hor: '#e89a90', glow: '#ff9466', cloud: '#b890aa', shade: '#3c4270', deep: '#030d1c', water: '#0d3448', shal: '#24a09c', foam: '#e4ccd0', sun: '#d8a0b0', hemiS: '#7f86c0', hemiG: '#34506a', sunI: 1.1, hemiI: 1.45, fog: 1.3, expo: 1.04, warm: 0.6 },
  { t: 1, zen: '#3066b6', mid: '#a2a8d2', hor: '#ffd0aa', glow: '#ffae66', cloud: '#ffdcc0', shade: '#8486b0', deep: '#021420', water: '#0b4458', shal: '#30c4b0', foam: '#ffe8d4', sun: '#ffc088', hemiS: '#b0b4dc', hemiG: '#46707a', sunI: 3, hemiI: 1.45, fog: 1.25, expo: 1, warm: 1.1 },
];

type Shift = Partial<Record<C, [string, number]>>;
export interface RegionLook { day: Shift; night: Shift; cover: number; cloudScale: number; fog: number; aurora: number; sunMax: number; rip: number; foam: number; patch: number }
export const REGION_LOOK: RegionLook[] = [
  // Skvulpefjorden: varm, turkis postkortsommer
  { day: {}, night: {}, cover: 0.5, cloudScale: 1, fog: 1, aurora: 0.55, sunMax: 54, rip: 1, foam: 0.85, patch: 0.5 },
  // Grådighetsbanken: åpent hav, flaskegrønt og stålblått under tunge skyer med gulskjær
  {
    day: { zen: ['#2a5f98', 0.45], mid: ['#8fb4b8', 0.45], hor: ['#f2e6bc', 0.5], cloud: ['#fff0cc', 0.4], shade: ['#6d8296', 0.55], deep: ['#021a14', 0.7], water: ['#0a5846', 0.6], shal: ['#3fd694', 0.55], hemiG: ['#3f7a5c', 0.5], glow: ['#ffd468', 0.4] },
    night: { hor: ['#2f5a5c', 0.55], water: ['#062e2a', 0.6], shal: ['#1c9a78', 0.6], mid: ['#0c2a3c', 0.5] },
    cover: 0.62, cloudScale: 1.25, fog: 1.25, aurora: 0.7, sunMax: 44, rip: 1.2, foam: 1.1, patch: 0.7,
  },
  // Siste hal: Arktis. Isblått og lavendel, blekksvart vann med mintglød, lav sol
  {
    day: { zen: ['#3f6fc4', 0.5], mid: ['#a9c4ea', 0.6], hor: ['#f6e6ea', 0.65], cloud: ['#fdf4fa', 0.5], shade: ['#93a4cc', 0.6], deep: ['#020f22', 0.75], water: ['#0b4668', 0.65], shal: ['#62e6dc', 0.6], foam: ['#f8fbff', 0.6], sun: ['#ffd9c4', 0.35], hemiS: ['#c0d2f6', 0.5], glow: ['#ffc6a8', 0.45] },
    night: { zen: ['#06092a', 0.6], mid: ['#0c2a52', 0.5], hor: ['#2c5a86', 0.5], shal: ['#2ab0a8', 0.6], hemiS: ['#4c86a4', 0.4] },
    cover: 0.42, cloudScale: 0.85, fog: 1.35, aurora: 1, sunMax: 24, rip: 1.05, foam: 1.05, patch: 0.4,
  },
];

const cc = (h: string) => new THREE.Color(h);
const keyC = KEYS.map((k) => Object.fromEntries(COLORS.map((c) => [c, cc(k[c])])) as Record<C, THREE.Color>);
const mkShift = (s: Shift) => COLORS.map((c) => (s[c] ? { col: cc(s[c][0]), a: s[c][1] } : null));
const shifts = REGION_LOOK.map((r) => ({ day: mkShift(r.day), night: mkShift(r.night) }));

const SUN_EL: [number, number][] = [[0, 24], [0.12, 40], [0.25, 54], [0.36, 34], [0.44, 15], [0.5, 5.5], [0.55, -2], [0.6, -14], [0.9, -14], [0.955, -2], [1, 5]];
const SUN_AZ: [number, number][] = [[0, 20], [0.25, 80], [0.5, 165], [0.56, 172], [0.95, 372], [1, 380]];
const curve = (k: [number, number][], t: number) => {
  for (let i = 1; i < k.length; i++) if (t <= k[i]![0]) { const [a, va] = k[i - 1]!, [b, vb] = k[i]!, u = (t - a) / (b - a); return va + (vb - va) * u * u * (3 - 2 * u) * 0.5 + (vb - va) * u * 0.5; }
  return k[k.length - 1]![1];
};
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/** Alt av farger og lys akkurat nå. Gjenbrukes hver bilderute. */
export class Mood {
  c = Object.fromEntries(COLORS.map((k) => [k, new THREE.Color()])) as Record<C, THREE.Color>;
  sunI = 1; hemiI = 1; fog = 1; expo = 1; warm = 1;
  night = 0; stars = 0; aurora = 0; sunVis = 1; moonVis = 0;
  sunDir = new THREE.Vector3(0, 1, 0); moonDir = new THREE.Vector3(0, 1, 0);
  /** Retningen til lyset som faktisk er tent (sol eller måne) */
  keyDir = new THREE.Vector3(0, 1, 0);
  look: RegionLook = REGION_LOOK[0]!;
  private tmp = new THREE.Color();

  compute(day: number, storm: number, region: number, az0: number) {
    const t = Math.min(1, Math.max(0, day)); region = Math.min(2, Math.max(0, region | 0));
    this.look = REGION_LOOK[region]!;
    let i = 1; while (i < KEYS.length - 1 && KEYS[i]!.t < t) i++;
    const a = KEYS[i - 1]!, b = KEYS[i]!, u = ss(a.t, b.t, t);
    for (const n of NUMS) this[n] = a[n] + (b[n] - a[n]) * u;
    this.night = ss(0.5, 0.6, t) * (1 - ss(0.92, 1, t));
    const sh = shifts[region]!;
    for (let j = 0; j < COLORS.length; j++) {
      const k = COLORS[j]!, o = this.c[k].copy(keyC[i - 1]![k]).lerp(keyC[i]![k], u);
      const gold = 1 - 0.55 * ss(0.36, 0.48, t) * (1 - ss(0.55, 0.62, t)); // kveldslyset får styre mer selv
      const d = sh.day[j], n = sh.night[j];
      if (d) o.lerp(d.col, d.a * (1 - this.night) * gold);
      if (n) o.lerp(n.col, n.a * this.night);
    }
    this.fog *= this.look.fog;
    // Storm: grått, tungt og mørkt, men aldri uten farge i vannet
    if (storm > 0) {
      const s = storm, dk = 1 - 0.42 * s * (1 - 0.35 * this.night);
      for (const k of ['zen', 'mid', 'hor', 'glow', 'cloud', 'shade'] as const) {
        const o = this.c[k], l = lum(o); this.tmp.setRGB(l * 0.8, l * 0.98, l * 1.1); o.lerp(this.tmp, 0.72 * s).multiplyScalar(k === 'shade' ? dk * 0.8 : dk);
      }
      this.c.zen.lerp(this.c.mid, 0.35 * s);
      const w = this.c.water, l = lum(w); this.tmp.setRGB(l * 0.45, l * 1.05, l * 1.05); w.lerp(this.tmp, 0.5 * s);
      this.c.deep.multiplyScalar(1 - 0.3 * s); this.c.shal.multiplyScalar(1 - 0.12 * s * (1 - this.night) + 0.38 * s * this.night);
      // Nattestorm: lys stripe i horisonten så bølgene får silhuett, og månelys nok til hvite kammer
      this.c.hor.multiplyScalar(1 + 0.55 * s * this.night); this.c.glow.multiplyScalar(1 + 0.5 * s * this.night); this.c.foam.lerp(this.tmp.setRGB(1, 1, 1), 0.6 * s * this.night);
      this.c.sun.lerp(this.tmp.setRGB(0.75, 0.86, 1), 0.5 * s);
      this.sunI *= 1 - 0.55 * s * (1 - 0.85 * this.night); this.fog *= 1 + 0.9 * s; this.warm *= 1 - 0.6 * s;
    }
    const D = Math.PI / 180, el = curve(SUN_EL, t), e = (el > 0 ? el * Math.min(1, this.look.sunMax / 54 + 0.35 * ss(20, 0, el)) : el) * D, az = az0 + curve(SUN_AZ, t) * D;
    this.sunDir.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
    const mt = (t - 0.75) / 0.25, me = (34 - 16 * mt * mt) * D, ma = az0 + (215 + mt * 38) * D;
    this.moonDir.set(Math.cos(ma) * Math.cos(me), Math.sin(me), Math.sin(ma) * Math.cos(me));
    this.sunVis = ss(-5, 1.5, el); this.moonVis = ss(0.55, 0.63, t) * (1 - ss(0.92, 0.98, t));
    this.stars = ss(0.54, 0.64, t) * (1 - ss(0.9, 0.97, t)) * (1 - 0.75 * storm);
    this.aurora = ss(0.57, 0.68, t) * (1 - ss(0.88, 0.96, t)) * this.look.aurora * (1 - 0.45 * storm);
    // Lyskilden byttes mens den er på det svakeste
    const useSun = t < 0.57 || t > 0.945; const sw = useSun ? this.sunVis : this.moonVis;
    this.keyDir.copy(useSun ? this.sunDir : this.moonDir); if (this.keyDir.y < 0.1) { this.keyDir.y = 0.1; this.keyDir.normalize(); }
    this.sunI *= sw;
  }
}

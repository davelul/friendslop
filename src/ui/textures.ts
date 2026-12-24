// Slitasje, treverk, papir og teip. Tegnes én gang ved oppstart og legges som CSS-variabler.
function noise(size: number, cx: number, cy: number, seed: number, oct = 4) {
  const out = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const gx = cx << o, gy = cy << o, g = new Float32Array(gx * gy); let s = (seed + o * 977) >>> 0 || 1;
    for (let i = 0; i < g.length; i++) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0; g[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296; }
    for (let y = 0; y < size; y++) {
      const fy = y / size * gy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * gx, r1 = ((y0 + 1) % gy) * gx;
      for (let x = 0; x < size; x++) {
        const fx = x / size * gx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % gx;
        const a = g[r0 + x0]! + (g[r0 + x1]! - g[r0 + x0]!) * sx, b = g[r1 + x0]! + (g[r1 + x1]! - g[r1 + x0]!) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    }
    tot += amp; amp *= .55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function tex(name: string, size: number, px: (i: number, x: number, y: number, d: Uint8ClampedArray) => void, draw?: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!, im = c.createImageData(size, size);
  for (let i = 0; i < size * size; i++) px(i, i % size, (i / size) | 0, im.data);
  c.putImageData(im, 0, 0); draw?.(c);
  return new Promise<void>((ok) => cv.toBlob((bl) => { if (bl) document.documentElement.style.setProperty(name, `url(${URL.createObjectURL(bl)})`); ok(); }));
}
const set = (d: Uint8ClampedArray, i: number, r: number, g: number, b: number, a: number) => { i *= 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; };

let done: Promise<unknown> | null = null;
export function loadTextures() {
  return done ??= (async () => {
    const chip = noise(512, 5, 14, 11, 5), fine = noise(512, 24, 90, 5, 3), wood = noise(512, 3, 64, 77, 3), blot = noise(512, 4, 4, 31, 4), fib = noise(256, 60, 60, 9, 2);
    const wait = () => new Promise((r) => setTimeout(r)); // la bildet tegnes mellom hver
    // avflasket maling med bart tre under
    const paint = (name: string, lim: number) => tex(name, 512, (i, _x, _y, d) => {
      const v = chip[i]! + (fine[i]! - .5) * .16;
      if (v > lim) { const w = 128 + (wood[i]! - .5) * 150; set(d, i, w + 32, w, w - 38, 255); }
      else if (v > lim - .017) set(d, i, 12, 20, 22, 125);
      else { const w = (wood[i]! - .5) * 150; set(d, i, w > 0 ? 255 : 0, w > 0 ? 255 : 0, w > 0 ? 245 : 20, Math.abs(w) * (lim > .75 ? .5 : .95)); }
    });
    await paint('--t-flass', .7); await wait(); // store flater
    await paint('--t-strok', .8); await wait(); // små skilt og knapper: mest penselstrøk, så teksten er lesbar
    // slitt bokstavmaling (maske)
    await tex('--t-slitt', 512, (i, _x, _y, d) => { const v = chip[511 * 512 - (i - i % 512) + i % 512] ?? .5, k = v * .6 + fine[i]! * .4; set(d, i, 0, 0, 0, k > .645 ? 40 : k > .62 ? 150 : 255); }); await wait();
    // papir med fiber og litt fiskevann
    await tex('--t-papir', 512, (i, x, y, d) => {
      const f = fib[(y >> 1) * 256 + (x >> 1)]! - .5, s = blot[i]!; const ring = s > .6 && s < .615 ? 20 : s >= .615 ? 9 : 0;
      set(d, i, f > 0 ? 255 : 70, f > 0 ? 255 : 52, f > 0 ? 250 : 20, Math.abs(f) * 60 + ring);
    }); await wait();
    // gaffateip
    await tex('--t-teip', 128, (i, x, y, d) => { const w = ((x >> 1) + (y >> 1)) % 2 ? 1 : -1, n = (fib[(y * 2) * 256 + x * 2]! - .5) * 90; set(d, i, w > 0 ? 255 : 0, w > 0 ? 255 : 0, w > 0 ? 255 : 0, 16 + Math.max(0, n * w)); });
    // skråstriper til målerne. Som bilde, ikke som CSS-gradient: den hakker første gang den tegnes
    await tex('--t-strek', 64, (i, x, y, d) => { const k = Math.min(1, Math.max(0, Math.abs((x + y) % 64 - 32) - 15.5)); set(d, i, 255, 255, 255, 130 * k); });
    // stempelfarge som ikke dekker helt (maske)
    await tex('--t-stempel', 512, (i, _x, _y, d) => { const k = fine[i]! * .55 + blot[i]! * .45; set(d, i, 0, 0, 0, k > .6 ? 30 : k > .54 ? 170 : 245); });
  })();
}

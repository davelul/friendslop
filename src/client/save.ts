import type { MetaSave } from '../ui/api';
import type { Quality } from '../render/api';
import { FISH, HATS } from '../sim/content';
const KEY = 'siste-hal-v1';
const names = ['Kjell', 'Bjørg', 'Roar', 'Turid', 'Odd', 'Solveig', 'Harald', 'Gerd', 'Torleif', 'Aud', 'Einar', 'Borghild', 'Sverre', 'Magnhild', 'Asbjørn', 'Oddny', 'Trygve', 'Gudrun', 'Knut', 'Ragnhild', 'Birger', 'Synnøve', 'Leif', 'Jorunn'];
/** Kraftige skjermkort får høy grafikk fra start, innebygde får lav. Gjelder til spilleren velger selv. */
function guess(): Quality {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), x = gl?.getExtension('WEBGL_debug_renderer_info'), n = gl ? String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (/RTX (30[6-9]0|[4-9]0\d0)|RX (6[7-9]|7[7-9]|9)\d\d|Apple M\d (Pro|Max|Ultra)|Arc.* [AB][57]\d0/i.test(n)) return 'hoy'; if (/SwiftShader|Basic Render|Intel.*(HD|UHD)/i.test(n)) return 'lav';
  } catch { /* gjett middels */ }
  return 'middels';
}
export function loadMeta(): MetaSave { const m = readMeta(); if (!m.settings.valgt) m.settings.quality = guess(); return m; }
function readMeta(): MetaSave {
  const d: MetaSave = { profile: { name: names[Math.floor(Math.random() * names.length)]!, hat: 'sydvest' }, settings: { sens: 1, volume: 0.7, quality: 'middels', tilt: 0.45, invertY: false }, earned: 0, runs: 0, wins: 0, bestKr: 0, lexicon: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<MetaSave> | null; if (s && typeof s === 'object') return vask({ ...d, ...s, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, ...s.settings }, lexicon: s.lexicon ?? {} }, d); } catch { /* privat modus */ }
  return d;
}
/** Ødelagt lagring skal aldri hindre spillet i å starte. */
function vask(m: MetaSave, d: MetaSave): MetaSave {
  const tall = (v: unknown, r: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : r), s = m.settings, o = d.settings;
  if (typeof m.profile.name !== 'string') m.profile.name = d.profile.name; if (!Object.hasOwn(HATS, String(m.profile.hat))) m.profile.hat = d.profile.hat;
  if (!['lav', 'middels', 'hoy'].includes(s.quality)) { s.quality = o.quality; delete (s as { valgt?: boolean }).valgt; } s.sens = tall(s.sens, o.sens, 0.05, 10); s.volume = tall(s.volume, o.volume, 0, 1); s.tilt = tall(s.tilt, o.tilt, 0, 1); s.invertY = !!s.invertY;
  for (const k of ['earned', 'runs', 'wins', 'bestKr'] as const) m[k] = tall(m[k], 0, 0, 1e12); const lex: MetaSave['lexicon'] = {};
  if (m.lexicon && typeof m.lexicon === 'object') for (const [k, v] of Object.entries(m.lexicon)) if (Object.hasOwn(FISH, k) && v && typeof v === 'object') lex[k] = { n: tall(v.n, 1, 0, 1e9), maxKg: tall(v.maxKg, 0, 0, 1e5), muts: Array.isArray(v.muts) ? v.muts.filter((x) => typeof x === 'string') : [] };
  m.lexicon = lex; return m;
}
export function saveMeta(m: MetaSave) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* privat modus */ } }
export function clientKey(): string { try { let k = localStorage.getItem('sh-key'); if (!k) { k = crypto.randomUUID(); localStorage.setItem('sh-key', k); } return k; } catch { return String(Math.random()); } }

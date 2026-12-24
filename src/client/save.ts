import type { MetaSave } from '../ui/api';
const KEY = 'siste-hal-v1';
const names = ['Kjell', 'Bjørg', 'Roar', 'Turid', 'Odd', 'Solveig', 'Harald', 'Gerd', 'Torleif', 'Aud', 'Einar', 'Borghild', 'Sverre', 'Magnhild', 'Asbjørn', 'Oddny', 'Trygve', 'Gudrun', 'Knut', 'Ragnhild', 'Birger', 'Synnøve', 'Leif', 'Jorunn'];
export function loadMeta(): MetaSave {
  const d: MetaSave = { profile: { name: names[Math.floor(Math.random() * names.length)]!, hat: 'sydvest' }, settings: { sens: 1, volume: 0.7, quality: 'middels', tilt: 0.45, invertY: false }, earned: 0, runs: 0, wins: 0, bestKr: 0, lexicon: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<MetaSave> | null; if (s) return { ...d, ...s, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, ...s.settings }, lexicon: s.lexicon ?? {} }; } catch { /* privat modus */ }
  return d;
}
export function saveMeta(m: MetaSave) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* privat modus */ } }
export function clientKey(): string { try { let k = localStorage.getItem('sh-key'); if (!k) { k = crypto.randomUUID(); localStorage.setItem('sh-key', k); } return k; } catch { return String(Math.random()); } }

// Jolla og Sjarken. Selve båtene bor i jolle.ts og sjark.ts.
import type { BoatKind } from '../../sim/boats';
import type { BoatModel } from '../api';
import { IS_JOLLE, isHalv, makeJolle } from './jolle';
import { IS_SJARK, makeSjark, varmSjark } from './sjark';
export { GIR } from './boatparts';

/** Isen i kjøleboksen, i båtens rom: c er midten av flata, w og l er det største rektangelet som får plass (x og z), h er fri høyde over isen. */
export const ICE: Record<BoatKind, { c: [number, number, number]; w: number; l: number; h: number }> = { jolle: IS_JOLLE, sjark: IS_SJARK };
/** Halv bredde på isen ved en gitt z. Jollas boks smalner mot baugen, så lange fisker får bedre plass akterut enn ICE.w tilsier. */
export const iceHalf = (k: BoatKind, z: number) => k === 'sjark' ? IS_SJARK.w / 2 : isHalv(z);

let varmet = false;
/** Bygger Sjarken stykkevis i ledige øyeblikk, så kjøpet av den ikke gir hakk. */
function varm(i = 0) { const f = varmSjark[i]; if (!f) return; setTimeout(() => { const go = () => { f(); varm(i + 1); }; if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 }); else go(); }, i ? 400 : 2500); }
export const makeBoat = (kind: BoatKind): BoatModel => { if (kind === 'sjark') { varmet = true; return makeSjark(); } if (!varmet) { varmet = true; varm(); } return makeJolle(); };

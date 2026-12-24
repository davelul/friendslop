// Tynn tråd mellom UI og lyd. GameAudio kobler seg på selv, så klienten slipper å tenke på det.
export type UiSound = 'klikk' | 'hover' | 'feil' | 'kasse' | 'storkasse' | 'stempel' | 'fanfare' | 'tap';
let fn: ((k: UiSound, n: number) => void) | null = null;
export const onSfx = (f: typeof fn) => { fn = f; };
export const sfx = (k: UiSound, n = 0) => { try { fn?.(k, n); } catch { /* lyd skal aldri ta ned grensesnittet */ } };

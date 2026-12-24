// Kontrakt mellom UI/lyd og klienten.
import type { Cmd, DraugSnap, GameEvent, GameState, LineSnap, MissionView, Pid, PlayerSnap, Profile, Snapshot } from '../sim/types';
import type { GutView } from '../sim/sloy';
import type { Quality } from '../render/api';
import type { Vec3 } from '../sim/math';

export interface Settings { sens: number; volume: number; quality: Quality; valgt?: boolean /*spilleren har selv valgt grafikk*/; tilt: number /*0..1 hvor mye kamera vipper med båten*/; invertY: boolean }
export interface MetaSave { profile: Profile; settings: Settings; earned: number; runs: number; wins: number; bestKr: number; lexicon: Record<string, { n: number; maxKg: number; muts: string[] }> }

export interface UiCallbacks {
  solo(): void; host(): void; join(code: string): void; leave(): void;
  cmd(c: Cmd): void; profile(p: Profile): void; settings(s: Settings): void;
  resume(): void; // be om pekerlås igjen
}
export interface HudData {
  me: Pid; s: Snapshot; g: GameState; pl: PlayerSnap; line: LineSnap | null; draug: DraugSnap | null;
  prompt: { key: string; text: string }[];       // hva E osv. gjør akkurat nå
  mission: MissionView | null; carryText: string | null; carryKr: number;
  heading: number;                                // kompass, radianer
  wave?: { a: number; s: number } | null;          // brottsjø: hvor den kommer fra, og sekunder til den treffer
  harborBearing: number; harborDist: number;      // relativt til blikkretning
  sonar: { a: number; d: number; kind: 'fisk' | 'vrak' }[] | null; // bare rormannen får ekkolodd
  knife?: GutView | null;                         // sløying pågår
  code?: string | null;                           // romkoden, vises på brygga
  turn?: number;                                  // -1 legg stanga mot venstre, +1 mot høyre, 0 ingenting
  field?: string | null;                          // om det er fisk her båten ligger
  weight: number; ping: number; canDock: boolean; locked: boolean; // locked: pekerlås aktiv
}
export type Screen = 'meny' | 'kobler' | 'lobby' | 'spill';
/** src/ui/ui.ts : export class Ui implements UiApi { constructor(root: HTMLElement, cb: UiCallbacks, meta: MetaSave) } */
export interface UiApi {
  screen(s: Screen, o?: { text?: string }): void;
  lobby(o: { code: string | null; link: string | null; g: GameState; me: Pid }): void;
  hud(d: HudData): void;             // kalles hver bilderute i spill, også i havn/tap/seier. Må være billig
  event(e: GameEvent, me: Pid): void; // fangstkort, toaster, treff
  error(text: string): void;         // f.eks. verten forsvant. Viser knapp til menyen
  paused(p: boolean): void;          // pekerlås mistet midt i spillet: pausemeny (spillet går videre)
  blocksMouse(): boolean;            // true når en skjerm med knapper er oppe (havn, slutt, pause)
}
/** src/audio/audio.ts : export class GameAudio implements AudioApi. Alt lages med WebAudio, ingen filer. */
export interface AudioApi {
  unlock(): void;                    // ved første klikk
  setVolume(v: number): void;
  update(o: { s: Snapshot; g: GameState; me: Pid; ear: Vec3; earYaw: number; line: LineSnap | null; reeling: boolean; underwater: boolean; menu: boolean }, dt: number): void;
  event(e: GameEvent, me: Pid, ear: Vec3, earYaw: number): void;
  ui(kind: 'klikk' | 'hover' | 'feil' | 'kasse' | 'storkasse' | 'stempel' | 'fanfare' | 'tap'): void;
}

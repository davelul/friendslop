import { clamp, type Vec3 } from './math';

/**
 * Båtens eget rom: x = styrbord, y = opp, z = akterover (baugen peker mot -z).
 * y = 0 er vannlinja når båten ligger tom i flatt vann.
 * Modellene i render/models MÅ følge disse målene, ellers går spillerne gjennom ting.
 */
export type BoatKind = 'jolle' | 'sjark';
export interface Box { name: string; min: Vec3; max: Vec3 }
export type StationId = 'motor' | 'kasse' | 'winsj';
export interface Station { id: StationId; pos: Vec3; radius: number }

export interface BoatDef {
  kind: BoatKind; name: string;
  length: number; beam: number;
  deckY: number;      // gulvet man står på
  gunwaleY: number;   // toppen av ripa
  bottomY: number;    // kjølbunn
  holdN: number; holdKg: number; // plass i stamp/kasse: antall, og største fisk
  mass: number;       // tom båt, kg
  capacity: number;   // kg vann før den synker
  thrust: number; turn: number;
  boxes: Box[];       // faste hindringer (tofter, styrhus, motor ...). Kan stås på.
  stations: Station[];
  spawns: Vec3[];
  lights: Vec3[];     // lanterner om natta
}

/** Stampen vokser med mannskapet, ellers rekker den bare for to. */
export const holdMax = (d: BoatDef, crew: number) => d.holdN + 3 * (Math.min(4, crew) - 1);
export const BOATS: Record<BoatKind, BoatDef> = {
  jolle: {
    kind: 'jolle', name: 'Jolla', length: 3.7, beam: 1.8, deckY: -0.02, gunwaleY: 0.48, bottomY: -0.2,
    holdN: 8, holdKg: 25, mass: 320, capacity: 560, thrust: 1500, turn: 1,
    boxes: [
      { name: 'tofte-for', min: [-0.62, -0.02, -0.85], max: [0.62, 0.2, -0.6] },
      { name: 'tofte-akter', min: [-0.7, -0.02, 0.75], max: [0.7, 0.2, 1.0] },
      { name: 'stamp', min: [-0.8, -0.02, -2.2], max: [0.8, 0.34, -1.18] },
      { name: 'motor', min: [-0.17, -0.02, 1.55], max: [0.17, 0.72, 1.85] },
    ],
    // Fiskestampen i baugen: rommer åtte fisk på høyst 25 kg. Større fisk må ligge løst.
    stations: [{ id: 'motor', pos: [0, 0.6, 1.6], radius: 1.35 }, { id: 'kasse', pos: [0, 0.3, -1.35], radius: 1.15 }],
    spawns: [[0, 0, 0.3], [0, 0, -0.35], [0.4, 0.2, 0.88], [-0.4, 0.2, -0.72]],
    lights: [[0, 0.95, -1.62]],
  },
  sjark: {
    kind: 'sjark', name: 'Sjarken', length: 9.4, beam: 3.4, deckY: 0.32, gunwaleY: 1.0, bottomY: -0.75,
    holdN: 40, holdKg: 999, mass: 3600, capacity: 5200, thrust: 21000, turn: 1,
    boxes: [
      { name: 'styrhus', min: [-0.85, 0.32, -2.5], max: [0.85, 2.65, -0.7] },
      { name: 'kasse', min: [-0.75, 0.32, 0.55], max: [0.75, 0.78, 1.75] },
      { name: 'winsj', min: [1.0, 0.32, 0.2], max: [1.45, 1.2, 0.65] },
      { name: 'hekkbenk', min: [-1.0, 0.32, 3.9], max: [1.0, 0.7, 4.25] },
    ],
    // Rattet står på akterveggen av styrhuset, så rormannen står ute og ser resten av gjengen.
    stations: [
      { id: 'motor', pos: [0, 1.25, -0.6], radius: 1.4 },
      { id: 'kasse', pos: [0, 0.8, 1.15], radius: 1.7 },
      { id: 'winsj', pos: [1.2, 1.1, 0.42], radius: 1.3 },
    ],
    spawns: [[0, 0.32, -0.2], [-1.1, 0.32, 1.1], [1.1, 0.32, 1.9], [0, 0.32, 2.8]],
    lights: [[0, 2.95, -0.75], [0, 3.6, -1.6]],
  },
};

/** Halv bredde innvendig ved en gitt z. Spiss baug, tverr hekk. */
export function halfWidth(def: BoatDef, z: number): number {
  const u = clamp(z / (def.length / 2), -1, 1); // -1 baug, 1 hekk
  const b = def.beam / 2;
  if (u > 0) return b * (1 - 0.14 * u * u);
  return b * Math.sqrt(Math.max(0, 1 - Math.pow(-u, 2.6)));
}
export const insideHull = (def: BoatDef, x: number, z: number, margin = 0) =>
  Math.abs(z) < def.length / 2 - margin && Math.abs(x) < halfWidth(def, z) - margin;

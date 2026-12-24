import type { Vec3 } from './math';
import type { Box } from './boats';

/** Brygga i verdenskoordinater. Båten ligger fortøyd i origo med styrbord side mot kaia. Modellen i render/models/harbor.ts følger disse målene. */
export const KAI = {
  y: 1.15, x0: 3.35, x1: 9.45, z0: -11.4, z1: 9.4,       // plankene. x0 er kanten mot båten, bak x1 begynner berget
  selmer: [5.2, 1.15, -2.4] as Vec3,                      // her står Selmer
  kasse: [6.45, 1.15, -3.1] as Vec3, kasseR: 1.35,        // kassa hans, der øvingsfisken skal
  stige: [3.35, 0, 3.1] as Vec3,                          // stigen opp fra sjøen
  starter: [[6.3, 1.15, 3.6], [7.1, 1.15, 2.9], [5.6, 1.15, 2.8], [6.5, 1.15, 2.1]] as Vec3[],
};
/** Faste ting på brygga man ikke kan gå gjennom. Kan stås på når de er lave nok. Tau, krabbe og kantbjelke er lave nok til å tråkke over og er ikke med. */
export const KAI_BOKSER: Box[] = [
  { name: 'kasse', min: [6.04, 1.15, -3.5], max: [6.86, 1.62, -2.69] },
  { name: 'kasseskilt', min: [5.94, 1.15, -3.56], max: [6.96, 2.13, -3.47] },
  { name: 'kasser-sør-1', min: [6.84, 1.15, 5.5], max: [7.61, 2.08, 6.12] },
  { name: 'kasser-sør-2', min: [7.51, 1.15, 5.29], max: [8.29, 2.08, 5.91] },
  { name: 'kasser-sør-3', min: [8.19, 1.15, 5.08], max: [8.97, 2.08, 5.7] },
  { name: 'kasser-nord-1', min: [7.08, 1.15, -5.3], max: [7.88, 1.78, -4.58] },
  { name: 'kasser-nord-2', min: [7.7, 1.15, -4.96], max: [8.5, 1.78, -4.24] },
  { name: 'kasser-nord-3', min: [8.32, 1.15, -4.62], max: [9.13, 1.78, -3.9] },
  { name: 'tønne-1', min: [6.6, 1.15, 7.3], max: [7.2, 1.97, 7.9] },
  { name: 'tønne-2', min: [7.3, 1.15, 7.6], max: [7.9, 1.97, 8.2] },
  { name: 'tønne-ligger', min: [7.78, 1.15, 3.15], max: [8.64, 1.8, 4.13] },
  { name: 'pullert-nord', min: [3.66, 1.15, -3.95], max: [4.06, 1.585, -3.55] },
  { name: 'pullert-sør', min: [3.66, 1.15, 4.75], max: [4.06, 1.585, 5.15] },
  { name: 'livbøye', min: [3.7, 1.15, 6.4], max: [4.0, 2.97, 7.12] },
  { name: 'tavle', min: [9.18, 1.15, -1.68], max: [9.45, 3.3, 0.18] },
  { name: 'pristavle', min: [7.72, 1.15, -2.82], max: [8.38, 1.9, -2.18] },
  { name: 'tips', min: [7.06, 1.15, -3.08], max: [7.38, 1.46, -2.76] },
  { name: 'støvler', min: [8.79, 1.15, 0.42], max: [9.11, 1.5, 0.78] },
  { name: 'båtnummer', min: [3.46, 1.15, -2.14], max: [3.8, 1.86, -1.82] },
  { name: 'fiskeren', min: [3.45, 1.15, -9.72], max: [4.24, 2.4, -9.18] },
  { name: 'fiskerbøtte', min: [3.98, 1.15, -10.03], max: [4.26, 1.46, -9.75] },
  { name: 'lykt', min: [4.22, 1.15, -6.53], max: [4.48, 5, -6.27] },
  { name: 'skilt-nord', min: [4.29, 1.15, -4.72], max: [4.42, 3, -4.59] },
  { name: 'skilt-sør', min: [4.11, 1.15, 4.16], max: [4.24, 3, 4.29] },
  { name: 'skilt-ku', min: [7.59, 1.15, -8.21], max: [7.72, 3, -8.08] },
  { name: 'kranfot', min: [6.88, 1.15, -10.32], max: [8.32, 1.6, -8.88] },
  { name: 'kran', min: [7.12, 1.15, -10.08], max: [8.08, 7, -9.12] },
  { name: 'flagg', min: [9.1, 1.15, 1.5], max: [9.3, 7, 1.7] },
];

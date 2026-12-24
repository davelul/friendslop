// Alt som er ting. Klienten bruker bare `models` herfra (se ../api.ts).
import type { Models } from '../api';
import { makeBoat } from './boats';
import { makeFish } from './fish';
import { makeHands } from './hands';
import { makeHarbor } from './harbor';
import { makeBobber, makeCrate, makeGull, makeLoot, makeSpotMarker } from './misc';
import { makeDraug, makePlayer } from './player';

export { makeBoat, makePlayer, makeDraug, makeGull, makeFish, makeLoot, makeHands, makeBobber, makeCrate, makeHarbor, makeSpotMarker };
export const models: Models = { makeBoat, makePlayer, makeDraug, makeGull, makeFish, makeLoot, makeHands, makeBobber, makeCrate, makeHarbor, makeSpotMarker };

// Kontrakt mellom grafikkmodulene og klienten. Endres bare etter avtale (se DESIGN.md).
import type { Rogue } from '../sim/waves';
import type * as THREE from 'three';
import type { BoatSnap, LineState, PlayerSnap, Tool } from '../sim/types';
import type { GutView } from '../sim/sloy';
import type { BoatKind } from '../sim/boats';
import type { FishId, HatId, LootId, Mutation, UpgradeId } from '../sim/content';
import type { Vec3 } from '../sim/math';

export type Quality = 'lav' | 'middels' | 'hoy';

/** Det miljøet trenger hver bilderute. t er bølgeklokka og må gå rett i vannshaderen. */
export interface EnvState {
  t: number; sea: number; day: number; storm: number; region: number;
  boat: BoatSnap; boatKind: BoatKind; boatSpeed: number; boatVisible: boolean;
  rogue?: Rogue | null; // brottsjø, se rogueY i sim/waves.ts
  fog?: number;         // 0..1 tåke langt ute på dypet. 1 = sikt rundt 45 m, kald og grågrønn
}

/** src/render/environment.ts : export class Environment implements EnvironmentApi */
export interface EnvironmentApi {
  setSeed(seed: number): void;
  setQuality(q: Quality): void;
  resize(w: number, h: number): void;
  update(env: EnvState, dt: number): void;
  /** Tegner scenen med etterbehandling. overlay (hender/redskap) tegnes oppå med ny dybdebuffer. */
  render(overlay?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera }): void;
  splash(p: Vec3, size: number): void;   // size 0.2 dupp .. 3 mann over bord .. 8 eksplosjon
  explosion(p: Vec3): void;
  lightning(): void;                      // blink nå. Klienten spiller torden
  zap(from: Vec3, to: Vec3[]): void;      // lynbue mellom fisk
}
// constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, seed: number, quality: Quality)

/** src/render/models/index.ts eksporterer alle disse. Alle group er i meter, båtrom-akser (-z frem). */
export interface BoatModel {
  group: THREE.Group;
  update(b: BoatSnap, dt: number, t: number, night: number, upgrades: Partial<Record<UpgradeId, number>>): void;
}
export interface PlayerPose extends PlayerSnap { dead?: boolean }
export interface PlayerModel {
  group: THREE.Group;           // origo i føttene. Klienten setter position og rotation.y (yaw) på group
  hand: THREE.Object3D;         // der båret fisk henges, foran magen
  rodTip: THREE.Object3D;       // enden av stanga
  setLook(color: number, hat: HatId, name: string): void;
  update(p: PlayerPose, dt: number, t: number): void; // gange, svømming, slag, ragdoll, stirrende øyne
}
export interface DraugModel extends PlayerModel { setReveal(r: number): void }
/** hits øker for hvert slag (skvis og sprett), flat = fiskepudding, limp 0..1 = henger slapt, ice = ligger på is i kjølehylla. */
export interface FishModel { group: THREE.Group; update(o: { alive: boolean; stun: boolean; carried: boolean; t: number; hits?: number; flat?: boolean; ice?: boolean; hang?: boolean; gutted?: number /*0..1 sløyd, buken er åpen og tom*/ }, dt: number): void }
/** Skapninger langt ute, src/render/models/beist.ts. Klienten setter position og rotation.y. -z er forover. */
export interface BeastModels {
  /** Blekksprutarm. Origo i vannlinja utenfor ripa, krummer seg mot -z og ned på dekk. rise 0..1 opp av vannet, grip 0..1 klemmer rundt ripa, hits øker ved slag. */
  makeArm(): { group: THREE.Group; update(o: { rise: number; grip: number; hits: number; t: number; rail?: number }, dt: number): void };
  /** Falsk havn: en koselig liten kai med lykt og skilt på en stilk. show 0..1 = kjempebreiflabben under kommer opp, jaw 0..1 = gapet. Båten (4 til 9 m) skal få plass i gapet. */
  makeLure(): { group: THREE.Group; update(o: { show: number; jaw: number; night: number; t: number; hits?: number }, dt: number): void };
  /** Storhval, ca 22 m. Origo på toppen av ryggen. up 0..1, blow øker for hver blåst. */
  makeWhale(): { group: THREE.Group; update(o: { up: number; blow: number; t: number }, dt: number): void };
  /** Sjøorm: hode og bukter som følger en bane. path[0] er hodet, verdenskoordinater med y, ca 14 punkter 1.6 m fra hverandre. group står i origo. */
  makeSerpent(): { group: THREE.Group; update(o: { path: Vec3[]; angry: number; t: number }, dt: number): void };
  /** Telefonkiosk på bøye. Origo i vannlinja. ring = den ringer og rister. */
  makePhone(): { group: THREE.Group; update(o: { ring: boolean; night: number; t: number }, dt: number): void };
  /** Inkassomannen: dress, slips, badevinger, stresskoffert. Samme kontrakt som PlayerModel uten stang. */
  makeInkasso(): { group: THREE.Group; update(o: { speed: number; down: number; mode: 'dekk' | 'uti'; grab: boolean; t: number }, dt: number): void };
}
export interface HandsModel {   // førstepersons-hender, egen scene
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; rodTip: THREE.Object3D;
  setLook(color: number): void;
  update(o: { tool: Tool; carry: boolean; swing: number; charge: number; tension: number; reeling: boolean; helm: boolean; boat?: BoatKind; kg?: number;
    line?: LineState | null; // hva snøret gjør nå, null = inne
    reelV?: number;          // sveivefart 0..1, mykt
    side?: number;           // -1..1 hvor fisken drar i forhold til blikket, + = høyre
    surge?: number;          // 0..1 hvor hardt den rykker, mykt
    lift?: number;           // 0..1 fisken løftes over ripa
    hitN?: number;           // øker når klubba traff noe (rekyl)
    gut?: GutView | null;    // sløying: fisken ligger på ei fjøl foran deg, se sim/sloy.ts
    throttle?: number;       // -1..1, gasspådraget når man står ved roret
    speed: number; night: number; hidden: boolean }, dt: number, t: number): void;
}
/** Selmer, selen som kjøper fisken og eier båten. Står på brygga i alle havnene. */
export interface SelmerPose {
  talk: number;        // 0..1 hvor åpen munnen er akkurat nå
  mood: 'rolig' | 'glad' | 'sur' | 'sjokk';
  look: Vec3 | null;   // verden: den han ser på og snur seg mot. null: han kikker utover selv
  point: Vec3 | null;  // verden: det han peker på med luffen
  hitN: number;        // teller, øker når noen slår ham
  kastN: number;       // teller, øker når han slenger en fisk ut på brygga
  slagN: number;       // teller, øker når han slår tilbake
  spisN: number;       // teller, øker når han fanger en fisk i munnen og svelger
}
export interface SelmerModel { group: THREE.Group; update(o: SelmerPose, dt: number, t: number): void }
export interface Models {
  makeBoat(kind: BoatKind): BoatModel;
  makePlayer(): PlayerModel;
  makeDraug(): DraugModel;
  /** 'sitt': origo i føttene, brettede vinger, stirrer. setThief gir maske, lue og stripete genser. */
  makeGull(): { group: THREE.Group; update(dt: number, t: number, speed: number, pose?: 'fly' | 'sitt'): void; setThief(on: boolean): void };
  /** Flytende forsyningskasse. Origo i vannlinja, klienten setter posisjon og yaw. */
  makeCrate(): { group: THREE.Group; update(dt: number, t: number): void };
  makeFish(id: FishId, mut?: Mutation | null): FishModel;
  makeLoot(id: LootId): { group: THREE.Group; update(o: { fuse?: number; t: number }): void };
  makeHands(): HandsModel;
  makeBobber(): THREE.Group;
  /** selmer oppdateres av klienten hvert bilde. fortoyning er tauene til båten, skjules når de drar. */
  makeHarbor(region: number): { group: THREE.Group; update(dt: number, t: number, night: number): void; selmer?: SelmerModel; fortoyning?: THREE.Object3D; folgBaat?(baat: THREE.Object3D | null, kind: BoatKind): void };
  makeSpotMarker(kind: 'fisk' | 'vrak'): { group: THREE.Group; update(dt: number, t: number): void };
}

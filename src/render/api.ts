// Kontrakt mellom grafikkmodulene og klienten. Endres bare etter avtale (se DESIGN.md).
import type { Rogue } from '../sim/waves';
import type * as THREE from 'three';
import type { BoatSnap, PlayerSnap, Tool } from '../sim/types';
import type { BoatKind } from '../sim/boats';
import type { FishId, HatId, LootId, Mutation, UpgradeId } from '../sim/content';
import type { Vec3 } from '../sim/math';

export type Quality = 'lav' | 'middels' | 'hoy';

/** Det miljøet trenger hver bilderute. t er bølgeklokka og må gå rett i vannshaderen. */
export interface EnvState {
  t: number; sea: number; day: number; storm: number; region: number;
  boat: BoatSnap; boatKind: BoatKind; boatSpeed: number; boatVisible: boolean;
  rogue?: Rogue | null; // brottsjø, se rogueY i sim/waves.ts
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
export interface FishModel { group: THREE.Group; update(o: { alive: boolean; stun: boolean; carried: boolean; t: number }, dt: number): void }
export interface HandsModel {   // førstepersons-hender, egen scene
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; rodTip: THREE.Object3D;
  setLook(color: number): void;
  update(o: { tool: Tool; carry: boolean; swing: number; charge: number; tension: number; reeling: boolean; helm: boolean; boat?: BoatKind; kg?: number; speed: number; night: number; hidden: boolean }, dt: number, t: number): void;
}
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
  makeHarbor(region: number): { group: THREE.Group; update(dt: number, t: number, night: number): void };
  makeSpotMarker(kind: 'fisk' | 'vrak'): { group: THREE.Group; update(dt: number, t: number): void };
}

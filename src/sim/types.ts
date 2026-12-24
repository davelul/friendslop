import type { Quat, Vec3 } from './math';
import type { BoatKind } from './boats';
import type { Rogue } from './waves';
import type { FishId, HatId, LootId, MissionId, Mutation, RouteId, ShopId, UpgradeId } from './content';

export type Pid = number; // 0 = vert
export type Tool = 'stang' | 'oese' | 'klubbe';
export type PMode = 'dekk' | 'uti' | 'maake'; // om bord / i vannet / død og måke
export type Phase = 'lobby' | 'dag' | 'kveld' | 'natt' | 'havn' | 'tap' | 'seier';

export interface PlayerSnap {
  id: Pid; mode: PMode;
  p: Vec3;            // båtrom når mode='dekk', ellers verden. Føttene (måke: kroppen)
  yaw: number; pitch: number; // samme rom som p. yaw 0 ser mot -z
  tool: Tool;
  carry: number;      // item-id eller 0
  helm: boolean;
  swing: number;      // teller som øker ved hvert slag (animasjon)
  down: number;       // >0: slått i bakken / ragdoll, sekunder igjen
  hp: number;         // 0..100
  air: number;        // 0..1 i vannet
  speed: number;
}
export type LineState = 'lader' | 'flyr' | 'venter' | 'napp' | 'kamp';
export interface LineSnap {
  pid: Pid; s: LineState; p: Vec3; // dupp/fisk i verden
  tension: number; // 0..1+, ryker ved 1
  power: number;   // lading 0..1
  dist: number; big: boolean; surge: boolean; // surge: fisken rykker, slipp opp!
  warn?: boolean; // den samler krefter, rykket kommer straks
  fish?: FishId; mut?: Mutation | null; kg?: number; loot?: LootId; // det som henger på, fra kampen starter
  land: number;    // 0..1 klepp-framdrift for storfisk
}
export interface ItemSnap {
  id: number; kind: 'fisk' | LootId; fish?: FishId; mut?: Mutation | null;
  kg: number; value: number;
  frame: 'b' | 'w'; p: Vec3; yaw: number; roll: number;
  alive: boolean; stun: boolean; by: Pid | -1; fuse?: number; // mine: sekunder igjen
}
export interface BoatSnap {
  p: Vec3; q: Quat; water: number; /*0..1 full*/ hull: number; /*0..1*/
  engine: boolean; throttle: number; rudder: number; capsized: boolean; right: number; /*0..1 på vei opp igjen*/
  heel: number; // krengning i radianer, + = styrbord
  hold: number; // antall i fiskekassa
}
/** Draugen ser ut som spiller `copy`. reveal 0..1 = hvor avslørt den er. */
export interface DraugSnap { p: Vec3; frame: 'b' | 'w'; yaw: number; copy: Pid; reveal: number; hp: number; grab: boolean; victim: Pid; free: number /*0..1 vridd seg løs*/ }
export interface Snapshot {
  hk?: number; // kilo fisk i kassa
  n: number; t: number; sea: number; day: number; // day: 0 = morgen, .5 = solnedgang, .75 midnatt, 1 = gry
  storm: number; // 0..1 regn, mørke skyer, lyn
  boat: BoatSnap; pl: PlayerSnap[]; ln: LineSnap[]; it: ItemSnap[]; dr: DraugSnap | null;
  rw?: Rogue | null;  // brottsjø på vei
  tv?: { p: Vec3; yaw: number; st: 'kommer' | 'sitter' | 'flyr'; fish?: FishId } | null; // tyvmåke etter fisken på dekk
  ka?: Vec3 | null;   // flytende kasse med utstyr
}

export interface Spot { id: number; p: Vec3; r: number; rich: number; kind: 'fisk' | 'vrak' }
export interface PStats { fish: number; kr: number; overboard: number; pushed: number; slaps: number; lost: number; bails: number; snapped: number; deaths: number; stolen: number; honks: number; hurt: number }
export interface PInfo { id: Pid; name: string; hat: HatId; color: number; ready: boolean; online: boolean; stats: PStats }
export interface SaleLine { title: string; kg: number; kr: number; combo: number; rarity: number; fish?: FishId; mut?: Mutation | null; by: string }
export interface Award { title: string; name: string; text: string }
export type HarborStage = 'salg' | 'oppgradering' | 'butikk' | 'rute';
export interface HarborState {
  stage: HarborStage; sale: SaleLine[]; taxed?: number; bonus: { text: string; kr: number }[]; total: number; cashBefore: number; quota: number;
  offers: UpgradeId[]; routes: RouteId[]; shop: ShopId[]; bought: ShopId[];
  votes: Record<number, number>; // pid -> valgt indeks i offers/routes, eller -1 = klar i salg/butikk
  reason: 'kai' | 'slept' | 'sank' | 'dode';
}
export interface GameState {
  crew?: number; // hvor mange kvoten og stampen er regnet for
  taxed?: number; // det inkassoen legger på fordi de har sett kassa
  nattpris?: number; // hva fisken ganges med akkurat nå
  departed?: boolean; // har vært ute av havna denne turen
  v: number; phase: Phase; phaseEnd: number; // vertens tid
  seed: number; region: number; leg: number; overtime: number;
  cash: number; quota: number; boat: BoatKind; lives: number;
  route: RouteId; upgrades: Partial<Record<UpgradeId, number>>;
  players: PInfo[]; spots: Spot[]; harborPos: Vec3; harbor: HarborState | null;
  awards: Award[]; caught: number; best: { title: string; kr: number } | null; earned: number;
}

export type GameEvent =
  | { k: 'splash'; p: Vec3; big: number }
  | { k: 'bite' | 'hooked' | 'snap' | 'escaped'; pid: Pid }
  | { k: 'catch'; pid: Pid; item: number; title: string; kg: number; kr: number; rarity: number; fish?: FishId; mut?: Mutation | null; p: Vec3 }
  | { k: 'hit'; p: Vec3; by: Pid; what: 'spiller' | 'fisk' | 'draug' | 'luft' }
  | { k: 'hurt'; pid: Pid; n: number }
  | { k: 'overboard' | 'climb' | 'death' | 'revive' | 'honk' | 'squawk' | 'bail'; pid: Pid; p: Vec3 }
  | { k: 'engine'; ok: boolean; p: Vec3 }
  | { k: 'stall' | 'capsize' | 'righted' | 'sink' | 'leak' | 'thunder' }
  | { k: 'boom'; p: Vec3 }
  | { k: 'utstyr'; id: UpgradeId; pid: Pid } // kassa ble fisket opp
  | { k: 'brott'; what: 'kommer' | 'treff'; side: number /*bredsidehet -1..1, minus er fra babord*/ }
  | { k: 'zap'; from: Vec3; to: Vec3[] }
  | { k: 'draug'; what: 'kommer' | 'avslort' | 'grep' | 'borte' }
  | { k: 'kr'; n: number; text: string }
  | { k: 'toast'; text: string; tone: 'bra' | 'ille' | 'rar' }
  | { k: 'phase'; phase: Phase };

/** Fra eier til vert, 30 ganger i sekundet. */
export interface PlayerInput {
  n: number; mode: 'dekk' | 'uti' | 'maake'; p: Vec3; yaw: number; pitch: number; speed: number;
  tool: Tool; use: boolean; warp: number; // siste ordre fra verten som er utført
  thr: number; rud: number; // når man styrer
}
export type Cmd =
  | { k: 'ready'; v: boolean } | { k: 'start' }
  | { k: 'swing' } | { k: 'honk' } | { k: 'drop' } | { k: 'throw' }
  | { k: 'pick'; item: number } | { k: 'motor' } | { k: 'helm'; on: boolean }
  | { k: 'store' } | { k: 'winch' } | { k: 'kasse' } | { k: 'climb' } | { k: 'pull'; pid: Pid } | { k: 'right' } | { k: 'klepp' }
  | { k: 'dock' } | { k: 'vote'; i: number; s?: string /*steget stemmen gjelder*/ } | { k: 'buy'; id: ShopId; s?: string } | { k: 'again' };
/** Fra vert til én spiller: tvungen flytting eller dytt. */
export interface Order { warp: number; mode?: PMode; p?: Vec3; yaw?: number; push?: Vec3; down?: number }

export interface Profile { name: string; hat: HatId }
export interface MissionView { id: MissionId; n: number; done: boolean }
export type HostMsg =
  | { m: 'hei'; pid: Pid; ver: number } | { m: 'nei'; why: string }
  | { m: 's'; s: Snapshot } | { m: 'g'; g: GameState } | { m: 'e'; e: GameEvent[] }
  | { m: 'o'; o: Order } | { m: 'oppdrag'; o: MissionView | null };
export type ClientMsg = { m: 'hei'; profile: Profile; ver: number; key: string } | { m: 'i'; i: PlayerInput } | { m: 'c'; c: Cmd } | { m: 'ping' };
export const PROTOCOL = 2;

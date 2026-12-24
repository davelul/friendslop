import type { Quat, Vec3 } from './math';
import type { BoatKind } from './boats';
import type { Rogue } from './waves';
import type { FishId, HatId, LootId, MissionId, Mutation, RouteId, ShopId, UpgradeId } from './content';

export type Pid = number; // 0 = vert
export type Tool = 'stang' | 'oese' | 'klubbe';
export type PMode = 'dekk' | 'uti' | 'maake' | 'land'; // om bord / i vannet / død og måke / på brygga, i verdenskoordinater
export type Phase = 'lobby' | 'brygge' | 'dag' | 'kveld' | 'natt' | 'havn' | 'tap' | 'seier';

export interface PlayerSnap {
  id: Pid; mode: PMode;
  p: Vec3;            // båtrom når mode='dekk', ellers verden. Føttene (måke: kroppen)
  yaw: number; pitch: number; // samme rom som p. yaw 0 ser mot -z
  tool: Tool;
  carry: number;      // item-id eller 0
  helm: boolean;
  gut?: number;       // fisken man sløyer
  swing: number;      // teller som øker ved hvert slag (animasjon)
  down: number;       // >0: slått i bakken / ragdoll, sekunder igjen
  hp: number;         // 0..100
  air: number;        // 0..1 i vannet
  speed: number;
}
export type LineState = 'lader' | 'flyr' | 'venter' | 'napp' | 'kamp' | 'inn' /*løftes over ripa*/ | 'hjem' /*tomt snøre sveives inn*/;
export interface LineSnap {
  pid: Pid; s: LineState; p: Vec3; // dupp/fisk i verden
  tension: number; // 0..1+, ryker ved 1
  power: number;   // lading 0..1
  dist: number; big: boolean; surge: boolean; // surge: fisken rykker, slipp opp!
  warn?: boolean; // den samler krefter, rykket kommer straks
  fish?: FishId; mut?: Mutation | null; kg?: number; loot?: LootId; // det som henger på, fra kampen starter
  reelV?: number;  // sveivefart 0..1
  run?: number;    // -1..1 hvilken vei fisken løper sett fra stanga, + = høyre
  lift?: number;   // 0..1 på vei over ripa
  land: number;    // 0..1 klepp-framdrift for storfisk
}
export interface ItemSnap {
  id: number; kind: 'fisk' | LootId; fish?: FishId; mut?: Mutation | null;
  kg: number; value: number;
  frame: 'b' | 'w' | 'k' /*på kaia, verdenskoordinater*/; p: Vec3; yaw: number; roll: number;
  alive: boolean; stun: boolean; by: Pid | -1; fuse?: number; // mine: sekunder igjen
  hits?: number; left?: number; // slag fått, og slag igjen til den er død
  flat?: boolean;  // fiskepudding
  sl?: number;     // sløyd, kvalitet 0..1
  gut?: Pid;       // ligger på fjøla hos denne
  fresh?: number;  // 1 fersk .. 0.4 gammel, bare på dekk
}
/** Fisk i kjølehylla. slot er plassen på isen. */
export interface CoolSnap { id: number; slot: number; kind: 'fisk' | LootId; fish?: FishId; mut?: Mutation | null; kg: number; value: number; alive: boolean; flat?: boolean; sl?: number }
/** Det som bor langt ute. Tallene a og b betyr noe ulikt for hver, se sim/dypet.ts. */
export interface BeastSnap { id: number; k: 'arm' | 'lokk' | 'hval' | 'orm' | 'tlf'; frame: 'b' | 'w'; p: Vec3; yaw: number; a: number; b: number; n: number }
export interface InkassoSnap { p: Vec3; frame: 'b' | 'w'; yaw: number; speed: number; down: number; grab: boolean }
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
  be?: BeastSnap[]; ik?: InkassoSnap | null;
  dyp?: number;       // 0 kysten .. 1 utafor kartet. Styrer tåke, lyd og uhygge
  slukt?: number;     // 0..1 inne i gapet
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
  offers: UpgradeId[]; routes: RouteId[]; shop: ShopId[]; bought: ShopId[]; krita?: boolean; // krita: kvoten røk, og mottaket skriver opp til dobbel pris
 
  votes: Record<number, number>; // pid -> valgt indeks i offers/routes, eller -1 = klar i salg/butikk
  gjeld?: number; siste?: boolean; // siste: ryker kvoten nå, er det over
  reason: 'kai' | 'slept' | 'sank' | 'dode';
}
/** Det Selmer sier og gjør på brygga. n øker for hver ny replikk. */
export interface SelmerState {
  n: number; text: string; mood: 'rolig' | 'glad' | 'sur' | 'sjokk'; peker: 'baat' | 'kasse' | 'sjo' | null; look: Pid; valg: string[] | null; videre: boolean;
  steg: 'vent' | 'prat' | 'klubb' | 'kasse' | 'stang' | 'klar' | 'loss'; hitN: number; kastN: number; slagN: number; spisN: number; drept: number; lagt: number; fanget: Pid[]; loss: number;
}
/** Stemme som ikke er Selmer på brygga: han roper etter dere, radioen, inkassomannen. */
export interface Rop { n: number; navn: string; t: string; m: SelmerState['mood']; kilde: 'selmer' | 'radio' | 'inkasso' }
export interface GameState {
  rop?: Rop | null;
  sel?: SelmerState | null; // bare på brygga
  crew?: number; // hvor mange kvoten og stampen er regnet for
  taxed?: number; // det inkassoen legger på fordi de har sett kassa
  kjol?: CoolSnap[]; // det som ligger på is
  kasse?: UpgradeId | null; // åpnet kasse som venter på et ja eller nei
  kmax?: number;     // plasser i hylla
  gjeld?: number;    // strøk kvoten sist, inkassomannen er med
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
  | { k: 'klask'; p: Vec3; by: Pid; kg: number; left: number; air: boolean /*truffet i lufta*/; dead: boolean; flat: boolean; combo: number; pst?: number }
  | { k: 'sloyd'; pid: Pid; p: Vec3; name: string; mul: number; kr: number; guts: Vec3 /*hvor innvollene fløy*/; hit: Pid | -1 }
  | { k: 'hurt'; pid: Pid; n: number }
  | { k: 'beist'; id: 'arm' | 'lokk' | 'hval' | 'orm' | 'tlf'; what: string; p: Vec3 }
  | { k: 'inkasso'; what: 'kommer' | 'tar' | 'plask' | 'klatrer' | 'gaar' | 'slag'; text: string }
  | { k: 'is'; p: Vec3; what: 'inn' | 'ut' | 'rømning' }
  | { k: 'overboard' | 'climb' | 'death' | 'revive' | 'honk' | 'squawk' | 'bail'; pid: Pid; p: Vec3 }
  | { k: 'gir'; n: number /*-1 bakk, 0 fri, 1..3*/; p: Vec3 }
  | { k: 'engine'; ok: boolean; p: Vec3 }
  | { k: 'stall' | 'capsize' | 'righted' | 'sink' | 'leak' | 'thunder' }
  | { k: 'boom'; p: Vec3 }
  | { k: 'utstyr'; id: UpgradeId; pid: Pid; funn?: boolean } // kassa ble fisket opp
  | { k: 'brott'; what: 'kommer' | 'treff'; side: number /*bredsidehet -1..1, minus er fra babord*/ }
  | { k: 'zap'; from: Vec3; to: Vec3[] }
  | { k: 'draug'; what: 'kommer' | 'avslort' | 'grep' | 'borte' }
  | { k: 'kr'; n: number; text: string }
  | { k: 'toast'; text: string; tone: 'bra' | 'ille' | 'rar' }
  | { k: 'prat'; len: number; mood: SelmerState['mood']; p: Vec3; kilde?: Rop['kilde'] }
  | { k: 'phase'; phase: Phase };

/** Fra eier til vert, 30 ganger i sekundet. */
export interface PlayerInput {
  n: number; mode: PMode; p: Vec3; yaw: number; pitch: number; speed: number;
  tool: Tool; use: boolean; warp: number; // siste ordre fra verten som er utført
  thr: number; rud: number; // når man styrer
}
export type Cmd =
  | { k: 'ready'; v: boolean } | { k: 'start' }
  | { k: 'swing' } | { k: 'honk' } | { k: 'drop' } | { k: 'throw' }
  | { k: 'pick'; item: number } | { k: 'motor' } | { k: 'helm'; on: boolean }
  | { k: 'store' } | { k: 'winch' } | { k: 'kasse'; nei?: boolean } | { k: 'take' } | { k: 'svar' }
  | { k: 'gut'; item: number } | { k: 'gutslip' } | { k: 'gutstop' } | { k: 'gutdone'; q: number; yaw: number } | { k: 'climb' } | { k: 'pull'; pid: Pid } | { k: 'right' } | { k: 'klepp' }
  | { k: 'snakk' } | { k: 'valg'; i: number } | { k: 'hopp' } | { k: 'loss' }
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
export const PROTOCOL = 5;

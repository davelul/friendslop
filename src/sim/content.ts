// Alt innhold i spillet: fisk, oppgraderinger, farvann, butikk, ruter, oppdrag, hatter.
export type Rarity = 0 | 1 | 2 | 3; // vanlig, uvanlig, sjelden, legendarisk
export const RARITY_NAME = ['Vanlig', 'Uvanlig', 'Sjelden', 'Legendarisk'] as const;
export const RARITY_COLOR = ['#dfe8e4', '#5fe0b0', '#6fb4ff', '#ffc84a'] as const;

export type FishId = 'sild' | 'makrell' | 'torsk' | 'sei' | 'uer' | 'steinbit' | 'breiflabb' | 'laks' | 'kveite' | 'blobfisk' | 'manefisk' | 'hakjerring';
export interface FishDef {
  id: FishId; name: string; rarity: Rarity; kg: [number, number]; price: number; // kr per kg
  fight: number;      // 0..1 hvor hardt den kjemper
  regions: number[]; night: number; // vektmultiplikator om natta
  bites?: boolean; blurb: string;
  /** Form til modellen: lengde i meter ved 1x, høyde/bredde relativt til lengden. */
  shape: { len: number; h: number; w: number; color: string; belly: string; accent: string };
}
export const FISH: Record<FishId, FishDef> = {
  sild: { id: 'sild', name: 'Sild', rarity: 0, kg: [0.3, 1], price: 45, fight: 0.1, regions: [0, 1], night: 0.8, blurb: 'Tretten på dusinet. Du fikk én.', shape: { len: 0.34, h: 0.24, w: 0.12, color: '#6fa3b8', belly: '#e6f2f4', accent: '#2f5870' } },
  makrell: { id: 'makrell', name: 'Makrell', rarity: 0, kg: [0.6, 2], price: 34, fight: 0.25, regions: [0, 1], night: 0.6, blurb: 'Har dårlig tid. Alltid.', shape: { len: 0.45, h: 0.22, w: 0.15, color: '#1f8a87', belly: '#eef7f2', accent: '#0d3440' } },
  torsk: { id: 'torsk', name: 'Torsk', rarity: 0, kg: [3, 12], price: 14, fight: 0.35, regions: [0, 1, 2], night: 1, blurb: 'Nasjonalskatten. Ser skuffet ut over deg.', shape: { len: 0.85, h: 0.27, w: 0.2, color: '#8a7a45', belly: '#efe6cc', accent: '#5b4d24' } },
  sei: { id: 'sei', name: 'Sei', rarity: 0, kg: [2, 9], price: 13, fight: 0.4, regions: [0, 1, 2], night: 0.9, blurb: 'Torsk som ikke fikk jobben.', shape: { len: 0.75, h: 0.24, w: 0.17, color: '#3f5a5e', belly: '#d8e2df', accent: '#1f2f33' } },
  uer: { id: 'uer', name: 'Uer', rarity: 1, kg: [1.5, 6], price: 42, fight: 0.35, regions: [0, 1, 2], night: 1.4, blurb: 'Øynene har sett ting på 400 meter.', shape: { len: 0.55, h: 0.38, w: 0.22, color: '#f0512d', belly: '#ffc3a0', accent: '#a82210' } },
  steinbit: { id: 'steinbit', name: 'Steinbit', rarity: 1, kg: [5, 16], price: 21, fight: 0.6, regions: [0, 1, 2], night: 1.3, bites: true, blurb: 'Biter først, spør aldri.', shape: { len: 1.05, h: 0.2, w: 0.19, color: '#5d6d84', belly: '#a9b4bf', accent: '#28323f' } },
  breiflabb: { id: 'breiflabb', name: 'Breiflabb', rarity: 1, kg: [8, 28], price: 19, fight: 0.45, regions: [1, 2], night: 1.8, bites: true, blurb: 'En munn med hobbyer.', shape: { len: 0.95, h: 0.32, w: 0.75, color: '#6b4a32', belly: '#e9d7bd', accent: '#38240f' } },
  laks: { id: 'laks', name: 'Laks på rømmen', rarity: 2, kg: [6, 18], price: 40, fight: 0.75, regions: [0, 1], night: 1, blurb: 'Etterlyst. Har venner i Chile.', shape: { len: 0.95, h: 0.27, w: 0.18, color: '#7f8fa6', belly: '#ffd9cc', accent: '#ff7a59' } },
  kveite: { id: 'kveite', name: 'Kveite', rarity: 2, kg: [35, 110], price: 11, fight: 0.8, regions: [0, 1, 2], night: 1.1, blurb: 'Et dørblad med meninger.', shape: { len: 1.6, h: 0.1, w: 0.6, color: '#5a5a3c', belly: '#f7f4ea', accent: '#33331f' } },
  blobfisk: { id: 'blobfisk', name: 'Blobfisk', rarity: 2, kg: [4, 14], price: 78, fight: 0.05, regions: [1, 2], night: 2.2, blurb: 'Mandag morgen i fiskeform.', shape: { len: 0.6, h: 0.65, w: 0.7, color: '#f2a6b0', belly: '#ffd3d8', accent: '#c4667a' } },
  manefisk: { id: 'manefisk', name: 'Månefisk', rarity: 3, kg: [70, 180], price: 21, fight: 0.6, regions: [1, 2], night: 2.5, blurb: 'Halv fisk. Hel pris.', shape: { len: 1.35, h: 0.95, w: 0.22, color: '#aebfd0', belly: '#e9f0f7', accent: '#6d7f95' } },
  hakjerring: { id: 'hakjerring', name: 'Håkjerring', rarity: 3, kg: [120, 260], price: 17, fight: 1, regions: [2], night: 3, bites: true, blurb: '400 år gammel og fortsatt sint.', shape: { len: 2.4, h: 0.25, w: 0.24, color: '#4f5557', belly: '#8d9695', accent: '#232829' } },
};
export const FISH_IDS = Object.keys(FISH) as FishId[];
export const BIG_FISH_KG = 25;

export type Mutation = 'gyllen' | 'gigantisk' | 'eksplosiv' | 'spokelse';
export const MUTATIONS: Record<Mutation, { name: string; value: number; kg: number; color: string }> = {
  gyllen: { name: 'Gyllen', value: 5, kg: 1, color: '#ffcf3d' },
  gigantisk: { name: 'Gigantisk', value: 1.4, kg: 3, color: '#ff8d5c' },
  eksplosiv: { name: 'Eksplosiv', value: 2.5, kg: 1, color: '#ff4a32' },
  spokelse: { name: 'Spøkelses', value: 4, kg: 0.3, color: '#9dfff0' },
};
/** Pris og vekt er allerede ferdig regnet på ItemSnap, dette er bare navnet. */
export const fishTitle = (f: FishId, m?: Mutation | null) => {
  if (!m) return FISH[f].name;
  const n = FISH[f].name; const low = n[0]!.toLowerCase() + n.slice(1);
  return m === 'spokelse' ? 'Spøkelses' + low : `${MUTATIONS[m].name} ${low}`;
};

export type LootId = 'vrakgods' | 'mine';
export type UpgradeId = 'magnetkrok' | 'energidrikk' | 'blyhyre' | 'torskboks' | 'fagforening' | 'kjedelyn' | 'dobbelkrok' | 'flaks' | 'staltrad' | 'turbosveiv' | 'flytekork' | 'naboensmotor' | 'lensepumpe' | 'gullagn' | 'maneskinn'
  | 'gummiklubbe' | 'gullklubbe' | 'dypfryser' | 'autopilot' | 'fiskehvisker' | 'livline' | 'megafon' | 'forsikring' | 'tran';
export interface UpgradeDef { id: UpgradeId; name: string; good: string; bad: string; rarity: Rarity; icon: string; max: number }
export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  magnetkrok: { id: 'magnetkrok', name: 'Magnetkrok', good: 'Kroken drar opp vrakgods', bad: '… og sjøminer', rarity: 1, icon: '🧲', max: 3 },
  energidrikk: { id: 'energidrikk', name: 'Energidrikk', good: 'Løp nesten dobbelt så fort', bad: 'Du klarer ikke å stå stille', rarity: 0, icon: '🥤', max: 2 },
  blyhyre: { id: 'blyhyre', name: 'Blyoljehyre', good: 'Bølger og slag flytter deg ikke', bad: 'Du synker som en stein', rarity: 1, icon: '🧥', max: 1 },
  torskboks: { id: 'torskboks', name: 'Torsk på boks', good: 'Kastet fisk går ut som kanonkuler', bad: 'Rekylen er din', rarity: 2, icon: '💥', max: 2 },
  fagforening: { id: 'fagforening', name: 'Fagforening', good: '+40 kr når noen skader seg eller går over bord, tre ganger per tur', bad: 'Ingen. Ta det med ro', rarity: 1, icon: '✊', max: 3 },
  kjedelyn: { id: 'kjedelyn', name: 'Strømførende klubbe', good: 'Slag svimer all fisk i nærheten. Svimt fisk får +20 % verdi', bad: 'Venner leder også strøm', rarity: 2, icon: '⚡', max: 3 },
  dobbelkrok: { id: 'dobbelkrok', name: 'Dobbelkrok', good: '35 % sjanse for to fisk på én gang', bad: 'To fisk veier dobbelt', rarity: 1, icon: '🪝', max: 3 },
  flaks: { id: 'flaks', name: 'Flaks på flaske', good: 'Mye oftere sjelden fisk', bad: 'Mye oftere stor fisk', rarity: 1, icon: '🍀', max: 3 },
  staltrad: { id: 'staltrad', name: 'Ståltrådsnøre', good: 'Snøret tåler 50 % mer', bad: 'Fisken drar hardere i båten', rarity: 0, icon: '🧵', max: 3 },
  turbosveiv: { id: 'turbosveiv', name: 'Turbosveiv', good: 'Sveiver 50 % raskere', bad: 'Fisken kommer inn i skallehøyde', rarity: 0, icon: '🌀', max: 3 },
  flytekork: { id: 'flytekork', name: 'Badering rundt båten', good: 'Båten flyter høyere og velter senere', bad: 'Ser helt idiotisk ut', rarity: 0, icon: '🛟', max: 2 },
  naboensmotor: { id: 'naboensmotor', name: 'Naboens motor', good: '60 % mer motorkraft, starter lettere', bad: 'Bråker. Det som bor her nede hører det', rarity: 0, icon: '🛥️', max: 2 },
  lensepumpe: { id: 'lensepumpe', name: 'Lensepumpe', good: 'Pumper ut vann av seg selv', bad: 'Suger av og til med seg en sild', rarity: 0, icon: '🚿', max: 2 },
  gullagn: { id: 'gullagn', name: 'Radioaktivt agn', good: 'Mer enn dobbelt så mange mutasjoner', bad: 'Også de eksplosive', rarity: 2, icon: '☢️', max: 3 },
  maneskinn: { id: 'maneskinn', name: 'Måneskinnsavtale', good: 'Nattfisk selges for enda mer', bad: 'Draugen kommer tidligere', rarity: 2, icon: '🌙', max: 2 },
  gummiklubbe: { id: 'gummiklubbe', name: 'Gummiklubbe', good: 'Hvert slag teller dobbelt', bad: 'Fisken spretter som en ball', rarity: 0, icon: '🏏', max: 2 },
  gullklubbe: { id: 'gullklubbe', name: 'Klubbe av gull', good: 'Treff i lufta gir dobbelt så mye ekstra verdi', bad: 'Bommer du, går du rundt', rarity: 1, icon: '🏆', max: 2 },
  dypfryser: { id: 'dypfryser', name: 'Dypfryser', good: '5 flere plasser i kjølehylla. Fisk på dekk holder seg lenger', bad: 'Den veier 45 kg', rarity: 0, icon: '🧊', max: 3 },
  autopilot: { id: 'autopilot', name: 'Autopilot fra Temu', good: 'Holder kursen når ingen står ved roret', bad: 'Får egne ideer av og til', rarity: 1, icon: '🧭', max: 1 },
  fiskehvisker: { id: 'fiskehvisker', name: 'Fiskehvisker', good: 'Levende fisk hopper mot hylla, og blir liggende', bad: 'Du hører hva de sier om deg', rarity: 2, icon: '🤫', max: 1 },
  livline: { id: 'livline', name: 'Livline', good: 'Du blir dratt om bord igjen etter fire sekunder', bad: 'Fisken biter på deg også', rarity: 1, icon: '🪢', max: 1 },
  megafon: { id: 'megafon', name: 'Megafon', good: 'Tuting skremmer alt som ikke er på mannskapslista', bad: 'Venner i nærheten går i dekk', rarity: 1, icon: '📣', max: 2 },
  forsikring: { id: 'forsikring', name: 'Forsikring', good: 'Fisk som går tapt, erstattes med halv verdi', bad: 'Selskapet tar 8 % av alt salg', rarity: 1, icon: '📄', max: 1 },
  tran: { id: 'tran', name: 'Et glass tran', good: 'Du blir frisk tre ganger så fort', bad: 'Alt du holder i, er glatt', rarity: 0, icon: '🥄', max: 1 },
};
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export interface RegionDef { name: string; sub: string; quota: number; sea: [number, number]; night: number }
export const REGIONS: RegionDef[] = [
  { name: 'Skvulpefjorden', sub: 'Trygt. Nesten.', quota: 650, sea: [0.45, 0.65], night: 0.9 },
  { name: 'Grådighetsbanken', sub: 'Mer fisk, mindre vett', quota: 1100, sea: [0.65, 0.88], night: 1.2 },
  { name: 'Siste hal', sub: 'Herfra er det bare nedover', quota: 2000, sea: [0.85, 1.08], night: 1.42 },
];

export type RouteId = 'fiskefelt' | 'vrak' | 'storm' | 'mysterium';
export const ROUTES: Record<RouteId, { name: string; text: string; icon: string }> = {
  fiskefelt: { name: 'Fiskefeltet', text: 'Fisken biter dobbelt så fort', icon: '🐟' },
  vrak: { name: 'Vraket', text: 'Vrakgods på kroken. Kanskje en mine', icon: '⚓' },
  storm: { name: 'Stormen', text: 'Grov sjø, men 50 % bedre pris', icon: '⛈️' },
  mysterium: { name: 'Mysteriet', text: 'Ingen har kommet hjem og fortalt', icon: '❓' },
};

export type ShopId = 'sjark' | 'reparasjon' | 'agn' | 'livboye';
export const SHOP: Record<ShopId, { name: string; text: string; price: number; icon: string }> = {
  sjark: { name: 'Sjarken', text: 'Ni meter båt med styrhus, winsj og fiskekasse', price: 900, icon: '🚢' },
  reparasjon: { name: 'Gaffateip', text: 'Tetter skroget helt', price: 80, icon: '🩹' },
  agn: { name: 'Mystisk agn', text: 'Raskere napp på neste tur', price: 120, icon: '🪱' },
  livboye: { name: 'Livbøye', text: 'Én ekstra redning på neste tur', price: 160, icon: '🛟' },
};

export type MissionId = 'dytt' | 'slapp' | 'tisse' | 'sildekonge' | 'bad' | 'tut' | 'kast';
export const MISSIONS: Record<MissionId, { text: string; goal: number; reward: number }> = {
  dytt: { text: 'Dytt noen over bord. Se uskyldig ut', goal: 1, reward: 120 },
  slapp: { text: 'Klask 3 venner med klubba', goal: 3, reward: 100 },
  tisse: { text: 'Hopp uti frivillig', goal: 1, reward: 60 },
  sildekonge: { text: 'Få 3 fisk om bord på egen hånd', goal: 3, reward: 90 },
  bad: { text: 'Øs 10 ganger uten å klage', goal: 10, reward: 80 },
  tut: { text: 'Tut 8 ganger', goal: 8, reward: 60 },
  kast: { text: 'Kast en fisk på sjøen «ved et uhell»', goal: 1, reward: 70 },
};

export const PLAYER_COLORS = ['#f6c12d', '#ef5a3c', '#38b6a6', '#a874e8'] as const;
export type HatId = 'ingen' | 'sydvest' | 'bøtte' | 'måke' | 'badeand' | 'krone' | 'trakt';
export const HATS: Record<HatId, { name: string; needKr: number }> = {
  ingen: { name: 'Skallet', needKr: 0 }, sydvest: { name: 'Sydvest', needKr: 0 }, bøtte: { name: 'Bøtte', needKr: 0 },
  trakt: { name: 'Trakt', needKr: 1000 }, badeand: { name: 'Badeand', needKr: 3000 }, måke: { name: 'Sittende måke', needKr: 7000 }, krone: { name: 'Sildekongens krone', needKr: 20000 },
};
export const HAT_IDS = Object.keys(HATS) as HatId[];

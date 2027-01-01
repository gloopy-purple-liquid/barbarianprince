export type HexId = string; // "0101": column, row
export type Dir = 'N' | 'NE' | 'SE' | 'S' | 'SW' | 'NW';
export const DIRS: Dir[] = ['N', 'NE', 'SE', 'S', 'SW', 'NW']; // die 1 to 6
export type Terrain = 'farmland' | 'countryside' | 'forest' | 'hills' | 'mountains' | 'swamp' | 'desert';
export type Site = 'town' | 'castle' | 'temple' | 'ruins';

export interface Mount { id: string; kind: 'horse' | 'pegasus'; starvedDays: number }

export interface Terms {
  /** free: stays at no cost. wage: paid daily. share: wants an equal share of new gold. escapee: leaves at any settlement. */
  type: 'prince' | 'free' | 'wage' | 'share' | 'escapee' | 'slave';
  wage?: number;
  groupId?: string;
  paidThroughDay?: number;
  leavesAtSettlement?: boolean;
  /** Leaves when a day ends in a town, castle or temple (e116). */
  leavesForNight?: boolean;
  /** Leaves if anyone in the party is abandoned or killed (r331). */
  fickle?: boolean;
}

export interface Character {
  id: string;
  name: string;
  kind: string; // 'prince', 'priest', 'wolf'...
  skill: number;
  endurance: number;
  wounds: number; // includes poison wounds
  poison: number;
  wealth: number; // wealth code, for treasure
  gold: number; // gold this character owns
  mount: Mount | null;
  starvedDays: number;
  terms: Terms;
  guide: boolean;
  /** Guides only when leaving this hex or one next to it (r212). */
  guideNear?: HexId;
  caughtCold?: boolean;
  calling?: 'magician' | 'priest'; // for someone whose kind is something else, such as an elf
  items?: string[]; // possessions of their own
  love?: boolean; // r228
  /** How far from guideNear they still know the way. One hex unless given. */
  guideWithin?: number;
  /** Goes without a mount: walks on air (e101), or carries someone too (e100). */
  flies?: boolean;
  steed?: boolean;
  /** Too big for any mount (e118). */
  noMount?: boolean;
  /** Food units a day, when not one. */
  eats?: number;
  /** Helpless with sunstroke until the evening (e121). */
  sunstruck?: boolean;
  /** Joined south of the Tragoth, and so knows the black portals (e046). */
  south?: boolean;
  /** Runs from constables (e048). */
  fugitive?: boolean;
  /** Halves what you pay (e048). */
  haggles?: boolean;
  /** Can sing once to keep everyone from deserting (e049). */
  song?: boolean;
  /** Raised from a hydra's tooth for one fight (e141). */
  tooth?: boolean;
  /** A slave girl who can be given away as a Gift of Charm (e163). */
  charm?: boolean;
  /** Wearing an Endurance Sash (e183), already counted in endurance. */
  sash?: boolean;
  /** The true heir to Huldra Castle (e144). */
  heir?: boolean;
  /** The mayor's assistant (e156), and the town he comes from. */
  assistantOf?: HexId;
}

/** A town, castle, temple or ruin that is not on the printed map. */
export interface Hidden {
  site: Site;
  /** The section that describes it. */
  id: string;
  /** Guarded places let you in anew each time (e066, e165, e166). */
  open: boolean;
}
export type Clue = 'e026' | 'e147';
/** Why no audience can be sought here for now (r211). */
export interface Barrier { until?: number; needs?: 'clothes' | 'offering' | 'offeringHere' | 'letter' | 'kills' | 'clergy' | 'used' | 'assistant'; at?: HexId }

export interface HexMemory {
  visited?: boolean;
  escaped?: boolean;
  barred?: boolean;
  halfPrice?: boolean;
  newsBonus?: boolean;
  noAudience?: boolean;
  noHire?: boolean;
  offeringBonus?: number;
  /** No longer a working temple (r212). */
  abandoned?: boolean;
  /** Something you were told about, found on arrival (e006, e008). */
  secret?: 'mines' | 'halflings';
  hidden?: Hidden;
  clues?: Clue[];
  /** `teeth`: how many hydra's teeth are in the box, if it is here (e141). */
  caches?: { gold: number; items: string[]; teeth?: number }[];
  /** The farmer's youngest son may come along when you leave (e011). */
  farmSon?: boolean;
  /** The Goblin King's keep: coming back means capture (e054). */
  keep?: boolean;
  /** Halflings (e070) or guardians (e066) who remember bloodshed. */
  shunned?: boolean;
  /** These ruins are full of loose walls (e134). */
  unstable?: boolean;
  arch?: boolean; // e045
  portal?: boolean; // e046
  lair?: boolean; // e115
  audience?: Barrier;
  /** Coming audience rolls here: a letter (e157), or a purified pilgrim (e159). */
  letter?: boolean;
  purified?: boolean;
  /** Lady Aeravir's standing invitation (e160). */
  welcome?: boolean;
}

/** Active through the end of untilDay. */
export interface Effect { type: string; untilDay: number; data?: unknown }

export interface Mod { label: string; value: number }
/** What a roll is read off in the booklet. Without it, the roll has no table. */
export interface Reads {
  /** The page with the table, if not the roll's own section. */
  page?: string;
  /** Which table on the page, when there are several. The first is 0. */
  table?: number;
  /** The first cell of the row, when the die picks the column. */
  row?: string;
  /** The head of the column, when the die picks the row: an option of an event. */
  column?: string;
  /** The column with the number to reach, in that row. */
  against?: 'Lost' | 'Event';
}
/** Who strikes at whom (r220), by id, and what comes of it. */
export interface Strike { by: string; name: string; at: string; wounds: number }
export interface LogEntry {
  /** Someone joined, left or died. */
  people?: boolean;
  day: number;
  section: string;
  text: string;
  roll?: { dice: number[]; mods: Mod[]; total: number; reads?: Reads; strike?: Strike };
}

/** What has happened since dawn. */
export interface Today {
  startHex: HexId;
  action: string | null;
  fought: boolean;
  escaped: boolean;
  hiding: boolean;
  /** Events put off until the evening meal is over (e075). */
  afterMeal: string[];
  mealOver: boolean;
  /** The people, and the mounts, have had their meal or gone without. */
  peopleServed: boolean;
  mountsServed: boolean;
  /** The constabulary came because of the hunt: +2 in e050 (r215c). */
  pursued: boolean;
  /** Free food and lodging tonight (r212). */
  guest: boolean;
  /** Gold spent tonight at full price, so that half prices halve the whole bill (r209). */
  bill: number;
  byRoad: boolean;
  /** Another move is possible after this one. */
  moreMoves: boolean;
  /** Everybody has been fed (e070, e115). */
  fed: boolean;
  /** Tonight costs what it does in a town (e013). */
  asTown: boolean;
  /** Nothing can be hunted today (e093, e121). */
  noHunt: boolean;
  /** Eagles hunt with you, whatever the terrain (e114). */
  eagles: boolean;
  /** For the night you are in the eagles' lair, not on the ground (e115, e117). */
  atLair: boolean;
  /** Nobody deserts today (e049). */
  loyal: boolean;
  /** Nothing can be buried in this weather (e086). */
  noCache: boolean;
  /** On the eagles' crag in this hex: come down first, or travel on (e114). */
  crag: HexId | null;
  /** What happened when you came down from it took the rest of the day. */
  spent: boolean;
  /** Surrounded by water (e092). */
  stranded: boolean;
  /** The Falcon or the eagles act as a guide (e107, e114). */
  scouted: boolean;
  /** You cannot get lost (e107). */
  sure: boolean;
  /** The hex you tried to enter when you got lost: its event happens as if you were there (r205). */
  lost: HexId | null;
  /** The hexside of the river being crossed. */
  crossing: [HexId, HexId] | null;
  /** Storm clouds ahead (e105). */
  storm: boolean;
  /** An escort kills whatever you fight (e151). */
  escorted: boolean;
  /** Just before the evening meal (e084, e133). */
  beforeMeal: string[];
  /** The meal is about to begin. */
  supper: boolean;
  /** In the air now, and at some time today. */
  flying: boolean;
  flew: boolean;
  /** Hexes that can be flown today (e103, e104). */
  range: number;
  /** In someone's hall by magic: nobody can come back with you (e042). */
  elsewhere: boolean;
}

/** Days when you are not your own master. */
export interface Captive { how: 'e024' | 'e035' | 'e061' | 'e062' | 'e063'; days: number; left?: number }
/** A hex that can only be left the way you came, or over a high pass (e086, e087, e089). */
export interface Dead { hex: HexId; from: HexId; id: string }

export interface GameState {
  day: number;
  hex: HexId;
  /** Hexes across a river that can be entered without crossing it again (r205d). */
  acrossRiver: HexId[] | null;
  witsBase: number;
  party: Character[]; // party[0] is the prince
  spareMounts: Mount[];
  food: number;
  possessions: string[]; // section ids, e.g. "e180", or a key of ITEMS
  hexMemory: Record<HexId, HexMemory>;
  effects: Effect[];
  today: Today;
  /** The fight going on now: everyone who took part, the fallen too, and the blows that count once their side has struck. For showing it. */
  fight?: { ours: Character[]; foes: Character[]; hits?: { at: Character; n: number }[] } | null;
  trail: string[]; // sections that led to the current prompt
  log: LogEntry[];
  cameFrom: HexId | null;
  blocked: Dead | null;
  captive: Captive | null;
  /** Your true love, parted from you and looking for you (r228). */
  lostLove: Character | null;
  /** Enemies the Prince has killed himself (e161). */
  kills: number;
  /** Hydra's teeth in the box (e141). */
  teeth: number;
  /** Times you have entered a Gateway to Darkness (e046). */
  portals: number;
  /** Secrets you have learned: e143 to e146. */
  secrets: string[];
  /** Back from the dead, and it shows (e192). */
  ghoulish: boolean;
  /** Wanted in every town, castle and temple south of the river (e154). */
  wanted: boolean;
  /** On a raft: the hexside it lies at (r213). */
  raft: [HexId, HexId] | null;
  result: null | { won: boolean; reason: string };
  nextId: number;
}

export type FightStart = 'weSurprise' | 'weFirst' | 'theyFirst' | 'theySurprise';

export interface ManualEdit {
  gold?: number;
  food?: number;
  wounds?: Record<string, number>;
  add?: { name: string; kind: string; skill: number; endurance: number; wage?: number; mounted?: boolean }[];
  remove?: string[];
  possessionsAdd?: string[];
  possessionsRemove?: string[];
  addMounts?: number;
  hex?: HexId;
  day?: number;
  fight?: { name: string; count: number; skill: number; endurance: number; wealth: number; start: FightStart };
  win?: boolean;
  note?: string;
}

export interface Option { id: string; label: string; disabled?: string; /** What the die can bring, for an option that is rolled for. */ odds?: Odds[] }
/** One result of an option, and on how many of the numbers that count it comes up. */
export interface Odds { ref: string; label: string; amount?: number; faces: number; of: number }

export type Prompt = { sectionId: string } & (
  | { kind: 'choose'; text: string; options: Option[] }
  | { kind: 'roll'; dice: 1 | 2 | 3; purpose: string; bookkeeping: boolean; mods: Mod[]; reads?: Reads; strike?: Strike }
  | { kind: 'hex'; text: string; /** Not only the hexes around you (e045, e110). */ anywhere?: boolean; hexes: { id: HexId; lost: number | null; event: number; note?: string }[]; canStop: boolean }
  | { kind: 'amount'; text: string; min: number; max: number; suggested?: number }
  | { kind: 'match'; ours: Character[]; theirs: Character[]; suggested: Record<string, string>; canEscape: boolean }
  | { kind: 'manual' }
  | { kind: 'over' });

export type Answer = string | number | Record<string, string> | ManualEdit | null; // null acknowledges a roll
export type Flow<T = void> = Generator<Prompt, T, Answer>;

/** What an event did to the day. */
export type Outcome = 'done' | 'dayOver' | 'retry' | 'joined';

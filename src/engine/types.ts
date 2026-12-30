export type HexId = string; // "0101": column, row
export type Dir = 'N' | 'NE' | 'SE' | 'S' | 'SW' | 'NW';
export const DIRS: Dir[] = ['N', 'NE', 'SE', 'S', 'SW', 'NW']; // die 1 to 6
export type Terrain = 'farmland' | 'countryside' | 'forest' | 'hills' | 'mountains' | 'swamp' | 'desert';
export type Site = 'town' | 'castle' | 'temple' | 'ruins';

export interface Mount { id: string; kind: 'horse' | 'pegasus'; starvedDays: number }

export interface Terms {
  /** free: stays at no cost. wage: paid daily. share: wants an equal share of new gold. escapee: leaves at any settlement. */
  type: 'prince' | 'free' | 'wage' | 'share' | 'escapee';
  wage?: number;
  groupId?: string;
  paidThroughDay?: number;
  leavesAtSettlement?: boolean;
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
}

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
}

/** Active through the end of untilDay. */
export interface Effect { type: string; untilDay: number; data?: unknown }

export interface Mod { label: string; value: number }
export interface LogEntry {
  day: number;
  section: string;
  text: string;
  roll?: { dice: number[]; mods: Mod[]; total: number };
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
  /** The constabulary came because of the hunt: +2 in e050 (r215c). */
  pursued: boolean;
  /** Free food and lodging tonight (r212). */
  guest: boolean;
  /** Gold spent tonight at full price, so that half prices halve the whole bill (r209). */
  bill: number;
  byRoad: boolean;
  /** Another move is possible after this one. */
  moreMoves: boolean;
}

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
  trail: string[]; // sections that led to the current prompt
  log: LogEntry[];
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
  endDay?: boolean;
  fight?: { name: string; count: number; skill: number; endurance: number; wealth: number; start: FightStart };
  win?: boolean;
  note?: string;
}

export interface Option { id: string; label: string; disabled?: string }

export type Prompt = { sectionId: string } & (
  | { kind: 'choose'; text: string; options: Option[] }
  | { kind: 'roll'; dice: 1 | 2 | 3; purpose: string; bookkeeping: boolean; mods: Mod[]; /** The line of the Travel Table a lost roll is read from. */ line?: string }
  | { kind: 'hex'; text: string; hexes: { id: HexId; lost: number | null; event: number; note?: string }[]; canStop: boolean }
  | { kind: 'amount'; text: string; min: number; max: number; suggested?: number }
  | { kind: 'match'; ours: Character[]; theirs: Character[]; suggested: Record<string, string>; canEscape: boolean }
  | { kind: 'manual' }
  | { kind: 'over' });

export type Answer = string | number | Record<string, string> | ManualEdit | null; // null acknowledges a roll
export type Flow<T = void> = Generator<Prompt, T, Answer>;

/** What an event did to the day. */
export type Outcome = 'done' | 'dayOver' | 'retry' | 'joined';

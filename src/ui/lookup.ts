import { tableHere } from '../engine/events/lords.ts';
import type { GameState } from '../engine/types.ts';
import { pageTables } from './pages.ts';

/** Where a roll lands: a table on the page, its row, and the column if the table has one for each result. */
export interface Spot {
  table: number; row?: number; col?: number;
  /** The cell holds a number to reach, and whether the roll reached it. */
  need?: number; made?: boolean;
}

/** Does the first cell of a row ("6,7,8", "11+", "2(or less)", "-1,3") cover this total? */
export function covers(cell: string, total: number): boolean {
  if (!/^\s*-?\d/.test(cell)) return false;
  if (/^\s*-?\d+\s*(\+|\(or more\))/.test(cell)) return total >= parseInt(cell);
  if (/or less/.test(cell)) return total <= parseInt(cell);
  const range = cell.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/);
  if (range) return total >= +range[1] && total <= +range[2];
  return cell.split(',').some(n => parseInt(n) === total);
}

/** The one roll on each of these pages that is read off its first table. Other rolls there answer other questions. */
const MAIN: Record<string, string | RegExp> = {
  r209: 'What do you hear?', r210: 'Who is looking for work?', r211: 'Are you received?', r212: 'How do the gods answer?',
  r340: 'How do they take it?', r341: 'Where does the talk lead?', r342: 'What are they after?',
  e006: 'Is he alone? 1 to 3: yes', e007: 'What else is there to know about him?', e008: 'What comes of the talk?', e128: 'What does the merchant have?',
  e009: /Whose farm/, e016: /How rich/, e022: /What kind of monks/, e026: /What comes of the search/, e028: /What is in/, e029: /Danger or/, e032: /altar/, e033: /How rich/,
  e034: /How rich/, e036: /beyond the gate/, e037: /What is in/, e038: /What is in/, e040: /How rich/, e041: /What do you see/, e044: /How do the gods/,
  e048: /Who is the fugitive/, e052: /Where do they lead/, e053: /Where is the campsite/, e055: /Where do they lead/, e060: /How grave/, e061: /escape with you/,
  e067: /What is in/, e068: /Whose home/, e072: /Where do they lead/, e073: /^The witch is friendly/, e080: /What boon/, e086: /weather/, e088: /hit by falling/,
  e090: /quicksand/, e093: /greater evil/, e095: /^How is/, e096: /^How is/, e105: /What does the storm/, e124: /on the raft/, e129: /What comes of/, e130: /^Who is it/,
  e135: /inscription/, e136: /What is in/, e137: /What lives/, e138: /What horror/, e139: /What is the/, e140: /What is in/, e147: /^What do you find/,
  e154: /think of you/, e155: /say/, e156: /say/, e160: /say/, e161: /say/, e162: /Which secret/, e190: /^The gas reaches/, e191: /ring ward/, e195: /Which special/,
  r208: /^What do you find/, r214: /Do you find your cache/, r215: /object to the hunt/, r227: /What does the trap do/, r230: /What happens/,
  r330: /How does the battle/, r331: /How do they/, r332: /How do they/, r333: /How do they/, r337: /What do they do/, r339: /How do they/,
};
/** Rolls read off a later table of their page. */
const LATER: Record<string, [RegExp, number]> = { e006: [/^You reach the ancient mines/, 2], e043: [/spell/, 1], e058: [/^Where do they end/, 1] };
const AUDIENCE = ['town', 'temple', '1212', '0323', '1923'];
const LINE: Record<string, string> = { river: 'cross river', road: 'on road' };
const plain = (s: string) => s.replace(/\*/g, '').trim().toLowerCase();

/** As much of the game as it takes to know which town, castle or temple you are in. */
export type Here = Readonly<Pick<GameState, 'hex' | 'hexMemory'>>;

/** The page that has the table for this roll. Getting lost is explained in r205 but read off the Travel Table. */
export const tablePage = (p: { sectionId: string; line?: string }) => (p.line ? 'r207' : p.sectionId);

/**
 * Finds a roll in the tables of its page, from the words the roll was made with.
 * Without a total it gives what is settled before the dice are thrown: the row, the column, or only the table.
 */
export function spot(section: string, text: string, s: Here, total?: number, lostLine?: string): Spot | null {
  const all = pageTables(lostLine ? 'r207' : section);
  if (!all.length) return null;
  const rowOf = (name: string | undefined) => all[0].rows.findIndex(r => plain(r[0]) === (name && (LINE[name] ?? name)));
  const inRow = (name: string | undefined): Spot | null => {
    const row = rowOf(name);
    if (row < 0) return null;
    return total === undefined ? { table: 0, row } : { table: 0, row, col: all[0].head.indexOf(String(total)) };
  };
  const threshold = (name: string, head: string): Spot => {
    const row = rowOf(name), col = all[0].head.indexOf(head), need = parseInt(all[0].rows[row][col]);
    return { table: 0, row, col, need, ...(total === undefined ? {} : { made: total >= need }) };
  };
  if (lostLine) return threshold(lostLine, 'Lost');
  if (section === 'r226') return inRow(text.match(/(?:wealth|line) (\w+)$/)?.[1].toLowerCase());
  if (section === 'r207') {
    const event = text.match(/^(?:Travel event in (\w+)|(Road|River) event):/);
    if (event) return threshold(event[1] ?? event[2].toLowerCase(), 'Event');
  }
  if (section === 'r207' || section === 'r231') return inRow(text.match(/^Which event\? \((.+)\)$/)?.[1]);

  const byTotal = (table: number, col?: number): Spot | null => {
    const known = { table, ...(col === undefined ? {} : { col }) };
    if (total === undefined) return known;
    const row = all[table].rows.findIndex(r => covers(r[0], total));
    return row < 0 ? null : { ...known, row };
  };
  if (section === 'r220') return text.includes(' strikes at ') ? byTotal(1) : null;
  const options = all.findIndex(t => plain(t.head[0] ?? '') === 'die roll'), col = options < 0 ? -1 : all[options].head.findIndex((h, i) => i > 0 && plain(h) === plain(text));
  if (col > 0) return byTotal(options, col);
  const main = MAIN[section], later = LATER[section];
  const table = later?.[0].test(text) ? later[1] : !(main instanceof RegExp ? main.test(text) : main === text) ? -1 : section === 'r211' ? AUDIENCE.indexOf(tableHere(s as GameState)) : 0;
  if (table < 0) return null;
  // Modifiers can carry the total past either end of the table.
  return byTotal(table) ?? { table, row: total! < parseInt(all[table].rows[0][0]) ? 0 : all[table].rows.length - 1 };
}

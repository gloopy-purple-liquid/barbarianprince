import { hexInfo } from '../engine/board.ts';
import { sections } from '../engine/sections.ts';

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
const MAIN: Record<string, string> = {
  r209: 'What do you hear?', r210: 'Who is looking for work?', r211: 'Are you received?', r212: 'How do the gods answer?',
  r340: 'How do they take it?', r341: 'Where does the talk lead?', r342: 'What are they after?',
  e006: 'Is he alone? 1 to 3: yes', e007: 'What else is there to know about him?', e008: 'What comes of the talk?', e128: 'What does the merchant have?',
};
const AUDIENCE = ['town', 'temple', '1212', '0323', '1923'];
const LINE: Record<string, string> = { river: 'cross river', road: 'on road' };
const plain = (s: string) => s.replace(/\*/g, '').trim().toLowerCase();

/** The page that has the table for this roll. Getting lost is explained in r205 but read off the Travel Table. */
export const tablePage = (p: { sectionId: string; line?: string }) => (p.line ? 'r207' : p.sectionId);

/**
 * Finds a roll in the tables of its page, from the words the roll was made with.
 * Without a total it gives what is settled before the dice are thrown: the row, the column, or only the table.
 */
export function spot(section: string, text: string, hex: string, total?: number, lostLine?: string): Spot | null {
  const all = sections[lostLine ? 'r207' : section]?.body.flatMap(b => ('table' in b ? [b.table] : [])) ?? [];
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
  if (MAIN[section] !== text) return null;
  const table = section === 'r211' ? AUDIENCE.indexOf(hexInfo(hex).site === 'castle' ? hex : hexInfo(hex).site!) : 0;
  if (table < 0) return null;
  // Modifiers can carry the total past either end of the table.
  return byTotal(table) ?? { table, row: total! < parseInt(all[table].rows[0][0]) ? 0 : all[table].rows.length - 1 };
}

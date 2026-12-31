import type { Reads } from '../engine/types.ts';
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

const LINE: Record<string, string> = { river: 'cross river', road: 'on road' };
const plain = (s: string) => s.replace(/\*/g, '').trim().toLowerCase();

/** The page that has the table for this roll. Getting lost is explained in r205 but read off the Travel Table. */
export const tablePage = (section: string, reads?: Reads) => reads?.page ?? section;

/**
 * Finds a roll in the tables of its page, from what the roll says it is read off.
 * Without a total it gives what is settled before the dice are thrown: the row, the column, or only the table.
 */
export function spot(section: string, reads: Reads | undefined, total?: number): Spot | null {
  const all = pageTables(tablePage(section, reads));
  if (!reads || !all.length) return null;
  if (reads.row !== undefined) {
    const { head, rows } = all[0], name = plain(LINE[reads.row] ?? reads.row), row = rows.findIndex(r => plain(r[0]) === name);
    if (row < 0) return null;
    if (!reads.against) return total === undefined ? { table: 0, row } : { table: 0, row, col: head.indexOf(String(total)) };
    const col = head.indexOf(reads.against), need = parseInt(rows[row][col]);
    return { table: 0, row, col, need, ...(total === undefined ? {} : { made: total >= need }) };
  }
  const { column } = reads, table = column === undefined ? reads.table ?? 0 : all.findIndex(t => plain(t.head[0] ?? '') === 'die roll');
  if (!all[table]) return null;
  const col = column === undefined ? -1 : all[table].head.findIndex((h, i) => i > 0 && plain(h) === plain(column));
  if (column !== undefined && col < 0) return null;
  const known = { table, ...(col < 0 ? {} : { col }) }, { rows } = all[table];
  if (total === undefined) return known;
  const row = rows.findIndex(r => covers(r[0], total));
  if (row >= 0) return { ...known, row };
  // A strike off the table misses. Elsewhere a total that modifiers carry past either end counts as the nearest row.
  return section === 'r220' ? null : { ...known, row: total < parseInt(rows[0][0]) ? 0 : rows.length - 1 };
}

import { expect, test } from 'vitest';
import { audienceAction } from '../../src/engine/events/lords.ts';
import { FIRST } from '../../src/engine/flow.ts';
import type { Reads } from '../../src/engine/types.ts';
import { spot } from '../../src/ui/lookup.ts';
import { autoplay } from '../../tools/autoplay.ts';
import { inTheMiddle, places } from '../../tools/stress.ts';
import { mkCtx } from '../engine/script.ts';
import { pageBlocks, pageTables, setOut } from '../../src/ui/pages.ts';

/** The text of the cell a roll lands on, and the first cell of its row. */
function hit(section: string, reads: Reads | undefined, total: number) {
  const at = spot(section, reads, total);
  if (!at) return null;
  const table = pageTables(section)[at.table], row = table.rows[at.row!];
  return [row[0], at.col === undefined ? row[1] : row[at.col]];
}

test('the wealth code is the row and the die the column', () => {
  expect(hit('r226', { row: '2' }, 4)).toEqual(['2', '2']);
  expect(hit('r226', { row: '5' }, 6)).toEqual(['5', '8+A']);
  expect(hit('r226', { row: 'A' }, 1)![0]).toBe('A');
});
test('before the roll, whatever is settled is known: the row, the column, or just the table', () => {
  expect(spot('e003', { column: 'Evade' })).toEqual({ table: 0, col: 2 });
  expect(spot('r226', { row: '2' })).toEqual({ table: 0, row: 2 });
  expect(spot('r341', FIRST)).toEqual({ table: 0 });
});
test('travel tables', () => {
  expect(hit('r207', { row: 'countryside' }, 1)).toEqual(['Countryside', 'r232']);
  expect(hit('r207', { row: 'river' }, 1)![0]).toBe('Cross River');
  expect(hit('r207', { row: 'road' }, 1)![0]).toBe('On Road');
  expect(hit('r231', { row: 'r232' }, 3)).toEqual(['r232', 'e005']);
});
test('getting lost and travel events are read against a number in the Travel Table', () => {
  expect(spot('r205', { page: 'r207', row: 'countryside', against: 'Lost' })).toEqual({ table: 0, row: 1, col: 1, need: 9 });
  expect(spot('r205', { page: 'r207', row: 'countryside', against: 'Lost' }, 9)!.made).toBe(true);
  expect(spot('r205', { page: 'r207', row: 'river', against: 'Lost' }, 7)).toEqual({ table: 0, row: 7, col: 1, need: 8, made: false });
  expect(spot('r207', { row: 'hills', against: 'Event' }, 10)).toEqual({ table: 0, row: 3, col: 2, need: 10, made: true });
  expect(spot('r207', { row: 'road', against: 'Event' })).toEqual({ table: 0, row: 8, col: 2, need: 9 });
  expect(spot('r205', undefined, 5)).toBeNull();
});
test('an option picks the column, the die the row', () => {
  expect(hit('e003', { column: 'Fight' }, 2)).toEqual(['2', 'attack r304']);
  expect(hit('e002', { column: 'Negotiate' }, 1)).toEqual(['1', 'pass r327']);
  expect(hit('e002', { column: 'Evade' }, 1)).toEqual(['1', 'attacked r307']);
});
test('an audience uses the table for the place you are in', () => {
  for (const [hex, table] of [['0109', 0], ['1212', 2], ['0323', 3], ['1923', 4]] as const) {
    const p = audienceAction(mkCtx([], { hex })).next(null).value;
    expect(p && p.kind === 'roll' && spot(p.sectionId, p.reads)).toEqual({ table });
  }
});
test('whatever a roll says it is read off is there in the booklet', () => {
  const lost = new Set<string>(), read = new Set<string>();
  places.forEach((id, i) => { for (const seed of [i * 2 + 1, i * 2 + 2]) for (const { section, text, roll } of autoplay(seed, 20_000, inTheMiddle(seed, id)).state.log) if (roll?.reads) {
    read.add(section);
    if (!spot(section, roll.reads) || (section !== 'r220' && !spot(section, roll.reads, roll.total))) lost.add(`${section}: ${text}`);
  } });
  expect([...lost]).toEqual([]);
  expect(read.size).toBeGreaterThan(50);
});
test('strikes use the wound table, and a miss marks nothing', () => {
  expect(hit('r220', { table: 1 }, -1)![1]).toBe('One wound');
  expect(hit('r220', { table: 1 }, 9)).toBeNull();
});
test('other rolls on a page with a table mark nothing', () => {
  expect(hit('e002', undefined, 2)).toBeNull();
  expect(hit('r220', undefined, 6)).toBeNull();
  expect(hit('r209', undefined, 3)).toBeNull();
});

test('results written into the text are set out line by line, wording untouched', () => {
  expect(setOut('Roll one die: 1-nothing of use; 2-advice see e025; 4,5-a gift; 6-a mount.').length).toBe(1); // 3 is missing, so it is left alone
  const [intro, list] = pageBlocks('e080');
  expect(intro).toMatchObject({ p: expect.stringMatching(/roll one die:$/) });
  expect(list).toEqual({ table: { head: [], rows: [['1', 'nothing of use'], ['2', 'advice see e025'], ['3', 'lead you to ancient cache see e038'], ['4,5', 'provide magic gift, see e195'], ['6', 'give you a winged pegasus mount see e188']] } });
  expect(setOut('Roll one die for direction (1-N, 2-NE, 3-SE, 4-S, 5-SW, 6-NW).')).toHaveLength(1);
});
test('rolls on those lists mark their line', () => {
  expect(hit('e080', FIRST, 5)).toEqual(['4,5', 'provide magic gift, see e195']);
  expect(hit('e006', { table: 2 }, 5)).toEqual(['5', 'e056']);
  expect(hit('e052', FIRST, 4)).toEqual(['2,3,4,5,6', 'e053']);
  expect(hit('r330', FIRST, 14)).toEqual(['12 (or more)', 'r300']);
});

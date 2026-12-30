import { expect, test } from 'vitest';
import { spot as look } from '../../src/ui/lookup.ts';
import { pageBlocks, pageTables, setOut } from '../../src/ui/pages.ts';

const spot = (section: string, text: string, hex: string, total?: number, line?: string) => look(section, text, { hex, hexMemory: {} }, total, line);

/** The text of the cell a roll lands on, and the first cell of its row. */
function hit(section: string, text: string, total: number, hex = '0101') {
  const at = spot(section, text, hex, total);
  if (!at) return null;
  const table = pageTables(section)[at.table], row = table.rows[at.row!];
  return [row[0], at.col === undefined ? row[1] : row[at.col]];
}

test('the wealth code is the row and the die the column', () => {
  expect(hit('r226', 'Your purse: wealth 2', 4)).toEqual(['2', '2']);
  expect(hit('r226', 'Goblin: wealth 5', 6)).toEqual(['5', '8+A']);
  expect(hit('r226', 'The magician’s gift: line A', 1)![0]).toBe('A');
});
test('before the roll, whatever is settled is known: the row, the column, or just the table', () => {
  expect(spot('e003', 'Evade', '0101')).toEqual({ table: 0, col: 2 });
  expect(spot('r226', 'Your purse: wealth 2', '0101')).toEqual({ table: 0, row: 2 });
  expect(spot('r341', 'Where does the talk lead?', '0101')).toEqual({ table: 0 });
});
test('travel tables', () => {
  expect(hit('r207', 'Which event? (countryside)', 1)).toEqual(['Countryside', 'r232']);
  expect(hit('r207', 'Which event? (river)', 1)![0]).toBe('Cross River');
  expect(hit('r207', 'Which event? (road)', 1)![0]).toBe('On Road');
  expect(hit('r231', 'Which event? (r232)', 3)).toEqual(['r232', 'e005']);
});
test('getting lost and travel events are read against a number in the Travel Table', () => {
  expect(spot('r205', 'Lost? 9 or more: yes', '0101', undefined, 'countryside')).toEqual({ table: 0, row: 1, col: 1, need: 9 });
  expect(spot('r205', 'Lost? 9 or more: yes', '0101', 9, 'countryside')!.made).toBe(true);
  expect(spot('r205', 'Lost crossing the river? 8 or more: yes', '0101', 7, 'river')).toEqual({ table: 0, row: 7, col: 1, need: 8, made: false });
  expect(spot('r207', 'Travel event in hills: 10 or more', '0101', 10)).toEqual({ table: 0, row: 3, col: 2, need: 10, made: true });
  expect(spot('r207', 'Road event: 9 or more', '0101')).toEqual({ table: 0, row: 8, col: 2, need: 9 });
  expect(spot('r205', 'Does Guide desert? 4 or more: yes', '0101', 5)).toBeNull();
});
test('an option picks the column, the die the row', () => {
  expect(hit('e003', 'Fight', 2)).toEqual(['2', 'attack r304']);
  expect(hit('e002', 'Negotiate', 1)).toEqual(['1', 'pass r327']);
  expect(hit('e002', 'Evade', 1)).toEqual(['1', 'attacked r307']);
});
test('an audience uses the table for the place you are in', () => {
  expect(spot('r211', 'Are you received?', '1212', 9)!.table).toBe(2);
  expect(spot('r211', 'Are you received?', '1923', 9)!.table).toBe(4);
});
test('strikes use the wound table, and a miss marks nothing', () => {
  expect(hit('r220', 'Goblin strikes at Cal Arath', -1)![1]).toBe('One wound');
  expect(hit('r220', 'Goblin strikes at Cal Arath', 9)).toBeNull();
});
test('other rolls on a page with a table mark nothing', () => {
  expect(hit('e002', 'How many guardsmen?', 2)).toBeNull();
  expect(hit('r220', 'Do they run? 6: yes', 6)).toBeNull();
  expect(hit('r209', 'What do you learn?', 3)).toBeNull();
});

test('results written into the text are set out line by line, wording untouched', () => {
  expect(setOut('Roll one die: 1-nothing of use; 2-advice see e025; 4,5-a gift; 6-a mount.').length).toBe(1); // 3 is missing, so it is left alone
  const [intro, list] = pageBlocks('e080');
  expect(intro).toMatchObject({ p: expect.stringMatching(/roll one die:$/) });
  expect(list).toEqual({ table: { head: [], rows: [['1', 'nothing of use'], ['2', 'advice see e025'], ['3', 'lead you to ancient cache see e038'], ['4,5', 'provide magic gift, see e195'], ['6', 'give you a winged pegasus mount see e188']] } });
  expect(setOut('Roll one die for direction (1-N, 2-NE, 3-SE, 4-S, 5-SW, 6-NW).')).toHaveLength(1);
});
test('rolls on those lists mark their line', () => {
  expect(hit('e080', 'What boon do the pixies grant?', 5)).toEqual(['4,5', 'provide magic gift, see e195']);
  expect(hit('e006', 'You reach the ancient mines. What do you find?', 5)).toEqual(['5', 'e056']);
  expect(hit('e052', 'Where do they lead you?', 4)).toEqual(['2,3,4,5,6', 'e053']);
  expect(hit('r330', 'How does the battle start?', 14)).toEqual(['12 (or more)', 'r300']);
});

import { expect, test } from 'vitest';
import { sections } from '../../src/engine/sections.ts';
import { spot } from '../../src/ui/lookup.ts';

/** The text of the cell a roll lands on, and the first cell of its row. */
function hit(section: string, text: string, total: number, hex = '0101') {
  const at = spot(section, text, hex, total);
  if (!at) return null;
  const table = sections[section].body.flatMap(b => ('table' in b ? [b.table] : []))[at.table], row = table.rows[at.row!];
  return [row[0], at.col === undefined ? row[1] : row[at.col]];
}

test('the wealth code is the row and the die the column', () => {
  expect(hit('r226', 'Your purse: wealth 2', 4)).toEqual(['2', '2']);
  expect(hit('r226', 'Goblin: wealth 5', 6)).toEqual(['5', '8+A']);
  expect(hit('r226', 'Special possession, line A', 1)![0]).toBe('A');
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

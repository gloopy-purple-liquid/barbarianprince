import { expect, test } from 'vitest';
import rulings from '../../data/rulings.json';
import { MISPRINTS, notesFor } from '../../src/ui/notes.ts';

const ids = (section: string) => notesFor(section).map(r => r.id);

test('a misprint is noted only where it leaves the player in doubt', () => {
  expect(ids('e001')).toEqual(['win-500']);
  expect(ids('r211')).not.toContain('r211-e250');
  expect(ids('e005')).toEqual([]);
  expect(ids('e008')).not.toContain('e341');
  for (const [section, id] of [['e049', 'e341'], ['r230', 'r230-e226'], ['e076', 'e076-r343'], ['e112', 'e112-r219']]) expect(ids(section)).not.toContain(id);
});

test('every misprint listed is a real ruling', () => {
  expect(MISPRINTS.filter(id => !rulings.some(r => r.id === id))).toEqual([]);
});

import { expect, test } from 'vitest';
import rulings from '../../data/rulings.json';
import { MISPRINTS, notesFor } from '../../src/ui/notes.ts';

const ids = (section: string) => notesFor(section).map(r => r.id);

test('a misprint is noted only where the player follows the reference by hand', () => {
  expect(ids('e001')).toEqual(['win-500']);
  expect(ids('r211')).toEqual([]);
  expect(ids('e005')).toEqual([]);
  expect(ids('e008')).not.toContain('e341');
  expect(ids('e049')).toContain('e341');
  expect(ids('r230')).toEqual(['r230-e226']);
  expect(ids('e076')).toEqual(['e076-r343']);
  expect(ids('e112')).toContain('e112-r219');
});

test('every misprint listed is a real ruling', () => {
  expect(MISPRINTS.filter(id => !rulings.some(r => r.id === id))).toEqual([]);
});

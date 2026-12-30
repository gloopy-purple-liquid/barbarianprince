import { expect, test } from 'vitest';
import { sections } from '../../src/engine/sections.ts';
import { choices } from '../../src/ui/opening.ts';

test('the caravan sentence is cut at its six destinations, without losing a letter', () => {
  const text = (sections.e001.body[1] as { p: string }).p;
  expect(choices(text, 0).map(c => c.text).join('')).toBe(text);
  expect([1, 2, 3, 4, 5, 6].map(n => choices(text, n).filter(c => c.chosen).map(c => c.text))).toEqual(
    [['1-Ogon (0101)'], ['2-hex 0701'], ["3-Ruins of Jakor's Keep (0801)"], ['4-hex 1301'], ['5-Weshor (1501)'], ['6-hex 1801']]);
});

import { expect, test } from 'vitest';
import { sections } from '../../src/engine/sections.ts';
import { pageBlocks } from '../../src/ui/pages.ts';

test('e001 lists the six places the caravan can take you', () => {
  const list = pageBlocks('e001', 2).at(-1)!;
  expect(list).toEqual({ table: { head: [], rows: [['1', 'Ogon (0101)'], ['2', 'hex 0701'], ['3', "Ruins of Jakor's Keep (0801)"], ['4', 'hex 1301'], ['5', 'Weshor (1501)'], ['6', 'hex 1801']] } });
});
test('r203 tells the actions for any hex from those for certain hexes', () => {
  const lists = pageBlocks('r203').flatMap(b => ('items' in b ? [b] : []));
  expect(lists.map(l => [l.heading, l.items.length])).toEqual([['Actions allowed in any hex', 3], ['Actions allowed only in certain types of hexes', 5]]);
  expect(lists[1].items[0]).toBe('Seek News & Information (r209) in town, castle, or temple');
});
test('no other page is taken for a list of that kind', () => {
  expect(Object.keys(sections).filter(id => pageBlocks(id).some(b => 'items' in b))).toEqual(['r203']);
});

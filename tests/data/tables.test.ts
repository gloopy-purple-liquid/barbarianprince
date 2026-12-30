import { expect, test } from 'vitest';
import { tables } from '../../src/engine/tables.ts';
import { checkData, loadData } from '../../tools/check-data.ts';

test('photo of the 1981 sheet wins over the retyped file', () => {
  expect(tables.refs.r237).toEqual(['e052', 'e055', 'e057', 'e051', 'e034', 'e072']);
  expect(tables.refs.r242.slice(0, 2)).toEqual(['e072', 'e072']);
  expect(tables.refs.r245[1]).toBe('e112');
  expect(tables.refs.r250[5]).toBe('e112');
  expect(Object.keys(tables.refs)).toHaveLength(50);
});

test('spot values', () => {
  expect(tables.travel.swamp).toEqual({ lost: 5, event: 10, refs: ['r232', 'r254', 'r255', 'r256', 'r257', 'r258'], hunt: true, fodder: false });
  expect(tables.travel.road.lost).toBeNull();
  expect(tables.travel.desert.hunt).toBe(false);
  expect(tables.treasure['5']).toEqual(['2', '3+A', '4', '6+A', '7', '8+A']);
  expect(tables.treasure.C[5]).toBe('e194');
  expect(tables.combat).toEqual({ '-1': 1, 3: 1, 5: 1, 8: 1, 11: 1, 10: 2, 12: 2, 13: 2, 17: 2, 14: 3, 16: 5, 18: 5, 19: 5, 20: 6 });
});

test('option tables', () => {
  expect(tables.options.e002.evade[7]).toEqual({ ref: 'r312', label: 'escape mtd' });
  expect(tables.options.e002.negotiate[4]).toEqual({ ref: 'r323', amount: 15, label: 'bribe to pass (15)' });
  expect(tables.options.e002.negotiate[7]).toBeUndefined();
  expect(tables.options.e050.evade[5].ref).toBe('r318');
  expect(tables.options.e005.evade[4].ref).toBe('r319'); // ruling e005-r119
  expect(tables.options.e006.talk[2]).toEqual({ ref: 'r332', amount: 10, label: 'bribe to hire (10)' }); // ruling e006-r332
  expect(tables.options.e006.evade[1].ref).toBe('r322');
  expect(Object.keys(tables.options.e018)).toEqual(['talk', 'fight']);
});

test('the data check passes, and notices a mislabelled reference', () => {
  const data = loadData();
  expect(checkData(data)).toEqual([]);
  data.tables.options.e003.evade[3] = { ref: 'r219', label: 'hide' };
  expect(checkData(data)).toHaveLength(1);
});

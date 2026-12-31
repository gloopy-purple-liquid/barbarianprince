import { expect, test } from 'vitest';
import { allHexes, board, dirBetween, distance, hexInfo, hexPolygon, isNorth, nearestSettlement, neighbor, neighbors, riverBetween, roadBetween } from '../../src/engine/board.ts';
import { DIRS } from '../../src/engine/types.ts';

test('neighbours follow the staggered columns', () => {
  expect(neighbor('0102', 'NE')).toBe('0201');
  expect(neighbor('0201', 'SE')).toBe('0302');
  expect(neighbor('0101', 'N')).toBeNull();
  expect(neighbor('0123', 'SE')).toBe('0223');
  expect(dirBetween('0102', '0201')).toBe('NE');
  expect(dirBetween('0101', '0103')).toBeNull();
});

test('neighbours are mutual', () => {
  for (const h of allHexes) for (const n of neighbors(h)) expect(neighbors(n)).toContain(h);
});

test('distance counts hexes', () => {
  expect(distance('0101', '0101')).toBe(0);
  expect(distance('0101', '0103')).toBe(2);
  expect(distance('0101', '0301')).toBe(2);
  expect(distance('0101', '2023')).toBe(32);
});

test('the rules text agrees with the map', () => {
  expect(roadBetween('1318', '1319') && riverBetween('1318', '1319')).toBe(true); // the bridge in r205d
  for (const h of ['1016', '1117', '1118']) expect(riverBetween('1017', h)).toBe(true); // example in r205d
  expect(hexInfo('0323')).toMatchObject({ site: 'castle', name: 'Drogat Castle' });
  expect(hexInfo('1212').site).toBe('castle');
  expect(hexInfo('1923').site).toBe('castle');
  expect(hexInfo('2018').site).toBe('temple');
});

test('north of the Tragoth is exactly 21 hexes', () => {
  expect(allHexes.filter(isNorth)).toEqual(['0101', '0201', '0301', '0302', '0401', '0501', '0502', '0601', '0701', '0801',
    '0901', '1001', '1101', '1201', '1301', '1501', '1601', '1701', '1801', '1901', '2001']);
});

test('the North Pass road goes on through the corners it is drawn through', () => {
  for (const [a, b] of [['1803', '1804'], ['1804', '1905'], ['1905', '1805']]) expect(roadBetween(a, b), `${a}-${b}`).toBe(true);
  expect(roadBetween('1804', '1805')).toBe(false);
});

test('the Lost Road touches 1910, and a bridge leads from Aeravir Castle over the river', () => {
  for (const [a, b] of [['1911', '1910'], ['1910', '2010'], ['1911', '2010'], ['1923', '1823']]) expect(roadBetween(a, b), `${a}-${b}`).toBe(true);
  expect(riverBetween('1923', '1823')).toBe(true);
});

test('board data is complete', () => {
  expect(allHexes).toHaveLength(460);
  for (const [a, b] of [...board.rivers, ...board.roads]) expect(dirBetween(a, b), `${a}-${b}`).not.toBeNull();
  for (const h of allHexes) expect(neighbors(h).some(n => !riverBetween(h, n)), h).toBe(true);
});

test('nearest settlement', () => {
  expect(nearestSettlement('0101')).toEqual({ id: '0101', distance: 0 });
  expect(nearestSettlement('0301')).toEqual({ id: '0101', distance: 2 });
  expect(nearestSettlement('0901').id).not.toBe('0901'); // ruins are not a settlement
});

test('hex outlines sit on the printed grid', () => {
  const p = hexPolygon('0202');
  expect(p).toHaveLength(6);
  const cx = p.reduce((s, q) => s + q[0], 0) / 6, cy = p.reduce((s, q) => s + q[1], 0) / 6;
  expect(cx).toBeCloseTo(425, 0);
  expect(cy).toBeCloseTo(277.5, 0);
  expect(DIRS).toHaveLength(6);
});

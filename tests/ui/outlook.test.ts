import { expect, test } from 'vitest';
import { newState } from '../../src/engine/state.ts';
import { oddsOf } from '../../src/engine/refs.ts';
import { tables } from '../../src/engine/tables.ts';
import { outlook } from '../../src/ui/outlook.ts';

const s = newState(), said = (id: string, option: string, plus = 0) => outlook(s, oddsOf(tables.options[id][option], [{ label: '', value: plus }])).map(x => `${x.chance} ${x.text}`);

test('the royal guard: what negotiating, evading and fighting can bring', () => {
  expect(said('e002', 'negotiate')).toEqual(['3 in 6 you try to talk your way past, or else fight', '2 in 6 you pay 15 or 25 gold to pass, or else fight', '1 in 6 a fight, and a roll decides who strikes first']);
  expect(said('e002', 'evade')).toContain('1 in 6 a fight, because you have no mounts to flee on');
  expect(said('e002', 'fight')[0]).toBe('1 in 6 you surprise them');
});
test('what is added to the die counts, and the last row catches everything above it', () => {
  expect(said('e002', 'evade', 1)).toContain('2 in 6 a fight, because you have no mounts to flee on');
  expect(said('e002', 'fight', 9)).toEqual(['Always a fight, and a roll decides who strikes first']);
});
test('every result of every options table has words, and the chances add up', () => {
  for (const table of Object.values(tables.options)) for (const col of Object.values(table)) {
    const odds = oddsOf(col);
    expect(odds.reduce((n, o) => n + o.faces, 0)).toBe(odds[0].of);
    for (const x of outlook(s, odds)) expect(x.text).not.toMatch(/undefined|^r3/);
  }
});

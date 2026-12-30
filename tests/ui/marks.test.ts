import { expect, test } from 'vitest';
import type { HexMemory } from '../../src/engine/types.ts';
import { marks } from '../../src/ui/marks.ts';

test('caches, clues and found places are marked with what is there', () => {
  const s: { hexMemory: Record<string, HexMemory> } = { hexMemory: {} };
  s.hexMemory['0305'] = { visited: true };
  s.hexMemory['0306'] = { caches: [{ gold: 40, items: ['e180'] }] };
  s.hexMemory['0307'] = { clues: ['e147'], barred: true };
  expect(marks(s)).toEqual([
    { hex: '0306', sign: 'cache', notes: [expect.stringMatching(/^your cache: 40 gold, \w+/)], gold: 40 },
    { hex: '0307', sign: 'clue', notes: ['a treasure to search for (e147)', 'you may not come back here'], gold: 0 },
  ]);
});

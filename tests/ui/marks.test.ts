import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { HexMemory } from '../../src/engine/types.ts';
import { marks, PIECES } from '../../src/ui/marks.ts';

test('caches, clues and found places are marked with what is there', () => {
  const s: { hexMemory: Record<string, HexMemory> } = { hexMemory: {} };
  s.hexMemory['0305'] = { visited: true };
  s.hexMemory['0306'] = { caches: [{ gold: 40, items: ['e180'] }] };
  s.hexMemory['0307'] = { clues: ['e147'], barred: true };
  expect(marks(s)).toEqual([
    { hex: '0306', pieces: ['chest'], notes: [expect.stringMatching(/^your cache: 40 gold, \w+/)], gold: 40 },
    { hex: '0307', pieces: ['treasure', 'barred'], notes: ['a treasure to search for (e147)', 'you may not come back here'], gold: 0 },
  ]);
});

test('each place you find has its own model on the map', () => {
  const at = (m: HexMemory) => marks({ hexMemory: { '0305': m } })[0].pieces, hidden = (site: 'town' | 'castle' | 'temple' | 'ruins', id: string) => at({ hidden: { site, id, open: true } });
  expect([hidden('town', 'e165'), hidden('castle', 'e166'), hidden('town', 'e070'), hidden('town', 'e065'), hidden('castle', 'e059'), hidden('castle', 'e068'), hidden('temple', 'e066'), hidden('ruins', 'e064')].flat())
    .toEqual(['elf-town', 'elf-castle', 'halfling-town', 'town', 'mines', 'wizard-tower', 'temple', 'ruins']);
  expect(at({ keep: true, arch: true, portal: true, lair: true, secret: 'halflings' })).toEqual(['goblin-keep', 'arch', 'gateway', 'eagle-lair', 'halfling-town']);
  for (const piece of Object.keys(PIECES)) expect(existsSync(`public/minis/${piece}.webp`), piece).toBe(true);
});

test('the elven castle has one name on the map and in the map key', () => {
  const [m] = marks({ hexMemory: { '0802': { hidden: { site: 'castle', id: 'e166', open: false } } } });
  expect(m.notes).toEqual([`${PIECES['elf-castle']}, guarded`]);
});

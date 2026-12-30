import { expect, test } from 'vitest';
import { playGame } from '../../src/engine/day.ts';
import { handlers } from '../../src/engine/events/index.ts';
import { Game } from '../../src/engine/game.ts';
import { autoplay } from '../../tools/autoplay.ts';

test('200 random games all finish, keep every total sane, and replay exactly', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const { save, result, sectionsSeen, state } = autoplay(seed);
    expect(result, `seed ${seed}`).not.toBeNull();
    sectionsSeen.forEach(s => seen.add(s));
    if (seed % 5 === 0) expect(Game.load(JSON.parse(JSON.stringify(save)), playGame).state, `seed ${seed}`).toEqual(state);
  }
  expect(Object.keys(handlers).filter(id => id.startsWith('e') && !seen.has(id))).toEqual([]);
}, 60_000);

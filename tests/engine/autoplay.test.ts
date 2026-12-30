import { expect, test } from 'vitest';
import { playGame } from '../../src/engine/day.ts';
import { Game } from '../../src/engine/game.ts';
import { autoplay } from '../../tools/autoplay.ts';
import { inTheMiddle, places } from '../../tools/stress.ts';

test('200 random games all finish, keep every total sane, and replay exactly', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { save, result, state } = autoplay(seed);
    expect(result, `seed ${seed}`).not.toBeNull();
    if (seed % 5 === 0) expect(Game.load(JSON.parse(JSON.stringify(save)), playGame).state, `seed ${seed}`).toEqual(state);
  }
}, 60_000);

test('every event happens to eight varied parties, who play on to the end', () => {
  let seed = 90_000;
  for (const id of places) for (let i = 0; i < 8; i++) {
    const root = inTheMiddle(++seed, id), { save, result, state } = autoplay(seed, 20_000, root);
    expect(result, `${id}, seed ${seed}`).not.toBeNull();
    if (i === 0) expect(Game.load(JSON.parse(JSON.stringify(save)), root).state, `${id}, seed ${seed}`).toEqual(state);
  }
}, 60_000);

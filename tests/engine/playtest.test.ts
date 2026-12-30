// Found while playing whole games by hand against the booklet on 2026-12-29.
import { expect, test } from 'vitest';
import { setUp } from '../../src/engine/day.ts';
import { settleLoads } from '../../src/engine/party.ts';
import type { Prompt } from '../../src/engine/types.ts';
import { mkCtx, run } from './script.ts';

test('dropping food suggests just enough to set out', () => {
  const c = mkCtx([], { food: 16 });
  c.s.party[0].gold = 0;
  run(c, settleLoads(c), ['food', p => { const a = p as Extract<Prompt, { kind: 'amount' }>; expect(a.suggested).toBe(6); return 6; }]);
  expect(c.s.food).toBe(10);
});

test('the start is named once', () => {
  const at = (die: number) => { const c = mkCtx([4, 1, die]); run(c, setUp(c, {})); return c.s.log.at(-1)!.text; };
  expect(at(2)).toBe('You begin in hex 0701.');
  expect(at(1)).toBe('You begin in hex 0101, Ogon.');
});

import { expect, test } from 'vitest';
import { choose, finish, roll, say, type Ctx } from '../../src/engine/flow.ts';
import { EngineError, Game, SaveVersionError } from '../../src/engine/game.ts';
import type { Flow } from '../../src/engine/types.ts';

function* demo(ctx: Ctx): Flow {
  for (;;) {
    const r = yield* roll(ctx, 2, 'Test roll', { section: 'r205', mods: [{ label: 'guide', value: -1 }] });
    ctx.s.food += r.total;
    const c = yield* choose(ctx, 'r203', 'What now?', [{ id: 'on', label: 'On' }, { id: 'boom', label: 'Boom' }, { id: 'win', label: 'Win' }, { id: 'no', label: 'No', disabled: 'not today' }]);
    if (c === 'boom') throw new Error('bug');
    if (c === 'win') finish(ctx, true, 'You won');
    say(ctx, 'r203', 'went on');
  }
}
const play = (g: Game, ...a: (string | null)[]) => a.forEach(x => g.answer(g.promptNo, x));

test('same seed and answers give identical state', () => {
  const [a, b] = [Game.start(7, {}, demo), Game.start(7, {}, demo)];
  for (const g of [a, b]) play(g, null, 'on', null, 'on', null);
  expect(a.state).toEqual(b.state);
  expect(a.state.food).toBeGreaterThan(0);
  expect(Game.start(8, {}, demo).prompt).toEqual(Game.start(7, {}, demo).prompt);
});

test('a roll logs its dice, modifiers and total', () => {
  const g = Game.start(7, {}, demo);
  play(g, null);
  const e = g.state.log.at(-1)!;
  expect(e.roll!.dice).toHaveLength(2);
  expect(e.roll!.total).toBe(e.roll!.dice[0] + e.roll!.dice[1] - 1);
  expect(e.roll!.mods).toEqual([{ label: 'guide', value: -1 }]);
});

test('load(save()) in the middle restores the same prompt and state', () => {
  const g = Game.start(3, {}, demo);
  play(g, null, 'on', null);
  const back = Game.load(JSON.parse(JSON.stringify(g.save())), demo);
  expect(back.prompt).toEqual(g.prompt);
  expect(back.state).toEqual(g.state);
  play(g, 'on', null); play(back, 'on', null);
  expect(back.state).toEqual(g.state);
});

test('an answer for an old prompt is ignored', () => {
  const g = Game.start(3, {}, demo);
  const n = g.promptNo;
  g.answer(n, null);
  const before = structuredClone(g.state);
  g.answer(n, null);
  expect(g.state).toEqual(before);
  expect(g.save().answers).toHaveLength(1);
});

test('an invalid answer throws and changes nothing', () => {
  const g = Game.start(3, {}, demo);
  play(g, null);
  const before = structuredClone(g.state);
  for (const bad of ['nonsense', 'no', 3, null]) expect(() => g.answer(g.promptNo, bad)).toThrow(/not a valid answer/);
  expect(g.state).toEqual(before);
  play(g, 'on');
});

test('a save from another version is refused', () => {
  const save = { ...Game.start(3, {}, demo).save(), version: 'old' };
  expect(() => Game.load(save, demo)).toThrow(SaveVersionError);
});

test('a bug in a rule surfaces with the last good save', () => {
  const g = Game.start(3, {}, demo);
  play(g, null);
  let err: unknown;
  try { play(g, 'boom'); } catch (e) { err = e; }
  expect(err).toBeInstanceOf(EngineError);
  expect((err as EngineError).save.answers).toEqual([null]);
  expect((err as EngineError).attempted).toBe('boom');
});

test('finishing stops the game', () => {
  const g = Game.start(3, {}, demo);
  play(g, null, 'win');
  expect(g.prompt.kind).toBe('over');
  expect(g.state.result).toEqual({ won: true, reason: 'You won' });
  expect(() => play(g, 'on')).toThrow();
});

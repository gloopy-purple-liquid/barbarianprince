// Found by the review of the whole branch on 2026-12-29.
import { describe, expect, test } from 'vitest';
import { hexInfo, allHexes, neighbors, riverBetween, roadBetween } from '../../src/engine/board.ts';
import { day } from '../../src/engine/day.ts';
import { evening } from '../../src/engine/evening.ts';
import { choose, type Ctx } from '../../src/engine/flow.ts';
import { Game } from '../../src/engine/game.ts';
import { settleLoads, wound } from '../../src/engine/party.ts';
import { runRef } from '../../src/engine/refs.ts';
import { offeringAction } from '../../src/engine/town.ts';
import { travelAction } from '../../src/engine/travel.ts';
import type { Flow, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

const town = allHexes.find(h => hexInfo(h).site === 'town' && !['0101', '1501'].includes(h))!;
const dry = neighbors('0704').find(n => !riverBetween('0704', n) && !roadBetween('0704', n))!;
const ids = (p: Prompt) => (p as Extract<Prompt, { kind: 'choose' }>).options.map(o => o.id);
const horse = (id: string) => ({ id, kind: 'horse' as const, starvedDays: 0 });

describe('loads matter only when you set out', () => {
  test('after the last move nobody has to be left behind', () => {
    const c = mkCtx([1, 1, 1, 1]);
    c.s.party.push(mk({ id: 'pal' }));
    run(c, travelAction(c), [p => { c.s.party[1].wounds = 3; return (p as Extract<Prompt, { kind: 'hex' }>).hexes.find(h => h.id === dry)!.id; }]);
    expect(c.s.party).toHaveLength(2);
  });
  test('in the morning you may stay instead, and choose another action', () => {
    const c = mkCtx([1, 1, 1, 1], { food: 0 });
    c.s.party.push(mk({ id: 'pal', wounds: 3 }));
    const r = run(c, day(c), ['travel', p => { expect(ids(p)).toContain('stay'); return 'stay'; }, 'rest', 'none']);
    expect(r.prompts.filter(p => p.sectionId === 'r203')).toHaveLength(2);
    expect(c.s.party).toHaveLength(2);
  });
});

test('a wounded follower does not make the party reconsider an unconscious prince', () => {
  const c = mkCtx([]);
  c.s.party[0].wounds = 8;
  c.s.party.push(mk({ id: 'pal', endurance: 9 }));
  run(c, wound(c, 'pal', 1, 'e079'));
  expect(c.s.party).toHaveLength(2);
});

describe('true love (r228)', () => {
  const love = () => mk({ id: 'love', love: true });
  test('stays when the omens are bad', () => {
    const c = mkCtx([2, 2], { hex: '2018' });
    c.s.party.push(love());
    run(c, offeringAction(c), ['1']);
    expect(c.s.party).toHaveLength(2);
  });
  test('cannot be left behind for want of a porter', () => {
    const c = mkCtx([]);
    c.s.party.push({ ...love(), wounds: 3 });
    run(c, settleLoads(c), [p => { expect(ids(p)).not.toContain('leave:love'); return 'stay'; }]);
  });
  test('and you do not ride away without her', () => {
    const c = mkCtx([4, 4, 4, 1]);
    c.s.party[0].mount = horse('h');
    c.s.party.push(love());
    run(c, runRef(c, 'r312', { section: 'e003', foes: [mk({ skill: 1, endurance: 9 })] }), ['escape']);
    expect(c.s.party).toHaveLength(2);
  });
  test('with two rivals, each stays only on a 3 or more', () => {
    const c = mkCtx([2, 2, 2, 3, 2, 2], { hex: '2018' }); // omens 4; love: goes on a 2, but stays on a 3; rival: goes on a 2, and a 2
    c.s.party.push(love(), { ...love(), id: 'rival' });
    run(c, offeringAction(c), ['1']);
    expect(c.s.party.map(x => x.id)).toEqual(['prince', 'love']);
  });
});

test('too little gold for all in town: buy what you can and share it', () => {
  const c = mkCtx([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], { hex: town });
  c.s.party[0].gold = 3;
  c.s.party.push(mk(), mk(), mk());
  run(c, evening(c), ['share']);
  expect(c.s.party[0].gold).toBe(0);
  expect(c.s.party.map(x => x.starvedDays)).toEqual([0, 0, 0, 0]);
});

test('half prices apply to the whole evening, not to each coin', () => {
  const c = mkCtx([], { hex: town, hexMemory: { [town]: { halfPrice: true } } });
  run(c, evening(c), ['buy', 'rooms']);
  expect(c.s.party[0].gold).toBe(9);
});

test('after a bug the game takes no more answers, so the last good save survives', () => {
  function* demo(ctx: Ctx): Flow { yield* choose(ctx, 'r203', '?', [{ id: 'a', label: 'a' }]); throw new Error('bug'); }
  const g = Game.start(1, {}, demo);
  expect(() => g.answer(g.promptNo, 'a')).toThrow(/bug/);
  g.answer(g.promptNo, 'a');
  expect([g.prompt.kind, g.save().answers]).toEqual(['choose', []]);
});

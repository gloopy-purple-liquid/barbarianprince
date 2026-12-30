import { describe, expect, test } from 'vitest';
import { capacity, effectiveSkill, gainGold, isSerious, isUnconscious, join, load, removeFromParty, ridingCapacity, partySpeed, settleLoads, wits, wound } from '../../src/engine/party.ts';
import { mk, mkCtx, run } from './script.ts';

const horse = (id = 'h') => ({ id, kind: 'horse' as const, starvedDays: 0 });
const withParty = (...cs: Parameters<typeof mk>[0][]) => {
  const c = mkCtx();
  c.s.party.push(...cs.map((x, i) => mk({ id: 'f' + i, ...x })));
  return c;
};

describe('loads (r206)', () => {
  test('a man carries 10, a led mount 30, a mount with a rider 10', () => {
    const { s } = withParty();
    expect(capacity(s)).toBe(10);
    s.spareMounts.push(horse());
    expect(capacity(s)).toBe(40);
    expect(ridingCapacity(s)).toBe(10);
  });
  test('food is 1 each and gold 1 per 100 or part of it', () => {
    const { s } = withParty();
    s.food = 3; s.party[0].gold = 101;
    expect(load(s)).toBe(5);
    s.party[0].gold = 100;
    expect(load(s)).toBe(4);
    s.party[0].gold = 0;
    expect(load(s)).toBe(3);
  });
  test('each hungry day halves what someone carries, rounding down', () => {
    const { s } = withParty({ starvedDays: 2 });
    expect(capacity(s)).toBe(12);
  });
  test('someone unconscious carries nothing and weighs 20', () => {
    const { s } = withParty({ endurance: 4, wounds: 3 });
    expect(capacity(s)).toBe(10);
    expect(load(s)).toBe(21); // 1 for 10 gold
  });
  test('two hexes a day only when everyone can ride with the load', () => {
    const { s } = withParty({ mount: horse('a') });
    expect(partySpeed(s)).toBe(1);
    s.spareMounts.push(horse('b'));
    expect(partySpeed(s)).toBe(2);
    s.food = 25;
    expect(partySpeed(s)).toBe(1);
  });
});

describe('wounds (r221)', () => {
  test('serious at half endurance, unconscious one short of death', () => {
    const c = mk({ skill: 5, endurance: 5, wounds: 2 });
    expect(isSerious(c)).toBe(false);
    expect(isSerious({ ...c, wounds: 3 })).toBe(true);
    expect(isUnconscious({ ...c, wounds: 4 })).toBe(true);
    expect(effectiveSkill({ ...c, wounds: 4 })).toBe(0);
    expect(effectiveSkill({ ...c, starvedDays: 2 })).toBe(3);
  });
  test('an unconscious prince is carried on 4 or more', () => {
    const c = mkCtx([4]); c.s.party.push(mk());
    run(c, wound(c, 'prince', 8, 'r220'));
    expect(c.s.party).toHaveLength(2);
    expect(c.s.party[0].gold).toBe(10);
  });
  test('or robbed and left on 3 or less', () => {
    const c = mkCtx([3]); c.s.party.push(mk()); c.s.food = 5; c.s.possessions = ['e180'];
    run(c, wound(c, 'prince', 8, 'r220'));
    expect(c.s.party).toHaveLength(1);
    expect([c.s.party[0].gold, c.s.food, c.s.possessions]).toEqual([0, 0, []]);
  });
  test('the death of the prince ends the game', () => {
    const c = mkCtx();
    expect(() => run(c, wound(c, 'prince', 9, 'r220'))).toThrow();
    expect(c.s.result).toMatchObject({ won: false });
  });
  test('a dead follower leaves gold and mount behind', () => {
    const c = withParty({ gold: 7, mount: horse() });
    run(c, wound(c, 'f0', 4, 'r220'));
    expect(c.s.party).toHaveLength(1);
    expect(c.s.party[0].gold).toBe(17);
    expect(c.s.spareMounts).toHaveLength(1);
  });
});

describe('leaving', () => {
  test('a group leaves together, but a death does not break it up', () => {
    const c = withParty({ terms: { type: 'wage', groupId: 'g' } }, { terms: { type: 'wage', groupId: 'g' } }, {});
    run(c, removeFromParty(c, 'f0', 'dead', 'r220'));
    expect(c.s.party).toHaveLength(3);
    run(c, removeFromParty(c, 'f1', 'deserted', 'r216'));
    expect(c.s.party.map(x => x.id)).toEqual(['prince', 'f2']);
  });
  test('fickle companions leave when anyone is killed or abandoned', () => {
    const c = withParty({}, { terms: { type: 'share', fickle: true } });
    run(c, removeFromParty(c, 'f0', 'dead', 'r220'));
    expect(c.s.party).toHaveLength(1);
  });
  test('losing the porter forces a choice before travel, and nothing goes negative', () => {
    const c = withParty({});
    c.s.food = 19;
    run(c, removeFromParty(c, 'f0', 'dead', 'r220'));
    run(c, settleLoads(c), ['food', 10]);
    expect(load(c.s)).toBeLessThanOrEqual(capacity(c.s));
    expect(c.s.food).toBe(9);
    expect(c.s.party[0].gold).toBe(10);
  });
  test('someone unconscious who cannot be carried can be left behind', () => {
    const c = withParty({ endurance: 4, wounds: 3 });
    run(c, settleLoads(c), ['leave:f0']);
    expect(c.s.party).toHaveLength(1);
  });
});

describe('gold', () => {
  test('sharers get at least as much as the prince', () => {
    const c = withParty({ terms: { type: 'share' } });
    run(c, gainGold(c, 9, 'r225'), ['share']);
    expect(c.s.party.map(x => x.gold)).toEqual([14, 5]);
  });
  test('without sharers it is all his', () => {
    const c = withParty({});
    run(c, gainGold(c, 9, 'r225'));
    expect(c.s.party[0].gold).toBe(19);
  });
});

test('an elf adds one to wit & wiles, a true love another', () => {
  const { s } = withParty({ kind: 'elf' }, { love: true });
  expect(wits(s)).toBe(6);
});

test('clergy will not follow a man with the mark of Cain', () => {
  const c = mkCtx();
  c.s.effects.push({ type: 'markOfCain', untilDay: 99 });
  join(c, [mk({ kind: 'priest' }), mk({ kind: 'human' })], { type: 'free' }, 'r334');
  expect(c.s.party.map(x => x.kind)).toEqual(['prince', 'human']);
});

test('gold in the hands of followers weighs as much as yours (r206)', () => {
  const c = mkCtx();
  c.s.party[0].gold = 60;
  const before = load(c.s);
  c.s.party.push(mk({ gold: 150 }));
  expect([before, load(c.s)]).toEqual([1, 3]);
});
test('what nobody can carry is left behind, a follower’s gold too, and not in your cache', () => {
  const c = mkCtx();
  Object.assign(c.s.party[0], { gold: 0, starvedDays: 9 });
  c.s.party.push(mk({ id: 'pal', gold: 5, starvedDays: 9 }));
  run(c, settleLoads(c), ['purse:pal']);
  expect([c.s.party[1].gold, c.s.party[0].gold, c.s.hexMemory[c.s.hex]?.caches]).toEqual([0, 0, undefined]);
});

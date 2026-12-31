import { describe, expect, test } from 'vitest';
import { fight } from '../../src/engine/combat.ts';
import { rollWealth } from '../../src/engine/treasure.ts';
import type { Character, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

const auto = (p: Prompt) => (p.kind === 'match' ? p.suggested : null);
const foe = (o: Partial<Character> = {}) => mk({ skill: 5, endurance: 4, ...o });
const rollsOf = (prompts: Prompt[]) => prompts.filter(p => p.kind === 'roll').map(p => (p as { purpose: string }).purpose);

/** The first strike of a real fight, which stops when the dice run out. */
function strike(striker: Character, target: Character, dice: number[]) {
  const c = mkCtx(dice, { party: [striker] });
  expect(() => run(c, fight(c, { section: 'e003', foes: [target], start: 'weFirst' }), [auto])).toThrow('ran out');
  const at = c.s.log.findIndex(l => l.roll);
  return { total: c.s.log[at].roll!.total, wounds: +(c.s.log[at + 1].text.match(/ takes (\d+) /)?.[1] ?? 0) };
}

describe('strikes (r220c)', () => {
  test('booklet worked example', () => {
    const dwarf = mk({ skill: 6, endurance: 7 }), prince = mk({ skill: 8, endurance: 9, wounds: 1 });
    expect(strike(dwarf, prince, [5, 5])).toMatchObject({ total: 8, wounds: 1 });
    prince.wounds = 2;
    expect(strike(prince, dwarf, [3, 4])).toMatchObject({ total: 8, wounds: 1 });
  });
  test('+2 against someone at half endurance, -2 for a striker who is', () => {
    const fresh = mk({ skill: 5, endurance: 6 }), hurt = mk({ skill: 5, endurance: 6, wounds: 3 });
    expect(strike(fresh, hurt, [3, 3]).total).toBe(8);
    expect(strike(hurt, fresh, [3, 3]).total).toBe(4);
  });
  test('a total not on the table misses', () => {
    expect(strike(mk(), mk(), [4, 5]).wounds).toBe(0);
    expect(strike(mk(), mk(), [4, 6]).wounds).toBe(2);
  });
});

describe('fight', () => {
  test('surprise gives a free strike, then the first strike', () => {
    // Prince 8 v 5: +3. Free strike 1+1+3=5, one wound. Then 3+4+3=10, two wounds: the foe is unconscious (skill 0)
    // and does not strike back. Then 1+4+8+2=15, a miss, and 1+1+8+2=12, two wounds.
    const c = mkCtx([1, 1, 3, 4, 1, 4, 1, 1, 1]);
    const f = foe({ wealth: 1 });
    const r = run(c, fight(c, { section: 'e003', foes: [f], start: 'weSurprise' }), [auto, auto, auto, auto]);
    expect(r.value).toBe('won');
    expect(r.prompts.filter(p => p.kind === 'match').map(p => (p as { canEscape: boolean }).canEscape)).toEqual([false, true, true, true]);
    expect(c.s.party[0].wounds).toBe(0);
    expect(c.s.party[0].gold).toBe(10); // wealth 1, die 1: nothing
  });
  test('the dead do not strike back', () => {
    const c = mkCtx([5, 6, 1]); // 5+6+3=14: three wounds, foe has endurance 2
    expect(run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 2, wealth: 1 })], start: 'weFirst' }), [auto]).value).toBe('won');
  });
  test('when they are first they strike before you', () => {
    const c = mkCtx([5, 6, 5, 6, 1]); // foe 5-8+11=8 one wound; prince 11+3-1=13 two wounds
    run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 2, wealth: 1 })], start: 'theyFirst' }), [auto]);
    expect(c.s.party[0].wounds).toBe(1);
  });
  test('escape needs a 4 and costs you the round', () => {
    const c = mkCtx([3, 1, 1, 4]); // fail; foe strikes -3+2=-1: one wound; escape
    const r = run(c, fight(c, { section: 'e003', foes: [foe()], start: 'weFirst' }), ['escape', 'escape']);
    expect(r.value).toBe('escaped');
    expect(c.s.party[0].wounds).toBe(1);
  });
  test('the dead leave their wealth, but not their mounts (r225)', () => {
    const c = mkCtx([5, 6, 1]);
    run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 2, wealth: 2, mount: { id: 'h', kind: 'horse', starvedDays: 0 } })], start: 'weFirst' }), [auto]);
    expect([c.s.spareMounts, c.s.party[0].mount]).toEqual([[], null]);
  });
  test('killing one may frighten off the rest; only the dead can be looted', () => {
    const c = mkCtx([5, 6, 6, 6]); // kill, rout, wealth 2 on a 6 -> 4
    const r = run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 3, wealth: 2 }), foe({ wealth: 100 })], start: 'weFirst' }), [auto, 'yes']);
    expect(r.value).toBe('routed');
    expect(c.s.party[0].gold).toBe(14);
  });
  test('tough opponents never rout', () => {
    const c = mkCtx([5, 6, 4, 4, 4]);
    const r = run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 3 }), foe({ endurance: 9 })], start: 'weFirst' }), [auto, 'escape']);
    expect(r.prompts.some(p => p.kind === 'choose')).toBe(false);
  });
  test('gold taken back from a dead friend is lost if you flee', () => {
    const c = mkCtx([5, 5, 1, 1, 4]); // 5+5+4=14 kills the friend; then 1+1-3=-1 wounds the prince, who escapes
    c.s.party.push(mk({ id: 'f', skill: 1, endurance: 2, gold: 20 }));
    const r = run(c, fight(c, { section: 'e003', foes: [foe({ endurance: 9 })], start: 'theySurprise' }), [
      p => (p.kind === 'match' ? { ...Object.fromEntries(p.ours.map(o => [o.id, p.theirs[0].id])), [p.theirs[0].id]: 'f' } : null), 'escape']);
    expect(r.value).toBe('escaped');
    expect(c.s.party.map(x => x.id)).toEqual(['prince']);
    expect(c.s.party[0].gold).toBe(10);
  });
  test('the state shows who is fighting, only while the fight lasts', () => {
    const c = mkCtx([4]), foes = [foe(), foe()], seen: unknown[] = [];
    run(c, fight(c, { section: 'e003', foes, start: 'weFirst' }), [() => { seen.push(c.s.fight?.ours.map(o => o.id), c.s.fight?.foes); return 'escape'; }]);
    expect(seen).toEqual([['prince'], foes]);
    expect(c.s.fight ?? null).toBeNull();
  });
  test('a day cut short in the middle of a fight leaves no fight behind', () => {
    const c = mkCtx([4]), f = fight(c, { section: 'e003', foes: [foe()], start: 'weFirst' });
    f.next();
    expect(c.s.fight).toBeTruthy();
    expect(() => f.throw(new Error('the day ends'))).toThrow('the day ends');
    expect(c.s.fight).toBeNull();
  });
  test('everyone faces someone, whichever side is larger', () => {
    const c = mkCtx([4]);
    c.s.party.push(mk({ id: 'f' }));
    const r = run(c, fight(c, { section: 'e003', foes: [foe(), foe(), foe()], start: 'weFirst' }), ['escape']);
    const p = r.prompts[0] as Extract<Prompt, { kind: 'match' }>;
    const targets = p.theirs.map(t => p.suggested[t.id]);
    expect(new Set(targets)).toEqual(new Set(['prince', 'f']));
    expect(rollsOf(r.prompts)).toHaveLength(1);
  });
});

test('an item letter on the treasure table rolls again on its own line', () => {
  const c = mkCtx([2, 6]); // wealth 5: 3+A, A on 6: e185
  expect(run(c, rollWealth(c, 5, 'e003')).value).toBe(3);
  expect(c.s.possessions).toEqual(['e185']);
});

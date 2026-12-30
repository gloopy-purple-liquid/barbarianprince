import { describe, expect, test } from 'vitest';
import { hexInfo, allHexes } from '../../src/engine/board.ts';
import { watch } from '../../src/engine/day.ts';
import { choose, DayEnds } from '../../src/engine/flow.ts';
import { invalid } from '../../src/engine/game.ts';
import { manualSection } from '../../src/engine/manual.ts';
import { hireAction, newsAction, offeringAction, ruinsAction, cacheAction } from '../../src/engine/town.ts';
import { audienceAction } from '../../src/engine/events/lords.ts';
import type { Ctx } from '../../src/engine/flow.ts';
import type { Answer, Flow, GameState, ManualEdit, Prompt } from '../../src/engine/types.ts';
import { leadsTo, mk, mkCtx, run } from './script.ts';

const town = allHexes.find(h => hexInfo(h).site === 'town' && h !== '0101' && h !== '1501')!;
type A = Answer | ((p: Prompt) => Answer);
const go = (f: (c: Ctx) => Flow, dice: number[], answers: A[] = [], hex = town, set: (s: GameState) => void = () => {}) => {
  const c = mkCtx(dice, { hex });
  c.s.party[0].gold = 100;
  set(c.s);
  const { prompts } = run(c, f(c), answers);
  return { s: c.s, prompts, gold: c.s.party[0].gold, joined: c.s.party.slice(1), byHand: prompts.filter(p => p.kind === 'manual').map(p => p.sectionId) };
};
/** Where an action sends you on to. */
const to = (f: (c: Ctx) => Flow, dice: number[], answers: Answer[] = [], hex = town, set: (s: GameState) => void = () => {}) => {
  const c = mkCtx(dice, { hex });
  c.s.party[0].gold = 100;
  set(c.s);
  return leadsTo(c, f(c), answers);
};

describe('hiring (r210)', () => {
  test.each<[number[], A[], object[]]>([
    [[1, 1], ['yes'], [{ skill: 3, endurance: 4, terms: { type: 'free' } }]],
    [[1, 2], [1], [{ skill: 5, endurance: 5, mount: { kind: 'horse' }, terms: { wage: 3 } }]],
    [[2, 2], [2], [{ skill: 4, endurance: 4, terms: { wage: 2 } }, { skill: 4 }]],
    [[3, 3], [1], [{ skill: 2, endurance: 3, guide: true, terms: { wage: 2 } }]],
    [[3, 4, 5], [2], [{ skill: 3, endurance: 3, terms: { wage: 1 } }, { skill: 3 }]],
    [[5, 6], ['yes'], [{ skill: 1, endurance: 3, terms: { type: 'free' } }]],
    [[6, 6], [2, 1], [{ kind: 'porter', terms: { wage: 0.5 } }, { kind: 'porter' }, { guide: true, skill: 1, endurance: 2, terms: { wage: 2 } }]],
  ])('%j', (dice, answers, who) => expect(go(hireAction, dice, answers).joined).toMatchObject(who));
  test('horse dealers', () => {
    const a = go(hireAction, [1, 4], [2]), b = go(hireAction, [5, 5], [1]);
    expect([a.gold, a.s.spareMounts.length, b.gold, b.s.spareMounts.length]).toEqual([80, 2, 93, 1]);
  });
  test('8 is the slave market; 9 is news at -1', () => {
    expect(to(hireAction, [4, 4], [])).toBe('e163');
    expect(go(hireAction, [4, 5, 2, 2], ['no']).gold).toBe(150); // 4 - 1 = 3: thieves' den
  });
});

describe('news (r209)', () => {
  test('spending 5 gold, wits of 5 and feeling at home each add one', () => {
    const r = go(newsAction, [1, 1], ['yes'], town, s => { s.witsBase = 5; s.hexMemory[town] = { newsBonus: true }; });
    expect(r.s.hexMemory[town].newsBonus).toBe(true); // 2 + 3 = 5
    expect(r.gold).toBe(95);
    const roll = r.prompts.find(p => p.kind === 'roll') as Extract<Prompt, { kind: 'roll' }>;
    expect(roll.mods.map(m => m.value)).toEqual([1, 1, 1]);
  });
  test('the simple results', () => {
    expect(go(newsAction, [1, 2], ['no']).gold).toBe(150);
    expect(Object.values(go(newsAction, [2, 2], ['no']).s.hexMemory).some(m => m.offeringBonus === 1)).toBe(true);
    expect(go(newsAction, [3, 4], ['no']).s.hexMemory[town].halfPrice).toBe(true);
    expect(go(newsAction, [4, 4], ['no'], town, s => { s.party[0].gold = 11; }).gold).toBe(6);
    expect(to(newsAction, [3, 3], ['no', 'yes'])).toBe('e129');
    expect(go(newsAction, [5, 5], ['no', 'no']).byHand).toEqual([]);
    expect(go(newsAction, [6, 6, 1], ['no', 'yes']).gold).toBe(90);
    expect(to(newsAction, [6, 6, 4], ['no', 'yes'])).toBe('e144');
  });
  test('joining the thieves puts the theft after dinner', () => {
    expect(go(newsAction, [5, 6], ['no', 'yes']).s.today.afterMeal).toEqual(['r209']);
  });
});

describe('audiences, offerings and ruins', () => {
  test('town', () => {
    const jailed = mkCtx([1, 1], { hex: town });
    expect(() => run(jailed, audienceAction(jailed))).toThrow(DayEnds);
    expect(jailed.s.captive).toMatchObject({ how: 'e062' });
    expect(go(audienceAction, [3, 4]).s.trail).toEqual(['r211']);
    expect(to(audienceAction, [4, 5], [])).toBe('e156');
  });
  test('temple: clergy help, magicians hinder', () => {
    expect(to(audienceAction, [5, 5], [], '2018', s => { s.party.push(mk({ kind: 'monk' })); })).toBe('e155');
    expect(to(audienceAction, [5, 5], ['keep'], '2018', s => { s.party.push(mk({ kind: 'witch' })); s.party[0].gold = 0; })).toBe('e153'); // 10 - 2 = 8, no Dragon's Eye
  });
  test('Huldra: a 2 closes the door for good', () => expect(go(audienceAction, [1, 1], [], '1212').s.hexMemory['1212'].noAudience).toBe(true));
  test('offerings', () => {
    const temple = '2018';
    expect(go(offeringAction, [1, 2], ['1'], temple).gold).toBe(99);
    expect(go(offeringAction, [2, 3], ['10'], temple).s.today.guest).toBe(true); // 5 + 1
    expect(go(offeringAction, [2, 2, 1, 2], ['1'], temple, s => { s.party.push(mk({ id: 'a' }), mk({ id: 'b' })); }).joined.map(c => c.id)).toEqual(['a']);
    expect(go(offeringAction, [4, 4], ['1'], temple).joined).toMatchObject([{ kind: 'monk', skill: 2, endurance: 3, guideNear: temple }]);
    const love = go(offeringAction, [5, 5, 1, 1, 2, 3, 4, 5, 6].slice(0, 4), ['1'], '0704');
    expect(love.joined).toMatchObject([{ love: true, skill: 2, endurance: 4 }]);
    expect([love.gold, love.s.hexMemory['0704'].barred, love.s.today.escaped]).toEqual([184, true, true]);
  });
  test('the Staff of Command wins in the north', () => {
    const c = mkCtx([6, 6], { hex: '2018' });
    c.s.hexMemory['2018'] = { offeringBonus: 1 };
    run(c, offeringAction(c), ['10']);
    expect(c.s.possessions).toEqual(['staff']);
    expect(c.s.party).toHaveLength(3);
    c.s.hex = '0501';
    const f = watch(c, (function* () { yield* choose(c, 'r203', '?', []); })());
    expect(() => f.next(null as never)).toThrow();
    expect(c.s.result?.won).toBe(true);
  });
  test('ruins: a 12 is the spell of chaos', () => {
    const c = mkCtx([6, 6], { hex: '0901' });
    expect(() => run(c, ruinsAction(c))).toThrow(DayEnds);
    expect(c.s.captive).toMatchObject({ how: 'e035' });
  });
  test('a cache: 1 to 4 found, 5 not yet, 6 looted (r214)', () => {
    const dig = (die: number) => go(cacheAction, [1, 1, die], [], '0704', s => { s.hexMemory['0704'] = { caches: [{ gold: 40, items: ['e180'] }, { gold: 5, items: [] }] }; });
    const got = dig(4), not = dig(5), gone = dig(6);
    expect([got.gold, got.s.possessions, got.s.hexMemory['0704'].caches]).toEqual([145, ['e180'], undefined]);
    expect([not.gold, not.s.hexMemory['0704'].caches?.length]).toEqual([100, 2]);
    expect([gone.gold, gone.s.hexMemory['0704'].caches]).toEqual([100, undefined]);
  });
});

describe('by hand', () => {
  const hand = (e: ManualEdit, dice: number[] = [], more: A[] = []) => {
    const c = mkCtx(dice);
    c.s.party.push(mk({ id: 'f', name: 'Fay', wounds: 2 }));
    const r = run(c, manualSection(c, 'e009'), [e, ...more]);
    return { s: c.s, value: r.value };
  };
  test('applies exactly what was entered, and says so', () => {
    const { s, value } = hand({ gold: 5, food: 3, wounds: { f: -1, prince: 2 }, addMounts: 1, possessionsAdd: ['e180'], hex: '0705', day: 3, endDay: true, note: 'hello',
      add: [{ name: 'Bo', kind: 'human', skill: 3, endurance: 4, wage: 1 }] });
    expect(value).toBe('dayOver');
    expect([s.party[0].gold, s.food, s.party[0].wounds, s.party[1].wounds, s.spareMounts.length, s.hex, s.day]).toEqual([15, 3, 2, 1, 1, '0705', 3]);
    expect(s.party[2]).toMatchObject({ name: 'Bo', terms: { type: 'wage', wage: 1 } });
    expect(s.log.filter(l => l.text.startsWith('By hand:')).length).toBe(10);
  });
  test('a fight goes through the combat rules, then returns to the panel', () => {
    const { value } = hand({ fight: { name: 'Rat', count: 1, skill: 1, endurance: 1, wealth: 0, start: 'weFirst' } }, [3, 3, 3, 3], [p => (p as Extract<Prompt, { kind: 'match' }>).suggested, { endDay: false }]);
    expect(value).toBe('done');
  });
  test('impossible entries are refused', () => {
    const { s } = mkCtx();
    const bad: ManualEdit[] = [{ gold: -11 }, { food: -1 }, { gold: 1.5 }, { day: 0 }, { day: 71 }, { hex: '2101' }, { remove: ['prince'] }, { wounds: { prince: -1 } }, { possessionsRemove: ['e180'] },
      { fight: { name: 'x', count: 0, skill: 1, endurance: 1, wealth: 1, start: 'weFirst' } }, { fight: { name: 'x', count: 1, skill: 1, endurance: 1, wealth: 3, start: 'weFirst' } }];
    for (const e of bad) expect(invalid({ kind: 'manual', sectionId: 'e009' }, e, s), JSON.stringify(e)).not.toBeNull();
    expect(invalid({ kind: 'manual', sectionId: 'e009' }, {}, s)).toBeNull();
  });
});

import { describe, expect, test } from 'vitest';
import { allHexes, distance, hexInfo, isSettlement, nearestSettlement, neighbors, riverBetween, roadBetween } from '../../src/engine/board.ts';
import { wakeUp } from '../../src/engine/events/hazards.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { wits } from '../../src/engine/party.ts';
import { travelAction } from '../../src/engine/travel.ts';
import type { Answer, Character, GameState, Prompt } from '../../src/engine/types.ts';
import { leadsTo, mk, mkCtx, run } from './script.ts';

const horse = (id = 'h') => ({ id, kind: 'horse' as const, starvedDays: 0 });
type A = Answer | ((p: Prompt) => Answer);
const auto: A = p => (p.kind === 'match' ? p.suggested : null);
type Match = Extract<Prompt, { kind: 'match' }>;
type Choose = Extract<Prompt, { kind: 'choose' }>;

function ev(id: string, dice: number[], answers: A[] = [], set: (s: GameState) => void = () => {}) {
  const c = mkCtx(dice, { hex: '0704' });
  set(c.s);
  const r = run(c, runSection(c, id), answers);
  const foes = (r.prompts.find(p => p.kind === 'match') as Match | undefined)?.theirs ?? [];
  const mods = r.prompts.filter(p => p.kind === 'roll').map(p => (p as { mods: { value: number }[] }).mods.map(m => m.value));
  return { ...r, s: c.s, foes, mods, byHand: r.prompts.filter(p => p.kind === 'manual').map(p => p.sectionId), log: c.s.log.map(l => l.text).join('\n') };
}
/** Where an event sends you on to. */
const to = (id: string, dice: number[], answers: Answer[] = [], set: (s: GameState) => void = () => {}) => {
  const c = mkCtx(dice, { hex: '0704' });
  set(c.s);
  return leadsTo(c, runSection(c, id), answers);
};
const stats = (c: Character) => [c.skill, c.endurance, c.wealth];
const optionIds = (p: Prompt) => (p as Choose).options.filter(o => !o.disabled).map(o => o.id);
/** Fight option that strikes first, then flee: escape on 4, go north. */
const flee = [4, 1];

describe('e002 guardsmen', () => {
  test('a 3 is nothing, a 4 brings them; Ogon adds one', () => {
    expect(ev('e002', [3]).prompts).toHaveLength(1);
    const r = ev('e002', [4, 2, 4, ...flee], ['fight', 'escape']);
    expect(r.foes.map(stats)).toEqual([[5, 4, 4], [5, 4, 4]]);
    expect(ev('e002', [2], [], s => { s.hex = '0101'; }).prompts).toHaveLength(1);
    expect(ev('e002', [3, 1, 1, 4], ['negotiate'], s => { s.hex = '0101'; }).prompts.length).toBeGreaterThan(1); // r327 on a 4: they let you pass
  });
  test('evading is easier when all are mounted', () => {
    const r = ev('e002', [4, 1, 4, 1], ['evade'], s => { s.party[0].mount = horse(); }); // 4 + 1 = 5: r311
    expect(r.value).toBe('dayOver');
  });
});

describe('e003 to e005', () => {
  test('swordsman', () => {
    const r = ev('e003', [2, ...flee], ['fight', 'escape']);
    expect(r.foes.map(stats)).toEqual([[6, 6, 7]]);
    expect(r.foes[0].mount).toBeTruthy();
  });
  test('mercenaries: one or two men ride, more walk', () => {
    const two = ev('e004', [2, 4, ...flee], ['fight', 'escape']).foes, three = ev('e004', [3, 4, ...flee], ['fight', 'escape']).foes;
    expect(two.map(stats)).toEqual([[6, 6, 50], [5, 4, 4], [5, 4, 4]]);
    expect([two.filter(f => f.mount).length, three.filter(f => f.mount).length]).toEqual([3, 1]);
  });
  test('mercenaries: +1 on evade with any mount, never above 6', () => {
    const r = ev('e004', [1, 6, 1], ['evade'], s => { s.party[0].mount = horse(); }); // 7 counts as 6: r312
    expect(r.value).toBe('dayOver');
  });
  test('amazons hire all or none, and leave together', () => {
    const r = ev('e005', [2, 2, 3], ['talk', 'yes'], s => { s.party[0].gold = 50; }); // three of them; r338, wage 1
    const joined = r.s.party.slice(1);
    expect(joined.map(stats)).toEqual([[6, 5, 4], [6, 5, 4], [6, 5, 4]]);
    expect(new Set(joined.map(c => c.terms.groupId)).size).toBe(1);
    expect(joined[0].terms.groupId).toBeTruthy();
  });
});

describe('e006 dwarf', () => {
  test('alone: +1 on the roll', () => {
    const r = ev('e006', [1, 5, ...flee], ['fight', 'escape']); // 6: r304
    expect(r.foes.map(stats)).toEqual([[6, 7, 21]]);
    expect(r.mods[1]).toEqual([1]);
  });
  test('friends', () => {
    expect(ev('e006', [4, 6, ...flee], ['fight', 'escape']).foes.map(stats)).toEqual([[6, 7, 21], [5, 6, 12]]);
    expect(ev('e006', [5, 3, 6, ...flee], ['fight', 'escape']).foes).toHaveLength(4);
    expect(to('e006', [6], ['fight'])).toBe('e058');
  });
  test('an ally tells you of mines, which you find on arrival', () => {
    const r = ev('e006', [1, 6, 4, 2], ['talk']); // 7: ally; mines two hexes south
    expect(r.s.party).toHaveLength(2);
    expect(r.s.hexMemory['0706'].secret).toBe('mines');
  });
});

describe('e007 elf', () => {
  const forest = allHexes.find(h => hexInfo(h).terrain === 'forest' && !hexInfo(h).site)!;
  test('wits are one lower while he is there, and one higher once he joins', () => {
    const r = ev('e007', [1, 6, 3], ['talk']); // r336 needs 3 or less
    expect(wits(r.s)).toBe(5);
    expect(ev('e007', [1, 6, 4], ['talk']).s.party).toHaveLength(1);
  });
  test('what he brings', () => {
    expect(to('e007', [2], ['talk'])).toBe('e071');
    expect(ev('e007', [3, 6, 3], ['talk']).s.party[1]).toMatchObject({ calling: 'magician', items: ['e190'] });
    expect(ev('e007', [4, 6, 3], ['talk']).s.party.slice(1).map(stats)).toEqual([[5, 5, 15], [3, 3, 2]]);
    expect(ev('e007', [5, 6, 3], ['talk']).s.party[1]).toMatchObject({ calling: 'priest', items: ['e180'] });
    expect(ev('e007', [6, 6, 3], ['talk']).s.party.slice(1).map(stats)).toEqual([[5, 5, 15], [4, 4, 7]]);
  });
  test('in a forest: +2, and no riding away', () => {
    const r = ev('e007', [1, 4, 3], ['talk'], s => { s.hex = forest; s.party[0].mount = horse(); });
    expect(r.mods[1]).toEqual([2]);
    expect(optionIds(r.prompts[0])).toEqual(['talk', 'evade', 'fight']);
    expect(optionIds(ev('e007', [1, 1], ['ride'], s => { s.party[0].mount = horse(); }).prompts[0])).toContain('ride');
  });
});

describe('e008 halfling', () => {
  test('pass by', () => expect(ev('e008', [], ['pass']).value).toBe('done'));
  test('whatever comes of the talk, he wanders off, and takes no money for it', () => {
    const r = ev('e008', [3, 4, 4], ['talk']); // r342: hirelings
    expect([r.s.party.length, r.s.party[0].gold]).toEqual([1, 10]);
  });
  test('he slips away after a round on 2 or more', () => {
    const r = ev('e008', [1, 1, 1, 1, 2], ['attack', auto]);
    expect(r.value).toBe('done');
    expect(r.log).toContain('brush');
  });
  test('talking takes the day', () => {
    expect(ev('e008', [1], ['talk']).value).toBe('dayOver');
    expect(to('e008', [6, 2], ['talk'])).toBe('e147');
    expect(to('e008', [6, 4], ['talk'])).toBe('e162');
    expect(ev('e008', [2, 4], ['talk']).s.hexMemory['0705'].secret).toBe('halflings');
  });
});

describe('e018 priest and e022', () => {
  // Fight on a 3: r304, you strike first. 6+5+8-3 = 16: five wounds. Wealth 25 on a 2 is 22. Then the curse.
  const kill = (dice: number[]) => ev('e018', [3, 6, 5, 2, ...dice], ['fight', p => { const m = p as Match; return { prince: m.theirs[0].id, a: m.theirs[0].id, b: m.theirs[0].id, [m.theirs[0].id]: 'prince' }; }], s => {
    s.party.push(mk({ id: 'a', endurance: 9, wounds: 8 }), mk({ id: 'b', endurance: 9, wounds: 8 })); // unconscious, so they do not strike
  });
  test('killing him may bring the mark of Cain', () => {
    expect(kill([4]).s.effects).toEqual([]);
    const r = kill([5, 5, 4]); // a leaves on a 5, b stays on a 4
    expect(r.s.effects).toMatchObject([{ type: 'markOfCain' }]);
    expect(r.s.party.map(c => c.id)).toEqual(['prince', 'b']);
    expect(r.s.spareMounts).toHaveLength(0); // his donkey is not yours (r225)
  });
  test('he can be left alone; monks are by hand', () => {
    expect(ev('e018', [], ['pass']).value).toBe('done');
    expect(to('e022', [3], [])).toBe('e020');
  });
});

describe('e050 constabulary', () => {
  const far = allHexes.find(h => nearestSettlement(h).distance > 3)!;
  const near = allHexes.find(h => !isSettlement(h) && nearestSettlement(h).distance === 2 && !['0101', '1501'].includes(nearestSettlement(h).id))!;
  const border = allHexes.find(h => nearestSettlement(h).id === '0101' && distance(h, '0101') === 2)!;
  const pass = (set: (s: GameState) => void) => ev('e050', [5, 1, 6], ['evade'], s => { s.hex = near; set(s); });
  test('only near a settlement; near Ogon it is the guardsmen', () => {
    expect(ev('e050', [], [], s => { s.hex = far; }).prompts).toEqual([]);
    expect(ev('e050', [1], [], s => { s.hex = border; }).prompts[0].sectionId).toBe('e002');
  });
  test('numbers and modifiers', () => {
    const home = nearestSettlement(near).id;
    const mods = (set: (s: GameState) => void) => { const r = pass(s => { set(s); }); return r.mods[2]; };
    expect(mods(() => {})).toEqual([1]);
    expect(mods(s => { s.hexMemory[home] = { visited: true }; })).toEqual([2]);
    expect(mods(s => { s.hexMemory[home] = { visited: true, escaped: true }; s.today.pursued = true; })).toEqual([2]);
    // Fight on a 5 with 0: r304, strike first. The log says how many came.
    const met = (dice: number[]) => ev('e050', [...dice, 3], ['negotiate', 'yes'], s => { s.hex = near; s.hexMemory[home] = { visited: true, escaped: true }; }).log;
    expect(met([4, 2])).toContain('5 constables on foot');
    expect(met([5, 2])).toContain('3 mounted constables');
  });
});

describe('e051 and e052', () => {
  test('bandits outnumber you by two and surprise you', () => {
    const r = ev('e051', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 1], [auto, 'escape']);
    expect(r.foes.map(stats)).toEqual([[6, 6, 15], [5, 4, 1], [5, 4, 1]]);
    expect(r.log).toContain('They surprise you.');
  });
  test('goblins: escape, or follow and risk discovery', () => {
    expect(ev('e052', [1, 1, 4], ['escape']).value).toBe('dayOver');
    expect(to('e052', [1, 1, 4, 4, 2], ['follow'])).toBe('e053');
    expect(to('e052', [1, 1, 4, 4, 1], ['follow'])).toBe('e054');
    const r = ev('e052', [1, 1, 4, 5, ...flee.slice(0, 1), 4], ['follow', 'escape']);
    expect(r.foes.map(stats)).toEqual([[6, 5, 5], [3, 3, 1], [3, 3, 1]]);
    expect(r.log).toContain('You strike first.');
  });
});

describe('e075 wolves', () => {
  test('wait until the meal is over, and never come to a settlement', () => {
    expect(ev('e075', []).s.today.afterMeal).toEqual(['e075']);
    expect(ev('e075', [], [], s => { s.hex = '0101'; }).s.today.afterMeal).toEqual([]);
  });
  test('they kill a mount each round, and there is no escape', () => {
    // Three wolves; danger sensed on 1: they strike first. Everyone misses for a round, then the prince is left to it.
    const c = mkCtx([1, 1, 1, 1, ...Array(400).fill(4)], { hex: '0704' });
    c.s.today.mealOver = true;
    c.s.spareMounts = [horse('a'), horse('b')];
    const f = runSection(c, 'e075');
    let r = f.next(null as never), rounds = 0;
    while (!r.done && rounds < 2) {
      if (r.value.kind === 'match') { rounds++; expect(r.value.canEscape).toBe(false); expect(r.value.theirs).toHaveLength(3); r = f.next(r.value.suggested); } else r = f.next(null);
    }
    while (!r.done && r.value.kind !== 'match') r = f.next(r.value.kind === 'choose' ? 'no' : null);
    expect(c.s.spareMounts.length).toBe(0);
  });
});

describe('e078 bad going', () => {
  const riding = (s: GameState) => { s.party[0].mount = horse(); s.today.action = 'travel'; };
  test('ignored on foot, on a road, or in a settlement', () => {
    expect(ev('e078', [], [], s => { s.today.action = 'travel'; }).prompts).toEqual([]);
    expect(ev('e078', [], [], s => { riding(s); s.today.byRoad = true; }).prompts).toEqual([]);
    expect(ev('e078', [], [], s => { riding(s); s.hex = '0101'; }).prompts).toEqual([]);
  });
  test('halt, or risk the horses', () => {
    expect(ev('e078', [], ['halt'], s => { riding(s); s.today.moreMoves = true; }).value).toBe('dayOver');
    const r = ev('e078', [], ['risk'], s => { riding(s); s.today.moreMoves = true; });
    expect(r.s.effects).toMatchObject([{ type: 'badGoing', untilDay: 1 }]);
  });
  test('after the last move it waits for tomorrow, and costs the die less 3 in horses', () => {
    const r = ev('e078', [], [], riding);
    expect(r.s.effects).toMatchObject([{ type: 'badGoing', untilDay: 2 }]);
    const from = '0704', to = neighbors(from).find(n => !riverBetween(from, n) && !roadBetween(from, n))!;
    const c = mkCtx([1, 1, 1, 1, 5], { day: 2, effects: r.s.effects });
    c.s.party[0].mount = horse(); c.s.spareMounts = [horse('b'), horse('c')];
    run(c, travelAction(c), [to, 'stop']);
    expect([c.s.party[0].mount, ...c.s.spareMounts].filter(Boolean)).toHaveLength(1);
    expect(c.s.effects).toEqual([]);
  });
});

describe('e079 rain', () => {
  test('stops the day; a 5 or 6 is a cold', () => {
    const r = ev('e079', [5, 4], [], s => { s.party.push(mk()); });
    expect(r.value).toBe('dayOver');
    expect(r.s.party.map(c => [c.wounds, !!c.caughtCold])).toEqual([[1, true], [0, false]]);
    expect(r.s.effects).toMatchObject([{ type: 'rain', untilDay: 2 }]);
  });
  test('when it comes again, those who already have a cold roll like everyone else', () => {
    const r = ev('e079', [5, 5], [], s => { s.party[0].caughtCold = true; s.party.push(mk()); });
    expect(r.s.party.map(c => c.wounds)).toEqual([1, 1]);
  });
  const nextDay = (die: number) => {
    const c = mkCtx([die], { day: 2, effects: [{ type: 'rain', untilDay: 2 }] });
    run(c, wakeUp(c));
    return c;
  };
  test('it goes on tomorrow on 4 or more, and is over the day after', () => {
    expect(nextDay(3).s.effects).toEqual([]);
    const c = nextDay(4);
    expect(c.s.effects).toMatchObject([{ type: 'raining', untilDay: 2 }]);
    c.s.day = 3; c.s.party[0].caughtCold = true;
    run(c, wakeUp(c));
    expect([c.s.effects, c.s.party[0].caughtCold]).toEqual([[], false]);
  });
  test('riding in the rain risks the mounts, walking does not; those without a cold risk one', () => {
    const from = '0704', to = neighbors(from).find(n => !riverBetween(from, n) && !roadBetween(from, n))!;
    const go = (a: string, dice: number[], more: A[] = []) => {
      const c = nextDay(4);
      c.s.party[0].mount = horse();
      c.left.push(...dice);
      run(c, travelAction(c), [a, to, ...more]);
      return c.s;
    };
    const rode = go('ride', [5, 6, 1, 1, 1, 1]); // the horse dies, the prince catches cold
    expect([rode.party[0].mount, rode.party[0].wounds]).toEqual([null, 1]);
    const walked = go('walk', [2, 1, 1, 1, 1]);
    expect([!!walked.party[0].mount, walked.party[0].wounds, walked.hex]).toEqual([true, 0, to]);
  });
});

describe('e128 merchant', () => {
  const m = (dice: number[], a: A[], gold = 100) => ev('e128', dice, a, s => { s.party[0].gold = gold; });
  test('pass by', () => expect(ev('e128', [], ['pass']).value).toBe('done'));
  test.each<[number, number[], A[], (s: GameState) => unknown, unknown]>([
    [2, [1, 1], ['yes'], s => [s.party[0].gold, s.spareMounts[0].kind], [50, 'pegasus']],
    [4, [2, 2], [2], s => [s.party[0].gold, s.possessions], [80, ['e181', 'e181']]],
    [6, [3, 3], [5], s => [s.party[0].gold, s.food], [97, 5]],
    [7, [3, 4, 5], [], s => s.party[0].gold, 90],
    [7, [3, 4, 4], [], s => s.party[0].gold, 100],
    [8, [4, 4], [3], s => [s.party[0].gold, s.possessions.length], [85, 3]],
    [9, [4, 5], [2], s => [s.party[0].gold, s.spareMounts.length], [88, 2]],
  ])('result %i', (_n, dice, a, f, want) => expect(f(m(dice, ['stop', ...a]).s)).toEqual(want));
  test('outwitted with less than 10 gold you lose it all', () => expect(m([3, 4, 6], ['stop'], 4).s.party[0].gold).toBe(0));
  test('leads to other sections', () => {
    const rich = (s: GameState) => { s.party[0].gold = 100; };
    const go = (dice: number[], ...a: Answer[]) => to('e128', dice, ['stop', ...a], rich);
    expect(go([1, 2], 'yes')).toBe('e028');
    expect(m([1, 2], ['stop', 'no']).s.trail).not.toContain('e028');
    expect(go([2, 3], 'yes')).toBe('e009');
    expect(go([5, 5])).toBe('e163');
    expect(go([5, 6])).toBe('e147');
    expect(go([6, 6])).toBe('e162');
  });
});

test('an elf magician who surprises you throws his bomb (e190)', () => {
  // Magician on a 3; fight 5: r308, a 6 fails: they surprise you. Gas: friend killed on 1, prince flees on 5, north.
  const r = ev('e007', [3, 5, 6, 1, 5, 1], ['fight'], s => { s.party.push(mk({ name: 'Pal' })); });
  expect([r.value, r.s.party.length, r.s.hex]).toEqual(['dayOver', 1, '0703']);
});

describe('an event met while lost happens in the hex you tried to enter (r205)', () => {
  const at = (terrain: string) => allHexes.find(h => hexInfo(h).terrain === terrain && !isSettlement(h))!;
  const mods = (id: string, hex: string, lost: string, dice: number[], answers: A[]) => ev(id, dice, answers, s => { s.hex = hex; s.today.lost = lost; });
  test('the elf counts the forest you wandered into, not the hills you left', () => {
    expect(mods('e007', at('hills'), at('forest'), [1, 4, 3], ['talk']).mods.flat()).toContain(2);
    expect(mods('e007', at('forest'), at('hills'), [1, 6, 3], ['talk']).mods.flat()).not.toContain(2);
  });
  test('no herd of horses on the edge of a swamp', () => {
    expect(mods('e077', at('hills'), at('swamp'), [], []).s.spareMounts).toHaveLength(0);
  });
});

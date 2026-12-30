import { describe, expect, test } from 'vitest';
import { allHexes, hexInfo, neighbors, riverBetween } from '../../src/engine/board.ts';
import { day, legalActions, playGame, setUp, watch } from '../../src/engine/day.ts';
import { evening } from '../../src/engine/evening.ts';
import { choose } from '../../src/engine/flow.ts';
import { Game } from '../../src/engine/game.ts';
import type { Answer, GameState, Prompt } from '../../src/engine/types.ts';
import { leadsTo, mk, mkCtx, run } from './script.ts';

const horse = (id = 'h') => ({ id, kind: 'horse' as const, starvedDays: 0 });
const hexWith = (terrain: string, extra: (h: string) => boolean = () => true) => allHexes.find(h => hexInfo(h).terrain === terrain && !hexInfo(h).site && !hexInfo(h).oasis && extra(h))!;
const mountains = hexWith('mountains'), farmland = hexWith('farmland'), desert = hexWith('desert');
const opts = (p: Prompt) => (p as Extract<Prompt, { kind: 'choose' }>).options;
const eve = (dice: number[], state: Partial<GameState>, answers: (Answer | ((p: Prompt) => Answer))[] = [], more: (s: GameState) => void = () => {}) => {
  const c = mkCtx(dice, state);
  more(c.s);
  const r = run(c, evening(c), answers);
  return { ...r, s: c.s };
};

describe('hunting (r215b)', () => {
  test('skill + half endurance - 2d6', () => {
    const { s } = eve([3, 4], {}, ['prince', 'eat']); // 8 + 4 - 7 = 5, one eaten
    expect(s.food).toBe(4);
  });
  test('a 12 wounds the hunter', () => expect(eve([6, 6, 2], {}, ['prince']).s.party[0].wounds).toBe(2));
  test('a guide adds one; on a rest day the others help', () => {
    const { s } = eve([5, 5], {}, ['g', 'eat'], s => { s.today.action = 'rest'; s.food = 3; s.party.push(mk({ id: 'g', skill: 2, endurance: 4, guide: true }), mk({ id: 'g2', guide: true })); });
    expect(s.food).toBe(0); // 2 + 2 + 1, prince +1, second guide +2 = 8 - 10: nothing. 3 eaten
  });
  test('not in mountains, desert, settlements or hiding', () => {
    for (const hex of [mountains, desert, '0101']) expect(eve([], { hex }, [], s => { s.party[0].gold = 0; }).prompts.some(p => p.sectionId === 'r215' && p.kind === 'choose')).toBe(false);
    const { prompts } = eve([], {}, [], s => { s.today.hiding = true; });
    expect(prompts).toEqual([]);
  });
  test('farmland: a 5 brings the peasants, a 6 the constabulary', () => {
    expect(eve([4, 4, 4], { hex: farmland }, ['prince', 'eat']).prompts.some(p => p.kind === 'manual')).toBe(false);
    const c = mkCtx([4, 4, 5], { hex: farmland });
    expect(leadsTo(c, evening(c), ['prince'])).toBe('e017');
  });
});

describe('food (r215, r216)', () => {
  const hide = (s: GameState) => { s.today.hiding = true; };
  test('one each, two for a mount without fodder, double in the desert', () => {
    const at = (hex: string, food: number, a: Answer[]) => eve([], { hex, food }, a, s => { hide(s); s.party[0].mount = horse(); }).s;
    expect(at(mountains, 9, ['eat', 1]).food).toBe(6);
    expect(at('0704', 9, ['eat']).food).toBe(8);
    expect(at(desert, 9, ['eat', 1]).food).toBe(3);
  });
  test('without food you weaken, and followers may desert', () => {
    const { s, prompts } = eve([3, 5, 3, 4], { hex: mountains }, [], s => { s.party.push(mk({ id: 'a' }), mk({ id: 'b' })); });
    expect(s.party.map(c => c.id)).toEqual(['prince', 'b']); // 8-4 deserts, 7-4 stays
    expect(s.party.map(c => c.starvedDays)).toEqual([1, 1]);
    expect(prompts.every(p => p.kind === 'roll' && p.bookkeeping)).toBe(true);
  });
  test('too little food: shared by all or by none', () => {
    const { s } = eve([1, 1, 1, 1], { hex: mountains, food: 2 }, ['share'], s => { s.party.push(mk(), mk()); });
    expect([s.food, ...s.party.map(c => c.starvedDays)]).toEqual([0, 0, 0, 0]);
  });
  test('a double meal wins back two days', () => {
    const { s } = eve([], { hex: mountains, food: 5 }, ['double'], s => { s.party[0].starvedDays = 3; });
    expect([s.food, s.party[0].starvedDays]).toEqual([3, 1]);
  });
  test('mounts recover at once, or die when they can carry nothing', () => {
    const fed = eve([], { hex: '0704' }, [], s => { hide(s); s.party[0].mount = { ...horse(), starvedDays: 3 }; }).s;
    expect(fed.party[0].mount!.starvedDays).toBe(0);
    const dead = eve([], { hex: mountains }, [], s => { s.party[0].mount = { ...horse(), starvedDays: 4 }; }).s;
    expect(dead.party[0].mount).toBeNull();
  });
});

describe('wages', () => {
  test('paid each evening, but not twice on the day of hiring', () => {
    const set = (s: GameState) => { s.food = 9; s.day = 5; s.party.push(mk({ terms: { type: 'wage', wage: 2, paidThroughDay: 4 } }), mk({ terms: { type: 'wage', wage: 3, paidThroughDay: 5 } })); };
    expect(eve([], { hex: mountains }, ['eat', 'pay'], set).s.party[0].gold).toBe(8);
  });
  test('whoever cannot be paid leaves', () => {
    const { s } = eve([], { hex: mountains, food: 9 }, ['eat'], s => { s.party[0].gold = 0; s.party.push(mk({ terms: { type: 'wage', wage: 1, paidThroughDay: 0 } })); });
    expect(s.party).toHaveLength(1);
  });
});

describe('in a settlement (r217)', () => {
  const town = { hex: '0109' } as Partial<GameState>;
  const townHex = allHexes.find(h => hexInfo(h).site === 'town' && h !== '0101' && h !== '1501')!;
  town.hex = townHex;
  test('in a town you can feed some mounts with gold, some with food, and let the rest go hungry', () => {
    const { s } = eve([], town, ['buy', 'some', 1, 1, 'rooms', 'stables'], s => { s.party[0].gold = 30; s.food = 2; s.spareMounts = [horse('a'), horse('b'), horse('c')]; });
    expect(s.spareMounts.map(m => m.starvedDays)).toEqual([0, 0, 1]);
    expect(s.food).toBe(0);
    // a meal, feed for one, a room, three stables
    expect(s.party[0].gold).toBe(30 - 1 - 1 - 1 - 3);
  });
  test('meals, rooms and stables', () => {
    const { s, prompts } = eve([], town, ['buy', 'buy', 'rooms', 'stables'], s => { s.party[0].mount = horse(); s.party.push(mk({ kind: 'priest' }), mk(), mk(), mk()); s.party[0].gold = 30; });
    // meals 5, fodder 1, rooms 1 + 1 + 2, stable 1
    expect(s.party[0].gold).toBe(19);
    expect(prompts).toHaveLength(4);
  });
  test('sleeping rough: followers desert on 2d6 - wits of 4 or more, mounts are stolen on 4 or more', () => {
    const { s } = eve([4, 4, 4], town, ['eat', 'buy', 'none', 'none'], s => { s.food = 2; s.party[0].mount = horse(); s.party.push(mk()); });
    expect(s.party).toHaveLength(1);
    expect(s.party[0].mount).toBeNull();
  });
  test('stores can be bought only after a whole day there', () => {
    const asks = (set: (s: GameState) => void, a: Answer[]) => eve([], town, a, set).prompts.some(p => p.kind === 'amount');
    expect(asks(s => { s.today.action = 'travel'; }, ['buy', 'rooms'])).toBe(false);
    const { s } = eve([], town, ['buy', 'rooms', 3], s => { s.today.action = 'rest'; s.today.startHex = townHex; });
    expect([s.food, s.party[0].gold]).toEqual([3, 5]);
  });
  test('cheaper lodgings (r209) halve the prices', () => {
    const { s } = eve([], town, ['buy', 'rooms'], s => { s.hexMemory[townHex] = { halfPrice: true }; s.party.push(mk(), mk(), mk()); });
    expect(s.party[0].gold).toBe(6); // 4 -> 2 and 3 -> 2
  });
});

describe('the day', () => {
  test('rest heals one wound each, but not poison, and not after a fight', () => {
    const rest = (fought: boolean) => {
      const c = mkCtx([1, 1, 6, 5], { food: 9 });
      c.s.party[0].wounds = 3; c.s.party[0].poison = 2;
      c.s.party.push(mk({ wounds: 1, poison: 1 }));
      run(c, day(c), ['rest', p => { c.s.today.fought = fought; return opts(p)[0].id; }, 'eat']);
      return c.s.party.map(x => x.wounds);
    };
    expect(rest(false)).toEqual([2, 1]);
    expect(rest(true)).toEqual([3, 1]);
  });
  test('actions depend on the hex', () => {
    const ids = (hex: string) => legalActions(mkCtx([], { hex }).s).filter(a => !a.disabled).map(a => a.id);
    expect(ids('0704')).toEqual(['rest', 'travel']);
    expect(legalActions(mkCtx([], { hex: '0704', hexMemory: { '0704': { caches: [{ gold: 9, items: [] }] } } }).s).map(a => a.id)).toContain('cache');
    expect(ids('0101')).toEqual(expect.arrayContaining(['news', 'hire', 'audience']));
    expect(ids('2018')).toEqual(expect.arrayContaining(['news', 'audience', 'offering']));
    expect(ids('2018')).not.toContain('hire');
    expect(ids('0901')).toContain('ruins');
  });
  test('guardsmen may come at the end of a day in the north', () => {
    const c = mkCtx([1, 1, 1], { hex: '0501' }); // no event; e002: 1-3
    const r = run(c, day(c), ['rest', ...(hexInfo('0501').terrain === 'mountains' ? [] : ['none'])]);
    expect(r.prompts.some(p => p.sectionId === 'e002')).toBe(true);
  });
  test('postponed events come after the meal', () => {
    const c = mkCtx([], { hex: mountains, food: 5 });
    c.s.today.afterMeal.push('e017');
    expect(leadsTo(c, evening(c), ['eat'])).toBe('e017');
    expect(c.s.food).toBe(4);
  });
});

describe('winning and losing', () => {
  const at = (hex: string, gold: number, friendGold = 0) => {
    const c = mkCtx([], { hex });
    c.s.party[0].gold = gold;
    c.s.party.push(mk({ gold: friendGold }));
    const f = watch(c, (function* () { yield* choose(c, 'r203', '?', [{ id: 'a', label: 'a' }]); })());
    try { f.next(null as never); } catch { /* game over */ }
    return c.s.result?.won ?? null;
  };
  test('500 gold of your own north of the Tragoth wins at once', () => {
    expect(at('0501', 500)).toBe(true);
    expect(at('0501', 499, 100)).toBe(null);
    expect(at('0704', 900)).toBe(null);
  });
  test('riding into the north with the gold wins before anything else happens', () => {
    const [from, to] = allHexes.flatMap(h => neighbors(h).map(n => [h, n])).find(([a, b]) => b === '1501' && riverBetween(a, b))!;
    const c = mkCtx([1, 1, 1, 1, 1, 1], { hex: from });
    c.s.party[0].gold = 500;
    expect(() => run(c, watch(c, day(c)), ['travel', to])).toThrow();
    expect(c.s.result).toMatchObject({ won: true });
  });
  test('after day 70 the game is lost', () => {
    const c = mkCtx([1, 1], { day: 70, hex: mountains, food: 1 });
    expect(() => run(c, day(c), ['rest', 'eat'])).toThrow();
    expect(c.s.result).toMatchObject({ won: false });
  });
});

describe('setting up (e001, r202)', () => {
  test('wits of 1 count as 2; the ruins are in 0901', () => {
    const c = mkCtx([1, 6, 3]);
    run(c, setUp(c, {}));
    expect([c.s.witsBase, c.s.party[0].gold, c.s.hex]).toEqual([2, 4, '0901']);
  });
  test('a returning player may bring adjusted wits', () => {
    const c = mkCtx([1, 1]);
    run(c, setUp(c, { wits: 5 }));
    expect([c.s.witsBase, c.s.hex]).toEqual([5, '0101']);
  });
  test('the whole game runs from the root flow', () => expect(Game.start(1, {}, playGame).prompt.kind).toBe('roll'));
});

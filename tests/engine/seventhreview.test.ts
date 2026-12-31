// Found by the seventh review, of 2b2f7f6.
import { describe, expect, test } from 'vitest';
import { allHexes, hexInfo, neighbors, riverBetween } from '../../src/engine/board.ts';
import { day } from '../../src/engine/day.ts';
import { evening } from '../../src/engine/evening.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { jewels } from '../../src/engine/events/lords.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { onto } from '../../src/engine/refs.ts';
import { offeringAction, theft } from '../../src/engine/town.ts';
import { moveTo, travelAction } from '../../src/engine/travel.ts';
import type { Answer, Character, Flow, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx } from './script.ts';

/** Plays until the end, or until `answer` gives undefined. Dice depend on what is rolled for. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer | undefined): Prompt[] {
  const seen: Prompt[] = [];
  let purpose = '';
  c.rng = { die: () => die(purpose) };
  try {
    let r = flow.next(null);
    while (!r.done) {
      const p = r.value;
      if (seen.push(p) > 300) throw new Error('goes on for ever');
      purpose = p.kind === 'roll' ? p.purpose : '';
      const a = p.kind === 'roll' ? null : answer(p);
      if (a === undefined) break;
      r = flow.next(a);
    }
  } catch (e) { if (!(e instanceof DayEnds || e instanceof GameOver)) throw e; }
  return seen;
}
/** Chooses the first of these that is on offer. */
const take = (...ids: string[]) => (p: Prompt): Answer | undefined => (p.kind === 'amount' ? p.min : p.kind === 'choose' ? ids.find(id => p.options.some(o => o.id === id && !o.disabled)) : undefined);
const barred = (c: Ctx) => Object.entries(c.s.hexMemory).filter(([, m]) => m.barred).map(([h]) => h);

describe('you refuse a follower his share, and run from him (r340, r218)', () => {
  /** He attacks, and you run northeast. Everybody else is fought to the end. */
  const quarrel = (flow: (c: Ctx) => Flow<unknown>, hex: string, dice: Record<string, number> = {}, state = {}, ...ids: string[]) => {
    const c = mkCtx([], { hex, ...state });
    c.s.party.push(mk({ id: 'l', name: 'Looter', skill: 5, endurance: 6, terms: { type: 'share' } }));
    const all: Record<string, number> = { 'take it?': 1, 'Escape the battle': 6, 'Which way do you escape': 2, 'strikes at Foe': 5, ...dice };
    play(c, flow(c), q => Object.entries(all).find(([k]) => q.includes(k))?.[1] ?? 1,
      p => (p.kind === 'match' ? (p.theirs[0].name === 'Looter' ? 'escape' : p.suggested) : take('keep', ...ids)(p)));
    return { c, hex: c.s.hex, runs: c.s.log.filter(l => l.text.startsWith('Which way do you escape')).length };
  };
  const northeast = (h: string) => neighbors(h).find(n => +n.slice(0, 2) === +h.slice(0, 2) + 1)!;

  test('the Count’s castle is closed to you, and you run once (e146)', () => {
    const { c, hex, runs } = quarrel(jewels, '0323', {}, { possessions: ['foulbane'] });
    expect([barred(c), hex, runs]).toEqual([['0323'], northeast('0323'), 1]);
  });
  test('after the theft you run once, and can still pay the guild (r209)', () => {
    const paid = quarrel(theft, '0409', {}, {}, 'yes'), not = quarrel(theft, '0409', {}, {}, 'no');
    expect([paid.runs, barred(paid.c), paid.c.s.party[0].gold]).toEqual([1, [], 190]);
    expect([not.runs, barred(not.c), not.c.s.party[0].gold]).toEqual([1, ['0409'], 210]);
  });
  test('with the priestess you run once (r212)', () => {
    const temple = allHexes.find(h => hexInfo(h).site === 'temple' && neighbors(h).length === 6 && !riverBetween(h, northeast(h)))!;
    const { c, runs } = quarrel(offeringAction, temple, { 'How do the gods answer': 5 }, {}, '1');
    expect(c.s.log.some(l => l.text === 'Priestess joins your party.')).toBe(true);
    expect([runs, barred(c)]).toEqual([1, [temple]]);
  });
  test('the campsite is left behind (e053)', () => {
    const foe = () => mk({ id: 'g', name: 'Foe', skill: 1, endurance: 2, gold: 20 });
    let n = 0;
    const c = mkCtx();
    c.s.party.push(mk({ id: 'l', name: 'Looter', skill: 5, endurance: 6, terms: { type: 'share' } }));
    play(c, onto(c, 'e053', { section: 'e052', foes: [foe()] }), // 1 and 2: at unknown ruins
      q => (q.startsWith('Where is the campsite') ? ++n : q.includes('strikes at Foe') ? 5 : q.startsWith('Escape') ? 6 : q.startsWith('Which way') ? 2 : 1),
      p => (p.kind === 'match' ? (p.theirs[0].name === 'Looter' ? 'escape' : p.suggested) : take('fight', 'keep')(p)));
    expect(c.s.today.escaped).toBe(true);
    expect(Object.values(c.s.hexMemory).some(m => m.hidden)).toBe(false);
  });
  test('nothing of the plague follows you (e133)', () => {
    const { c, runs } = quarrel(c => runSection(c, 'e133'), '0704');
    expect([runs, c.s.today.beforeMeal]).toEqual([1, []]);
  });
  test('over the daughter’s jewellery you run on from where you arrived (e154)', () => {
    const { hex, runs } = quarrel(c => { c.s.party.push(mk({ id: 'd', name: 'Daughter', love: true })); return moveTo(c, '1213', 'r204'); }, '1212', {},
      { effects: [{ type: 'elope', untilDay: Infinity, data: { home: '1212', id: 'd' } }] });
    expect([hex, runs]).toEqual([northeast('1213'), 1]);
  });
  test('without a quarrel all is as before', () => {
    const c = mkCtx([], { hex: '0323', possessions: ['foulbane'] });
    play(c, jewels(c), q => (q.startsWith('Which way') ? 2 : 1), take());
    expect([barred(c), c.s.hex]).toEqual([['0323'], northeast('0323')]);
  });
});

describe('on the eagles’ crag you come down before you do anything else (e114)', () => {
  const wake = (answer: (p: Prompt, n: number) => Answer | undefined) => {
    const c = mkCtx([], { day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e114' } }] });
    let n = 0;
    const seen = play(c, day(c), () => 1, p => (p.sectionId === 'e114' && p.kind === 'choose' ? 'fly' : answer(p, n++)));
    const last = seen.at(-1)!;
    return { seen, open: last.kind === 'choose' ? last.options.filter(o => !o.disabled).map(o => o.id) : last.kind };
  };
  test('you can only travel on or come down', () => {
    const { open } = wake(() => undefined);
    expect(open).toEqual(expect.arrayContaining(['travel', 'land']));
    expect(open).not.toContain('rest');
  });
  test('travelling is open to you', () => expect(wake(p => (p.kind === 'choose' ? 'travel' : undefined)).open).toBe('hex'));
  test('coming down may bring an event, and then the day is yours', () => {
    const { seen, open } = wake((_p, n) => (n ? undefined : 'land'));
    expect(seen.some(p => p.kind === 'roll' && p.purpose.startsWith('Travel event in countryside'))).toBe(true);
    expect(open).toContain('rest');
    expect(open).not.toContain('land');
  });
});

describe('slave girls who go hungry may desert (e163, r216)', () => {
  const night = (hex: string, food: number, die: number) => {
    const c = mkCtx([], { hex, food });
    c.s.party[0].gold = 0;
    c.s.today.noHunt = true;
    const slave = (id: string, x: Partial<Character>) => mk({ id, name: id, terms: { type: 'slave' }, ...x });
    c.s.party.push(slave('girl', { charm: true }), slave('porter', { kind: 'porter' }));
    play(c, evening(c), () => die, take('eat', 'none'));
    return c.s.party.map(p => p.id);
  };
  const town = allHexes.find(h => hexInfo(h).site === 'town')!;
  test('on a high roll, but porters never', () => expect(night('0704', 0, 6)).toEqual(['prince', 'porter']));
  test('not on a low roll', () => expect(night('0704', 0, 1)).toEqual(['prince', 'girl', 'porter']));
  test('not when fed, even without a room', () => expect(night(town, 3, 6)).toEqual(['prince', 'girl', 'porter']));
});

describe('the eagle guide leaves when you end a day in a town (e116)', () => {
  const town = allHexes.find(h => hexInfo(h).site === 'town' && neighbors(h).length === 6)!;
  const party = (hex: string) => {
    const c = mkCtx([], { hex, spareMounts: [{ id: 'p', kind: 'pegasus', starvedDays: 0 }] });
    c.s.party.push(mk({ id: 'e', name: 'Eagle guide', kind: 'eagle', flies: true, eats: 0, terms: { type: 'free', leavesForNight: true } }));
    return c;
  };
  test('and not when you only fly over', () => {
    const c = party(neighbors(town)[0]);
    let n = 0;
    play(c, travelAction(c), () => 1, p => (p.kind === 'hex' ? (n++ ? undefined : town) : take('fly')(p)));
    expect([c.s.hex, c.s.party.length]).toEqual([town, 2]);
  });
  test('at nightfall', () => {
    const night = (hex: string) => { const c = party(hex); play(c, evening(c), () => 1, take('none')); return c.s.party.length; };
    expect([night(town), night('0704')]).toEqual([1, 2]);
  });
  test('it is the eagle of the event', () => {
    const c = mkCtx();
    play(c, runSection(c, 'e116'), () => 1, take());
    expect(c.s.party[1].terms).toEqual({ type: 'free', leavesForNight: true });
  });
});

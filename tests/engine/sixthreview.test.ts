// Found by the sixth review, of ae2e8a5.
import { describe, expect, test } from 'vitest';
import { hexInfo } from '../../src/engine/board.ts';
import { day } from '../../src/engine/day.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { travelAction } from '../../src/engine/travel.ts';
import type { Answer, Flow, Prompt } from '../../src/engine/types.ts';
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
const rolled = (seen: Prompt[], text: string) => seen.some(p => p.kind === 'roll' && p.purpose.includes(text));

/** Chooses the first of these that is on offer. */
const take = (...ids: string[]) => (p: Prompt): Answer | undefined => (p.kind === 'match' ? p.suggested : p.kind === 'amount' ? p.min : p.kind === 'choose' ? ids.find(id => p.options.some(o => o.id === id && !o.disabled)) : undefined);
const said = (c: Ctx, text: string) => c.s.log.some(l => l.text.includes(text));

describe.each([false, true])('a fight earlier today (%s) is not a fight with these people', before => {
  const visit = (id: string, after: number, others = 0) => {
    const c = mkCtx();
    c.s.today.fought = before;
    Object.assign(c.s.party[0], { gold: 50, endurance: 30, skill: 9 });
    for (let i = 0; i < others; i++) c.s.party.push(mk({ id: `f${i}`, name: `Friend ${i}` }));
    const seen = play(c, runSection(c, id), q => (q.includes('after?') ? after : q.includes('clan') ? 1 : q.startsWith('Cal Arath strikes') ? 6 : 3), take('ask', 'yes'));
    return { c, seen };
  };
  test('the reavers who do not join you attack (e014)', () => expect(said(visit('e014', 3, 5).c, 'did not join you attack')).toBe(true));
  test('the dead sell nothing (e015)', () => {
    const { c, seen } = visit('e015', 1);
    expect(said(c, 'You have won the fight')).toBe(true);
    expect(seen.some(p => p.kind === 'amount')).toBe(false);
  });
  test('but the living do (e015)', () => expect(visit('e015', 3).seen.filter(p => p.kind === 'amount')).toHaveLength(2));
  test('no gift from a magician you killed (e016)', () => {
    const { c } = visit('e016', 1);
    expect(said(c, 'You have won the fight')).toBe(true);
    expect(said(c, 'magic gift')).toBe(false);
  });
  test('the day remembers both', () => { const { c } = visit('e016', 3); expect(said(c, 'magic gift')).toBe(true); expect(c.s.today.fought).toBe(before); });
});

describe('flying in the rain (e079)', () => {
  const go = (die: number, raining = true) => {
    const c = mkCtx([], { effects: raining ? [{ type: 'raining', untilDay: 1 }] : [], spareMounts: [{ id: 'p', kind: 'pegasus', starvedDays: 0 }] });
    const seen = play(c, travelAction(c), () => die, take('fly'));
    return { seen, c, last: seen.at(-1)! };
  };
  test('risks mounts and colds, with no choice to walk', () => {
    const { seen, last } = go(1);
    expect([rolled(seen, 'pneumonia'), rolled(seen, 'catch a cold')]).toEqual([true, true]);
    expect(seen.filter(p => p.kind === 'choose')).toHaveLength(1);
    expect(last.kind === 'hex' && last.text).toBe('Where do you want to fly?');
  });
  test('without its mount the party goes on by land, and does not roll again', () => {
    const { seen, c, last } = go(6);
    expect([c.s.spareMounts.length, c.s.party[0].wounds]).toEqual([0, 1]);
    expect(last.kind === 'hex' && last.text).toBe('Where do you want to go?');
    expect(seen.filter(p => p.kind === 'roll' && p.purpose.includes('cold'))).toHaveLength(1);
  });
  test('nothing changes on a dry day', () => expect(go(6, false).seen.filter(p => p.kind === 'roll')).toHaveLength(0));
});

describe('coming down from the eagles’ crag (e114)', () => {
  const land = (die: number) => {
    const c = mkCtx([], { day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e114' } }] });
    return play(c, day(c), () => die, take('land'));
  };
  test('there may be no event', () => { const seen = land(1); expect([rolled(seen, 'Travel event in countryside'), rolled(seen, 'Which event?')]).toEqual([true, false]); });
  test('or there may', () => expect(rolled(land(6), 'Which event?')).toBe(true));
});

test('nobody crosses the river when the Prince cannot be carried (r206, r221)', () => {
  const go = (helpers: number) => {
    const c = mkCtx([], { hex: '0101' });
    c.s.party[0].wounds = 7;
    for (let i = 0; i < helpers; i++) c.s.party.push(mk({ id: `f${i}`, name: `Friend ${i}`, skill: 7, endurance: 9 }));
    const dice: [string, number][] = [['Lost', 1], ['River event', 6], ['Which event? (river)', 4], ['Which event? (r267)', 1], ['Crocodile 1 strikes at Cal', 5], ['Friend', 4], ['Do your followers', 6]];
    const seen = play(c, travelAction(c), q => dice.find(([s]) => q.startsWith(s))?.[1] ?? 1, p => (p.kind === 'hex' ? '0102' : take()(p)));
    return { hex: c.s.hex, wounds: c.s.party[0].wounds, won: said(c, 'You have won the fight'), seen };
  };
  expect(go(1)).toMatchObject({ hex: '0101', wounds: 8, won: true });
  expect(go(2)).toMatchObject({ hex: '0102', wounds: 8, won: true });
});

test('knocked out by the fire, you cannot brave it further (e043, r221b)', () => {
  const go = (wounds: number) => {
    const c = mkCtx();
    c.s.party[0].wounds = wounds;
    const seen = play(c, runSection(c, 'e043'), q => (q.includes('on the altar') ? 1 : 3), take('yes'));
    return { asked: seen.filter(p => p.kind === 'choose').length, wounds: c.s.party[0].wounds, sword: c.s.possessions.includes('e186') };
  };
  expect(go(5)).toEqual({ asked: 1, wounds: 8, sword: false });
  expect(go(1)).toEqual({ asked: 2, wounds: 7, sword: true });
});

describe('arrested at an audience, you are jailed where the lord lives (e042, e130)', () => {
  const alcove = (to: string, offence: number) => {
    const c = mkCtx([], { day: 5 });
    c.s.party.push(mk({ kind: 'magician', name: 'Mage' }));
    play(c, runSection(c, 'e042'), q => (q.startsWith('How grave') ? offence : 1), take(to));
    return c.s;
  };
  test('by the Count', () => { const s = alcove('e161', 1); expect([s.hex, s.captive?.how, s.day]).toEqual(['0323', 'e061', 5]); });
  test('by a High Priest, for a minor offence too', () => {
    const jail = alcove('e155', 3), night = alcove('e155', 6);
    expect([jail.captive?.how, night.captive]).toEqual(['e063', null]);
    expect(jail.hex).toBe(night.hex);
    expect(hexInfo(jail.hex).site).toBe('temple');
    expect(night.effects).toContainEqual({ type: 'dawn', untilDay: 6, data: { id: 'e060' } });
  });
  test('on the road it takes a day to get there, after an audience as after an arrest', () => {
    const road = (talk: number) => {
      const c = mkCtx([], { day: 5 });
      play(c, runSection(c, 'e130'), q => (q.startsWith('Who is it') ? 2 : q === 'Talk' ? talk : q.startsWith('How grave') ? 3 : 1), take('talk'));
      return [c.s.hex, !!c.s.captive, c.s.day];
    };
    expect(road(4)).toEqual(['0323', true, 6]);
    expect(road(3)).toEqual(['0323', true, 6]);
  });
  test('an audience that goes well leaves you where you were', () => {
    const c = mkCtx([], { day: 5 });
    c.s.party.push(mk({ kind: 'magician', name: 'Mage' }));
    play(c, runSection(c, 'e042'), () => 2, take('e161'));
    expect([c.s.hex, c.s.day, c.place]).toEqual(['0704', 5, undefined]);
  });
});

test('nobody strikes at a wizard who has escaped in the smoke (e023)', () => {
  let escapes = 0;
  for (let blow = 1; blow <= 6; blow++) {
    const c = mkCtx();
    let rounds = 0;
    Object.assign(c.s.party[0], { endurance: 60 });
    play(c, runSection(c, 'e023'), q => (q === 'Fight' ? 6 : q.includes('fireball?') ? 6 : q.startsWith('Cal Arath strikes') ? blow : 1), p => (p.kind === 'match' && ++rounds > 6 ? undefined : take('fight')(p))); // with fixed dice some of these fights would never end
    const gone = c.s.log.findIndex(l => l.text === 'The wizard escapes in the smoke.');
    if (gone < 0) continue;
    escapes++;
    expect(c.s.log.slice(gone).filter(l => l.text.endsWith('strikes at Wizard'))).toEqual([]);
    expect(c.s.log.slice(gone).some(l => l.text === 'Cal Arath strikes at Henchman')).toBe(true);
  }
  expect(escapes).toBeGreaterThan(0);
});

// Found by the third review, of 31b9a58.
import { describe, expect, test } from 'vitest';
import { day } from '../../src/engine/day.ts';
import { evening, mealDue } from '../../src/engine/evening.ts';
import { nightfall } from '../../src/engine/events/aftermath.ts';
import { e063 } from '../../src/engine/events/captivity.ts';
import { handlers, runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { manualSection } from '../../src/engine/manual.ts';
import { princeDies } from '../../src/engine/party.ts';
import { battle, runRef } from '../../src/engine/refs.ts';
import { tables } from '../../src/engine/tables.ts';
import { fly } from '../../src/engine/travel.ts';
import type { Answer, Flow, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx } from './script.ts';

const STOP = Symbol('stop');
/** Plays until the end, or until `answer` says stop. Dice depend on what is rolled for. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer | typeof STOP): Prompt[] {
  const seen: Prompt[] = [];
  let purpose = '';
  c.rng = { die: () => die(purpose) };
  try {
    let r = flow.next(null);
    while (!r.done) {
      const p: Prompt = r.value;
      if (seen.push(p) > 500) throw new Error('goes on for ever');
      purpose = p.kind === 'roll' ? p.purpose : '';
      const a = p.kind === 'roll' ? null : answer(p);
      if (a === STOP) break;
      r = flow.next(a as Answer);
    }
  } catch (e) { if (!(e instanceof DayEnds || e instanceof GameOver)) throw e; }
  return seen;
}
const horse = (id: string, kind: 'horse' | 'pegasus' = 'horse') => ({ id, kind, starvedDays: 0 });

describe('nobody is paid who will not join because of the mark of Cain (e018)', () => {
  const pay = (ref: string, marked: boolean) => {
    const c = mkCtx([], { effects: marked ? [{ type: 'markOfCain', untilDay: Infinity }] : [] });
    play(c, runRef(c, ref, { section: 'e020', foes: [mk({ name: 'Monk', kind: 'monk' })] }), () => 1, p => (p.kind === 'amount' ? p.max : 'yes'));
    return [c.s.party[0].gold, c.s.party.length];
  };
  test.each([['r331', 0], ['r332', 5], ['r333', 8], ['r338', 9], ['r339', 8]])('%s', (ref, left) => {
    expect(pay(ref, false)).toEqual([left, 2]);
    expect(pay(ref, true)).toEqual([10, 1]);
  });
  test('others in the same company can still be hired, at their own price', () => {
    const c = mkCtx([], { effects: [{ type: 'markOfCain', untilDay: Infinity }] });
    play(c, runRef(c, 'r333', { section: 'e007', foes: [mk({ name: 'Elf', kind: 'elf', calling: 'priest' }), mk({ name: 'Friend' })] }), () => 1, p => (p.kind === 'amount' ? p.max : 'yes'));
    expect([c.s.party[0].gold, c.s.party.map(x => x.name)]).toEqual([8, ['Cal Arath', 'Friend']]);
  });
});

test('fleeing from a fight entered by hand ends the day (r218)', () => {
  const c = mkCtx([], { food: 9 });
  let mornings = 0;
  play(c, day(c), q => (q.startsWith('Escape the battle') ? 6 : 1), p => {
    if (p.kind === 'manual') return { fight: { name: 'Rat', count: 1, skill: 1, endurance: 9, wealth: 0, start: 'weFirst' } };
    if (p.kind === 'match') return 'escape';
    if (p.kind === 'choose' && p.sectionId === 'r203') { mornings++; return 'hand'; }
    return p.kind === 'choose' ? p.options.find(o => !o.disabled)!.id : p.kind === 'amount' ? p.min : null;
  });
  expect([mornings, c.s.day, c.s.hex]).toEqual([1, 2, '0703']);
});

describe('prison takes what your followers have too (e061, e063)', () => {
  const jail = (love: boolean) => {
    const c = mkCtx([]);
    c.s.party.push(mk({ id: 'f', gold: 40, items: ['e183'], sash: true, endurance: 5, mount: horse('h'), ...(love ? { love: true } : {}) }));
    play(c, e063(c), () => 1, () => null);
    return c;
  };
  test('when they are locked up', () => {
    const f = jail(false).s.party[1];
    expect([f.gold, f.items, f.mount, f.endurance]).toEqual([0, [], null, 4]);
  });
  test('and your true love has nothing left when she finds you', () => {
    const c = jail(true);
    c.s.day++;
    play(c, day(c), q => (q.startsWith('Another morning') ? 1 : q.includes('escape with you') ? 6 : 1), p => (p.kind === 'choose' ? p.options.at(-1)!.id : p.kind === 'amount' ? p.min : STOP));
    expect([c.s.party.length, c.s.lostLove?.gold, c.s.lostLove?.items, c.s.lostLove?.mount]).toEqual([1, 0, [], null]);
  });
});

describe('where you land counts, whatever happened in the air (r204d)', () => {
  // The event comes in the hex you enter: 1 is light rain (e102), 3 headwinds (e103).
  const flight = (there: object, event: number) => {
    const c = mkCtx([], { hex: '0704', hexMemory: { '0703': there } });
    c.s.party[0].mount = horse('p', 'pegasus');
    const run = function* (): Flow { yield* day(c); };
    play(c, run(), q => (q.startsWith('Travel event in airborne') ? 6 : q.startsWith('Which event? (airborne)') ? 1 : q.startsWith('Which event? (r276)') ? event : 1), p =>
      p.kind === 'hex' ? (c.s.hex === '0704' ? '0703' : 'stop') : p.kind === 'choose' ? (p.options.find(o => ['fly', 'travel', 'none'].includes(o.id) && !o.disabled) ?? p.options.at(-1)!).id : p.kind === 'amount' ? p.min : STOP);
    return c.s;
  };
  test.each([1, 3])('the Goblin King catches you (e054), event %i', event => expect(flight({ keep: true }, event).captive?.how).toBe('e061'));
  test.each([1, 3])('and you find the village you were told of (e008), event %i', event => expect(flight({ secret: 'halflings' }, event).hexMemory['0703'].hidden?.id).toBe('e070'));
  test('no second event waits on the ground', () => {
    const c = mkCtx([], { hex: '0704' });
    c.s.party[0].mount = horse('p', 'pegasus');
    const seen = play(c, fly(c), q => (q.startsWith('Travel event in airborne') ? 6 : q.startsWith('Which event? (airborne)') ? 1 : q.startsWith('Which event? (r276)') ? 3 : 1), p => (p.kind === 'hex' ? (c.s.hex === '0704' ? '0703' : 'stop') : STOP));
    expect(seen.filter(p => p.kind === 'roll' && p.purpose.startsWith('Travel event')).length).toBe(1);
  });
});

test('tonight’s meal is due until it has been eaten, and not when it is free (r215)', () => {
  const at = (today: object) => {
    const c = mkCtx([], { food: 2 }), due: Record<string, boolean> = {};
    Object.assign(c.s.today, today);
    c.s.party.push(mk({ terms: { type: 'wage', wage: 2, paidThroughDay: 0 } }));
    play(c, evening(c), () => 1, p => {
      if (p.kind !== 'choose') return p.kind === 'amount' ? p.min : null;
      due[p.options[0].id] = mealDue(c.s);
      return p.options.some(o => o.id === 'none') && !p.options.some(o => o.id === 'eat') ? 'none' : p.options[0].id;
    });
    return due;
  };
  expect(at({ noHunt: true })).toEqual({ eat: true, pay: false });
  expect(at({ noHunt: true, fed: true })).toEqual({ pay: false });
});

test('enemies who flee from the gas are not killed (e190, e048)', () => {
  const bomb = (second: number) => {
    const c = mkCtx([], { possessions: ['e190'] });
    let killed = false, n = 0;
    play(c, battle(c, { section: 'e050', foes: [mk(), mk()], *onKilled() { killed = true; } }, 'weSurprise'), q => (q.startsWith('The gas') ? (n++ ? second : 1) : 1), () => 'yes');
    return killed;
  };
  expect([bomb(1), bomb(5)]).toEqual([true, false]);
});

test('hydra’s teeth go with their box, also by hand (e141)', () => {
  const c = mkCtx([], { possessions: ['e141'], teeth: 7 });
  play(c, manualSection(c), () => 1, () => ({ possessionsRemove: ['e141'] }));
  expect([c.s.teeth, c.s.possessions]).toEqual([0, []]);
});

test('the necklace cures the plague of the one it brings back, and of nobody else (e192, r227)', () => {
  const sick = (by: string) => ({ type: 'r227', untilDay: Infinity, data: { by, k: 3 } });
  const c = mkCtx([], { possessions: ['e192'], effects: [sick('prince'), sick('f')] });
  expect(() => princeDies(c, 'Dead.')).toThrow(DayEnds);
  expect(c.s.effects).toEqual([sick('f')]);
  play(c, nightfall(c), () => 1, () => null);
  expect(c.s.party[0].wounds).toBe(0);
});

test('every event the tables send you to plays by itself', () => {
  const ids = new Set(JSON.stringify([tables.travel, tables.refs, tables.options]).match(/\be\d{3}\b/g));
  expect([...ids].filter(id => !handlers[id] && !tables.refs[id])).toEqual([]);
  const c = mkCtx([]);
  expect(() => runSection(c, 'e999').next(null)).toThrow('e999');
});

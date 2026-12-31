// Found by the eighth review, of 0b9f59c.
import { describe, expect, test } from 'vitest';
import { allHexes, hexInfo, neighbors, riverBetween } from '../../src/engine/board.ts';
import { day, legalActions } from '../../src/engine/day.ts';
import { evening, inTown } from '../../src/engine/evening.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { siteOf } from '../../src/engine/places.ts';
import { runRef } from '../../src/engine/refs.ts';
import { hireAction } from '../../src/engine/town.ts';
import { follow, moveTo } from '../../src/engine/travel.ts';
import type { Answer, Flow, Hidden, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx } from './script.ts';

/** Plays until the end, or until `answer` gives undefined. Dice depend on what is rolled for. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer | undefined = first): { seen: Prompt[]; out?: unknown } {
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
      if (a === undefined) return { seen };
      r = flow.next(a);
    }
    return { seen, out: r.value };
  } catch (e) { if (!(e instanceof DayEnds || e instanceof GameOver)) throw e; }
  return { seen };
}
/** The first of these on offer, or else the first option. */
const take = (...ids: string[]) => (p: Prompt): Answer | undefined => (p.kind === 'match' ? p.suggested : p.kind === 'amount' ? p.min
  : p.kind === 'choose' ? ids.find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.find(o => !o.disabled)!.id : undefined);
const first = take();
const rolls = (seen: Prompt[], about: RegExp) => seen.filter(p => p.kind === 'roll' && about.test(p.purpose)).length;
const options = (p?: Prompt) => (p?.kind === 'choose' ? p.options.filter(o => !o.disabled).map(o => o.id) : []);
const plain = (terrain: string) => allHexes.find(h => hexInfo(h).terrain === terrain && !hexInfo(h).site && neighbors(h).length === 6 && !neighbors(h).some(n => riverBetween(h, n)))!;
const town = allHexes.find(h => hexInfo(h).site === 'town' && neighbors(h).length === 6 && neighbors(h).some(n => !hexInfo(n).site))!, near = neighbors(town).find(h => !hexInfo(h).site)!;
const temple = allHexes.find(h => hexInfo(h).site === 'temple')!;
const pal = (o = {}) => mk({ id: 'pal', name: 'Pal', skill: 5, endurance: 20, ...o });

describe('the wizard’s fireball (e023)', () => {
  const burn = (wounds: number, n: number, carry: number) => {
    const c = mkCtx();
    Object.assign(c.s.party[0], { endurance: 9, wounds });
    c.s.party.push(pal());
    let rounds = 0; // one is enough
    const { seen } = play(c, runSection(c, 'e023'), q => (/throw a fireball/.test(q) ? 6 : /does the fireball do/.test(q) ? n : /carry you/.test(q) ? carry : 1), p => (p.kind === 'match' && rounds++ ? undefined : take('fight')(p)));
    return { c, asked: rolls(seen, /carry you/), after: seen.slice(seen.findIndex(p => p.kind === 'roll' && /does the fireball do/.test(p.purpose)) + 1) };
  };
  test('the followers decide once whether to carry you', () => {
    const { c, asked } = burn(4, 4, 5);
    expect([asked, c.s.party.length, c.s.party[0].gold > 0]).toEqual([1, 2, true]);
  });
  test('and leave you once', () => expect(burn(4, 4, 1).c.s.party.length).toBe(1));
  test('if it kills you, nothing more happens', () => {
    const { c, after } = burn(4, 6, 5);
    expect([c.s.result?.won, after.length]).toEqual([false, 0]);
  });
});

describe('lost, an event happens in the hex you tried to enter (r205)', () => {
  const lost = (id: string, die: (q: string) => number = () => 1, ...ids: string[]) => {
    const c = mkCtx([], { hex: town });
    c.s.today.lost = near;
    play(c, runSection(c, id), die, take(...ids));
    return c;
  };
  test.each(['e064', 'e065', 'e066', 'e068', 'e070', 'e165', 'e166'])('%s is found there', id => {
    const c = lost(id, q => (/Whose home/.test(q) ? 6 : 1));
    expect([c.s.hexMemory[near]?.hidden?.id, c.s.hexMemory[town]?.hidden, c.s.hex]).toEqual([id, undefined, town]);
  });
  test('the elves decide again when you get there', () => expect(lost('e165').s.hexMemory[near].hidden!.open).toBe(false));
  test('the arch and the portal stand there', () => {
    expect([lost('e045').s.hexMemory[near].arch, lost('e046').s.hexMemory[near].portal]).toEqual([true, true]);
  });
  test('so does the Goblin keep, and the town stays safe (e054)', () => {
    const ran = lost('e054', q => (/Which way/.test(q) ? 1 + neighbors(town).findIndex(h => h !== near) : 1), 'run');
    expect([ran.s.hexMemory[near].keep, ran.s.hexMemory[town]?.keep]).toEqual([true, undefined]);
    const caught = lost('e054', () => 1, 'yield');
    expect([caught.s.hex, caught.s.captive?.how]).toEqual([near, 'e061']);
  });
  test('arrested by the elves, you are held in their town', () => {
    const c = lost('e165', q => (/arrest you/.test(q) ? 6 : 3));
    expect([c.s.hex, c.s.captive?.how, c.s.hexMemory[near].hidden]).toEqual([near, 'e063', { site: 'town', id: 'e165', open: false }]);
  });
  test('once you have moved on, you are where you are', () => {
    const c = mkCtx([], { hex: town });
    c.s.today.lost = near;
    const to = neighbors(town).find(h => h !== near && !hexInfo(h).site)!;
    play(c, moveTo(c, to, 'r219'), () => 1);
    play(c, runSection(c, 'e064'), () => 1);
    expect([c.s.hexMemory[to]?.hidden?.id, c.s.hexMemory[near]?.hidden]).toEqual(['e064', undefined]);
  });
});

describe('stranded by the flood (e092)', () => {
  const swamp = plain('swamp') ?? allHexes.find(h => hexInfo(h).terrain === 'swamp' && !hexInfo(h).site)!;
  const flood = () => { const c = mkCtx([], { hex: swamp }); c.s.today.stranded = true; return c; };
  test.each(['e052', 'e055'])('you cannot follow the band of %s, and it passes by', id => {
    const c = flood(), { out } = play(c, runSection(c, id), () => 3);
    expect([c.s.hex, out, c.s.today.fought]).toEqual([swamp, 'done', false]);
  });
  test('you can meet the dwarves or hide, no more (e058)', () => {
    const c = flood(), { seen } = play(c, runSection(c, 'e058'), () => 6, () => undefined);
    expect(options(seen.at(-1))).toEqual(['meet', 'hide']);
  });
  test('you cannot follow the elves (e072)', () => {
    const c = flood(), { seen } = play(c, runSection(c, 'e072'), () => 1, () => undefined);
    expect(options(seen.at(-1))).toEqual(['no']);
  });
  test('nobody is left behind for an escape that cannot happen (r312)', () => {
    const c = flood();
    c.s.party[0].mount = { id: 'h', kind: 'horse', starvedDays: 0 };
    c.s.party.push(pal());
    const { out } = play(c, runRef(c, 'r312', { section: 'e004', foes: [mk()] }), () => 3);
    expect([out, c.s.party.length]).toEqual(['retry', 2]);
  });
  test.each(['r311', 'r314', 'r315'])('%s sends you back to your other options', ref => {
    const c = flood();
    expect(play(c, runRef(c, ref, { section: 'e004', foes: [mk()] }), () => 1).out).toBe('retry');
  });
  test('there is no riding away', () => {
    const c = flood();
    c.s.party[0].mount = { id: 'h', kind: 'horse', starvedDays: 0 };
    const { seen } = play(c, runSection(c, 'e005'), () => 1, () => undefined);
    expect(options(seen.at(-1))).not.toContain('ride');
  });
  test('a second flood elsewhere on the same day counts too', () => {
    const c = mkCtx([], { hex: plain('hills') });
    play(c, runSection(c, 'e092'), () => 1);
    c.s.hex = swamp;
    play(c, runSection(c, 'e092'), () => 1);
    c.s.day++;
    c.s.today.stranded = false;
    play(c, day(c), () => 1, () => undefined);
    expect(c.s.today.stranded).toBe(true);
  });
  test('the flood stays where it is', () => {
    const next = (hex: string) => {
      const c = mkCtx([], { hex: swamp });
      play(c, runSection(c, 'e092'), () => 1);
      Object.assign(c.s, { hex, day: c.s.day + 1 });
      c.s.today.stranded = false;
      play(c, day(c), () => 1, () => undefined);
      return c.s.today.stranded;
    };
    expect([next(swamp), next(plain('farmland'))]).toEqual([true, false]);
    const c = flood();
    play(c, moveTo(c, plain('farmland'), 'e045'), () => 1);
    expect(c.s.today.stranded).toBe(false);
  });
});

describe('the eagles’ crag (e114)', () => {
  /** Comes down at dawn, or later in the morning, and meets this event. */
  const down = (late: boolean, event: (q: string) => number | undefined, hex: string, state = {}) => {
    const c = mkCtx([], { hex, day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e114' } }], ...state });
    let flew = false;
    const { seen } = play(c, day(c), q => event(q) ?? 1, p => {
      if (p.sectionId === 'e114' && late && !flew) { flew = true; return 'fly'; }
      if (options(p).includes('land')) return 'land';
      return p.kind === 'match' || p.sectionId === 'r203' || p.sectionId === 'r215' ? undefined : first(p);
    });
    return { c, last: seen.at(-1)! };
  };
  const hills = plain('hills');
  // Look for the dice that bring it.
  const dice = [1, 2, 3, 4, 5, 6].flatMap(a => [1, 2, 3, 4, 5, 6].map(b => [a, b]));
  const meeting = (id: string, late: boolean) => {
    for (const [a, b] of dice) {
      const r = down(late, q => (/^Travel event/.test(q) ? 6 : /Which event\? \(r/.test(q) ? b : /Which event/.test(q) ? a : undefined), hills);
      if (r.c.s.log.some(l => l.section === id)) return r;
    }
    throw new Error(`${id} not met`);
  };
  test.each([false, true])('heavy rain takes the day (later in the morning: %s)', late => {
    const { c, last } = meeting('e079', late);
    expect([c.s.today.spent, last.sectionId]).toEqual([true, 'r215']);
  });
  test.each([false, true])('without an event the day is yours (later in the morning: %s)', late => {
    const { last } = down(late, () => 1, hills);
    expect([last.sectionId, options(last).includes('travel')]).toEqual(['r203', true]);
  });
  test('in a hidden town you can still act', () => {
    const { last } = down(false, () => 1, hills, { hexMemory: { [hills]: { hidden: { site: 'town', id: 'e165', open: false } } } });
    expect([last.sectionId, options(last).includes('hire')]).toEqual(['r203', true]);
  });
  test('above a town you hunt, and need no rooms or stables', () => {
    const c = mkCtx([], { hex: town, food: 9 });
    c.s.today.eagles = true;
    c.s.party.push(pal());
    c.s.spareMounts.push({ id: 'p', kind: 'pegasus', starvedDays: 0 });
    const { seen } = play(c, evening(c), () => 1, take('none', 'eat'));
    expect([inTown(c.s), seen.some(p => p.kind === 'choose' && /Who goes hunting/.test(p.text)), seen.some(p => p.sectionId === 'r217')]).toEqual([false, true, false]);
  });
  test('above the Goblin keep you are not caught', () => {
    const c = mkCtx([], { hex: hills }), to = neighbors(hills)[0];
    c.s.hexMemory[to] = { keep: true };
    c.s.today.eagles = true;
    play(c, follow(c, 'e114'), () => 1);
    expect(c.s.captive).toBeNull();
  });
});

describe('the Resistance Ring against magic (e191)', () => {
  const ring = (id: string, ...ids: string[]) => {
    const c = mkCtx([], { possessions: ['e191'] });
    let n = 0;
    Object.assign(c.s.party[0], { endurance: 20 });
    // The first pair of dice wards the blow, the second does not.
    const { seen } = play(c, runSection(c, id), q => (/ring ward/.test(q) ? [1, 1, 5, 5][n++ % 4] : /throw a fireball/.test(q) ? 6 : /does the fireball do|How many wounds do you/.test(q) ? 5 : /spell do/.test(q) ? 3 : 1),
      p => (rolls([p], /./) ? null : n >= 4 ? undefined : take(...ids)(p)));
    return { wounds: c.s.party[0].wounds, asked: rolls(seen, /ring ward the magic/) };
  };
  test('counts the worse of two rolls', () => expect(ring('e023', 'fight')).toMatchObject({ wounds: 4, asked: 2 }));
  test('also at the altar (e043)', () => expect(ring('e043')).toMatchObject({ wounds: 4, asked: 2 }));
});

test('a temple you defiled is no longer a temple (r212)', () => {
  const c = mkCtx([], { hex: temple, hexMemory: { [temple]: { abandoned: true, noAudience: true } } });
  expect([siteOf(c.s), inTown(c.s), legalActions(c.s).map(a => a.id)]).toEqual([undefined, false, ['rest', 'travel']]);
});

test.each([['e070', -1], ['e165', undefined], ['e065', undefined]])('bloodshed in %s: %s on hiring (e070)', (id, value) => {
  const hex = plain('forest'), c = mkCtx([], { hex, hexMemory: { [hex]: { hidden: { site: 'town', id, open: true } as Hidden, shunned: true } } });
  const [p] = play(c, hireAction(c), () => 1).seen;
  expect(p.kind === 'roll' && p.mods.find(m => m.label === 'they dislike you')?.value).toBe(value);
});

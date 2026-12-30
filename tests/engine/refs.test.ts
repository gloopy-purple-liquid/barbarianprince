import { describe, expect, test } from 'vitest';
import { encounter, runRef, type Encounter } from '../../src/engine/refs.ts';
import { gainGold } from '../../src/engine/party.ts';
import type { Answer, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

type A = Answer | ((p: Prompt) => Answer);
/** Runs a reference. Fights are left at once: 'escape' needs a 4 on the die, then a direction. */
function ref(id: string, dice: number[], answers: A[] = [], o: { amount?: number; dieMod?: number; foes?: number; setup?: (c: ReturnType<typeof mkCtx>) => void } = {}) {
  const c = mkCtx(dice);
  o.setup?.(c);
  const enc: Encounter = { section: 'e003', foes: Array.from({ length: o.foes ?? 1 }, (_, i) => mk({ id: 'foe' + i, name: 'Foe ' + i, skill: 1, endurance: 9 })) };
  const r = run(c, runRef(c, id, enc, { amount: o.amount, dieMod: o.dieMod }), answers);
  return { ...r, c, starts: c.s.log.map(l => l.text).filter(t => /^(You surprise them|You strike first|They strike first|They surprise you)\.$/.test(t)) };
}
const flee = [4, 1]; // escape, then north
const S = { ours: 'You surprise them.', first: 'You strike first.', them: 'They strike first.', theirs: 'They surprise you.' };

describe('wit & wiles is 4: who starts the fight', () => {
  // A surprise side gets a free round before anyone can flee.
  const free: A = p => (p.kind === 'match' ? p.suggested : null);
  test.each([
    ['r304', [], S.first], ['r307', [], S.them],
    ['r305', [4], S.first], ['r305', [5], S.them], ['r306', [3], S.first], ['r306', [4], S.them],
    ['r301', [5], S.first], ['r302', [4], S.first], ['r303', [1], S.first], ['r308', [4], S.them], ['r309', [3], S.them],
  ])('%s with %j', (id, dice, start) => {
    const strike = start === S.them ? [3, 3] : []; // 1-8+6 = -1: one wound, then we flee
    expect(ref(id, [...dice, ...strike, ...flee], ['escape']).starts).toEqual([start]);
  });
  test.each([['r300', [], S.ours], ['r310', [], S.theirs], ['r301', [4], S.ours], ['r302', [3], S.ours], ['r303', [2], S.ours], ['r308', [5], S.theirs], ['r309', [4], S.theirs]])('%s with %j', (id, dice, start) => {
    const weLead = start === S.ours;
    const d = weLead ? [...dice, 1, 1, ...flee] : [...dice, 1, 1, 1, 1, ...flee];
    expect(ref(id, d, [free, 'escape']).starts).toEqual([start]);
  });
});

describe('passing and bribing', () => {
  test('r325 ends the encounter', () => expect(ref('r325', []).value).toBe('done'));
  test.each([['r326', 4], ['r327', 4], ['r328', 3], ['r329', 3]])('%s passes on %i', (id, d) => expect(ref(id, [d]).value).toBe('done'));
  test.each([['r326', 5, 1], ['r327', 5, 0], ['r328', 4, 0], ['r329', 4, -1]])('%s fails on %i and goes to battle at %i', (id, d, mod) => {
    const r = ref(id, [d, 3, 4 - mod, ...[5, 3, 3], ...flee], ['escape']); // total 7: r305, a 5 fails, they strike first
    expect(r.starts).toEqual([S.them]);
  });
  test('r321 to r323: pay, or refuse and fight', () => {
    for (const [id, mod] of [['r321', 1], ['r322', 0], ['r323', -1]] as const) {
      const paid = ref(id, [], ['yes'], { amount: 10 });
      expect([paid.value, paid.c.s.party[0].gold]).toEqual(['done', 0]);
      expect(ref(id, [4, 4 - mod, ...flee], ['no', 'escape'], { amount: 10 }).starts).toEqual([S.first]);
    }
  });
  test('you cannot pay what you do not have', () => {
    const r = ref('r322', [4, 4, ...flee], [p => { expect((p as Extract<Prompt, { kind: 'choose' }>).options[0].disabled).toBeTruthy(); return 'no'; }, 'escape'], { amount: 11 });
    expect(r.starts).toEqual([S.first]);
  });
  test('r324: refuse and they strike first', () => expect(ref('r324', [3, 3, ...flee], ['no', 'escape'], { amount: 5 }).starts).toEqual([S.them]));
  test('r330 never leaves the table', () => {
    expect(ref('r330', [1, 1, 1, 1, 1, 1, ...flee], [p => (p.kind === 'match' ? p.suggested : null), 'escape'], { dieMod: -1 }).starts).toEqual([S.theirs]);
    expect(ref('r330', [6, 6, 1, 1, ...flee], [p => (p.kind === 'match' ? p.suggested : null), 'escape'], { dieMod: 1 }).starts).toEqual([S.ours]);
  });
});

describe('hiding and escaping', () => {
  test.each([['r317', 4], ['r318', 3], ['r319', 1], ['r320', 2], ['r316', 0]])('%s hides on %i', (id, d) => {
    const r = ref(id, d ? [d] : []);
    expect([r.value, r.c.s.today.hiding]).toEqual(['dayOver', true]);
  });
  test.each([['r314', 5], ['r315', 4], ['r317', 5], ['r318', 4], ['r320', 1]])('%s fails on %i', (id, d) => expect(ref(id, [d]).value).toBe('retry'));
  test('r319 with two people needs a 2', () => {
    const setup = (c: ReturnType<typeof mkCtx>) => { c.s.party.push(mk()); };
    expect(ref('r319', [1], [], { setup }).value).toBe('retry');
    expect(ref('r319', [2], [], { setup }).value).toBe('dayOver');
  });
  test.each([['r311', []], ['r314', [4]], ['r315', [3]]])('%s escapes', (id, d) => expect(ref(id, [...d, 1]).c.s.hex).not.toBe('0704'));
  test('r312: those without mounts can be left behind', () => {
    const setup = (c: ReturnType<typeof mkCtx>) => { c.s.party[0].mount = { id: 'h', kind: 'horse', starvedDays: 0 }; c.s.party.push(mk()); };
    const r = ref('r312', [1], ['leave'], { setup });
    expect([r.value, r.c.s.party.length]).toEqual(['dayOver', 1]);
    expect(ref('r312', [4, 4, ...flee], ['stay', 'escape'], { setup }).starts).toEqual([S.first]);
  });
  test('r312 without a mount of your own means battle', () => expect(ref('r312', [4, 4, ...flee], ['escape']).starts).toEqual([S.first]));
});

describe('joining', () => {
  const party = (r: ReturnType<typeof ref>) => r.c.s.party.slice(1).map(c => c.terms);
  test('r331: paid, they want shares and are fickle', () => {
    const r = ref('r331', [], ['yes'], { amount: 5, foes: 2 });
    expect(r.value).toBe('joined');
    expect(party(r)).toMatchObject([{ type: 'share', fickle: true }, { type: 'share', fickle: true }]);
    expect(r.c.s.party[0].gold).toBe(5);
  });
  test('r331 refused: 3 is nothing, 4 is r321', () => {
    expect(ref('r331', [3], ['no'], { amount: 5 }).value).toBe('done');
    expect(ref('r331', [4], ['no', 'yes'], { amount: 5 }).c.s.party[0].gold).toBe(5);
  });
  test('r332: a group at 2 a day from tomorrow', () => {
    const r = ref('r332', [], ['yes'], { amount: 5, foes: 2 });
    const [a, b] = party(r);
    expect(a).toMatchObject({ type: 'wage', wage: 2, paidThroughDay: 1 });
    expect(a.groupId).toBeTruthy();
    expect(b.groupId).toBe(a.groupId);
  });
  test('r333: hire some, paying today', () => {
    const r = ref('r333', [], [2], { foes: 4 });
    expect([r.c.s.party.length, r.c.s.party[0].gold]).toEqual([3, 6]);
    expect(ref('r333', [4], [0], { foes: 2 }).value).toBe('done');
  });
  test('r334 and r335', () => {
    expect(party(ref('r334', []))).toMatchObject([{ type: 'free' }]);
    expect(party(ref('r335', [], ['yes']))).toMatchObject([{ type: 'escapee', leavesAtSettlement: true }]);
    expect(party(ref('r335', [], ['no']))).toEqual([]);
  });
  test('r336 and r337', () => {
    expect(party(ref('r336', [4]))).toHaveLength(1);
    expect(party(ref('r336', [5]))).toHaveLength(0);
    expect(party(ref('r337', [3]))).toHaveLength(1);
    expect(ref('r337', [4, 1]).value).toBe('done');
  });
  test('r338: wage 1 if you exceed the die, 2 if you equal it', () => {
    expect(party(ref('r338', [3], [1]))).toMatchObject([{ wage: 1 }]);
    expect(party(ref('r338', [4], [1]))).toMatchObject([{ wage: 2 }]);
    expect(party(ref('r338', [5]))).toEqual([]);
  });
  test('r339: let them go, or talk', () => {
    expect(ref('r339', [], ['no']).value).toBe('done');
    expect(party(ref('r339', [3], ['yes', 1]))).toMatchObject([{ wage: 2 }]);
    expect(ref('r339', [4, 3], ['yes']).value).toBe('done');
  });
  test('r340: a share, or trouble', () => {
    expect(party(ref('r340', [4], ['yes']))).toMatchObject([{ type: 'share' }]);
    expect(ref('r340', [5, 5], ['yes']).value).toBe('done');
    const r = ref('r340', [5, 1, 3, 3, ...flee], ['yes', 'escape']);
    expect(r.starts).toEqual([S.them]);
  });
  test('looters who are denied a share turn on you; mercenaries just leave', () => {
    const c = mkCtx([5]);
    c.s.party.push(mk({ terms: { type: 'share' } }));
    run(c, gainGold(c, 10, 'r225'), ['keep']);
    expect(c.s.party).toHaveLength(1);
    const d = mkCtx([]);
    d.s.party.push(mk({ terms: { type: 'share', fickle: true } }));
    run(d, gainGold(d, 10, 'r225'), ['keep']);
    expect(d.s.party).toHaveLength(1);
  });
});

describe('talking', () => {
  test('r341 always takes the rest of the day', () => {
    expect(ref('r341', [6, 6]).value).toBe('dayOver');
    expect(ref('r341', [2, 3], ['yes']).c.s.party[1].terms).toMatchObject({ fickle: true, leavesAtSettlement: true });
  });
  test('r341 on a 2: the assassin strikes only at you', () => {
    const c = mkCtx([1, 1, 1, 1, 3, 3, 4, 1]);
    c.s.party.push(mk({ id: 'pal' }));
    const enc: Encounter = { section: 'e003', foes: [mk({ id: 'foe', skill: 1, endurance: 9 })] };
    run(c, runRef(c, 'r341', enc), [{ prince: 'foe', pal: 'foe', foe: 'pal' }, 'escape']);
    expect([c.s.party[0].wounds, c.s.party[1].wounds]).toEqual([1, 0]);
  });
  test('r342', () => {
    expect(ref('r342', [3, 3]).value).toBe('done');
    expect(ref('r342', [3, 4], ['no']).value).toBe('done');
    expect(ref('r342', [6, 6, 4]).value).toBe('joined');
  });
});

describe('option tables', () => {
  const enc = (): Encounter => ({ section: 'e003', foes: [mk({ id: 'foe', skill: 1, endurance: 9 })] });
  test('an option that failed cannot be chosen again', () => {
    const c = mkCtx([3, 5, 4]); // evade 3: r317, which fails on a 5; talk 4: r339
    const r = run(c, encounter(c, enc()), ['evade', p => {
      expect((p as Extract<Prompt, { kind: 'choose' }>).options.map(o => [o.id, !!o.disabled])).toEqual([['talk', false], ['evade', true], ['fight', false]]);
      return 'talk';
    }, 'no']);
    expect(r.value).toBe('done');
  });
  test('modifiers are held to the ends of the table', () => {
    const c = mkCtx([6]);
    const r = run(c, encounter(c, enc(), { dieMods: () => [{ label: 'test', value: 3 }] }), ['evade']);
    expect(r.value).toBe('done'); // 6: r325
  });
  test('a shortcut skips the die', () => {
    const c = mkCtx([]);
    expect(run(c, encounter(c, enc(), { shortcuts: [{ id: 'x', label: 'Pass', ref: 'r325' }] }), ['x']).value).toBe('done');
  });
});

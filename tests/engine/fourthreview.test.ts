// Found by the fourth review, of b1bdc20.
import { describe, expect, test } from 'vitest';
import { mountsAfter } from '../../src/engine/events/aftermath.ts';
import { e053 } from '../../src/engine/events/meetings.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { audienceAction, coup, heirAction } from '../../src/engine/events/lords.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { mountedIds } from '../../src/engine/party.ts';
import { battle, runRef } from '../../src/engine/refs.ts';
import type { Answer, Flow, Mod, Prompt } from '../../src/engine/types.ts';
import { outlook } from '../../src/ui/outlook.ts';
import { mk, mkCtx } from './script.ts';

/** Plays until the end, or until `answer` gives undefined. Dice depend on what is rolled for. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer | undefined): Prompt[] {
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
      if (a === undefined) break;
      r = flow.next(a);
    }
  } catch (e) { if (!(e instanceof DayEnds || e instanceof GameOver)) throw e; }
  return seen;
}
const horse = (id: string, kind: 'horse' | 'pegasus' = 'horse') => ({ id, kind, starvedDays: 0 });
const says = (c: Ctx, text: string) => c.s.log.some(l => l.text.includes(text));
/** Picks the first of these that is offered, and strikes at whoever is in front. */
const pick = (...ids: string[]) => (p: Prompt): Answer | undefined =>
  p.kind === 'match' ? p.suggested : p.kind === 'amount' ? p.min : p.kind === 'choose' ? ids.find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.at(-1)!.id : undefined;

describe('those who run leave you the field (r220f)', () => {
  /** The first one the gas reaches flees, the others die. */
  const gas = () => { let n = 0; return (q: string) => (q.startsWith('The gas') && !n++ ? 5 : 1); };
  test('the heir is freed when a guard flees from the gas (e144, e190)', () => {
    const c = mkCtx([], { hex: '1611', possessions: ['e190'] });
    play(c, heirAction(c), gas(), pick('fight', 'yes'));
    expect([c.s.party.some(x => x.heir), c.s.hex]).toEqual([true, '1610']);
  });
  test('the way to the Baron is open when a bodyguard flees from it', () => {
    const c = mkCtx([], { hex: '1212', possessions: ['e190'] });
    c.s.party.push(mk({ heir: true }));
    const seen = play(c, coup(c), gas(), p => (p.kind === 'match' ? undefined : pick('yes')(p)));
    expect(seen.at(-1)).toMatchObject({ kind: 'match', theirs: [{ name: 'Baron of Huldra' }] });
  });

  /** Two enemies: one is killed, and that frightens the other. */
  const rout = (q: string) => (q.startsWith('Do they run') || q.startsWith('Cal Arath strikes') || q.startsWith('Escape') ? 6 : 1);
  const strong = (hex = '0704') => { const c = mkCtx([], { hex }); Object.assign(c.s.party[0], { endurance: 90 }); return c; };
  test('ghosts who are frightened away no longer guard the altar (e032)', () => {
    const c = strong();
    const seen = play(c, runSection(c, 'e032'), rout, pick('yes'));
    expect(says(c, 'The rest run away')).toBe(true);
    expect(seen.some(p => p.kind === 'choose' && p.text.includes('ancient altar'))).toBe(true);
  });
  test('the retainers gone, the family is next (e013)', () => {
    const c = strong();
    c.raid = true;
    play(c, runSection(c, 'e013'), rout, p => (p.kind === 'match' && p.theirs[0].name === 'Peasant family' ? undefined : pick('yes')(p)));
    expect([says(c, 'The rest run away'), c.s.log.some(l => l.section === 'r305' || l.text.includes('Do you strike first?'))]).toEqual([true, true]);
  });
  test('and so is their campsite yours (e053)', () => {
    const c = strong();
    c.band = { section: 'e051', foes: [mk({ name: 'Bandit 1' }), mk({ name: 'Bandit 2' })] };
    play(c, e053(c), q => (q.startsWith('Where') ? 2 : rout(q)), pick('fight', 'yes'));
    expect([says(c, 'The rest run away'), says(c, 'The campsite is yours')]).toEqual([true, true]);
  });
  test('but nobody who got away counts as killed', () => {
    const c = strong(), was: string[] = [];
    play(c, battle(c, { section: 'e050', foes: [mk(), mk()], *onCleared() { was.push('cleared'); }, *onKilled() { was.push('killed'); } }, 'weFirst'), rout, pick('yes'));
    expect(was).toEqual(['cleared']);
  });
  test('and nothing is won when everyone lies unconscious', () => {
    const c = mkCtx([]), was: string[] = [], out = { skill: 0, endurance: 9, wounds: 8 };
    c.s.party[0].wounds = 8;
    play(c, battle(c, { section: 'e050', foes: [mk(out)], *onCleared() { was.push('cleared'); }, *onKilled() { was.push('killed'); } }, 'weFirst'), () => 1, pick());
    expect(was).toEqual([]);
  });
});

describe('nobody rides while exhausted by the desert (e120)', () => {
  const meet = (ref: string, kind: 'horse' | 'pegasus', tired: boolean) => {
    const c = mkCtx([], { effects: tired ? [{ type: 'e120', untilDay: Infinity }] : [] });
    c.s.party[0].mount = horse('m', kind);
    play(c, runRef(c, ref, { section: 'e005', foes: [mk()] }), () => 1, p => (p.kind === 'match' ? undefined : pick()(p)));
    return [c.s.hex !== '0704', c.s.today.fought];
  };
  test.each([['r312', 'horse'], ['r313', 'pegasus']] as const)('%s', (ref, kind) => {
    expect(meet(ref, kind, false)).toEqual([true, false]);
    expect(meet(ref, kind, true)).toEqual([false, true]);
  });
  test('nor is it offered, or promised', () => {
    const c = mkCtx([], { effects: [{ type: 'e120', untilDay: Infinity }] });
    c.s.party[0].mount = horse('m');
    const [offer] = play(c, runSection(c, 'e005'), () => 1, () => undefined).filter(p => p.kind === 'choose');
    expect(offer.kind === 'choose' && offer.options.some(o => o.id === 'ride')).toBe(false);
    expect(outlook(c.s, [{ ref: 'r312', label: '', faces: 6, of: 6 }])[0].text).toMatch(/^a fight/);
  });
  test('those who fly by themselves still can', () => {
    const c = mkCtx([], { effects: [{ type: 'e120', untilDay: Infinity }] });
    c.s.party[0].mount = horse('m');
    c.s.party.push(mk({ id: 'eagle', flies: true }));
    expect(mountedIds(c.s)).toEqual(['eagle']);
  });
});

test('rolling again for an audience is the same attempt, with the same modifiers (r211, e158)', () => {
  const c = mkCtx([], { hex: '2018' });
  c.s.party[0].gold = 50;
  c.s.party.push(mk({ kind: 'magician' }));
  c.s.hexMemory['2018'] = { letter: true };
  const mods = (seen: Prompt[]) => seen.flatMap(p => (p.kind === 'roll' && p.purpose === 'Are you received?' ? [p.mods.map((m: Mod) => m.value)] : []));
  let dice = [2, 2, 2, 3]; // 4 is hostile guards, 5 a refusal
  expect(mods(play(c, audienceAction(c), () => dice.shift()!, pick('keep', 'yes')))).toEqual([[-2, 2], [-2, 2]]);
  dice = [2, 3];
  expect(mods(play(c, audienceAction(c), () => dice.shift()!, pick('keep', 'yes')))).toEqual([[-2]]); // the letter is used up
});

test('all failing mounts need their rest, also from a second time that day (e095)', () => {
  const tired = (action: string) => {
    const c = mkCtx([], { effects: ['a', 'b'].map(id => ({ type: 'e095', untilDay: 1, data: [id] })), spareMounts: ['a', 'b', 'fit'].map(id => horse(id)) });
    play(c, mountsAfter(c, action), () => 1, pick());
    return [c.s.spareMounts.map(m => m.id), c.s.effects, c.s.log.filter(l => l.section === 'e095').length];
  };
  expect(tired('travel')).toEqual([['fit'], [], 2]);
  expect(tired('rest')).toEqual([['a', 'b', 'fit'], [], 1]);
});

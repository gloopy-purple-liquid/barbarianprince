// Found by the review of the whole game on 2026-12-30.
import { describe, expect, test } from 'vitest';
import { fight } from '../../src/engine/combat.ts';
import { day, legalActions, watch } from '../../src/engine/day.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { follow } from '../../src/engine/travel.ts';
import type { Answer, Character, Flow, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

type Match = Extract<Prompt, { kind: 'match' }>;
/** Plays a flow with dice that depend on what is rolled for. Also when it ends the day or the game. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer): unknown {
  let purpose = '';
  c.rng = { die: () => die(purpose) };
  try {
    let r = flow.next(null);
    for (let i = 0; !r.done; i++) {
      if (i > 500) throw new Error('goes on for ever');
      const p: Prompt = r.value;
      purpose = p.kind === 'roll' ? p.purpose : '';
      r = flow.next(p.kind === 'roll' ? null : answer(p));
    }
    return r.value;
  } catch (e) { if (e instanceof DayEnds || e instanceof GameOver) return e; throw e; }
}
/** Every enemy falls at the first blow. */
const feeble = (p: Match) => { for (const f of p.theirs) Object.assign(f, { skill: 0, wounds: f.endurance - 1 }); return p.suggested; };

describe('the nerve gas bomb (e190)', () => {
  const dragon = (gas: number) => {
    const c = mkCtx([], { possessions: ['e190'] });
    play(c, runSection(c, 'e098'), q => (q.startsWith('Is the dragon') ? 3 : q.startsWith('The gas reaches') ? gas : 1), p => (p.kind === 'choose' && p.options.some(o => o.id === 'fight') ? 'fight' : 'yes'));
    return c.s.possessions;
  };
  test('a dragon that flees from the gas keeps its eye', () => expect(dragon(5)).toEqual([]));
  test('a dragon killed by the gas does not', () => expect(dragon(4)).toEqual(['dragonsEye']));
});

test('what a dead friend carried is lost if you flee, possessions too (r225)', () => {
  const c = mkCtx([]), pal = mk({ id: 'pal', endurance: 2, gold: 50, items: ['e186'] });
  c.s.possessions = ['e180'];
  c.s.party.push(pal);
  let rounds = 0;
  const r = play(c, fight(c, { section: 'e003', foes: [mk({ id: 'foe', name: 'Foe', skill: 9, endurance: 20 })], start: 'theyFirst' }),
    q => (q.startsWith('Foe') && rounds === 1 || q.startsWith('Escape') ? 6 : 1), p => (p.kind !== 'match' ? 'no' : rounds++ ? 'escape' : { ...p.suggested, foe: 'pal' }));
  expect([r, c.s.party.length, c.s.party[0].gold, c.s.possessions]).toEqual(['escaped', 1, 10, ['e180']]);
});

describe('the mark of Cain (e018)', () => {
  const audience = (hex: string, hidden = false) => {
    const c = mkCtx([], { hex, effects: [{ type: 'markOfCain', untilDay: Infinity }], ...(hidden ? { hexMemory: { [hex]: { hidden: { site: 'temple' as const, id: 'e066', open: true } } } } : {}) });
    return legalActions(c.s).find(a => a.id === 'audience')!.disabled;
  };
  test('closes the temples on the map', () => expect(audience('2018')).toBeTruthy());
  test('does not close a secret temple', () => expect(audience('0704', true)).toBeUndefined());
});

describe('a merchant in the party halves what the merchant of e128 asks (e048)', () => {
  const buy = (dice: number[], a: Answer, gold: number) => {
    const c = mkCtx(dice);
    c.s.party[0].gold = gold;
    c.s.party.push(mk({ haggles: true }));
    run(c, runSection(c, 'e128'), ['stop', a]);
    return c.s;
  };
  test('for a pegasus', () => { const s = buy([1, 1], 'yes', 30); expect([s.party[0].gold, s.spareMounts.length]).toEqual([5, 1]); });
  test('for food', () => { const s = buy([3, 3], 8, 10); expect([s.party[0].gold, s.food]).toEqual([8, 8]); });
});

test('following someone into the hex of the Goblin King’s keep means capture (e054)', () => {
  const c = mkCtx([1], { hexMemory: { '0703': { keep: true } } });
  expect(() => run(c, follow(c, 'e052'))).toThrow(DayEnds);
  expect([c.s.hex, c.s.captive?.how]).toEqual(['0703', 'e061']);
});

test('500 gold gained on the last evening still wins', () => {
  const c = mkCtx([], { day: 70, hex: '0101', possessions: ['rocsBeak'] });
  c.s.party[0].gold = 470;
  play(c, watch(c, day(c)), () => 1, p => {
    if (p.kind === 'amount') return 0;
    const ids = (p as Extract<Prompt, { kind: 'choose' }>).options.filter(o => !o.disabled).map(o => o.id);
    return p.sectionId === 'r203' ? 'news' : p.sectionId === 'e099' ? 'yes' : ids.includes('none') ? 'none' : 'no';
  });
  expect(c.s.party[0].gold).toBeGreaterThanOrEqual(500);
  expect(c.s.result?.won).toBe(true);
});

test('through a portal behind the golem’s gate you leave your party for good (e036, e046)', () => {
  const c = mkCtx([], { portals: 1, day: 40 });
  c.s.party[0].mount = { id: 'h', kind: 'horse', starvedDays: 0 };
  c.s.spareMounts = [{ id: 'spare', kind: 'horse', starvedDays: 0 }];
  c.s.party.push(mk({ id: 'pal' }), mk({ id: 'love', love: true }));
  const r = play(c, runSection(c, 'e036'), q => (q.includes('beyond the gate') ? 5 : 1), p => (p.kind === 'match' ? feeble(p) : p.sectionId === 'e046' ? 'yes' : 'no'));
  expect([r, c.s.day, c.s.portals]).toEqual(['dayOver', 38, 2]);
  expect([c.s.party.map((x: Character) => x.id), c.s.party[0].mount, c.s.spareMounts, c.s.lostLove?.id]).toEqual([['prince'], null, [], 'love']);
});

test('the mirror image has as many hydra’s teeth as you, in one box (e047, e141)', () => {
  const c = mkCtx([], { possessions: ['e141'], teeth: 5 });
  play(c, runSection(c, 'e047'), () => 1, p => (p.kind === 'match' ? feeble(p) : 'no'));
  expect([c.s.teeth, c.s.possessions]).toEqual([10, ['e141']]);
});
test('its teeth are yours even if you scattered your own against it', () => {
  const c = mkCtx([], { possessions: ['e141'], teeth: 5 });
  c.s.party.push(mk()); // the teeth are no help in a fight you take on alone
  play(c, runSection(c, 'e047'), () => 1, p => (p.kind === 'match' ? feeble(p) : 'yes'));
  expect(c.s.log.some(l => l.text.startsWith('5 undead warriors rise'))).toBe(true);
  expect([c.s.teeth, c.s.possessions]).toEqual([5, ['e141']]);
});

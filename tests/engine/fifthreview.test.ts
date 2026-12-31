// Found by the fifth review, of 328c6b3.
import { describe, expect, test } from 'vitest';
import { fight } from '../../src/engine/combat.ts';
import { day } from '../../src/engine/day.ts';
import { evening } from '../../src/engine/evening.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { travelAction } from '../../src/engine/travel.ts';
import type { Answer, Flow, GameState, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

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

test('running from the mob at dawn takes the rest of the day (e009, r218)', () => {
  const c = mkCtx([], { day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e009', hex: '0704' } }] });
  const seen = play(c, day(c), q => (q.startsWith('Does a mob') ? 5 : q.startsWith('Escape') ? 6 : 3), p => (p.kind === 'match' ? 'escape' : p.kind === 'choose' ? p.options.at(-1)!.id : p.kind === 'amount' ? p.min : undefined));
  expect(c.s.hex).toBe('0804');
  expect(seen.some(p => p.kind === 'choose' && p.sectionId === 'r203')).toBe(false);
  expect(c.s.day).toBe(6);
  expect(c.s.party[0].starvedDays).toBe(1); // supper was still to be found
});

describe('a guide who gets you lost (r205a, r228)', () => {
  const lost = (loves: number) => {
    const c = mkCtx();
    for (let i = 0; i < loves; i++) c.s.party.push(mk({ id: `l${i}`, name: `Love ${i}`, love: true, guide: i === 0 }));
    const seen = play(c, travelAction(c), q => (q.startsWith('Lost') || q.includes('desert') ? 6 : q.includes('for love') ? 3 : 1), p => (p.kind === 'hex' ? p.hexes.find(h => h.lost !== null && !h.note)!.id : undefined));
    return { party: c.s.party.length, asked: rolled(seen, 'desert'), stays: rolled(seen, 'stay for love') };
  };
  test('your true love never deserts', () => expect(lost(1)).toEqual({ party: 2, asked: false, stays: false }));
  test('a rival stays on a 3 or more', () => expect(lost(2)).toEqual({ party: 3, asked: true, stays: true }));
});

test('knocked out before you could run, you do not escape (r221b)', () => {
  const c = mkCtx([3, 3]);
  c.s.party[0].wounds = 7;
  const flow = fight(c, { section: 'e003', foes: [mk({ name: 'Foe', skill: 8, endurance: 9 })], start: 'theyFirst' });
  expect(() => run(c, flow, ['escape'])).toThrow('ran out of answers');
  expect(c.s.party[0].wounds).toBe(8);
});

describe('days in jail', () => {
  const sick = { type: 'r227', untilDay: Infinity, data: { by: 'prince', k: 2 } };
  const jailed = (state: Partial<GameState>, morning: number) => {
    const c = mkCtx([], { day: 5, captive: { how: 'e061', days: 0 }, ...state });
    play(c, day(c), q => (q.startsWith('Another morning') ? morning : 2), () => undefined);
    return c.s;
  };
  test('plague dust does not wait for you to come out (r227)', () => expect(jailed({ effects: [sick] }, 2).party[0].wounds).toBe(2));
  test('nor on a day cut short', () => {
    const c = mkCtx([], { effects: [sick, { type: 'dawn', untilDay: 1, data: { id: 'e060' } }] });
    play(c, day(c), () => 2, () => undefined); // too poor for the fine, so into prison (e063)
    expect([c.s.captive?.how, c.s.party[0].wounds]).toEqual(['e063', 2]);
  });
  test('the necklace brings you back a free man (e192)', () => {
    const s = jailed({ possessions: ['e192'] }, 6);
    expect([s.captive, s.result, s.party[0].endurance]).toEqual([null, null, 8]);
  });
});

test('no hydra’s teeth once the cat is gone (e076, e141)', () => {
  const c = mkCtx([], { possessions: ['e141'], teeth: 5 });
  c.s.party.push(mk({ id: 'f', name: 'Fred', endurance: 1, skill: 1 }));
  const seen = play(c, runSection(c, 'e076'), () => 6, p => (p.kind === 'choose' ? (p.options.find(o => o.id === 'f') ?? p.options[1]).id : p.kind === 'match' ? p.suggested : undefined));
  expect(seen.filter(p => p.sectionId === 'e141')).toHaveLength(1);
});

describe('over the river, the road on the near bank is out of reach (r205d)', () => {
  const go = (acrossRiver: string[] | null, to: string) => {
    const c = mkCtx([], { hex: '1318', acrossRiver });
    const seen = play(c, travelAction(c), () => 1, p => (p.kind === 'hex' ? to : undefined)), p = seen.find(p => p.kind === 'hex')!;
    return { hex: c.s.hex, note: p.kind === 'hex' && p.hexes.find(h => h.id === to)!.note, odds: p.kind === 'hex' && p.hexes.find(h => h.id === to)!.lost, river: rolled(seen, 'Lost crossing'), road: rolled(seen, 'Road event'), lost: rolled(seen, 'Lost?') };
  };
  test('you cross back first, and then follow it', () => expect(go(['1418'], '1317')).toEqual({ hex: '1317', note: 'across the river', odds: null, river: true, road: true, lost: false }));
  test('and no longer count as on the road while you cross', () => {
    const c = mkCtx([], { hex: '1318', acrossRiver: ['1418'] });
    c.s.today.byRoad = true;
    play(c, travelAction(c), q => (q.startsWith('Lost crossing') ? 6 : 1), p => (p.kind === 'hex' ? '1317' : undefined));
    expect(c.s.today.byRoad).toBe(false);
  });
  test('from the near bank nothing changes', () => expect(go(null, '1317')).toEqual({ hex: '1317', note: 'by road', odds: null, river: false, road: true, lost: false }));
  test('nor does the bridge', () => expect(go(null, '1319')).toEqual({ hex: '1319', note: 'by road', odds: null, river: false, road: true, lost: false }));
});

test('feed for a mount does not double at the temple in the desert (r215)', () => {
  const c = mkCtx([], { hex: '1309', food: 9, spareMounts: [{ id: 'm', kind: 'horse', starvedDays: 0 }] });
  const seen = play(c, evening(c), () => 1, p => (p.kind === 'choose' ? p.options[0].id : p.kind === 'amount' ? p.min : undefined));
  const feed = seen.find(p => p.kind === 'choose' && p.text === 'Your mounts must be fed.');
  expect(feed?.kind === 'choose' && feed.options.map(o => o.label)).toEqual(['Buy feed for 1 mount (1 gold)', 'Give them 2 of your 9 food', 'Let them go hungry']);
});

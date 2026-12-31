// Found by the review of the whole game on 2026-12-30.
import { describe, expect, test } from 'vitest';
import { board } from '../../src/engine/board.ts';
import { fight } from '../../src/engine/combat.ts';
import { day, legalActions, watch } from '../../src/engine/day.ts';
import { sellTrophies } from '../../src/engine/evening.ts';
import { dawn } from '../../src/engine/events/aftermath.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { bury, strip } from '../../src/engine/party.ts';
import { cacheAction } from '../../src/engine/town.ts';
import { follow, moveTo } from '../../src/engine/travel.ts';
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

// Found by the second review, of a84c3c3.
test('fleeing from a gas bomb leaves the dead behind, with what they carried (e190, r225)', () => {
  const c = mkCtx([]);
  c.s.party.push(mk({ id: 'pal', name: 'Pal', gold: 50, items: ['e186'] }));
  const r = play(c, fight(c, { section: 'e007', foes: [mk({ name: 'Elf', items: ['e190'] })], start: 'theySurprise' }), q => (q.includes('reaches Cal') ? 5 : 1), () => 'no');
  expect([r, c.s.party.length, c.s.party[0].gold, c.s.possessions]).toEqual(['escaped', 1, 10, []]);
});

test('a hidden town remembers a killing, also when the rest run away (e070)', () => {
  const c = mkCtx([], { hexMemory: { '0704': { hidden: { site: 'town', id: 'e070', open: true } } } });
  const foes = [1, 2].map(i => mk({ id: 'f' + i, name: 'Foe ' + i, skill: 0, wounds: 3 }));
  const r = play(c, fight(c, { section: 'e050', foes, start: 'weFirst' }), q => (q.startsWith('Do they run') ? 6 : 1), p => (p.kind === 'match' ? p.suggested : 'yes'));
  expect([r, c.s.hexMemory['0704'].shunned]).toEqual(['routed', true]);
});

test('waiting for an audience takes no longer after going back in time (e046)', () => {
  const c = mkCtx([], { day: 20, hexMemory: { '1212': { audience: { until: 22 } } } });
  play(c, runSection(c, 'e046'), q => (q.startsWith('How many days back') ? 6 : 1), p => (p.kind === 'match' ? feeble(p) : 'yes'));
  expect(c.s.day).toBe(20); // nobody here knows the portal
  c.s.portals = 1;
  play(c, runSection(c, 'e046'), q => (q.startsWith('How many days back') ? 6 : 1), p => (p.kind === 'match' ? feeble(p) : 'yes'));
  expect([c.s.day, c.s.hexMemory['1212'].audience]).toEqual([8, { until: 10 }]);
});

describe('wild horses not trained the next day are lost (e077)', () => {
  const herd = () => ({ day: 5, spareMounts: [{ id: 'wild', kind: 'horse' as const, starvedDays: 0 }], effects: [{ type: 'e077', untilDay: 5, data: ['wild'] }] });
  test('also when the arch skips days (e045)', () => {
    const c = mkCtx([], { ...herd(), hexMemory: { '0704': { arch: true } } });
    c.s.party.push(mk({ kind: 'magician' }));
    play(c, day(c), () => 1, p => (p.kind === 'choose' ? (p.options.find(o => o.id === 'arch') ?? p.options.find(o => o.id === 'yes') ?? p.options.at(-1)!).id : p.kind === 'hex' ? '0705' : p.kind === 'amount' ? p.min : null));
    expect(c.s.log.some(l => l.text.includes('half tamed'))).toBe(true);
    expect(c.s.spareMounts).toEqual([]);
  });
  test('also when you spend the night in jail (e060)', () => {
    const c = mkCtx([], { ...herd(), hex: '2018' }), gods = [2, 3]; // 5 with two dice: arrested
    play(c, day(c), q => (q.startsWith('How grave') ? 5 : q.startsWith('How do the gods') ? gods.shift()! : 1), p => (p.kind === 'choose' ? (p.options.find(o => o.id === 'offering') ?? p.options[0]).id : null));
    expect(c.s.log.some(l => l.text.startsWith('A minor offence'))).toBe(true);
    expect(c.s.spareMounts).toEqual([]);
  });
});

test('your true love looks for you, also after the golem killed you and the necklace brought you back (e036, e192)', () => {
  const c = mkCtx([], { possessions: ['e192'] });
  c.s.party.push(mk({ id: 'love', name: 'Love', love: true }));
  c.s.party[0].wounds = 8;
  const r = play(c, runSection(c, 'e036'), q => (q.startsWith('Golem') ? 6 : 1), p => (p.kind === 'match' ? p.suggested : 'no'));
  expect([r instanceof DayEnds, c.s.party.length, c.s.lostLove?.id]).toEqual([true, 1, 'love']);
});

test('sunstroke is over by the next morning, also after a night in jail (e121, e060)', () => {
  const c = mkCtx([], { hex: '2018' }), pal = mk({ sunstruck: true }), gods = [2, 3];
  c.s.party.push(pal);
  play(c, day(c), q => (q.startsWith('How grave') ? 5 : q.startsWith('How do the gods') ? gods.shift()! : 1), p => (p.kind === 'choose' ? (p.options.find(o => o.id === 'offering') ?? p.options[0]).id : null));
  expect([c.s.log.some(l => l.text.startsWith('A minor offence')), c.s.party.includes(pal), pal.sunstruck]).toEqual([true, true, undefined]);
});

describe('a raft is yours until you do something else (r213)', () => {
  const side = board.rivers.find(r => r.every(h => !board.hexes[h].site))!;
  const after = (action: string) => {
    const c = mkCtx([], { hex: side[0], raft: [...side], food: 50 });
    play(c, day(c), () => 1, p => (p.kind === 'choose' ? (p.options.find(o => o.id === action) ?? p.options.find(o => !o.disabled)!).id : p.kind === 'hex' ? p.hexes[0].id : p.kind === 'amount' ? p.min : null));
    return c.s.raft;
  };
  test('resting gives it up', () => expect(after('rest')).toBeNull());
  test('travelling on it does not', () => expect(after('raft')).not.toBeNull());
  test('thinking better of a journey does not', () => {
    const c = mkCtx([], { hex: side[0], raft: [...side], food: 500 });
    let asked = 0;
    const flow = day(c);
    c.rng = { die: () => 1 };
    let r = flow.next(null);
    for (; !r.done && asked < 2; ) {
      const p: Prompt = r.value;
      if (p.kind === 'choose' && p.sectionId === 'r203') { if (++asked === 2) break; r = flow.next('travel'); } else r = flow.next(p.kind === 'roll' ? null : 'stay');
    }
    expect([asked, c.s.raft]).toEqual([2, side]);
  });
});

describe('hydra’s teeth are where their box is (e141, r214)', () => {
  const buried = () => { const c = mkCtx([], { possessions: ['e141'], teeth: 5 }); bury(c, 0, ['e141']); return c; };
  test('hidden in a cache they do not fight', () => expect(buried().s.teeth).toBe(0));
  test('they come back with the box, also if you were robbed meanwhile, and join those you found since', () => {
    for (const [now, teeth] of [[0, 5], [3, 8]]) {
      const c = buried();
      strip(c.s);
      if (now) Object.assign(c.s, { teeth: now, possessions: ['e141'] });
      play(c, cacheAction(c), () => 1, () => null);
      expect([c.s.teeth, c.s.possessions]).toEqual([teeth, ['e141']]);
    }
  });
});

test('the lord’s daughter brings nothing if she does not come (e154)', () => {
  const leave = (lose: boolean) => {
    const c = mkCtx([], { hex: '1212' });
    // She loves you, and the second roll refuses you.
    let seen = false;
    play(c, runSection(c, 'e154'), q => { if (q.startsWith('What does the daughter')) { seen = true; return 6; } return 1; }, p => (p.kind === 'choose' ? p.options.at(-1)!.id : null));
    expect([seen, c.s.party.length]).toEqual([true, 2]);
    if (lose) c.s.party.pop();
    play(c, moveTo(c, '1213', 'r204'), () => 1, () => null);
    return [c.s.wanted, c.s.spareMounts.length, c.s.effects.some(e => e.type === 'elope')];
  };
  expect(leave(false)).toEqual([true, 2, false]);
  expect(leave(true)).toEqual([false, 0, false]);
});

describe('those who want a share get one of all new gold (r331, r340)', () => {
  const asked = (c: Ctx, flow: Flow<unknown>) => { let n = 0; play(c, flow, () => 6, p => (p.kind === 'choose' && p.options.some(o => o.id === 'share') ? (n++, 'share') : 'yes')); return [n, ...c.s.party.map(x => x.gold)]; };
  test('of a lord’s gift (e151)', () => {
    const c = mkCtx([], { day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e151', hex: '0704' } }] });
    c.s.party.push(mk({ terms: { type: 'share' } }));
    expect(asked(c, dawn(c))).toEqual([1, 310, 300]);
    expect(c.s.effects.map(e => e.type)).toEqual(['escort']);
  });
  test('of a trophy sold (e057)', () => {
    const c = mkCtx([], { possessions: ['trollskin'] });
    c.s.party.push(mk({ terms: { type: 'share' } }));
    expect(asked(c, sellTrophies(c))).toEqual([1, 35, 25]);
  });
});

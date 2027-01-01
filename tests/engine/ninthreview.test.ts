// Found by the ninth review, of 8730769.
import { describe, expect, test } from 'vitest';
import { allHexes, allSites, hexInfo, nearest, nearestSettlement, neighbors, riverBetween } from '../../src/engine/board.ts';
import { fight } from '../../src/engine/combat.ts';
import { day } from '../../src/engine/day.ts';
import { evening, inTown } from '../../src/engine/evening.ts';
import { dawn } from '../../src/engine/events/aftermath.ts';
import { portalAction } from '../../src/engine/events/delves.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver, type Ctx } from '../../src/engine/flow.ts';
import { removeFromParty } from '../../src/engine/party.ts';
import { transport } from '../../src/engine/places.ts';
import { newsAction } from '../../src/engine/town.ts';
import { landing, moveTo } from '../../src/engine/travel.ts';
import type { Answer, Flow, Hidden, Mount, Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx } from './script.ts';

/** Plays until the end, or until `answer` gives undefined. Dice depend on what is rolled for. */
function play(c: Ctx, flow: Flow<unknown>, die: (purpose: string) => number, answer: (p: Prompt) => Answer | undefined = take()): Prompt[] {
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
      if (a === undefined) return seen;
      r = flow.next(a);
    }
  } catch (e) { if (!(e instanceof DayEnds || e instanceof GameOver)) throw e; }
  return seen;
}
/** The first of these on offer, or else the first option. */
const take = (...ids: string[]) => (p: Prompt): Answer | undefined => (p.kind === 'match' ? p.suggested : p.kind === 'amount' ? p.min
  : p.kind === 'choose' ? ids.find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.find(o => !o.disabled)!.id : undefined);
const mount = (id: string, kind: Mount['kind'] = 'horse', starvedDays = 0): Mount => ({ id, kind, starvedDays });
const wild = allHexes.find(h => !hexInfo(h).site && hexInfo(h).terrain === 'forest' && neighbors(h).length === 6 && !neighbors(h).some(n => riverBetween(h, n) || hexInfo(n).site))!;
const far = allHexes.find(h => nearestSettlement(h).distance > 3)!;

describe.each(['e016', 'e035'])('%s: you keep the mount you ride', id => {
  const after = (spare: Mount[], own: Mount | null = null) => {
    const c = mkCtx([], { spareMounts: spare });
    c.raid = true;
    c.s.party[0].mount = own;
    c.s.party[0].endurance = 20;
    c.s.party.push(mk());
    play(c, runSection(c, id), () => 2);
    return [c.s.party.length, c.s.party[0].mount?.id, c.s.spareMounts.map(m => m.id)];
  };
  test('one that you bought', () => expect(after([mount('a')])).toEqual([1, undefined, ['a']]));
  test('the best one, and no others', () => expect(after([mount('thin', 'pegasus', 1), mount('a'), mount('wings', 'pegasus')])).toEqual([1, undefined, ['wings']]));
  test('your own, and no spare ones', () => expect(after([mount('b')], mount('a'))).toEqual([1, 'a', []]));
  test('on foot you have none', () => expect(after([])).toEqual([1, undefined, []]));
});

describe('hydra’s-tooth warriors only fight (e141)', () => {
  /** The ogre knocks the Prince out, and the next round is not fought. */
  const down = (carry: number, ...friends: ReturnType<typeof mk>[]) => {
    const c = mkCtx([], { possessions: ['e141'], teeth: 4 });
    Object.assign(c.s.party[0], { endurance: 3, wounds: 1, gold: 100 });
    c.s.party.push(...friends);
    const seen = play(c, fight(c, { section: 'e017', foes: [mk({ name: 'Ogre', skill: 5, endurance: 30 })], start: 'theyFirst' }),
      q => (/Ogre strikes/.test(q) ? 3 : /carry you/.test(q) ? carry : 1), p => (p.kind === 'match' && c.s.party[0].wounds >= 2 ? undefined : take('yes')(p)));
    const last = seen.at(-1)!;
    return { s: c.s, asked: seen.filter(p => p.kind === 'roll' && /carry you/.test(p.purpose)).length, escape: last.kind === 'match' && last.canEscape };
  };
  const teeth = (s: Ctx['s']) => s.party.filter(c => c.tooth).length;
  test('they do not rob you when you fall, nor carry you away', () => {
    const { s, asked, escape } = down(1);
    expect([s.party[0].wounds, asked, s.party[0].gold, teeth(s), escape]).toEqual([2, 0, 100, 4, false]);
  });
  test('they fight on when your followers leave you', () => {
    const { s, asked, escape } = down(1, mk({ id: 'pal', endurance: 20 }));
    expect([asked, s.party[0].gold, s.party.some(c => c.id === 'pal'), teeth(s), escape]).toEqual([1, 0, false, 4, false]);
  });
  test('loyal followers can still carry you out', () => {
    const { s, asked, escape } = down(6, mk({ id: 'pal', endurance: 20 }));
    expect([asked, s.party[0].gold, teeth(s), escape]).toEqual([1, 100, 4, true]);
  });
});

describe('prisoners are fed (r216, e060 to e063)', () => {
  const hungry = (how?: 'e061' | 'e062' | 'e063') => {
    const c = mkCtx();
    c.s.party[0].starvedDays = 3;
    if (how) c.s.captive = { how, days: 0 };
    return c;
  };
  test.each(['e061', 'e062', 'e063'] as const)('%s: each day takes away one day of hunger', how => {
    const c = hungry(how);
    c.s.party.push(mk({ id: 'pal', starvedDays: 1 }));
    play(c, day(c), () => 3);
    play(c, day(c), () => 3);
    expect(c.s.party.map(x => x.starvedDays)).toEqual([1, 0]);
  });
  test.each(['e061', 'e062', 'e063'])('%s: also the day you are locked up', id => {
    const c = hungry();
    play(c, runSection(c, id), () => 3);
    expect(c.s.party[0].starvedDays).toBe(2);
  });
  test('not if you have had your supper', () => {
    const c = hungry();
    c.s.today.peopleServed = true;
    play(c, runSection(c, 'e063'), () => 3);
    expect(c.s.party[0].starvedDays).toBe(3);
  });
  test('a night in jail feeds the mounts too', () => {
    const c = hungry();
    c.s.spareMounts = [mount('a', 'horse', 2)];
    play(c, runSection(c, 'e060'), () => 6);
    expect([c.s.party[0].starvedDays, c.s.spareMounts[0].starvedDays]).toEqual([2, 0]);
  });
  test('the day you escape, supper is yours to find', () => {
    const c = hungry('e063');
    play(c, day(c), () => 1);
    expect(c.s.party[0].starvedDays).toBe(4);
  });
});

describe('fugitives leave when you find a hidden settlement (r335, e048)', () => {
  const finds = (id: string, state = {}, love = false) => {
    const c = mkCtx([], { hex: wild, ...state });
    c.s.party.push(mk({ id: 'esc', love, terms: { type: 'free', leavesAtSettlement: true } }), mk({ id: 'pal' }));
    play(c, runSection(c, id), q => (/Whose home/.test(q) ? 6 : 1));
    return c.s.party.map(x => x.id);
  };
  test.each(['e059', 'e065', 'e066', 'e068', 'e070', 'e165', 'e166'])('%s', id => expect(finds(id)).toEqual(['prince', 'pal']));
  test.each(['e066', 'e165', 'e166'])('%s, when its doors open again', id => {
    const hidden = { site: 'town', id, open: false } as Hidden;
    expect(finds(id, { hexMemory: { [wild]: { hidden } } })).toEqual(['prince', 'pal']);
  });
  test('not in ruins', () => expect(finds('e064')).toContain('esc'));
  test('not out of love', () => expect(finds('e065', {}, true)).toContain('esc'));
  test('not when you are lost, and only at its edge (r205)', () => {
    const c = mkCtx([], { hex: wild });
    c.s.today.lost = neighbors(wild).find(h => !hexInfo(h).site)!;
    c.s.party.push(mk({ id: 'esc', terms: { type: 'free', leavesAtSettlement: true } }));
    play(c, runSection(c, 'e065'), () => 1);
    expect(c.s.party.length).toBe(2);
    play(c, moveTo(c, c.s.today.lost!, 'r204'), () => 1);
    expect(c.s.party.length).toBe(1);
  });
});

describe('constables come from hidden settlements too (e050)', () => {
  const met = (hexMemory: Ctx['s']['hexMemory'], hex = far) => {
    const c = mkCtx([], { hex, hexMemory });
    const seen = play(c, runSection(c, 'e050'), () => 3, () => undefined), last = seen.at(-1);
    return { rolls: seen.length, text: c.s.trail.at(-1), last };
  };
  const hidden = (site: Hidden['site'], open = true): Hidden => ({ site, id: site === 'ruins' ? 'e064' : 'e165', open });
  test('in the town itself', () => expect(met({ [far]: { visited: true, hidden: hidden('town') } }).rolls).toBeGreaterThan(0));
  test('near one that has closed its doors', () => expect(met({ [neighbors(far)[0]]: { hidden: hidden('town', false) } }).rolls).toBeGreaterThan(0));
  test('not from ruins', () => expect(met({ [far]: { hidden: hidden('ruins') } }).rolls).toBe(0));
  test('nor where there is nothing', () => expect(met({}).rolls).toBe(0));
  const near = allHexes.find(h => !hexInfo(h).site && nearestSettlement(h).distance === 2 && !['0101', '1501'].includes(nearestSettlement(h).id))!;
  test.each([[true, 'never been there'], [false, 'known at the nearest settlement']])('the nearest one counts, hidden here: %s', (here, label) => {
    const c = mkCtx([], { hex: near, hexMemory: { [nearestSettlement(near).id]: { visited: true }, ...(here ? { [near]: { hidden: hidden('town') } } : {}) } });
    const seen = play(c, runSection(c, 'e050'), () => 3, take('negotiate', 'talk'));
    expect(seen.flatMap(p => (p.kind === 'roll' ? p.mods.map(m => m.label) : []))).toContain(label);
  });
  test('a defiled temple sends none (r212)', () => {
    const printed = (['town', 'castle', 'temple'] as const).flatMap(allSites), others = (h: string) => printed.filter(x => x !== h);
    const t = allSites('temple').find(h => allHexes.some(x => nearestSettlement(x, [h]).distance <= 3 && nearestSettlement(x, others(h)).distance > 3))!, all = others(t);
    const by = allHexes.find(h => nearestSettlement(h, [t]).distance <= 3 && nearestSettlement(h, all).distance > 3)!;
    expect([met({}, by).rolls > 0, met({ [t]: { abandoned: true } }, by).rolls]).toEqual([true, 0]);
  });
});

describe('a defiled temple has no High Priest (r212)', () => {
  const town = allSites('town')[0], temples = allSites('temple'), gone = nearest(town, temples), next = nearest(town, temples.filter(t => t !== gone));
  const defiled = () => mkCtx([], { hex: town, hexMemory: { [gone]: { abandoned: true, noAudience: true } } });
  test('no letter to him (e156)', () => {
    const c = defiled();
    c.s.party.push(mk({ kind: 'priest' }));
    const p = play(c, runSection(c, 'e156'), () => 6, () => undefined).at(-1)!, ids = p.kind === 'choose' ? p.options.map(o => o.id) : [];
    expect([ids.includes(gone), ids.includes(next)]).toEqual([false, true]);
  });
  test('no rumour of rites there (r209)', () => {
    const c = defiled();
    play(c, newsAction(c), () => 2, take('no'));
    expect([c.s.hexMemory[gone].offeringBonus, c.s.hexMemory[next]?.offeringBonus]).toEqual([undefined, 1]);
  });
  test('the alcove sends you to another (e042)', () => {
    const c = defiled();
    c.s.party.push(mk({ kind: 'magician' }));
    play(c, runSection(c, 'e042'), q => (/grave/.test(q) ? 4 : 1), take('e155'));
    expect(c.s.hex).toBe(next);
  });
  test('nor do you meet him on the road (e130)', () => {
    const c = defiled();
    play(c, runSection(c, 'e130'), q => (/grave/.test(q) ? 4 : /^Who|identity|lord/i.test(q) ? 4 : 3), take('talk'));
    expect([c.s.captive?.how, c.s.hex]).toEqual(['e063', next]);
  });
});

describe('the lord’s escort rides with you on the day you leave (e151)', () => {
  const castle = '0323', escort = () => ({ type: 'escort', untilDay: Infinity, data: castle });
  const left = (c: Ctx) => c.s.effects.some(e => e.type === 'escort');
  /** Plays the day up to the first prompt after the action is chosen. */
  const begin = (action: string, state = {}) => {
    const c = mkCtx([], { hex: castle, food: 50, effects: [escort()], ...state });
    c.s.party.push(mk({ kind: 'magician', endurance: 20 }));
    let chosen = false;
    play(c, day(c), () => 1, p => (chosen ? undefined : p.kind === 'choose' && p.sectionId === 'r203' ? (chosen = true, take(action)(p)) : take()(p)));
    return c;
  };
  test('by land', () => expect(begin('travel').s.today.escorted).toBe(true));
  test('by raft', () => expect(begin('raft', { raft: [castle, neighbors(castle)[0]] }).s.today).toMatchObject({ action: 'raft', escorted: true }));
  test('through the arch', () => expect(begin('arch', { hexMemory: { [castle]: { arch: true } } }).s.today).toMatchObject({ action: 'arch', escorted: true }));
  test('with the elves', () => expect(begin('elves', { day: 5, effects: [escort(), { type: 'elves', untilDay: 5, data: 3 }] }).s.today).toMatchObject({ action: 'elves', escorted: true }));
  test('not while you stay', () => {
    const c = begin('rest');
    expect([c.s.today.escorted, left(c)]).toEqual([false, true]);
  });
  test('it is gone once you have left, however you did', () => {
    const c = mkCtx([], { hex: castle, effects: [escort()] });
    play(c, moveTo(c, castle, 'r204'), () => 1);
    expect(left(c)).toBe(true);
    play(c, moveTo(c, neighbors(castle)[0], 'r218'), () => 1);
    expect(left(c)).toBe(false);
    const jailed = mkCtx([], { hex: castle, effects: [escort()] });
    transport(jailed.s, '0109');
    expect(left(jailed)).toBe(false);
  });
  test('it cannot come through the gateway (e046)', () => {
    const c = mkCtx([], { hex: castle, effects: [escort()] });
    c.s.today.escorted = true;
    const seen = play(c, portalAction(c), () => 1, () => undefined);
    expect([seen.at(-1)?.kind === 'match' || seen.length > 0, c.s.kills, left(c), c.s.today.escorted]).toEqual([true, 0, false, false]);
  });
  test('nor is there one if you are not there in the morning', () => {
    const c = mkCtx([], { day: 5, effects: [{ type: 'dawn', untilDay: 5, data: { id: 'e151', hex: castle } }] });
    play(c, dawn(c), () => 2);
    expect([c.s.party[0].gold, left(c)]).toEqual([210, false]);
  });
});

describe('a night in the eagles’ lair is not a night on the ground (e115, e117)', () => {
  const town = allSites('town')[1];
  const above = (memory = {}) => {
    const c = mkCtx([], { hex: town, hexMemory: { [town]: { lair: true, ...memory } } });
    c.s.party.push(mk({ id: 'pal' }), mk({ id: 'guide', kind: 'eagle', flies: true, terms: { type: 'free', leavesForNight: true } }));
    c.s.spareMounts = [mount('a', 'pegasus')];
    c.s.today.flew = true;
    return c;
  };
  test('no rooms or stables, and the eagle guide stays', () => {
    const c = above();
    play(c, landing(c), () => 1, take('lair'));
    const seen = play(c, evening(c), () => 6, take('none'));
    expect([inTown(c.s), seen.some(p => p.sectionId === 'r217'), c.s.party.length]).toEqual([false, false, 3]);
  });
  test('landing elsewhere is a night in town', () => {
    const c = above();
    play(c, landing(c), () => 1, take('land'));
    expect(inTown(c.s)).toBe(true);
  });
  test('the Goblin keep below does not notice', () => {
    const c = mkCtx([], { hex: neighbors(wild)[0], food: 3, spareMounts: [mount('a', 'pegasus')], hexMemory: { [wild]: { lair: true, keep: true } } });
    play(c, day(c), () => 1, p => (p.kind === 'hex' ? (c.s.hex === wild ? 'stop' : wild) : take('travel', 'fly', 'air', 'lair')(p)));
    expect([c.s.hex, c.s.captive, c.s.today.atLair]).toEqual([wild, null, true]);
  });
  test.each(['e115', 'e117'])('%s: nor when the eagles take you there', id => {
    const c = mkCtx([], { hex: wild });
    for (const h of neighbors(wild)) c.s.hexMemory[h] = { keep: true };
    play(c, runSection(c, id), () => 1);
    expect([c.s.captive, c.s.today.atLair, c.s.today.fed]).toEqual([null, true, true]);
  });
});

test('whoever your gas bomb kills, you have killed yourself (e190, e161)', () => {
  const c = mkCtx([], { possessions: ['e190'], kills: 1 }), foes = [1, 2, 3].map(i => mk({ name: `Foe ${i}` }));
  const die: Record<string, number> = { 'Foe 1': 4, 'Foe 2': 5, 'Foe 3': 1 };
  play(c, fight(c, { section: 'e017', foes, start: 'weSurprise' }), q => die[/Foe \d/.exec(q)?.[0] ?? ''] ?? 1, take('yes'));
  expect(c.s.kills).toBe(3);
});

test.each([[true, true], [false, false]])('fickle companions, when a tooth warrior (%s) falls, stay: %s (e141, r331)', (tooth, stays) => {
  const c = mkCtx();
  c.s.party.push(mk({ id: 'dies', ...(tooth ? { tooth } : {}) }), mk({ id: 'fickle', terms: { type: 'share', fickle: true } }));
  play(c, removeFromParty(c, 'dies', 'dead', 'r220'), () => 1);
  expect(c.s.party.some(x => x.id === 'fickle')).toBe(stays);
});

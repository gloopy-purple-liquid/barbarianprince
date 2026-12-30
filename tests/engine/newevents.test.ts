// The events against the booklet: dice in, what the page says out.
import { describe, expect, test } from 'vitest';
import { hexInfo, neighbor } from '../../src/engine/board.ts';
import { legalActions } from '../../src/engine/day.ts';
import { audienceAction } from '../../src/engine/events/lords.ts';
import { heldDay } from '../../src/engine/events/captivity.ts';
import { archAction, digUp } from '../../src/engine/events/delves.ts';
import { runSection } from '../../src/engine/events/index.ts';
import { DayEnds, GameOver } from '../../src/engine/flow.ts';
import { siteOf } from '../../src/engine/places.ts';
import { raftAction } from '../../src/engine/raft.ts';
import { sides, next } from '../../src/engine/river.ts';
import { travelAction } from '../../src/engine/travel.ts';
import type { Answer, Character, Flow, GameState, Prompt } from '../../src/engine/types.ts';
import { leadsTo, mk, mkCtx, run } from './script.ts';

const horse = (id = 'h', kind: 'horse' | 'pegasus' = 'horse') => ({ id, kind, starvedDays: 0 });
type A = Answer | ((p: Prompt) => Answer);
type Match = Extract<Prompt, { kind: 'match' }>;
const auto: A = p => (p as Match).suggested;
const stats = (c: Character) => [c.skill, c.endurance, c.wealth];
/** Plays a section, also when it ends the day or the game. */
function ev(what: string | ((c: ReturnType<typeof mkCtx>) => Flow<unknown>), dice: number[], answers: A[] = [], set: (s: GameState) => void = () => {}) {
  const c = mkCtx(dice, { hex: '0704' });
  set(c.s);
  let prompts: Prompt[] = [], end = 'done', value: unknown;
  try { ({ prompts, value } = run(c, typeof what === 'string' ? runSection(c, what) : what(c), answers)); } catch (e) { if (e instanceof DayEnds) end = 'day'; else if (e instanceof GameOver) end = 'over'; else throw e; }
  return { s: c.s, end, value, prompts, prince: c.s.party[0], foes: (prompts.find(p => p.kind === 'match') as Match | undefined)?.theirs ?? [], log: c.s.log.map(l => l.text).join('\n') };
}
/** Plays an event with a fight in it that is won at the first blow: the enemies turn out feeble. */
function win(what: string, before: number[], answers: A[], after: number[] = [], more: A[] = [], set: (s: GameState) => void = () => {}) {
  const c = mkCtx([], { hex: '0704' });
  c.s.witsBase = 6;
  set(c.s);
  const queue = [...before], rest = [...after], asked: string[] = [], say = [...answers], then = [...more];
  let fighting = false, fought = false;
  c.rng.die = () => { if (fighting) return 1; const d = (fought ? rest : queue).shift(); if (d === undefined) throw new Error('script ran out of dice'); return d; };
  const f = runSection(c, what);
  let r = f.next(null as never), foes: Character[] = [];
  while (!r.done) {
    if (asked.length > 500) throw new Error('goes on for ever: ' + asked.slice(-3).join(' / ') + c.s.log.slice(-4).map(l => l.text).join(' / '));
    const p: Prompt = r.value;
    asked.push(p.kind === 'choose' ? p.text : p.kind);
    if (p.kind === 'match') {
      if (!foes.length) foes = structuredClone(p.theirs);
      for (const f of p.theirs) Object.assign(f, { skill: 0, wounds: f.endurance - 1 });
      fighting = fought = true; r = f.next(p.suggested);
      continue;
    }
    if (p.kind === 'roll') { if (p.sectionId !== 'r220' && !p.sectionId.startsWith('r22')) fighting = false; else if (fought) fighting = true; r = f.next(null); continue; }
    if (p.kind === 'choose' && p.text.startsWith('You have killed one of them')) { r = f.next('no'); continue; }
    const a = (fought ? then : say).shift();
    if (a === undefined) throw new Error('script ran out of answers at ' + JSON.stringify(p).slice(0, 300));
    r = f.next(a as Answer);
  }
  return { s: c.s, foes, asked, prince: c.s.party[0], left: [...queue, ...rest], log: c.s.log.map(l => l.text).join('\n') };
}
const at = (hex: string) => (s: GameState) => { s.hex = hex; };

describe('the goblins of e052 and their camp (e053)', () => {
  test('follow them, and you can fight for the campsite', () => {
    // Two goblins; they go south; unseen on a 1; to a campsite on a 2; open ground on a 7.
    const r = win('e052', [1, 1, 4, 1, 2, 3, 4, 1], ['follow', 'fight']);
    expect(r.asked.some(q => /They camp in open ground. There are 3 of them/.test(q))).toBe(true);
    expect(r.foes.map(stats)).toEqual([[6, 5, 5], [3, 3, 1], [3, 3, 1]]);
    expect(r.log).toContain('The campsite is yours.');
  });
  test('or stay hidden until tomorrow', () => {
    const r = ev('e052', [1, 1, 4, 1, 2, 3, 4], ['follow', 'leave']);
    expect([r.value, r.s.today.hiding, r.s.today.fought]).toEqual(['dayOver', true, false]);
  });
  test('orcs are surprised, or left for another hex', () => {
    const r = ev('e055', [1, 2, 4, 1, 2, 3, 4, 1], ['follow', 'leave']);
    expect([r.s.today.escaped, r.s.hex]).toEqual([true, '0704']); // south, then north again
  });
  test('a 5 doubles the band', () => {
    const r = win('e052', [1, 1, 4, 1, 2, 1, 4, 1, 3, 4, 1], ['follow', 'fight']);
    expect(r.foes).toHaveLength(6);
  });
  test('ruins under the camp stay on the map', () => {
    const r = win('e052', [1, 1, 4, 1, 2, 1, 2, 1], ['follow', 'fight']);
    expect(siteOf(r.s)).toBe('ruins');
    expect(legalActions(r.s).map(a => a.id)).toContain('ruins');
  });
});

describe('farms', () => {
  test('e010: refusing the starving farmer', () => {
    const r = ev('e010', [], ['no'], s => { s.food = 9; s.party.push(mk()); });
    expect([r.s.food, r.s.effects.length]).toEqual([9, 1]);
    expect(ev('e010', [], ['yes'], s => { s.food = 9; }).s.food).toBe(4);
    expect(ev('e010', [], [], s => { s.food = 4; }).s.food).toBe(4);
  });
  test('e011: food and beds for free', () => expect(ev('e011', []).s.today.guest).toBe(true));
  test('e016: raiding a magician costs followers, spare mounts and wounds, one of them poison', () => {
    const r = ev('e009', [5, 6, 3], ['raid'], s => { s.party.push(mk()); s.spareMounts = [horse('b')]; s.party[0].mount = horse('a'); });
    expect([r.s.party.length, r.s.spareMounts.length, r.prince.mount?.id, r.prince.wounds, r.prince.poison]).toEqual([1, 0, 'a', 3, 1]);
  });
});

describe('treasure and magic', () => {
  test('e025: a clue is marked where it points', () => {
    expect(ev('e025', [4, 2]).s.hexMemory['0706'].clues).toEqual(['e026']);
  });
  test('e028, e030: the mummies have one gold piece', () => expect(ev('e028', [1], ['yes']).prince.gold).toBe(11));
  test('e043: a shock field throws you back, poison air does not', () => {
    const shock = ev('e043', [1, 1], ['yes']), poison = ev('e043', [1, 5, 2], ['yes']);
    expect([shock.s.possessions, shock.prince.wounds]).toEqual([[], 1]);
    expect([poison.s.possessions, poison.prince.wounds, poison.prince.poison]).toEqual([['e186'], 2, 2]);
  });
  test('e044: divine support costs an endurance and all your gold, and wins in the north', () => {
    const r = ev('e044', [6], ['yes'], s => { s.party.push(mk({ kind: 'priest' })); });
    expect([r.prince.endurance, r.prince.gold, r.s.effects[0]]).toEqual([8, 0, { type: 'e044', untilDay: 31 }]);
  });
  test('e045: the arch takes you anywhere, some days later', () => {
    const r = ev(archAction, [3, 1, 1], ['yes', '1805'], s => { s.party.push(mk({ kind: 'wizard' })); });
    expect([r.s.hex, r.s.day]).toEqual(['1805', 4]);
  });
  test('e046: back in time, alone', () => {
    const r = win('e046', [], ['yes'], [2, 3], [], s => { s.day = 20; s.party.push(mk({ south: true })); });
    expect([r.s.day, r.s.party.length, r.foes.map(stats)]).toEqual([15, 1, [[7, 7, 0]]]);
  });
  test('e047: beating yourself makes you wiser and twice as rich', () => {
    const r = win('e047', [], [], [], [], s => { s.possessions = ['e180']; });
    expect([r.s.witsBase, r.prince.gold, r.s.possessions]).toEqual([7, 20, ['e180', 'e180']]);
  });
  test('e147: digging uses up the clue; a 7 is the mummies', () => {
    const r = ev(digUp, [3, 4], [], s => { s.hexMemory[s.hex] = { clues: ['e147'] }; });
    expect(r.s.hexMemory['0704'].clues).toEqual([]);
    expect(r.prince.gold).toBe(11);
  });
  test('e132: many hands find more', () => {
    expect(ev('e132', []).value).toBe('dayOver');
    const c = mkCtx([1, 1, 1]);
    c.s.party.push(mk());
    expect(leadsTo(c, runSection(c, 'e132'))).toBe('e133'); // 1 is less than 2, then a 2 on r208
  });
  test('e140: a box waits for someone who can open it', () => expect(ev('e140', []).s.possessions).toEqual(['e140']));
});

describe('people', () => {
  test('e048: the merchant halves what you pay', () => {
    const r = ev('e048', [5, 2], ['join']);
    expect([r.s.party[1].haggles, r.s.party[1].fugitive]).toEqual([true, true]);
    const horses = ev('e128', [4, 5], ['stop', 2], s => { s.party[0].gold = 100; s.party.push(mk({ haggles: true })); });
    expect(horses.prince.gold).toBe(94); // 12 for two horses at the full price
  });
  test('e049: the song keeps everyone', () => {
    const r = ev('e049', [], ['yes'], s => { s.food = 3; });
    expect([r.s.food, r.s.today.loyal, r.s.today.afterMeal]).toEqual([2, true, ['e049']]);
  });
  test('e069: the warrior has five wounds', () => expect(ev('e069', [], ['yes']).s.party[1]).toMatchObject({ skill: 7, endurance: 6, wounds: 5 }));
  test('e073: a witch ignores, helps, or turns you into a frog', () => {
    expect(ev('e073', [4]).prompts).toHaveLength(1);
    expect(ev('e073', [5, 6]).end).toBe('over');
    expect(ev('e073', [5, 1, 4]).s.hex).toBe('0705');
  });
  test('e080: pixies care only for magical company', () => {
    expect(ev('e080', []).prompts).toEqual([]);
    expect(ev('e080', [6], [], s => { s.party.push(mk({ kind: 'elf' })); }).s.spareMounts[0].kind).toBe('pegasus');
    expect(ev('e080', [1], [], s => { s.party.push(mk({ kind: 'halfling' })); }).log).toContain('Nothing of use.');
  });
  test('e163: porters, and an old warrior who costs two more if you buy nobody else', () => {
    const r = ev('e163', [1, 1, 1, 3, 6, 5], [0, 0, 'yes']);
    expect([r.prince.gold, stats(r.s.party[1])]).toEqual([5, [6, 5, 0]]);
  });
});

describe('dangers', () => {
  test('e076: the cat drags off its victim', () => {
    const r = ev('e076', [6, 6, 6], ['f', auto], s => { s.party.push(mk({ id: 'f', endurance: 1, gold: 30 })); });
    expect([r.s.party.length, r.prince.gold]).toEqual([1, 10]);
  });
  test('e087: only the way you came is open', () => {
    const set = (s: GameState) => { s.cameFrom = '0703'; };
    const r = ev('e087', [], [], set);
    expect(r.s.blocked).toEqual({ hex: '0704', from: '0703', id: 'e087' });
    const c = mkCtx([1, 1, 1, 1], { blocked: r.s.blocked, cameFrom: '0703' });
    const hexes = run(c, travelAction(c), ['0703']).prompts.find(p => p.kind === 'hex') as Extract<Prompt, { kind: 'hex' }>;
    expect(hexes.hexes.map(h => h.id)).toEqual(['0703']);
  });
  test('e088: rocks', () => {
    const r = ev('e088', [5, 6, 2], [], s => { s.party.push(mk({ id: 'f' })); });
    expect(r.s.party.map(c => c.wounds)).toEqual([3, 1]);
  });
  test('e097: only a 1 saves you', () => {
    expect(ev('e097', [2]).end).toBe('over');
    expect(ev('e097', [1, 3], [], s => { s.party.push(mk()); }).s.party).toHaveLength(1);
  });
  test('e119: one load is all you save', () => {
    const r = ev('e119', [6, 2], ['gold'], s => { s.party[0].gold = 250; s.food = 8; s.possessions = ['e180']; });
    expect([r.prince.gold, r.s.food, r.s.possessions, r.prince.wounds]).toEqual([100, 0, [], 2]);
  });
  test('e125 and e127: what the river takes', () => {
    const set = (s: GameState) => { s.food = 5; s.possessions = ['e180']; };
    const over = ev('e125', [], [], set), rough = ev('e127', [], [], set);
    expect([over.prince.gold, over.s.food, over.s.possessions]).toEqual([0, 0, []]);
    expect([rough.prince.gold, rough.s.food, rough.s.possessions]).toEqual([10, 0, ['e180']]);
  });
});

describe('prison and slavery', () => {
  test('a 1 on the die is death row; everything is taken', () => {
    const r = ev('e060', [1], [], s => { s.food = 5; s.possessions = ['e180']; });
    expect([r.end, r.s.captive?.how, r.prince.gold, r.s.possessions]).toEqual(['day', 'e061', 0, []]);
  });
  test('the headsman comes on a 6, a way out on a 1', () => {
    const jail = (dice: number[]) => ev(heldDay, dice, [], s => { s.captive = { how: 'e061', days: 0 }; });
    expect(jail([6]).end).toBe('over');
    expect(jail([3]).value).toBe('held');
    expect([jail([1, 4]).s.captive, jail([1, 4]).s.hex]).toEqual([null, '0705']);
  });
});

describe('lords', () => {
  test('e148: a bribe adds 10', () => {
    const r = ev(audienceAction, [4, 5, 1, 1, 1], ['pay'], at('1212')); // 9: the seneschal wants 10 gold; then 2 + 10: favour (e151)
    expect([r.prince.gold, r.s.today.guest]).toEqual([0, true]);
  });
  test('e149: court manners', () => {
    const r = ev(audienceAction, [2, 2], [], at('1212'));
    expect(r.s.hexMemory['1212'].audience).toEqual({ needs: 'clothes' });
    expect(legalActions(r.s).find(a => a.id === 'audience')?.disabled).toContain('better clothes');
  });
  test('e152: a noble ally wins the game', () => expect(ev('e152', [], [], at('1212')).s.result?.won).toBe(true));
  test('the true heir at Huldra on a 10', () => {
    const r = ev(audienceAction, [5, 5], ['yes'], s => { s.hex = '1212'; s.party.push(mk({ heir: true })); });
    expect(r.s.result?.won).toBe(true);
  });
  test('the coup needs the heir', () => expect(legalActions(mkCtx([], { hex: '1212' }).s).map(a => a.id)).not.toContain('coup'));
  test('e161: five kills impress the Count', () => {
    const count = (kills: number, dice: number[]) => ev('e161', dice, [], s => { s.hex = '0323'; s.kills = kills; });
    expect(count(4, [5]).s.hexMemory['0323'].audience).toEqual({ needs: 'kills' });
    expect(count(5, [5, 1, 1]).prince.gold).toBeGreaterThan(510);
  });
  test('e161: sent off by the Count, tomorrow you can only leave', () => {
    const r = ev('e161', [3], [], at('0323')), open = () => legalActions(r.s).filter(a => !a.disabled).map(a => a.id);
    r.s.day++;
    expect(open()).toEqual(['travel']);
    r.s.today.stranded = true; // no way out: then you may stay
    expect(open()).toContain('rest');
    r.s.today.stranded = false;
    r.s.day++;
    expect(open()).toContain('rest');
  });
  test('e161: a 6 wins', () => expect(ev('e161', [6], [], at('0323')).s.result?.won).toBe(true));
});

describe('the air and the river', () => {
  const flying = (s: GameState) => { s.party[0].mount = horse('p', 'pegasus'); };
  test('three hexes a day by air, over anything', () => {
    const c = mkCtx(Array(20).fill(1));
    flying(c.s);
    const r = run(c, (function* () { yield* travelAction(c); c.left.length = 0; })(), ['fly', '0705', '0706', '0707']);
    expect([c.s.hex, r.prompts.filter(p => p.kind === 'hex').length]).toEqual(['0707', 3]);
  });
  test('e103: headwinds; e109: a wild pegasus on 5', () => {
    expect(ev('e103', []).s.today.range).toBe(2);
    expect(ev('e109', [5], [], flying).s.spareMounts[0].kind).toBe('pegasus');
    expect(ev('e109', [4], [], flying).s.spareMounts).toEqual([]);
  });
  test('a raft goes three hexsides down the river', () => {
    const start = sides.find(x => { let y = x; for (let i = 0; i < 3; i++) { const n = next(y, true); if (n.length !== 1) return false; y = n[0]; } return !x.concat(y).some(h => hexInfo(h).site); })!;
    let goal = start;
    for (let i = 0; i < 3; i++) goal = next(goal, true)[0];
    const c = mkCtx(Array(40).fill(1), { hex: start[0], raft: [...start] });
    run(c, (function* () { yield* raftAction(c); c.left.length = 0; })(), next(start, false).length ? ['down', goal[1]] : ['down', goal[1]]);
    expect(c.s.hex).toBe(goal[1]);
  });
});

test('a buried hoard is remembered in its hex', () => {
  const c = mkCtx([1, 1, 1, 1], {});
  c.s.party[0].gold = 1500;
  const to = neighbor('0704', 'S')!;
  run(c, travelAction(c), ['gold', 700, to]);
  expect(c.s.hexMemory['0704'].caches).toEqual([{ gold: 700, items: [] }]);
});

test('e141: the teeth can be scattered in the middle of a fight', () => {
  const c = mkCtx([], { hex: '0704' });
  c.s.teeth = 3; c.s.possessions.push('e141');
  c.rng.die = () => 1; // 2 + 8 - 3 = 7: a miss
  const f = runSection(c, 'e036'), offers: number[] = [];
  let r = f.next(null as never), rounds = 0;
  while (!r.done && rounds < 3) {
    const p: Prompt = r.value;
    if (p.kind === 'match') rounds++;
    if (p.kind === 'match' && rounds === 3) { expect(p.ours.filter(o => o.tooth)).toHaveLength(3); break; }
    const teeth = p.kind === 'choose' && p.sectionId === 'e141';
    if (teeth) offers.push(rounds);
    r = f.next(teeth ? (rounds < 2 ? 'no' : 'yes') : p.kind === 'match' ? p.suggested : null);
  }
  expect(offers).toEqual([0, 1, 2]);
  expect(c.s.teeth).toBe(0);
});

test('e045: nobody walks into the arch while your love lies helpless and cannot be carried', () => {
  const c = mkCtx([], { hex: '0704' });
  const [prince] = c.s.party;
  c.s.party.push({ ...structuredClone(prince), id: 'love', name: 'Runa', endurance: 4, wounds: 3, gold: 0, mount: null, love: true });
  prince.wounds = prince.endurance - 2; prince.gold = 0; c.s.food = 0;
  const { value, prompts } = run(c, archAction(c), ['yes']);
  expect(value).toBe('stayed');
  expect(prompts.some(p => p.kind === 'hex')).toBe(false);
});

test('every roll on the Treasure Table says what it is for', () => {
  const r = ev('e016', [1], ['no']);
  expect(r.log).toContain('the magician gives you a magic gift');
  expect(r.prompts.at(-1)).toMatchObject({ purpose: 'The magician’s gift: line B' });
});

test('e053: a band that doubles twice is still made up of different people', () => {
  // Two goblins and their leader; followed south, unseen; a campsite; 5, unseen; 5, unseen; then open ground.
  const r = win('e052', [1, 1, 4, 1, 2, 2, 3, 1, 1, 4, 1, 3, 4, 1], ['follow', 'fight']);
  expect(r.foes).toHaveLength(12);
  expect(new Set(r.foes.map(f => f.id)).size).toBe(12);
  expect(new Set(r.foes.map(f => f.name)).size).toBe(12);
});

test('comings and goings are marked in the journey', () => {
  // An inquiry of 12 (r336), and he comes along.
  const w = win('e016', [6, 6, 1, 1], ['yes'], [], [], s => { s.witsBase = 6; });
  expect(w.s.log.find(l => l.text === 'Magician joins your party.')?.people).toBe(true);
  expect(w.s.log.filter(l => l.people)).toHaveLength(1);
});

describe('a trap lock (r227)', () => {
  test('someone else may open the chest: they take the wounds and keep what is inside', () => {
    const r = ev('e039', [3, 2, 1, 1, 2, 4], ['yes', 'pal'], s => { s.party.push(mk({ id: 'pal' })); });
    const pal = r.s.party[1];
    expect([r.prince.wounds, pal.wounds]).toEqual([0, 1]);
    expect(pal.gold).toBeGreaterThan(0);
    expect([r.prince.gold, r.s.possessions.length]).toEqual([10, 0]);
    expect(pal.items).toHaveLength(1);
  });
  test('alone, nobody asks who opens it', () => {
    expect(ev('e039', [1, 6], ['yes']).prompts.filter(p => p.kind === 'choose')).toHaveLength(1);
  });
});
test('e048: you take the fugitive in or you fight, as the booklet says', () => {
  const p = ev('e048', [6, 4], ['join']).prompts.find(p => p.kind === 'choose') as { options: { id: string }[] };
  expect(p.options.map(o => o.id)).toEqual(['join', 'fight']);
});

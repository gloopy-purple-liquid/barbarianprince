// Dangers of the road, the marsh, the desert and the river (e085 to e097, e119 to e127, r230).
import { FIRST, atLeast, choose, confirm, oneOf, roll, say, type Ctx } from '../flow.ts';
import { loseMounts } from '../evening.ts';
import { gainTeeth, loseItem } from '../items.ts';
import { allMounted, allMounts, capacity, find, followers, isUp, join, mayDesert, mountedIds, pay, prince, princeDies, removeFromParty, scatter, strip, wound } from '../party.ts';
import { boardRaft, goAshore, pickSide } from '../raft.ts';
import { next, riverSides, type Side } from '../river.ts';
import { fight } from '../combat.ts';
import { victim } from '../refs.ts';
import { loot } from '../treasure.ts';
import { itemName } from '../sections.ts';
import type { Character, Flow, GameState, Mount, Outcome } from '../types.ts';
import { tomorrow } from './aftermath.ts';
import { make } from './build.ts';
import { runSection } from './index.ts';

const dropMount = (ctx: Ctx, m: Mount, section: string, how: string) => loseMounts(ctx, x => x === m, section, how);
/** Who sits on what: owners first, then spare mounts to the rest. */
function saddled(s: GameState): Map<Mount, Character | null> {
  const seats = new Map<Mount, Character | null>(), up = new Set(mountedIds(s)), spare = [...s.spareMounts], riding = allMounted(s);
  for (const c of s.party) if (c.mount) seats.set(c.mount, riding ? c : null);
  for (const c of s.party) if (riding && !c.mount && !c.flies && up.has(c.id)) { const m = spare.shift(); if (m) seats.set(m, c); }
  for (const m of spare) seats.set(m, null);
  return seats;
}

export function* e085(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, seats = saddled(s), riders = [...seats.values()];
  let fell = false;
  for (const c of [...followers(s), prince(s)]) {
    if (!s.party.includes(c) || c.flies || riders.includes(c)) continue;
    if ((yield* roll(ctx, 2, `Does ${c.name} slip off the ledge? 12: yes`, { section: 'e085' })).total < 12) continue;
    if (c.id === 'prince') fell = true; else yield* removeFromParty(ctx, c.id, 'lost', 'e085');
  }
  for (const [m, rider] of seats) {
    if (m.kind === 'pegasus' || !allMounts(s).includes(m) || !(yield* atLeast(ctx, 'e085', 6, `Does ${rider ? `${rider.name}’s` : 'a loose'} ${m.kind} stumble?`))) continue;
    dropMount(ctx, m, 'e085', 'falls to its death');
    if (rider?.id === 'prince') fell = true; else if (rider) yield* removeFromParty(ctx, rider.id, 'lost', 'e085');
  }
  if (!fell) return 'done';
  const { total } = yield* roll(ctx, 1, 'You catch a ledge far below. How many wounds?', { section: 'e085', mods: [{ label: 'booklet', value: 1 }] });
  yield* wound(ctx, 'prince', total, 'e085');
  if (followers(s).length && !(yield* atLeast(ctx, 'e085', 5, 'Does your party find you?'))) {
    scatter(ctx, 'e085', 'Your party gives you up for dead, and moves on with all it carries.');
    s.spareMounts = [];
    s.food = 0;
  }
  return 'dayOver';
}
/** A hex that can only be left the way you came (e087, e089), or over a pass (e086). */
function* closed(ctx: Ctx, id: string, text: string): Flow<Outcome> {
  const { s } = ctx;
  if (s.today.lost || !s.cameFrom || s.today.crossing) { say(ctx, id, 'You had not gone in yet, so you are not cut off.'); return 'dayOver'; }
  s.blocked = { hex: s.hex, from: s.cameFrom, id };
  say(ctx, id, text.replace('%', s.cameFrom));
  return 'dayOver';
}
export function* e086(ctx: Ctx): Flow<Outcome> { yield* closed(ctx, 'e086', 'Unless you go back to hex %, you must cross a high pass to leave this hex.'); return 'done'; }
export function* e087(ctx: Ctx): Flow<Outcome> { return yield* closed(ctx, 'e087', 'The woods are impassable. The only way out is back to hex %.'); }
export function* e089(ctx: Ctx): Flow<Outcome> { return yield* closed(ctx, 'e089', 'The morass is impassable. The only way out is back to hex %.'); }
export function* e088(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, seats = saddled(s);
  for (const c of [...followers(s), prince(s)]) {
    if (!s.party.includes(c)) continue;
    const { total } = yield* roll(ctx, 1, `Is ${c.name} hit by falling rocks? 5: lightly, 6: hard`, { section: 'e088', reads: FIRST });
    if (total === 5) yield* wound(ctx, c.id, 1, 'e088');
    if (total === 6) yield* wound(ctx, c.id, (yield* roll(ctx, 1, `How many wounds for ${c.name}?`, { section: 'e088', mods: [{ label: 'booklet', value: 1 }] })).total, 'e088');
  }
  for (const [m, rider] of seats) if (!rider && allMounts(s).includes(m) && (yield* atLeast(ctx, 'e088', 5, `Is a loose ${m.kind} hit?`))) dropMount(ctx, m, 'e088', 'is killed by the rocks');
  return 'done';
}
export function* e090(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, seats = saddled(s), mountOf = (c: Character) => [...seats].find(([, r]) => r === c)?.[0];
  const jump = [...seats.values()].some(Boolean) && (yield* choose(ctx, 'e090', 'You ride into quicksand.', [{ id: 'ride', label: 'Struggle out on your mounts' }, { id: 'jump', label: 'Jump to safety, and lose the mounts you ride' }])) === 'jump';
  let free = false;
  for (const c of [...followers(s), prince(s)]) {
    if (!s.party.includes(c) || c.flies) continue;
    const m = mountOf(c);
    if (jump && m) { dropMount(ctx, m, 'e090', 'sinks'); free = true; continue; }
    const { total } = yield* roll(ctx, 1, `Does ${c.name} get out of the quicksand? 1 to 3: yes, 4: with help, 5: without the mount, 6: no`, { section: 'e090', reads: FIRST });
    if (total <= 3 || (total === 4 && free)) { free = true; continue; }
    if (m) dropMount(ctx, m, 'e090', 'sinks');
    if (total === 5) { free = true; continue; }
    if (c.id === 'prince') princeDies(ctx, 'You sink in the quicksand.');
    yield* removeFromParty(ctx, c.id, 'lost', 'e090');
  }
  for (const [m, rider] of seats) {
    if (rider || !allMounts(s).includes(m)) continue;
    const { total } = yield* roll(ctx, 1, `Does a loose ${m.kind} get out? 1 to 3: yes, 4: with help`, { section: 'e090' });
    if (total > 4 || (total === 4 && !free)) dropMount(ctx, m, 'e090', 'sinks');
  }
  return 'done';
}
export function* e091(ctx: Ctx): Flow<Outcome> {
  const c = yield* victim(ctx, 'e091');
  yield* wound(ctx, c.id, (yield* roll(ctx, 1, `How many poison wounds does the snake give ${c.name}?`, { section: 'e091' })).total, 'e091', true);
  return 'done';
}
export function* e092(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!s.effects.some(e => e.type === 'dawn' && (e.data as { id: string }).id === 'e092' && (e.data as { hex?: string }).hex === s.hex)) tomorrow(s, { id: 'e092', hex: s.hex });
  s.today.stranded = true;
  say(ctx, 'e092', 'The marsh floods. You are stranded on a small knoll.');
  return 'dayOver';
}
export function* e093(ctx: Ctx): Flow<Outcome> {
  ctx.s.today.noHunt = true;
  say(ctx, 'e093', 'You cannot hunt among these poison plants today.');
  const id = yield* oneOf(ctx, 'e093', 'Is there a greater evil near?', ['e034', 'e032', 'e033', 'e074', '', '']);
  return id ? yield* runSection(ctx, id) : 'done';
}
export function* e095(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, failing: string[] = [];
  for (const m of allMounts(s)) {
    const { total } = yield* roll(ctx, 1, `How is the ${m.kind}? 5: failing, 6: finished`, { section: 'e095', reads: FIRST });
    if (total === 5) { failing.push(m.id); say(ctx, 'e095', `A ${m.kind} is failing. Rest tomorrow, or it dies.`); }
    if (total === 6) dropMount(ctx, m, 'e095', 'can go no further, and must be killed');
  }
  if (failing.length) s.effects.push({ type: 'e095', untilDay: s.day + 1, data: failing });
  return 'done';
}
export function* e096(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, ids = allMounts(s).map(m => m.id);
  s.effects = s.effects.filter(e => e.type !== 'e096');
  if (!ids.length) return 'done';
  s.effects.push({ type: 'e096', untilDay: Infinity, data: ids });
  say(ctx, 'e096', 'Your mounts are failing. Each evening you roll for them until they recover or die.');
  return 'done';
}
export function* e097(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, ask = (c: Character) => roll(ctx, 1, `Does ${c.name} escape the rot? Only on a 1`, { section: 'e097' });
  if ((yield* ask(prince(s))).total > 1) princeDies(ctx, 'Marsh gas takes your mind, and rot your body.');
  for (const c of followers(s)) if (find(s, c.id) && (yield* ask(c)).total > 1) yield* removeFromParty(ctx, c.id, 'dead', 'e097');
  return 'done';
}

// ---- The desert (e119 to e121)

export function* e119(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, p = prince(s), seats = saddled(s);
  const swept = function* (c: Character): Flow<boolean> { return yield* atLeast(ctx, 'e119', 5, `Is ${c.name} carried away by the flood?`); };
  for (const c of followers(s)) {
    if (!s.party.includes(c) || !(yield* swept(c))) continue;
    const m = [...seats].find(([, r]) => r === c)?.[0];
    if (m && !c.mount) dropMount(ctx, m, 'e119', 'is carried away');
    yield* removeFromParty(ctx, c.id, 'lost', 'e119');
  }
  if (!(yield* swept(p))) return 'done';
  scatter(ctx, 'e119', 'Your party gives you up for dead.');
  const saved = yield* choose(ctx, 'e119', 'You can save only one load of what you carry.', [
    ...(p.gold ? [{ id: 'gold', label: `${Math.min(100, p.gold)} gold` }] : []), ...[...new Set(s.possessions)].map(i => ({ id: i, label: itemName(i) })), { id: 'none', label: 'Only your life' }]);
  const gold = saved === 'gold' ? Math.min(100, p.gold) : 0, teeth = s.teeth;
  strip(s);
  p.gold = gold;
  if (saved === 'e141') gainTeeth(s, teeth);
  else if (saved !== 'gold' && saved !== 'none') s.possessions = [saved];
  yield* wound(ctx, 'prince', (yield* roll(ctx, 1, 'How many wounds do you suffer?', { section: 'e119' })).total, 'e119');
  return 'dayOver';
}
export function* e120(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!s.effects.some(e => e.type === 'e120')) s.effects.push({ type: 'e120', untilDay: Infinity });
  say(ctx, 'e120', 'You are exhausted. Nobody can ride, loads are halved in the desert, and no wounds heal, until you rest a day at an oasis or outside the desert.');
  for (const c of [...s.party]) yield* wound(ctx, c.id, 1, 'e120');
  return 'done';
}
export function* e121(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  for (const c of [...s.party]) if (yield* atLeast(ctx, 'e121', 6, `Does ${c.name} collapse from sunstroke?`)) c.sunstruck = true;
  for (const m of [...allMounts(s)]) if (yield* atLeast(ctx, 'e121', 6, `Does a ${m.kind} collapse?`)) dropMount(ctx, m, 'e121', 'collapses, and is left to die');
  const p = prince(s);
  if (!p.sunstruck) return 'done';
  s.today.noHunt = true;
  // Only the Prince's own fate is settled here; loads and fallen followers are sorted out when the party moves on.
  if (followers(s).some(isUp) && capacity(s) >= 20) { say(ctx, 'e121', 'The others carry you for the rest of the day.'); return 'dayOver'; }
  scatter(ctx, 'e121', 'Nobody can carry you, and the others leave you behind.');
  yield* wound(ctx, 'prince', (yield* roll(ctx, 1, 'How many wounds do you suffer in the sun?', { section: 'e121' })).total, 'e121');
  return 'dayOver';
}

// ---- The river (e122 to e127, r230)

export function* e122(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, side = s.today.crossing ?? riverSides(s.hex)[0], poor = prince(s).gold < 1 ? { disabled: 'You have no gold.' } : {};
  const a = yield* choose(ctx, 'e122', 'You meet raftsmen at the riverside.', [
    { id: 'cross', label: 'Cross the river with them (1 gold)', ...poor }, ...(side ? [{ id: 'hire', label: 'Wait here, and travel by raft from tomorrow (1 gold)', ...poor }] : []), { id: 'no', label: 'Do not cross today' }]);
  if (a === 'no') return 'dayOver';
  pay(ctx, 1, 'e122', 'to the raftsmen');
  if (a === 'cross') return 'done';
  boardRaft(ctx, side);
  say(ctx, 'e122', 'Tomorrow you can choose to travel by raft.');
  return 'dayOver';
}
export function* e123(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, p = prince(s), knight = make(ctx, 'Knight at the bridge', 'human', 8, 8, 30);
  if (!(yield* confirm(ctx, 'e123', 'A knight in armour holds the far end of a small bridge, and will fight only you.', 'Take up the challenge', 'Refuse, and stay here today'))) {
    for (const c of followers(s)) yield* mayDesert(ctx, c, atLeast(ctx, 'e123', 6, `Does ${c.name} desert a coward?`), 'e123');
    return 'dayOver';
  }
  let quit = false;
  const over = () => quit || !isUp(p) || !isUp(knight);
  const r = yield* fight(ctx, {
    section: 'e123', foes: [knight], start: 'weFirst', noEscape: true, noLoot: true, ours: c => c.id === 'prince', over,
    beforeRound: ctx => atLeast(ctx, 'e123', 4, 'Do you strike first this round?'),
    *afterRound(ctx) { if (!over()) quit = !(yield* confirm(ctx, 'e123', `You have ${p.wounds} of ${p.endurance} wounds, the knight ${knight.wounds} of ${knight.endurance}.`, 'Fight on', 'Give up, and stay here today')); },
  });
  if (!isUp(p) || quit) { say(ctx, 'e123', 'You may not cross today.'); return 'dayOver'; }
  if (r === 'won') { yield* loot(ctx, [knight], 'e123'); return 'done'; }
  if (!(yield* confirm(ctx, 'e123', 'The knight lies senseless at your feet.', 'Stay, and tend his wounds: he will join you', 'Leave him and cross'))) return 'done';
  join(ctx, [knight], { type: 'free' }, 'e123');
  return 'dayOver';
}
export function* e124(ctx: Ctx): Flow<Outcome> {
  const id = yield* oneOf(ctx, 'e124', 'Does anything happen on the raft?', ['', '', 'e094', 'e125', 'e126', 'e127']);
  return id ? yield* runSection(ctx, id) : 'done';
}
export function* e125(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  prince(s).gold = 0; s.food = 0;
  for (const i of [...s.possessions]) loseItem(s, i);
  for (const c of followers(s)) { c.gold = 0; c.items = []; }
  s.raft = null;
  say(ctx, 'e125', 'The raft overturns. Everyone swims ashore, but all wealth, food and possessions are lost.');
  return 'done';
}
export function* e126(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, rafting = s.today.action === 'raft', side: Side = s.today.crossing ?? s.raft ?? riverSides(s.hex)[0], on = side ? next(side, true) : [];
  const to = on.length ? yield* pickSide(ctx, 'e126', 'The current takes you downriver. Which way?', on) : side;
  const over: Character[] = [];
  for (const c of s.party) if (yield* atLeast(ctx, 'e126', 6, `Is ${c.name} swept overboard?`)) over.push(c);
  for (const m of [...allMounts(s)]) if (yield* atLeast(ctx, 'e126', 6, `Is a ${m.kind} swept overboard?`)) dropMount(ctx, m, 'e126', 'drowns');
  for (const c of over.filter(c => c.id !== 'prince')) yield* removeFromParty(ctx, c.id, 'lost', 'e126');
  if (over.some(c => c.id === 'prince')) {
    scatter(ctx, 'e126', 'You swim ashore, and the raft goes on without you.');
    strip(s);
    s.raft = null;
    if (to) yield* goAshore(ctx, 'e126', to);
    return 'dayOver';
  }
  if (to) yield* goAshore(ctx, 'e126', to);
  s.raft = rafting ? to : null;
  return 'dayOver';
}
export function* e127(ctx: Ctx): Flow<Outcome> { ctx.s.food = 0; say(ctx, 'e127', 'White water washes all your food overboard.'); return 'done'; }
/** Events on a raft journey. */
export function* r230(ctx: Ctx): Flow<Outcome> {
  const { total } = yield* roll(ctx, 2, 'What happens on the river?', { section: 'r230', reads: FIRST });
  return yield* runSection(ctx, ['e125', 'e126', 'e018', 'e129', 'e127', 'e128', 'r232', 'e051', 'e094', 'e091', 'e126'][total - 2]);
}

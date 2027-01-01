import { dirBetween, distance, hexInfo, neighbor, neighbors, riverBetween, roadBetween } from './board.ts';
import { runSection } from './events/index.ts';
import { elope } from './events/lords.ts';
import { tower } from './events/places.ts';
import { loseMounts } from './evening.ts';
import { badGoing, lameHorses, rideInRain } from './events/hazards.ts';
import { FIRST, atLeast, choose, roll, say, turnTo, type Ctx } from './flow.ts';
import { allMounts, allWinged, find, flyingCapacity, followers, goods, isA, join, mayDesert, newId, partySpeed, removeFromParty, scatter, settleLoads, stranded, wound } from './party.ts';
import { aloft, hiddenAt, leaveBehind, memory, settled } from './places.ts';
import { MAGIC } from './possessions.ts';
import { riverSides } from './river.ts';
import { newCharacter } from './state.ts';
import { tables, type Line } from './tables.ts';
import { DIRS, type Flow, type GameState, type HexId, type Mod, type Outcome } from './types.ts';

export { memory };

/** Towns and temples that decide afresh whether to let you in (e066, e165, e166). */
const GUARDED = ['e165', 'e166'];

/** Escapees and fugitives leave you in a town, castle or temple (r335, r341, e048). */
export function* slipAway(ctx: Ctx): Flow {
  const { s } = ctx;
  if (settled(s)) for (const c of followers(s).filter(c => c.terms.leavesAtSettlement && !c.love)) yield* removeFromParty(ctx, c.id, 'left', 'r335');
}

/** Arrive in a hex, without checking for events. */
export function* moveTo(ctx: Ctx, to: HexId, section: string): Flow {
  const { s } = ctx, from = s.hex;
  if (to !== from) {
    const left = hiddenAt(s, from), m = memory(s, from);
    if (left && (GUARDED.includes(left.id) || (left.id === 'e066' && m.shunned))) left.open = false;
    if (m.farmSon) {
      delete m.farmSon;
      if (yield* atLeast(ctx, 'e011', 6, 'Does the farmer’s youngest son come with you?'))
        join(ctx, [newCharacter(newId(s, 'c'), 'Farmer’s son', 'human', 3, 4, { guide: true, guideNear: from, guideWithin: 2 })], { type: 'free' }, 'e011');
    }
    s.cameFrom = from;
    s.blocked = null;
    leaveBehind(s, to);
  }
  s.hex = to;
  s.acrossRiver = null;
  const { name, terrain } = hexInfo(to);
  say(ctx, section, `You enter hex ${to}${name ? ', ' + name : ''} (${terrain}).`);
  yield* slipAway(ctx);
  // Last, because a quarrel over her jewellery can make you run on from here (r340).
  for (const e of s.effects.filter(e => e.type === 'elope')) {
    const { home, id } = e.data as { home: HexId; id: string };
    if (home !== from || to === from) continue;
    s.effects = s.effects.filter(x => x !== e);
    if (find(s, id)) yield* elope(ctx); // she may have been lost before you left
  }
}

/** Must the river be crossed to go this way? Someone who got lost after crossing is already over it (r205d). */
export const mustCross = (s: GameState, to: HexId) => (s.acrossRiver ? !s.acrossRiver.includes(to) : riverBetween(s.hex, to));

/** Is there a road to follow? Not from the wrong side of the river (r205d). */
const onRoad = (s: GameState, to: HexId) => roadBetween(s.hex, to) && (!s.acrossRiver || s.acrossRiver.includes(to));

/** The hexes on the same far bank as `to`. */
function farBank(from: HexId, to: HexId): HexId[] {
  const bank = [to], options = neighbors(from).filter(n => riverBetween(from, n));
  for (const h of bank) for (const n of options) if (!bank.includes(n) && dirBetween(h, n) && !riverBetween(h, n)) bank.push(n);
  return bank;
}

const guide = (s: GameState) => followers(s).find(c => c.guide && (!c.guideNear || distance(c.guideNear, s.hex) <= (c.guideWithin ?? 1)));

function* lostRoll(ctx: Ctx, line: Line): Flow<boolean> {
  const { s } = ctx, limit = tables.travel[line].lost;
  if (limit === null || s.today.sure) return false;
  const g = guide(s), mods: Mod[] = g ? [{ label: `${g.name} guides you`, value: -1 }] : s.today.scouted ? [{ label: 'someone shows you the way', value: -1 }] : [];
  const what = line === 'river' ? 'Lost crossing the river?' : 'Lost?';
  if ((yield* roll(ctx, 2, `${what} ${limit} or more: yes`, { section: 'r205', mods, reads: { page: 'r207', row: line, against: 'Lost' } })).total < limit) return false;
  say(ctx, 'r205', line === 'river' ? 'You find no way over the river.' : 'You are lost.');
  if (g) yield* mayDesert(ctx, g, atLeast(ctx, 'r205', 4, `Does ${g.name} desert?`), 'r205');
  return true;
}

/** Check one line of the Travel Table. Null means nothing happened. */
export function* travelEvent(ctx: Ctx, line: Line): Flow<Outcome | null> {
  if (ctx.s.today.escaped) return 'dayOver'; // no new event where you run to (r218)
  const { event, refs } = tables.travel[line];
  const what = line === 'road' ? 'Road event' : line === 'river' ? 'River event' : `Travel event in ${line}`;
  ctx.s.trail = ['r207'];
  if ((yield* roll(ctx, 2, `${what}: ${event} or more`, { section: 'r207', reads: { row: line, against: 'Event' } })).total < event) return null;
  const { total } = yield* roll(ctx, 1, `Which event? (${line})`, { section: 'r207', reads: { row: line } });
  return yield* runSection(ctx, refs[total - 1]);
}

/** Try to enter a neighbouring hex. True if the party may keep moving. */
function* enter(ctx: Ctx, to: HexId): Flow<boolean> {
  const { s } = ctx, from = s.hex, terrain = hexInfo(to).terrain;
  const stopped = (o: Outcome | null) => o === 'dayOver' || s.today.escaped || s.today.hiding;
  const pass = s.blocked?.hex === from && s.blocked.id === 'e086' && s.blocked.from !== to;
  const wasAcross = s.acrossRiver !== null, crossing = !onRoad(s, to) && mustCross(s, to);
  s.today.byRoad = false;
  if (crossing) {
    if (yield* lostRoll(ctx, 'river')) return false;
    s.today.crossing = riverBetween(from, to) ? [from, to] : riverSides(from)[0] ?? null;
    const o = yield* travelEvent(ctx, 'river');
    s.today.crossing = null;
    if (stopped(o) || s.hex !== from) return false;
    if (stranded(s)) { say(ctx, 'r206', 'Nobody can carry you over the river. You stay where you are.'); return false; }
    s.acrossRiver = riverBetween(from, to) ? farBank(from, to) : null;
    say(ctx, 'r204', 'You cross the river.');
  }
  s.today.byRoad = onRoad(s, to);
  if (s.today.byRoad) {
    if (pass) yield* highPass(ctx);
    yield* moveTo(ctx, to, 'r204');
    if (memory(s, to).keep) { yield* runSection(ctx, 'e061'); return false; }
    const o = (yield* travelEvent(ctx, 'road')) ?? (yield* travelEvent(ctx, terrain));
    memory(s, to).visited = true;
    return !stopped(yield* arrive(ctx, to, o));
  }
  // Once over the river, the terrain ahead decides whether you get lost (r205d).
  const lost = yield* lostRoll(ctx, crossing || wasAcross ? terrain : hexInfo(from).terrain);
  if (lost) { s.today.moreMoves = false; s.today.lost = to; yield* travelEvent(ctx, terrain); s.today.lost = null; return false; }
  if (pass) yield* highPass(ctx);
  yield* moveTo(ctx, to, 'r204');
  if (memory(s, to).keep) { yield* runSection(ctx, 'e061'); return false; }
  const o = yield* travelEvent(ctx, terrain);
  memory(s, to).visited = true;
  return !stopped(yield* arrive(ctx, to, o));
}

/** Over the high pass (e086). */
function* highPass(ctx: Ctx): Flow {
  const { s } = ctx;
  s.trail = ['e086'];
  const { total } = yield* roll(ctx, 2, 'What is the weather like on the pass?', { section: 'e086', reads: FIRST });
  if (total <= 7) { say(ctx, 'e086', 'You come over the pass without trouble.'); return; }
  const cold = Math.min(4, total - 7);
  if (total >= 9) { s.today.noCache = true; loseMounts(ctx, () => true, 'e086', 'dies in the cold'); }
  for (const c of [...s.party]) yield* wound(ctx, c.id, cold, 'e086');
  if (total === 12) for (const c of [...s.party]) yield* wound(ctx, c.id, 1, 'e086', true);
  if (!stranded(s)) yield* settleLoads(ctx);
}

/** What waits in this hex after the normal travel events: something you were told about (e006, e008), or found before. */
function* arrive(ctx: Ctx, to: HexId, o: Outcome | null): Flow<Outcome | null> {
  const { s } = ctx, m = memory(s, to), secret = m.secret, hidden = hiddenAt(s, to);
  if (s.hex !== to || s.today.hiding || s.today.escaped) return o;
  if (hidden && (!hidden.open || hidden.id === 'e068') && s.trail.at(-1) !== hidden.id) {
    s.trail = [];
    if (!hidden.open) return yield* runSection(ctx, hidden.id);
    if (followers(s).some(c => isA(c, MAGIC))) return yield* tower(ctx);
  }
  if (!secret) return o;
  delete m.secret;
  s.trail = [];
  if (secret === 'halflings') return yield* runSection(ctx, 'e070');
  const { total } = yield* roll(ctx, 1, 'You reach the ancient mines. What do you find?', { section: 'e006', reads: { table: 2 } });
  return yield* runSection(ctx, ['e059', 'e059', 'e064', 'e064', 'e056', 'e028'][total - 1]);
}

/** Not everyone, or not everything, can be carried through the air. */
const tooHeavy = (s: GameState) => goods(s) > (flyingCapacity(s) ?? -1);

/** The Travel action (r204), on foot or mounted. 'stayed' when the player thinks better of it before setting out. */
export function* travelAction(ctx: Ctx): Flow<'stayed' | void> {
  const { s } = ctx;
  let grounded = false; // the rain cost it the mounts it meant to fly on
  if (!stranded(s) && flyingCapacity(s) !== null) {
    const heavy = tooHeavy(s), horses = allMounts(s).some(m => m.kind === 'horse');
    const how = yield* choose(ctx, 'r204', 'How will you travel?', [
      { id: 'fly', label: 'Fly, up to three hexes', ...(horses ? { disabled: 'Your horses cannot fly.' } : heavy ? { disabled: 'You carry too much to fly.' } : {}) },
      { id: 'ground', label: 'Ride, up to two hexes' }, { id: 'stay', label: 'Do not travel after all' }]);
    if (how === 'stay') return 'stayed';
    if (how === 'fly') {
      yield* rideInRain(ctx, true);
      if (!stranded(s) && !tooHeavy(s)) return yield* fly(ctx);
      say(ctx, 'e079', 'You can no longer fly.');
      grounded = true;
    }
  }
  if (!grounded && !stranded(s) && !(yield* settleLoads(ctx, true))) return 'stayed';
  const walking = !grounded && (yield* rideInRain(ctx)), speed = () => (walking ? 1 : partySpeed(s));
  for (let moved = 0; ; moved++) {
    // Loads matter only while travelling (r206), so not once the day's moves are over.
    if (moved && speed() <= moved) return;
    // Rain may have killed a mount. Checked again afterwards, because leaving someone behind can make others go too.
    if (!stranded(s) && !(yield* settleLoads(ctx))) return;
    if (stranded(s)) {
      say(ctx, 'r206', 'Nobody can carry you. You stay where you are.');
      return;
    }
    s.today.moreMoves = moved + 1 < speed();
    s.trail = ['r204'];
    const hexes = waysOut(s).map(id => {
      const road = onRoad(s, id), crossing = !road && mustCross(s, id), terrain = hexInfo(id).terrain;
      return {
        id,
        lost: roadBetween(s.hex, id) ? null : // also when the river comes first
          tables.travel[crossing || s.acrossRiver ? terrain : hexInfo(s.hex).terrain].lost,
        event: tables.travel[terrain].event,
        ...(road ? { note: 'by road' } : crossing ? { note: 'across the river' } : {}),
      };
    });
    const to = (yield { kind: 'hex', sectionId: 'r204', text: moved ? 'You can ride on one more hex today.' : 'Where do you want to go?', hexes, canStop: moved > 0 }) as string;
    if (to === 'stop') return;
    const from = s.hex, risky = !walking && badGoing(s), more = yield* enter(ctx, to);
    if (risky && s.hex !== from) yield* lameHorses(ctx);
    if (!more) return;
  }
}

/** The hexes you may set out for. */
function waysOut(s: GameState): HexId[] {
  const open = neighbors(s.hex).filter(h => !s.hexMemory[h]?.barred), b = s.blocked;
  return b?.hex === s.hex && b.id !== 'e086' && open.includes(b.from) ? [b.from] : open;
}

// ---- Flying (r204d, r205c)

export function* fly(ctx: Ctx): Flow {
  const { s } = ctx, t = s.today;
  t.flying = t.flew = true;
  let quiet = false; // no event in the last hex, so there will be one on landing
  for (let moved = 0; moved < t.range; moved++) {
    if (moved && tooHeavy(s)) { say(ctx, 'r204', 'You can no longer carry everyone through the air.'); break; }
    t.moreMoves = moved + 1 < t.range;
    s.trail = ['r204'];
    const { lost, event } = tables.travel.airborne;
    const text = moved ? `You can fly on. That would be hex ${moved + 1} of ${t.range}.` : 'Where do you want to fly?';
    const hexes = neighbors(s.hex).filter(h => !s.hexMemory[h]?.barred).map(id => ({ id, lost, event, note: 'by air' }));
    const to = (yield { kind: 'hex', sectionId: 'r204', text, hexes, canStop: moved > 0 }) as string;
    if (to === 'stop') break;
    const from = s.hex;
    if (t.storm) {
      t.storm = false;
      if (yield* stormAhead(ctx)) return yield* forcedDown(ctx, from);
      if (moved >= t.range) break;
    }
    if (yield* lostRoll(ctx, 'airborne')) {
      if (yield* atLeast(ctx, 'r205', 4, 'Do you drift?')) yield* drift(ctx, 'r205', 1);
      quiet = true;
      break;
    }
    yield* moveTo(ctx, to, 'r204');
    memory(s, to).visited = true;
    const o = yield* travelEvent(ctx, 'airborne');
    if (o === 'dayOver' || t.escaped || t.hiding) return yield* forcedDown(ctx, to);
    if (moved + 1 > t.range) { // headwinds met in the third hex (e103)
      say(ctx, 'e103', 'You are blown back to where you came from.');
      yield* moveTo(ctx, from, 'e103');
      break;
    }
    quiet = o === null;
  }
  t.flying = false;
  yield* landing(ctx, quiet);
}
/** An event ends the flight in this hex, unless it took you somewhere else. */
function* forcedDown(ctx: Ctx, hex: HexId): Flow {
  const { s } = ctx;
  s.today.flying = false;
  if (s.hex === hex && !s.today.escaped && !s.today.hiding) yield* landing(ctx, false);
}
/** What waits in the hex where you come down for the night. `event`: with a travel event, if there was none in the air. */
export function* landing(ctx: Ctx, event = true): Flow<Outcome | null> {
  const { s } = ctx, to = s.hex;
  if (memory(s).lair && s.today.flew && (yield* choose(ctx, 'e115', 'The eagles’ lair is here.', [{ id: 'lair', label: 'Land at the lair' }, { id: 'land', label: 'Land elsewhere in the hex' }])) === 'lair') {
    s.today.fed = s.today.atLair = true;
    say(ctx, 'e115', 'The eagles feed you all tonight.');
    return 'dayOver';
  }
  if (memory(s).keep) return yield* runSection(ctx, 'e061');
  return yield* arrive(ctx, to, event ? yield* travelEvent(ctx, hexInfo(to).terrain) : null);
}
/** Be carried in one random direction, rivers or no rivers. The edge of the map stops you. */
export function* drift(ctx: Ctx, section: string, far: number): Flow<HexId> {
  const { s } = ctx, d = DIRS[(yield* roll(ctx, 1, 'In which direction?', { section })).total - 1];
  let to = s.hex;
  for (let i = 0; i < far; i++) to = neighbor(to, d) ?? to;
  if (to === s.hex) say(ctx, section, 'The edge of the map stops you.');
  else yield* moveTo(ctx, to, section);
  memory(s, to).visited = true;
  return to;
}
/** Flying on into the storm (e105). True if the day is over. */
function* stormAhead(ctx: Ctx): Flow<boolean> {
  const { total } = yield* roll(ctx, 1, 'You fly on. What does the storm bring?', { section: 'e105', reads: FIRST });
  if (total === 4 || total === 5) { say(ctx, 'e105', 'You come through it.'); return false; }
  if (total === 6) { yield* violentWeather(ctx); return true; }
  return (yield* runSection(ctx, ['e103', 'e102', 'e079'][total - 1])) === 'dayOver';
}
function* violentWeather(ctx: Ctx): Flow {
  say(ctx, 'e105', 'Gigantic winds blow you out of control.');
  const { total } = yield* roll(ctx, 1, 'How far? (half the die, rounded up)', { section: 'e105' });
  yield* drift(ctx, 'e105', Math.ceil(total / 2));
  yield* crash(ctx, 'e105');
}
/** Come down hard, alone, with what you carry yourself (e105, e111). */
export function* crash(ctx: Ctx, section: string): Flow {
  const { s } = ctx;
  scatter(ctx, section, 'Everyone else is blown away and lost.');
  s.spareMounts = [];
  s.party[0].mount = null;
  say(ctx, section, 'Your mount is killed in the crash.');
  yield* wound(ctx, 'prince', (yield* roll(ctx, 1, 'How many wounds do you suffer?', { section })).total, section);
  if (!stranded(s)) yield* settleLoads(ctx);
}

/** Roll a direction until it is one the party can take. */
function* randomHex(ctx: Ctx, section: string, purpose: string): Flow<HexId> {
  const { s } = ctx, over = allWinged(s), open = (h: HexId) => over || !mustCross(s, h);
  const near = neighbors(s.hex), free = near.some(h => open(h) && !s.hexMemory[h]?.barred), shut = !near.some(open); // water on every side: the river is no obstacle
  for (let again = false; ; again = true) {
    const { total } = yield* roll(ctx, 1, purpose, { section, bookkeeping: again });
    const d = DIRS[total - 1], to = neighbor(s.hex, d);
    if (to && (shut || open(to)) && !(free && s.hexMemory[to]?.barred)) return to;
    say(ctx, section, `${d} is ${!to ? 'off the map' : !open(to) ? 'across a river' : 'a place you can never go back to'}; roll again.`);
  }
}

/** r218a: flee to a random neighbouring hex. No new event happens there. */
export function* escape(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  turnTo(ctx, 'r218');
  if (s.today.stranded) { say(ctx, 'e092', 'There is water all around. You cannot get away.'); return 'dayOver'; }
  const to = yield* randomHex(ctx, 'r218', 'Which way do you escape?');
  memory(s).escaped = true;
  if (hiddenAt(s)) memory(s).shunned = true;
  s.today.escaped = true;
  yield* moveTo(ctx, to, 'r218');
  memory(s, to).visited = true;
  if (memory(s, to).keep) return yield* runSection(ctx, 'e061');
  return 'dayOver';
}

/** r218b: stay hidden in this hex for the rest of the day. */
export function* hide(ctx: Ctx): Flow<Outcome> {
  ctx.s.today.hiding = true;
  say(ctx, 'r218', 'You hide for the rest of the day.');
  return 'dayOver';
}

/** r219: trail them into a neighbouring hex. */
export function* follow(ctx: Ctx, section: string): Flow {
  turnTo(ctx, 'r219');
  const to = yield* randomHex(ctx, 'r219', 'Which way do they go?');
  yield* moveTo(ctx, to, section);
  memory(ctx.s, to).visited = true;
  if (memory(ctx.s, to).keep && !aloft(ctx.s)) yield* runSection(ctx, 'e061'); // with the eagles you have not landed (e114, e115)
}

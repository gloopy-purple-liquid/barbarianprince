import { dirBetween, distance, hexInfo, isSettlement, neighbor, neighbors, riverBetween, roadBetween } from './board.ts';
import { runSection } from './events/index.ts';
import { badGoing, lameHorses, rideInRain } from './events/hazards.ts';
import { roll, say, turnTo, type Ctx } from './flow.ts';
import { followers, partySpeed, removeFromParty, settleLoads, stranded } from './party.ts';
import { tables, type Line } from './tables.ts';
import { DIRS, type Flow, type GameState, type HexId, type Mod, type Outcome } from './types.ts';

export const memory = (s: GameState, h: HexId) => (s.hexMemory[h] ??= {});

/** Arrive in a hex, without checking for events. */
export function* moveTo(ctx: Ctx, to: HexId, section: string): Flow {
  const { s } = ctx;
  s.hex = to;
  s.acrossRiver = null;
  const { name, terrain } = hexInfo(to);
  say(ctx, section, `You enter hex ${to}${name ? ', ' + name : ''} (${terrain}).`);
  if (isSettlement(to)) for (const c of followers(s).filter(c => c.terms.leavesAtSettlement)) yield* removeFromParty(ctx, c.id, 'left', 'r335');
}

/** Must the river be crossed to go this way? Someone who got lost after crossing is already over it (r205d). */
export const mustCross = (s: GameState, to: HexId) => (s.acrossRiver ? !s.acrossRiver.includes(to) : riverBetween(s.hex, to));

/** The hexes on the same far bank as `to`. */
function farBank(from: HexId, to: HexId): HexId[] {
  const bank = [to], options = neighbors(from).filter(n => riverBetween(from, n));
  for (const h of bank) for (const n of options) if (!bank.includes(n) && dirBetween(h, n) && !riverBetween(h, n)) bank.push(n);
  return bank;
}

const guide = (s: GameState) => followers(s).find(c => c.guide && (!c.guideNear || distance(c.guideNear, s.hex) <= 1));

function* lostRoll(ctx: Ctx, line: Line): Flow<boolean> {
  const { s } = ctx, limit = tables.travel[line].lost;
  if (limit === null) return false;
  const g = guide(s), mods: Mod[] = g ? [{ label: `${g.name} guides you`, value: -1 }] : [];
  const what = line === 'river' ? 'Lost crossing the river?' : 'Lost?';
  if ((yield* roll(ctx, 2, `${what} ${limit} or more: yes`, { section: 'r205', mods, line })).total < limit) return false;
  say(ctx, 'r205', line === 'river' ? 'You find no way over the river.' : 'You are lost.');
  if (g && (yield* roll(ctx, 1, `Does ${g.name} desert? 4 or more: yes`, { section: 'r205' })).total >= 4) yield* removeFromParty(ctx, g.id, 'deserted', 'r205');
  return true;
}

/** Check one line of the Travel Table. Null means nothing happened. */
export function* travelEvent(ctx: Ctx, line: Line): Flow<Outcome | null> {
  const { event, refs } = tables.travel[line];
  const what = line === 'road' ? 'Road event' : line === 'river' ? 'River event' : `Travel event in ${line}`;
  ctx.s.trail = ['r207'];
  if ((yield* roll(ctx, 2, `${what}: ${event} or more`, { section: 'r207' })).total < event) return null;
  const { total } = yield* roll(ctx, 1, `Which event? (${line})`, { section: 'r207' });
  return yield* runSection(ctx, refs[total - 1]);
}

/** Try to enter a neighbouring hex. True if the party may keep moving. */
function* enter(ctx: Ctx, to: HexId): Flow<boolean> {
  const { s } = ctx, from = s.hex, terrain = hexInfo(to).terrain;
  const stopped = (o: Outcome | null) => o === 'dayOver' || s.today.escaped || s.today.hiding;
  s.today.byRoad = roadBetween(from, to);
  if (s.today.byRoad) {
    yield* moveTo(ctx, to, 'r204');
    const o = (yield* travelEvent(ctx, 'road')) ?? (yield* travelEvent(ctx, terrain));
    memory(s, to).visited = true;
    return !stopped(yield* findSecret(ctx, to, o));
  }
  const wasAcross = s.acrossRiver !== null, crossing = mustCross(s, to);
  if (crossing) {
    if (yield* lostRoll(ctx, 'river')) return false;
    if (stopped(yield* travelEvent(ctx, 'river'))) return false;
    s.acrossRiver = riverBetween(from, to) ? farBank(from, to) : null;
    say(ctx, 'r204', 'You cross the river.');
  }
  // Once over the river, the terrain ahead decides whether you get lost (r205d).
  const lost = yield* lostRoll(ctx, crossing || wasAcross ? terrain : hexInfo(from).terrain);
  if (lost) { s.today.moreMoves = false; yield* travelEvent(ctx, terrain); return false; }
  yield* moveTo(ctx, to, 'r204');
  const o = yield* travelEvent(ctx, terrain);
  memory(s, to).visited = true;
  return !stopped(yield* findSecret(ctx, to, o));
}

/** Something you were told is in this hex, found after the normal travel events (e006, e008). */
function* findSecret(ctx: Ctx, to: HexId, o: Outcome | null): Flow<Outcome | null> {
  const { s } = ctx, secret = memory(s, to).secret;
  if (!secret || s.hex !== to || s.today.hiding) return o;
  delete memory(s, to).secret;
  s.trail = [];
  if (secret === 'halflings') return yield* runSection(ctx, 'e070');
  const { total } = yield* roll(ctx, 1, 'You reach the ancient mines. What do you find?', { section: 'e006' });
  return yield* runSection(ctx, ['e059', 'e059', 'e064', 'e064', 'e056', 'e028'][total - 1]);
}

/** The Travel action (r204), on foot or mounted. 'stayed' when the player thinks better of it before setting out. */
export function* travelAction(ctx: Ctx): Flow<'stayed' | void> {
  const { s } = ctx;
  if (!stranded(s) && !(yield* settleLoads(ctx, true))) return 'stayed';
  const walking = yield* rideInRain(ctx), speed = () => (walking ? 1 : partySpeed(s));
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
    const hexes = neighbors(s.hex).filter(h => !s.hexMemory[h]?.barred).map(id => {
      const road = roadBetween(s.hex, id), crossing = !road && mustCross(s, id), terrain = hexInfo(id).terrain;
      return {
        id,
        lost: road ? null : tables.travel[crossing || s.acrossRiver ? terrain : hexInfo(s.hex).terrain].lost,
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

/** Roll a direction until it is one the party can take. */
function* randomHex(ctx: Ctx, section: string, purpose: string): Flow<HexId> {
  const { s } = ctx;
  for (let again = false; ; again = true) {
    const { total } = yield* roll(ctx, 1, purpose, { section, bookkeeping: again });
    const d = DIRS[total - 1], to = neighbor(s.hex, d);
    if (to && !mustCross(s, to)) return to;
    say(ctx, section, `${d} is ${to ? 'across a river' : 'off the map'}; roll again.`);
  }
}

/** r218a: flee to a random neighbouring hex. No new event happens there. */
export function* escape(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  turnTo(ctx, 'r218');
  const to = yield* randomHex(ctx, 'r218', 'Which way do you escape?');
  memory(s, s.hex).escaped = true;
  s.today.escaped = true;
  yield* moveTo(ctx, to, 'r218');
  memory(s, to).visited = true;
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
}

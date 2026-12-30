// Travel by raft (r213, r230).
import { hexInfo } from './board.ts';
import { choose, roll, say, type Ctx } from './flow.ts';
import { memory } from './places.ts';
import { next, riverSides, type Side } from './river.ts';
import { landing, moveTo, travelEvent } from './travel.ts';
import type { Flow, HexId } from './types.ts';

const name = (h: HexId) => `${h}${hexInfo(h).name ? ` ${hexInfo(h).name}` : ''} (${hexInfo(h).terrain})`;
const id = (s: Side) => s.join('|');

export function* pickSide(ctx: Ctx, section: string, text: string, sides: Side[]): Flow<Side> {
  if (sides.length === 1) return sides[0];
  const a = yield* choose(ctx, section, text, sides.map(s => ({ id: id(s), label: `Between ${name(s[0])} and ${name(s[1])}` })));
  return sides.find(s => id(s) === a)!;
}
export function* goAshore(ctx: Ctx, section: string, side: Side): Flow {
  const { s } = ctx, open = side.filter(h => !s.hexMemory[h]?.barred), banks = open.length ? open : side;
  const to = banks.length === 1 ? banks[0] : yield* choose(ctx, section, 'On which bank do you land?', banks.map(h => ({ id: h, label: name(h) })));
  yield* moveTo(ctx, to, section);
  memory(s, to).visited = true;
}

/** Hire raftsmen on the bank (e122). The raft is ready tomorrow. */
export function boardRaft(ctx: Ctx, side: Side) { ctx.s.raft = [...side]; }

export function* raftAction(ctx: Ctx): Flow {
  const { s } = ctx;
  let side = yield* pickSide(ctx, 'r213', 'Where does the raft set out?', s.raft!.includes(s.hex) ? [s.raft!] : riverSides(s.hex));
  const ways = [next(side, true).length ? { id: 'down', label: 'Downriver, three hexsides' } : null, next(side, false).length ? { id: 'up', label: 'Upriver, two hexsides' } : null].filter(o => o !== null);
  const down = (yield* choose(ctx, 'r213', 'Which way do you go?', ways)) === 'down';
  for (let i = 0; i < (down ? 3 : 2); i++) {
    const on = next(side, down);
    if (!on.length) { say(ctx, 'r213', 'The river leaves the map here.'); break; }
    side = yield* pickSide(ctx, 'r213', 'The river divides. Which way?', on);
  }
  s.raft = side;
  yield* goAshore(ctx, 'r213', side);
  s.raft = side;
  const o = yield* travelEvent(ctx, 'rafting');
  if (!s.today.escaped && !s.today.hiding && o !== 'dayOver') yield* landing(ctx);
  if (!s.raft || !(s.raft as Side).includes(s.hex)) { s.raft = null; return; }
  if ((yield* roll(ctx, 2, 'Does the raft stop here for good? 12: yes', { section: 'r213' })).total === 12) { s.raft = null; say(ctx, 'r213', 'The raft goes no further.'); }
}

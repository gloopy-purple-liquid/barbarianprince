// Drops well-equipped, varied parties straight into every event and plays on from there.
// Random games end too soon to meet most events. Usage: npm run stress -- <parties per event> [first seed]
import { allHexes, hexInfo, isSettlement } from '../src/engine/board.ts';
import { day, watch } from '../src/engine/day.ts';
import { handlers, runSection } from '../src/engine/events/index.ts';
import { DayEnds } from '../src/engine/flow.ts';
import type { Root } from '../src/engine/game.ts';
import { seededRng } from '../src/engine/rng.ts';
import { ITEMS } from '../src/engine/sections.ts';
import { newDay } from '../src/engine/state.ts';
import { travelEvent } from '../src/engine/travel.ts';
import type { Character, Hidden } from '../src/engine/types.ts';
import { autoplay } from './autoplay.ts';

const KINDS = ['human', 'human', 'magician', 'wizard', 'witch', 'priest', 'monk', 'elf', 'dwarf', 'halfling', 'eagle', 'giant', 'griffon', 'porter'];
const HIDDEN: Hidden[] = [{ site: 'castle', id: 'e059', open: true }, { site: 'ruins', id: 'e064', open: true }, { site: 'town', id: 'e065', open: true }, { site: 'temple', id: 'e066', open: true }, { site: 'castle', id: 'e068', open: true }, { site: 'town', id: 'e070', open: true }, { site: 'town', id: 'e165', open: false }, { site: 'castle', id: 'e166', open: true }];
const ALL = [...Array.from({ length: 15 }, (_, i) => `e${180 + i}`).filter(i => i !== 'e188'), 'e140', ...Object.keys(ITEMS)];
/** A whole class of places, so that each kind of audience and terrain comes up often. */
const SPECIAL = ['1212', '0323', '1923', '2018', '0109', '1611', '0901', ...allHexes.filter(h => hexInfo(h).site)];
const COURTS = allHexes.filter(isSettlement);

/** A game that opens with an event happening to a party drawn from this seed. Null: an ordinary day. */
export const inTheMiddle = (seed: number, id: string | null): Root => function* (ctx) {
  const { s } = ctx, { next } = seededRng(seed ^ 0x1234567), pick = <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)], often = (p: number) => next() < p;
  const flying = id !== null && ((id >= 'e102' && id <= 'e117') || often(0.08));
  s.day = 1 + Math.floor(next() * 55);
  s.witsBase = 2 + Math.floor(next() * 5);
  const court = id !== null && id >= 'e148' && id <= 'e161'; // on the way to an audience, so there is someone to see
  s.hex = court ? pick(COURTS) : often(0.4) ? pick(SPECIAL) : pick(allHexes);
  s.today = newDay(s.hex);
  s.food = Math.floor(next() * 40);
  const p = s.party[0];
  p.gold = pick([0, 3, 30, 150, 400]);
  p.wounds = pick([0, 0, 0, 3]);
  for (let i = 0; i < 6; i++) if (often(0.5)) s.possessions.push(pick(ALL));
  if (s.possessions.includes('e141')) s.teeth = 5;
  for (let i = 0, n = pick([0, 1, 2, 3, 6]); i < n; i++) {
    const kind = pick(KINDS), c: Character = {
      id: `f${i}`, name: `${kind} ${i}`, kind, skill: 1 + Math.floor(next() * 7), endurance: 3 + Math.floor(next() * 5), wounds: 0, poison: 0, wealth: pick([0, 5, 25]), gold: pick([0, 0, 10, 60]), mount: null, starvedDays: 0,
      terms: pick<Character['terms']>([{ type: 'free' }, { type: 'free' }, { type: 'wage', wage: 2, paidThroughDay: s.day }, { type: 'share' }, { type: 'slave' }]), guide: often(0.2),
      ...(kind === 'eagle' || kind === 'griffon' ? { flies: true } : {}), ...(kind === 'griffon' ? { steed: true } : {}), ...(kind === 'giant' ? { noMount: true, eats: 2 } : {}),
      ...(often(0.08) ? { love: true } : {}), ...(often(0.1) ? { south: true } : {}), ...(often(0.05) ? { heir: true } : {}), ...(often(0.05) ? { charm: true } : {}), ...(often(0.05) ? { fugitive: true } : {}), ...(often(0.05) ? { haggles: true } : {}), ...(often(0.05) ? { song: true } : {}),
    };
    s.party.push(c);
  }
  const mount = (kind: 'horse' | 'pegasus') => ({ id: `m${s.nextId++}`, kind, starvedDays: 0 });
  if (flying) { for (const c of s.party) if (!c.flies) s.spareMounts.push(mount('pegasus')); s.party = s.party.filter(c => !c.noMount); }
  else for (let i = 0, n = pick([0, 0, 1, s.party.length, s.party.length + 3]); i < n; i++) s.spareMounts.push(mount(pick(['horse', 'horse', 'pegasus'])));
  s.secrets = ['e143', 'e144', 'e145', 'e146'].filter(() => often(0.4));
  s.portals = pick([0, 0, 1, 2]);
  s.kills = pick([0, 3, 9]);
  const m = (s.hexMemory[s.hex] = { visited: true } as NonNullable<(typeof s.hexMemory)[string]>);
  if (!hexInfo(s.hex).site && often(0.4)) m.hidden = { ...pick(HIDDEN) };
  if (often(0.2)) m.caches = [{ gold: 40, items: ['e180'] }];
  if (often(0.2)) m.clues = [pick(['e026', 'e147'] as const)];
  if (often(0.15)) m.arch = true;
  if (often(0.15)) m.portal = true;
  if (often(0.1)) m.letter = true;
  s.cameFrom = often(0.7) ? pick(allHexes.filter(h => h !== s.hex)) : null;
  yield* watch(ctx, (function* () {
    if (id) {
      s.today.action = 'travel';
      s.today.flying = s.today.flew = flying;
      s.today.moreMoves = often(0.5);
      try { if (id === 'any') yield* travelEvent(ctx, hexInfo(s.hex).terrain); else yield* runSection(ctx, id); } catch (e) { if (!(e instanceof DayEnds)) throw e; }
      s.day++;
      s.today = newDay(s.hex);
    }
    for (;;) yield* day(ctx);
  })());
};
export const places = [null, 'any', ...Object.keys(handlers).filter(id => id !== 'e053')];

if (import.meta.main) {
  const each = +(process.argv[2] ?? 100), first = +(process.argv[3] ?? 1), seen = new Set<string>();
  let n = 0, failed = 0, won = 0;
  for (const id of places) for (let i = 0; i < each; i++) {
    const seed = first + n++;
    try {
      const { result, sectionsSeen } = autoplay(seed, 20_000, inTheMiddle(seed, id));
      sectionsSeen.forEach(x => seen.add(x));
      if (!result) throw new Error('never ends');
      if (result.won) won++;
    } catch (e) { if (++failed <= 12) console.error(`${id}, seed ${seed}:`, e instanceof Error ? ((e.cause as Error)?.stack ?? e.message).slice(0, 700) : e); }
  }
  console.log(`${n} games, ${won} won, ${failed} failed; never met: ${Object.keys(handlers).filter(id => !seen.has(id)).join(' ') || 'none'}`);
  process.exitCode = failed ? 1 : 0;
}

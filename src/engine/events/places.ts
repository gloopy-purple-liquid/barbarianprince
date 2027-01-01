// Towns, castles, temples and ruins that are not on the map (e059, e064 to e068, e070, e165, e166).
import { hexInfo } from '../board.ts';
import { choose, confirm, oneOf, roll, say, type Ctx } from '../flow.ts';
import { charisma, wearCharisma } from '../items.ts';
import { followers, isA, removeFromParty } from '../party.ts';
import { eventHex, hiddenAt, memory, transport } from '../places.ts';
import { MAGIC } from '../possessions.ts';
import { escape, slipAway } from '../travel.ts';
import type { Flow, HexId, Hidden, Outcome } from '../types.ts';
import { mod } from './build.ts';
import { arrest } from './captivity.ts';
import { runSection } from './index.ts';
import { outwits, visit } from './meetings.ts';

const names: Record<string, string> = { town: 'a town', castle: 'a castle', temple: 'a temple', ruins: 'ruins' };
/** Something else is here already, so there is no room for another (one per hex). */
const taken = (ctx: Ctx, id: string, h: HexId) => { const there = hiddenAt(ctx.s, h); return hexInfo(h).site ?? (there && there.id !== id ? there.site : undefined); };
/** Remember what is in this hex. False if the hex already has a place of its own. */
export function* find(ctx: Ctx, section: string, place: Hidden, h: HexId = eventHex(ctx.s)): Flow<boolean> {
  const old = taken(ctx, place.id, h);
  if (old) { say(ctx, section, `It is the place you already know: ${names[old]} in hex ${h}.`); return false; }
  memory(ctx.s, h).hidden = place;
  say(ctx, section, `There ${place.site === 'ruins' ? 'are' : 'is'} ${names[place.site]} in hex ${h} from now on.`);
  if (h === ctx.s.hex) yield* slipAway(ctx);
  return true;
}

/** Arrested in a place that is not on the map: you are held there, even if you were lost and only at its edge (r205). */
function* seized(ctx: Ctx, dieMod = 0): Flow<Outcome> {
  if (ctx.s.today.lost) transport(ctx.s, ctx.s.today.lost);
  return yield* arrest(ctx, dieMod);
}

export function* e059(ctx: Ctx): Flow<Outcome> {
  if (yield* outwits(ctx, 'e059', 'Do the dwarves arrest you?')) return yield* seized(ctx);
  yield* find(ctx, 'e059', { site: 'castle', id: 'e059', open: true });
  return 'dayOver';
}
export function* e064(ctx: Ctx): Flow<Outcome> { yield* find(ctx, 'e064', { site: 'ruins', id: 'e064', open: true }); return 'dayOver'; }
export function* e065(ctx: Ctx): Flow<Outcome> { yield* find(ctx, 'e065', { site: 'town', id: 'e065', open: true }); return 'dayOver'; }
export function* e070(ctx: Ctx): Flow<Outcome> { yield* find(ctx, 'e070', { site: 'town', id: 'e070', open: true }); return 'dayOver'; }
export function* e066(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, h = eventHex(s), m = memory(s, h);
  if (taken(ctx, 'e066', h)) { yield* find(ctx, 'e066', { site: 'temple', id: 'e066', open: true }); return 'done'; }
  if (m.hidden?.open) { say(ctx, 'e066', 'The guardians know you, and let you in.'); return 'dayOver'; }
  const charm = charisma(s), caught = yield* outwits(ctx, 'e066', 'Do the guardian monks arrest you?', true, [mod('Charisma Talisman', -charm)]);
  if (charm) yield* wearCharisma(ctx);
  if (caught) { m.hidden = { site: 'temple', id: 'e066', open: false }; return yield* seized(ctx, -1); }
  m.shunned = false;
  yield* find(ctx, 'e066', { site: 'temple', id: 'e066', open: true });
  return 'dayOver';
}
export function* e067(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e067', 'You come across mines that seem abandoned.', 'Go in', 'Leave them alone'))) return 'done';
  yield* runSection(ctx, yield* oneOf(ctx, 'e067', 'What is in the mines?', ['e059', 'e051', 'e046', 'e045', 'e028', 'e028']));
  return 'dayOver';
}
export function* e068(ctx: Ctx): Flow<Outcome> {
  const id = yield* oneOf(ctx, 'e068', 'Whose home is it?', ['e023', 'e023', 'e024', 'e016', '', '']);
  if (id === 'e016') return yield* visit(ctx, id, (yield* roll(ctx, 1, 'How do you go in? Even: as a friend, odd: as a raider', { section: 'e068' })).total % 2 === 1);
  if (id) return yield* runSection(ctx, id);
  return (yield* find(ctx, 'e068', { site: 'castle', id: 'e068', open: true })) ? yield* tower(ctx) : 'done';
}
/** The wizard in the tower tolerates no rivals (e068a). Also on every return. */
export function* tower(ctx: Ctx): Flow<Outcome> {
  const rivals = followers(ctx.s).filter(c => isA(c, MAGIC));
  if (!rivals.length) return 'dayOver';
  const names = rivals.map(c => c.name).join(', ');
  if ((yield* choose(ctx, 'e068', `The wizard of this tower will not tolerate ${names}.`, [{ id: 'run', label: 'Escape together' }, { id: 'stay', label: `Stay, and lose ${names}` }])) === 'run') return yield* escape(ctx);
  for (const c of rivals) yield* removeFromParty(ctx, c.id, 'deserted', 'e068');
  return 'dayOver';
}
function* elven(ctx: Ctx, id: 'e165' | 'e166'): Flow<Outcome> {
  const { s } = ctx, h = eventHex(s), m = memory(s, h), town = id === 'e165', place: Hidden = { site: town ? 'town' : 'castle', id, open: !s.today.lost }; // if you are lost, they decide again when you get there
  if (taken(ctx, id, h)) { yield* find(ctx, id, place); return 'done'; }
  if (m.hidden?.open) { say(ctx, id, 'You are already welcome here.'); return 'dayOver'; }
  const caught = yield* outwits(ctx, id, 'Do the elves arrest you?', !town, [
    mod('elf or magic user in your party', followers(s).some(c => isA(c, ['elf', ...MAGIC])) ? -1 : 0), mod('dwarf in your party', followers(s).some(c => c.kind === 'dwarf') ? 1 : 0)]);
  if (caught) { m.hidden = { ...place, open: false }; return yield* seized(ctx); }
  yield* find(ctx, id, place);
  return 'dayOver';
}
export function* e165(ctx: Ctx): Flow<Outcome> { return yield* elven(ctx, 'e165'); }
export function* e166(ctx: Ctx): Flow<Outcome> { return yield* elven(ctx, 'e166'); }

// What special possessions do (e180 to e194).
import { FIRST, choose, confirm, roll, say, type Ctx } from './flow.ts';
import { itemName } from './sections.ts';
import type { Character, Flow, GameState } from './types.ts';

/** Does this character have it on them? What you carry counts as the Prince's own. */
export const carries = (s: GameState, c: Character, item: string) => (c.id === 'prince' ? s.possessions : c.items ?? []).includes(item);

export function takeOne(list: string[], item: string): boolean {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
  return i >= 0;
}
export function loseItem(s: GameState, item: string): boolean {
  if (item === 'e141') s.teeth = 0; // they are in the box
  return takeOne(s.possessions, item);
}
/** Hydra's teeth, all kept in one box (e141). */
export function gainTeeth(s: GameState, n: number) {
  s.teeth += n;
  if (n && !s.possessions.includes('e141')) s.possessions.push('e141');
}
/** Take an item from whoever carries it. */
export const shed = (s: GameState, c: Character, item: string) => takeOne(c.id === 'prince' ? s.possessions : c.items ?? [], item);
export function gainItem(ctx: Ctx, item: string, section: string) {
  ctx.s.possessions.push(item);
  const name = itemName(item);
  say(ctx, section, `You now have: ${name}${/^e\d/.test(item) ? ` (${item})` : ''}.`);
}

/** The Endurance Sash changes a number that everything else reads, so it is put on and taken off here. */
export function wearSashes(s: GameState) {
  for (const c of s.party) {
    const on = carries(s, c, 'e183');
    if (on === !!c.sash) continue;
    c.endurance += on ? 1 : -1;
    if (on) c.sash = true;
    else { delete c.sash; c.wounds = Math.min(c.wounds, c.endurance - 1); c.poison = Math.min(c.poison, c.wounds); }
  }
}

/** Use the Resistance Talisman against magic (e184). True if the magic is stopped. */
export function* resist(ctx: Ctx, section: string, what: string): Flow<boolean> {
  const { s } = ctx;
  if (!s.possessions.includes('e184') || !(yield* confirm(ctx, section, `${what} You carry the Resistance Talisman.`, 'Use the talisman', 'Do not use it'))) return false;
  say(ctx, 'e184', 'The talisman stops the magic.');
  if ((yield* roll(ctx, 1, 'Does the talisman shatter? 6: yes', { section: 'e184' })).total === 6) { loseItem(s, 'e184'); say(ctx, 'e184', 'The talisman shatters.'); }
  return true;
}

/** What the wearer's ring and amulet leave of a wound (e187, e191). Against magic the ring counts the worse of two rolls. */
export function* soak(ctx: Ctx, c: Character, n: number, poison: number, magic = false): Flow<{ n: number; poison: number }> {
  const { s } = ctx;
  if (poison > 0 && carries(s, c, 'e187')) {
    say(ctx, 'e187', `The amulet takes ${poison} poison wound${poison === 1 ? '' : 's'}.`);
    n -= poison; poison = 0;
    if ((yield* roll(ctx, 2, 'Is the amulet full? 12: yes', { section: 'e187', bookkeeping: true })).total === 12) { shed(s, c, 'e187'); say(ctx, 'e187', 'The amulet can take no more, and is thrown away.'); }
  }
  if (n > 0 && carries(s, c, 'e191')) {
    const ward = function* (question: string) { return (yield* roll(ctx, 2, question, { section: 'e191', reads: FIRST })).total; };
    const total = magic ? Math.max(yield* ward('Does the ring ward the magic? The worse of two rolls counts'), yield* ward('Does the ring ward the magic? The second roll')) : yield* ward('Does the ring ward the blow?');
    if (total <= 8) { say(ctx, 'e191', 'The ring wards it off.'); return { n: 0, poison: 0 }; }
    if (total <= 11) { n--; poison = Math.min(poison, n); say(ctx, 'e191', 'The ring turns one wound aside.'); }
    else { n++; shed(s, c, 'e191'); say(ctx, 'e191', 'The ring melts, and burns one more wound.'); }
  }
  return { n, poison };
}

/** +1 wit & wiles while talking, from the Charisma Talisman (e189). */
export const charisma = (s: GameState) => (s.possessions.includes('e189') ? 1 : 0);
export function* wearCharisma(ctx: Ctx): Flow {
  if (!charisma(ctx.s) || (yield* roll(ctx, 2, 'Is the Charisma Talisman worn out? 12: yes', { section: 'e189', bookkeeping: true })).total < 12) return;
  loseItem(ctx.s, 'e189');
  say(ctx, 'e189', 'The Charisma Talisman has worn out.');
}

/** Hand over a Gift of Charm, if you have one and want to (e182, e163). */
export function* giveCharm(ctx: Ctx, section: string, to: Character, result: string): Flow<boolean> {
  const { s } = ctx, girl = s.party.find(c => c.charm && !c.starvedDays && !c.love);
  if (!s.possessions.includes('e182') && !girl) return false;
  const pick = yield* choose(ctx, section, `The talk goes this way: ${result}. A gift would let you roll twice more and take the result you like best.`, [
    { id: 'keep', label: 'Take this result' }, ...(s.possessions.includes('e182') ? [{ id: 'gift', label: 'Give the Gift of Charm' }] : []), ...(girl ? [{ id: 'girl', label: `Give away ${girl.name}` }] : [])]);
  if (pick === 'keep') return false;
  if (pick === 'gift') { loseItem(s, 'e182'); (to.items ??= []).push('e182'); say(ctx, 'e182', `You give the Gift of Charm to ${to.name}.`); }
  else { s.party = s.party.filter(c => c !== girl); say(ctx, 'e163', `You give ${girl!.name} to ${to.name}.`); }
  return true;
}

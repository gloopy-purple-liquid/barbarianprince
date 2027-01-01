// Days when you are not your own master: jail, slavery and madness (e024, e035, e060 to e063).
import { hexInfo } from '../board.ts';
import { FIRST, choose, DayEnds, passDays, roll, say, type Ctx } from '../flow.ts';
import { resist } from '../items.ts';
import { allMounts, feed, find, followers, keepOwnMount, partFromLove, pay, prince, princeDies, removeFromParty, scatter, strip, trueLove, wits, wound } from '../party.ts';
import { transport } from '../places.ts';
import { drift, escape } from '../travel.ts';
import type { Captive, Flow, Outcome } from '../types.ts';

/** Arrested by a lord who is not here, you are jailed where they live (e042, e130). */
function toJail(ctx: Ctx, section: string) {
  const { s, place, march } = ctx;
  if (!place) return;
  ctx.place = ctx.march = undefined;
  const { name, site } = hexInfo(place);
  say(ctx, section, `You are jailed at ${name ?? site} (${place}).`);
  transport(s, place);
  if (march) passDays(ctx, march);
}
/** The jailers feed you, unless you had your supper before they came (e060 to e063). */
function jailFood({ s }: Ctx) {
  if (s.today.peopleServed) return;
  for (const c of s.party) feed(c);
  for (const m of allMounts(s)) m.starvedDays = 0;
}
function* lockUp(ctx: Ctx, how: Captive['how'], text: string): Flow<never> {
  toJail(ctx, how);
  strip(ctx.s);
  jailFood(ctx);
  ctx.s.captive = { how, days: 0 };
  say(ctx, how, text);
  throw new DayEnds();
}
const outOf = (ctx: Ctx) => { ctx.s.captive = null; };

export function* e061(ctx: Ctx): Flow<Outcome> {
  return yield* lockUp(ctx, 'e061', 'You are condemned to death, and lose all you own. Every morning may be your last.');
}
export function* e062(ctx: Ctx): Flow<Outcome> {
  scatter(ctx, 'e062', 'Your followers are imprisoned or sold as slaves. You will not see them again.');
  return yield* lockUp(ctx, 'e062', 'You are thrown into a deep dungeon, and lose all you own.');
}
export function* e063(ctx: Ctx): Flow<Outcome> {
  return yield* lockUp(ctx, 'e063', 'You are imprisoned, and lose all you own.');
}
export function* arrest(ctx: Ctx, dieMod = 0): Flow<Outcome> {
  const { s } = ctx, { total } = yield* roll(ctx, 1, 'How grave is the offence?', { section: 'e060', reads: FIRST, mods: [{ label: 'the temple’s anger', value: dieMod }] });
  if (total <= 1) return yield* e061(ctx);
  if (total === 2) return yield* e062(ctx);
  if (total <= 4) return yield* e063(ctx);
  toJail(ctx, 'e060');
  jailFood(ctx);
  say(ctx, 'e060', 'A minor offence. You are held overnight, and fined in the morning.');
  s.effects.push({ type: 'dawn', untilDay: s.day + 1, data: { id: 'e060' } });
  throw new DayEnds();
}
export function* e060(ctx: Ctx): Flow<Outcome> { return yield* arrest(ctx); }

/** e060a, the next morning. */
export function* fined(ctx: Ctx): Flow {
  const { s } = ctx, bill = () => 10 + 2 * s.party.length + allMounts(s).length;
  if (prince(s).gold < 12) { say(ctx, 'e060', 'You cannot even pay for your own release.'); yield* e063(ctx); }
  for (;;) {
    const short = prince(s).gold < bill();
    const a = yield* choose(ctx, 'e060', `The fine is 10 gold, and jail costs 2 for each person and 1 for each mount: ${bill()} gold in all. Whoever you do not pay for is lost.`, [
      { id: 'pay', label: `Pay ${bill()} gold`, ...(short ? { disabled: 'You do not have enough gold.' } : {}) },
      ...followers(s).filter(c => c !== trueLove(s) || short).map(c => ({ id: c.id, label: `Leave ${c.name} in jail` })),
      ...(allMounts(s).length ? [{ id: 'mount', label: 'Give up a mount' }] : [])]);
    if (a === 'pay') { pay(ctx, bill(), 'e060', 'and are released'); return; }
    if (a === 'mount') {
      const c = [...s.party].reverse().find(c => c.mount);
      if (s.spareMounts.length) s.spareMounts.pop(); else c!.mount = null;
    } else if (trueLove(s)?.id === a) partFromLove(s);
    else yield* removeFromParty(ctx, a, 'lost', 'e060');
  }
}

/** The day is spent, only the evening is left, or the day is yours. */
type Held = 'held' | 'evening' | 'free';
/** A day in someone else's hands, in place of a daily action. */
export function* heldDay(ctx: Ctx): Flow<Held> {
  const { s } = ctx, c = s.captive!, p = prince(s);
  s.trail = [c.how];
  c.days++;
  const morning = { section: c.how, bookkeeping: true };
  if (c.how === 'e061' || c.how === 'e063') {
    const { total } = yield* roll(ctx, 1, c.how === 'e061' ? 'Another morning in prison. 1: you escape, 6: the headsman' : 'Another morning in prison. 1: you escape', morning);
    if (c.how === 'e061' && total === 6) princeDies(ctx, 'You are put to death.');
    if (total !== 1) { jailFood(ctx); return 'held'; }
    for (const f of followers(s)) {
      if (!find(s, f.id)) continue;
      const need = c.how === 'e061' ? 2 : 1;
      if ((yield* roll(ctx, 1, `Does ${f.name} escape with you? ${need === 2 ? '1 or 2' : '1'}: yes`, { section: c.how, ...(c.how === 'e061' ? { reads: FIRST } : {}) })).total <= need) continue;
      if (f === trueLove(s)) { partFromLove(s); say(ctx, 'r228', `${f.name} will look for you.`); }
      else yield* removeFromParty(ctx, f.id, 'lost', c.how);
    }
    return yield* flee(ctx);
  }
  if (c.how === 'e062') {
    if ((yield* roll(ctx, 2, 'Another morning in the dungeon. 2 or 3: you escape', morning)).total <= 3) return yield* flee(ctx);
    if (c.days % 7 === 0) { say(ctx, 'e062', 'Another week in the damp and the dark.'); yield* wound(ctx, 'prince', 1, 'e062', true); }
    jailFood(ctx);
    return 'held';
  }
  if (c.how === 'e024') {
    say(ctx, 'e024', 'The wizard drives you on.');
    yield* drift(ctx, 'e024', 1);
    if (c.days % 3 === 0) yield* wound(ctx, 'prince', 1, 'e024');
    yield* breakAway(ctx);
    return 'held';
  }
  // e035: out of your mind
  if (c.left === undefined) {
    c.left = (yield* roll(ctx, 1, 'How many days do you wander, out of your mind?', { section: 'e035', mods: [{ label: 'booklet', value: -1 }] })).total;
    if (c.left > 0) say(ctx, 'e035', `You will wander for ${c.left} day${c.left === 1 ? '' : 's'}.`);
  }
  if (c.left <= 0) { outOf(ctx); say(ctx, 'e035', 'Your mind returns.'); return 'free'; }
  yield* drift(ctx, 'e035', 1);
  p.starvedDays++;
  if (--c.left <= 0) { outOf(ctx); say(ctx, 'e035', 'Your mind returns. Tomorrow you are yourself again.'); }
  return 'held';
}
function* flee(ctx: Ctx): Flow<Held> {
  outOf(ctx);
  say(ctx, 'r218', 'You escape!');
  yield* escape(ctx);
  ctx.s.today.action = 'escape'; // the escape takes the whole day; supper is still to be found
  return 'evening';
}
/** The wizard's slave tries to get away at the end of the day (e024). */
function* breakAway(ctx: Ctx): Flow {
  const { total } = yield* roll(ctx, 1, 'Do you get away from the wizard tonight? 6: yes, 1: he catches you trying', { section: 'e024' });
  if (total === 1) yield* wound(ctx, 'prince', 1, 'e024');
  if (total !== 6) return;
  outOf(ctx);
  yield* escape(ctx);
}

export function* e024(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, w = wits(s);
  if (yield* resist(ctx, 'e024', 'The wizard reaches for your minds.')) return yield* escape(ctx);
  if ((yield* roll(ctx, 1, `Does the wizard’s spell take hold? ${w} or more: yes`, { section: 'e024' })).total < w) {
    say(ctx, 'e024', 'His spell fails.');
    return yield* escape(ctx);
  }
  scatter(ctx, 'e024', 'Your followers become the wizard’s slaves, with all they carry.');
  s.spareMounts = [];
  if ((yield* roll(ctx, 1, `Does he take you too? More than ${wits(s)}: yes`, { section: 'e024' })).total <= wits(s)) return yield* escape(ctx);
  strip(s);
  s.captive = { how: 'e024', days: 0 };
  say(ctx, 'e024', 'You are the wizard’s slave, and lose all you own.');
  yield* breakAway(ctx);
  throw new DayEnds();
}

export function* e035(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (yield* resist(ctx, 'e035', 'A guardian spell of chaos washes over you.')) return 'dayOver';
  scatter(ctx, 'e035', 'Everyone wanders off, out of their minds.');
  keepOwnMount(s);
  s.food = 0;
  prince(s).starvedDays++;
  s.captive = { how: 'e035', days: 0 };
  say(ctx, 'e035', 'You wander away without your supper, knowing nothing.');
  throw new DayEnds();
}

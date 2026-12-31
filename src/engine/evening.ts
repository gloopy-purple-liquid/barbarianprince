// The end of the day: hunting, food, wages and lodging (r215 to r217).
import { hexInfo } from './board.ts';
import { runSection } from './events/index.ts';
import { FIRST, amount, choose, confirm, roll, say, type Ctx } from './flow.ts';
import { gainItem, loseItem } from './items.ts';
import { buySome, allMounts, cost, find, followers, gainGold, haggling, isA, isUp, effectiveSkill, mayDesert, pay, prince, removeFromParty, wits, wound, removeMount } from './party.ts';
import { settled, siteOf } from './places.ts';
import { LEARNED, medicine } from './possessions.ts';
import { itemName, ITEM_SECTION } from './sections.ts';
import { tables } from './tables.ts';
import type { Character, Flow, GameState, Mount, Option } from './types.ts';

/** You spend the night in a town, castle or temple, not on the eagles' crag above it (e114). */
const lodged = (s: GameState) => settled(s) && !s.today.eagles;
/** Food and rooms are for sale tonight. */
export const inTown = (s: GameState) => lodged(s) || s.today.asTown;
/** Supper is still to be found, and not given to you. */
export const mealDue = (s: GameState) => !s.today.peopleServed && !s.today.fed && !s.today.guest;
/** Food units the party eats in a day. */
export const rations = (s: GameState) => s.party.reduce((n, c) => n + (c.eats ?? 1), 0);

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Lowest roll on two dice at which a follower deserts. */
export const desertsAt = (s: GameState) => 4 + wits(s);
const desertText = (s: GameState) => `each follower deserts on ${desertsAt(s)} or more with two dice`;

/** r216a and r217: hungry or badly housed followers may leave. */
function* desertion(ctx: Ctx, section: string): Flow {
  const { s } = ctx, singer = followers(s).find(c => c.song);
  if (!s.today.loyal && singer && followers(s).length > 1) {
    const question = `Your followers are angry. ${singer.name} can sing to them, this once, and nobody will leave today.`;
    if (yield* confirm(ctx, 'e049', question, 'Ask for a song', 'Save the song')) { singer.song = false; s.today.loyal = true; }
  }
  if (s.today.loyal) { say(ctx, 'e049', 'The songs keep everyone together.'); return; }
  for (const c of followers(s)) {
    if (c.terms.type === 'slave' && !(c.charm && section === 'r216')) continue; // porters never, slave girls only from hunger (e163)
    yield* mayDesert(ctx, c, (function* () {
      return (yield* roll(ctx, 2, `Does ${c.name} desert? 4 or more: yes`, { section, bookkeeping: true, mods: [{ label: 'wit & wiles', value: -wits(s) }] })).total >= 4;
    })(), section, true);
  }
}

// ---- Hunting (r215b, r215c)

export const canHunt = (s: GameState) => (tables.travel[hexInfo(s.hex).terrain].hunt || s.today.eagles) && !inTown(s) && !s.today.guest && !s.today.hiding && !s.today.noHunt && s.party.some(isUp);

export function huntSkill(s: GameState, c: Character): number {
  const helpers = s.today.action === 'rest' ? s.party.filter(o => o !== c && isUp(o)) : [];
  return effectiveSkill(c) + Math.floor((c.endurance - c.wounds) / 2) + (c.guide ? 1 : 0) + (s.today.eagles ? 1 : 0) + helpers.reduce((n, h) => n + (h.guide ? 2 : 1), 0);
}

function* hunt(ctx: Ctx): Flow {
  const { s } = ctx;
  if (!canHunt(s)) return;
  const helped = s.today.action === 'rest' && s.party.filter(isUp).length > 1;
  const id = yield* choose(ctx, 'r215', `Who goes hunting? The catch is the number shown minus two dice.${helped ? ' You rested today, so the others help.' : ''}`, [
    ...s.party.filter(isUp).map(c => ({ id: c.id, label: `${c.name} (${huntSkill(s, c)})` })), { id: 'none', label: 'Nobody' }]);
  if (id === 'none') return;
  const c = find(s, id)!, skill = huntSkill(s, c);
  const { total: dice } = yield* roll(ctx, 2, `${c.name} hunts: ${skill} minus the dice`, { section: 'r215' });
  let food = Math.max(0, skill - dice);
  if (dice === 12) {
    const { total: n } = yield* roll(ctx, 1, `${c.name} is hurt in the hunt. How many wounds?`, { section: 'r215' });
    const down = c.wounds + n >= c.endurance - 1;
    if (down) food = 0;
    // Someone knocked out while hunting alone does not come back.
    yield* wound(ctx, id, down && !helped ? Math.max(n, c.endurance - c.wounds) : n, 'r215');
  }
  s.food += food;
  say(ctx, 'r215', food ? `The hunt brings in ${food} food.` : 'The hunt brings in nothing.');
  if (hexInfo(s.hex).terrain !== 'farmland' || s.today.eagles) return;
  const { total } = yield* roll(ctx, 1, 'Does anyone object to the hunt? 5 or 6: yes', { section: 'r215', reads: FIRST });
  if (total === 5) yield* runSection(ctx, 'e017');
  if (total === 6) {
    s.today.pursued = true;
    yield* runSection(ctx, 'e050');
    s.today.pursued = false;
  }
}

// ---- Meals (r215, r216)

const dry = (s: GameState) => hexInfo(s.hex).terrain === 'desert' && !hexInfo(s.hex).oasis;
/** What n gold of goods adds to tonight's bill. */
export function price(s: GameState, n: number): number {
  return s.hexMemory[s.hex]?.halfPrice || haggling(s) ? Math.ceil((s.today.bill + n) / 2) - Math.ceil(s.today.bill / 2) : n;
}
function buy(ctx: Ctx, n: number, forWhat: string, section = 'r215') {
  const cost = price(ctx.s, n);
  ctx.s.today.bill += n;
  pay(ctx, cost, section, forWhat);
}
/** How much of n the prince can pay for. */
function affordable(s: GameState, n: number): number {
  while (n > 0 && price(s, n) > prince(s).gold) n--;
  return n;
}
const feed = (c: { starvedDays: number }, days: number) => { c.starvedDays = Math.max(0, c.starvedDays - days); };

function* feedPeople(ctx: Ctx): Flow {
  if (ctx.s.today.guest || ctx.s.today.fed) {
    ctx.s.today.peopleServed = true;
    for (const c of ctx.s.party) feed(c, 1);
    say(ctx, 'r215', 'You all eat your fill at no cost.');
    return;
  }
  const { s } = ctx, each = dry(s) ? 2 : 1, need = rations(s) * each, town = inTown(s), gold = prince(s).gold;
  const starve = function* (section: string): Flow {
    s.today.peopleServed = true;
    for (const c of s.party) c.starvedDays++;
    say(ctx, section, 'Nobody eats today.');
    yield* desertion(ctx, 'r216');
  };
  const hungry = s.party.some(c => c.starvedDays > 1), all = plural(s.party.length, 'person', 'people');
  const options: Option[] = [], short = need - s.food;
  if (town) options.push({ id: 'buy', label: `Buy a meal for ${all} (${price(s, need)} gold)`, ...(price(s, need) > gold ? { disabled: 'You do not have enough gold.' } : {}) });
  if (short <= 0) {
    options.push({ id: 'eat', label: `Eat ${need} of your ${s.food} food` });
    if (hungry && s.food >= need * 2) options.push({ id: 'double', label: `Eat a double meal (${need * 2} food)` });
  } else if (town && s.food > 0 && price(s, short) <= gold) options.push({ id: 'mix', label: `Eat your ${s.food} food and buy the rest (${price(s, short)} gold)` });
  const fed = options.some(o => !o.disabled);
  const extra = !fed && town ? affordable(s, short) : 0;
  if (!fed && s.food + extra > 0) {
    const what = [s.food ? `${s.food} food` : '', extra ? `${price(s, extra)} gold of meals` : ''].filter(Boolean).join(' and ');
    options.push({ id: 'share', label: `Share out what you have (${what}): nobody weakens${followers(s).length ? `, but ${desertText(s)}` : ''}` });
  }
  if (!options.some(o => !o.disabled)) return yield* starve('r216');
  options.push({ id: 'none', label: followers(s).length ? `Nobody eats: all weaken, and ${desertText(s)}` : 'Go hungry: you weaken' });
  const a = yield* choose(ctx, 'r215', `The evening meal takes ${need} food.`, options);
  if (a === 'none') return yield* starve('r216');
  s.today.peopleServed = true;
  if (a === 'buy') buy(ctx, need, 'for a meal');
  else if (a === 'mix') { buy(ctx, short, 'for a meal'); s.food = 0; }
  else if (a === 'share') { buy(ctx, extra, 'for what meals you can afford'); s.food = 0; }
  else s.food -= a === 'double' ? need * 2 : Math.min(need, s.food);
  for (const c of s.party) feed(c, a === 'double' ? 2 : 1);
  if (a === 'share') yield* desertion(ctx, 'r216');
}

function* feedMounts(ctx: Ctx): Flow {
  const { s } = ctx, mounts = allMounts(s), n = mounts.length;
  if (!n) return;
  if (s.today.guest) { for (const m of mounts) m.starvedDays = 0; return; }
  const eats = (m: Mount) => { m.starvedDays = 0; };
  const hungriest = [...mounts].sort((a, b) => b.starvedDays - a.starvedDays);
  let fed = 0;
  if (inTown(s)) {
    const cost = price(s, n), options: Option[] = [];
    if (cost <= prince(s).gold) options.push({ id: 'buy', label: `Buy feed for ${plural(n, 'mount')} (${cost} gold)` });
    if (s.food >= 2 * n) options.push({ id: 'eat', label: `Give them ${2 * n} of your ${s.food} food` });
    if (n > 1 && (affordable(s, 1) || s.food >= 2)) options.push({ id: 'some', label: 'Feed some of them, or use both gold and food' });
    if (options.length) {
      const a = yield* choose(ctx, 'r215', 'Your mounts must be fed.', [...options, { id: 'none', label: 'Let them go hungry' }]);
      if (a === 'buy') buy(ctx, n, 'to feed your mounts');
      if (a === 'eat') s.food -= 2 * n;
      if (a === 'some') {
        const bought = yield* amount(ctx, 'r215', `Buy feed for how many of your ${n} mounts, at 1 gold each?`, 0, affordable(s, n));
        if (bought) buy(ctx, bought, 'to feed your mounts');
        const given = yield* amount(ctx, 'r215', `Give your own food to how many of the others, at 2 food each? You have ${s.food} food.`, 0, Math.min(n - bought, Math.floor(s.food / 2)));
        s.food -= given * 2;
        fed = bought + given;
      } else if (a !== 'none') fed = n;
    }
  } else if (tables.travel[hexInfo(s.hex).terrain].fodder) fed = n;
  else {
    const each = dry(s) ? 4 : 2;
    fed = yield* amount(ctx, 'r215', `There is no fodder here. Feed how many of your ${plural(n, 'mount')}, at ${each} food each? You have ${s.food} food.`, 0, Math.min(n, Math.floor(s.food / each)));
    s.food -= fed * each;
  }
  hungriest.slice(0, fed).forEach(eats);
  for (const m of hungriest.slice(fed)) m.starvedDays++;
  const dead = (m: Mount) => Math.floor(30 / 2 ** m.starvedDays) < 1;
  if (fed < n) say(ctx, 'r216', `${plural(n - fed, 'mount goes', 'mounts go')} hungry.`);
  loseMounts(ctx, dead, 'r216', 'starves to death');
}

/** Remove every mount that matches. */
export function loseMounts(ctx: Ctx, gone: (m: Mount) => boolean, section: string, how: string) {
  const { s } = ctx;
  for (const m of allMounts(s).filter(gone)) {
    say(ctx, section, `A ${m.kind} ${how}.`);
    removeMount(s, m);
  }
}

// ---- Wages

function* wages(ctx: Ctx): Flow {
  const { s } = ctx;
  for (;;) {
    const due = followers(s).filter(c => c.terms.type === 'wage' && (c.terms.paidThroughDay ?? 0) < s.day);
    if (!due.length) return;
    const total = Math.ceil(due.reduce((n, c) => n + (c.terms.wage ?? 0), 0)), gold = prince(s).gold;
    if (gold < Math.min(...due.map(c => c.terms.wage ?? 0))) {
      for (const c of due) yield* removeFromParty(ctx, c.id, 'deserted', 'r215');
      return;
    }
    const a = yield* choose(ctx, 'r215', `Wages are due: ${total} gold. Whoever is not paid leaves.`, [
      { id: 'pay', label: `Pay everyone (${total} gold)`, ...(total > gold ? { disabled: 'You do not have enough gold.' } : {}) },
      ...due.map(c => ({ id: c.id, label: `Let ${c.name} go (${c.terms.wage} gold a day)` }))]);
    if (a === 'pay') {
      pay(ctx, total, 'r215', 'in wages');
      for (const c of due) c.terms.paidThroughDay = s.day;
      return;
    }
    yield* removeFromParty(ctx, a, 'deserted', 'r215');
  }
}

// ---- Lodging (r217)

export function rooms(s: GameState): number {
  const alone = followers(s).filter(c => isA(c, LEARNED)).length;
  return 1 + alone + Math.ceil((followers(s).length - alone) / 2);
}

function* lodging(ctx: Ctx): Flow {
  const { s } = ctx;
  if (!inTown(s) || s.today.guest) return;
  const cost = price(s, rooms(s));
  const text = followers(s).length ? `Without rooms, ${desertText(s)}.` : 'You are alone, so nobody will hold it against you if you sleep rough.';
  const a = cost > prince(s).gold ? 'none' : yield* choose(ctx, 'r217', `Your party needs ${plural(rooms(s), 'room')}. ${text}`, [
    { id: 'rooms', label: `Take rooms (${cost} gold)` }, { id: 'none', label: 'Sleep rough' }]);
  if (a === 'rooms') buy(ctx, rooms(s), 'for rooms', 'r217');
  else { say(ctx, 'r217', cost > prince(s).gold ? `You cannot pay ${cost} gold for ${plural(rooms(s), 'room')}, so you sleep rough.` : 'You take no rooms.'); yield* desertion(ctx, 'r217'); }
  const mounts = allMounts(s);
  if (!mounts.length) return;
  const stalls = price(s, mounts.length);
  const b = stalls > prince(s).gold ? 'none' : yield* choose(ctx, 'r217', `Without stables, each mount is stolen on 4 or more with one die.`, [
    { id: 'stables', label: `Stable ${plural(mounts.length, 'mount')} (${stalls} gold)` }, { id: 'none', label: 'Leave them outside' }]);
  if (b === 'stables') { buy(ctx, mounts.length, 'for stables', 'r217'); return; }
  const stolen = new Set<Mount>();
  for (const m of mounts) if ((yield* roll(ctx, 1, 'Is a mount stolen? 4 or more: yes', { section: 'r217', bookkeeping: true })).total >= 4) stolen.add(m);
  loseMounts(ctx, m => stolen.has(m), 'r217', 'is stolen in the night');
}

/** Food to carry, sold only to those who spent the whole day here (r215e). */
function* stores(ctx: Ctx): Flow {
  const { s } = ctx, { action, startHex } = s.today;
  if (!lodged(s) || startHex !== s.hex || action === null || action === 'travel') return;
  const half = s.hexMemory[s.hex]?.halfPrice || haggling(s), most = affordable(s, prince(s).gold * 2 + 1);
  const n = yield* amount(ctx, 'r215', `Buy how much food to carry, at ${half ? 'half a' : '1'} gold each? You have ${prince(s).gold} gold.`, 0, most);
  if (!n) return;
  buy(ctx, n, `for ${n} food`);
  s.food += n;
}

// ---- Other things for sale where food is sold

const TROPHIES: Record<string, number> = { trollskin: 50, rocsBeak: 35 }; // e057, e099
export function* sellTrophies(ctx: Ctx): Flow {
  const { s } = ctx, home = s.hex;
  for (const [item, gold] of Object.entries(TROPHIES))
    while (s.hex === home && s.possessions.includes(item) && (yield* confirm(ctx, ITEM_SECTION[item], `Someone here would pay ${gold} gold for the ${itemName(item)}.`, 'Sell it', 'Keep it'))) {
      loseItem(s, item);
      say(ctx, ITEM_SECTION[item], `You sell the ${itemName(item)} for ${gold} gold.`);
      yield* gainGold(ctx, gold, ITEM_SECTION[item]);
    }
}
function* market(ctx: Ctx): Flow {
  const { s } = ctx;
  if (!lodged(s)) return;
  const home = s.hex;
  yield* sellTrophies(ctx);
  if (s.hex !== home) return;
  const herbs = function* (item: string, section: string, each: number): Flow {
    const n = yield* buySome(ctx, section, `${itemName(item)} serving`, each);
    for (let i = 0; i < n; i++) gainItem(ctx, item, section);
  };
  if (s.secrets.includes('e143') && siteOf(s) === 'town') yield* herbs('chaga', 'e143', 2);
  if (s.secrets.includes('e146') && s.hex === '2018') yield* herbs('foulbane', 'e146', 1);
  const snubs = Object.values(s.hexMemory).filter(m => m.audience?.needs === 'clothes');
  if (snubs.length && prince(s).gold >= cost(s, 10) && (yield* confirm(ctx, 'e149', 'Better clothes might make you fit to be received.', `Buy them (${cost(s, 10)} gold)`, 'Not now'))) {
    pay(ctx, cost(s, 10), 'e149', 'for better clothes');
    for (const m of snubs) delete m.audience;
  }
}

/** The eagle guide does not stay the night in a town, castle or temple (e116), other than at its own lair. */
export function* eaglesLeave(ctx: Ctx): Flow {
  const { s } = ctx;
  if (!lodged(s) || (s.hexMemory[s.hex]?.lair && s.today.fed)) return;
  for (const c of followers(s).filter(c => c.terms.leavesForNight)) yield* removeFromParty(ctx, c.id, 'left', 'e116');
}

export function* evening(ctx: Ctx): Flow {
  const { s } = ctx;
  yield* eaglesLeave(ctx);
  s.trail = ['r215'];
  if (siteOf(s) === 'castle' && lodged(s) && s.hexMemory[s.hex]?.welcome) s.today.guest = true;
  yield* hunt(ctx);
  for (const c of s.party) delete c.sunstruck;
  s.today.supper = true;
  while (s.today.beforeMeal.length) { s.trail = []; yield* runSection(ctx, s.today.beforeMeal.shift()!); }
  s.trail = ['r215'];
  yield* feedPeople(ctx);
  yield* feedMounts(ctx);
  s.today.mountsServed = true;
  for (const c of followers(s)) if (c.kind === 'porter' && Math.floor(10 / 2 ** c.starvedDays) < 1) yield* removeFromParty(ctx, c.id, 'dead', 'e163');
  yield* medicine(ctx);
  yield* wages(ctx);
  s.today.mealOver = true;
  for (const id of s.today.afterMeal.splice(0)) { s.trail = []; yield* runSection(ctx, id); }
  s.trail = ['r217'];
  yield* lodging(ctx);
  yield* stores(ctx);
  yield* market(ctx);
}

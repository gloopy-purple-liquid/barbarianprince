import { hexInfo, isNorth } from './board.ts';
import { choose, amount, DayEnds, finish, roll, say, type Ctx } from './flow.ts';
import { loseItem, soak, wearSashes } from './items.ts';
import { memory } from './places.ts';
import { HEAVY, itemName } from './sections.ts';
import type { Character, Flow, GameState, Mount, Terms } from './types.ts';

export const prince = (s: GameState) => s.party[0];
export const followers = (s: GameState) => s.party.slice(1);
export const find = (s: GameState, id: string) => s.party.find(c => c.id === id);
export const newId = (s: GameState, prefix: string) => prefix + s.nextId++;
export const newHorse = (s: GameState, kind: Mount['kind'] = 'horse'): Mount => ({ id: newId(s, 'm'), kind, starvedDays: 0 });

/** Take a mount away, whoever has it. */
export function removeMount(s: GameState, m: Mount) {
  for (const c of s.party) if (c.mount === m) c.mount = null;
  s.spareMounts = s.spareMounts.filter(x => x !== m);
}

/** Every mount is lost but the one the prince rides: his own, or else the best of the spare ones (e016, e035). */
export function keepOwnMount(s: GameState) {
  const best = [...s.spareMounts].sort((a, b) => mountCarries(b) - mountCarries(a) || +(b.kind === 'pegasus') - +(a.kind === 'pegasus'));
  s.spareMounts = prince(s).mount ? [] : best.slice(0, 1);
}
/** A meal takes away one day of hunger, a double one two (r216). */
export const feed = (c: { starvedDays: number }, days = 1) => { c.starvedDays = Math.max(0, c.starvedDays - days); };

export const isDead = (c: Character) => c.wounds >= c.endurance;
export const isUnconscious = (c: Character) => !isDead(c) && c.wounds >= c.endurance - 1;
export const isSerious = (c: Character) => c.wounds * 2 >= c.endurance;
export const isUp = (c: Character) => c.wounds < c.endurance - 1 && !c.sunstruck;
export const effectiveSkill = (c: Character) => (isUp(c) ? Math.max(0, c.skill - c.starvedDays) : 0);

/** The prince's wit & wiles, with help from an elf (e007), his true love (r228) and the Royal Helm (e194). */
export function wits(s: GameState): number {
  return s.witsBase + (s.possessions.includes('e194') ? 1 : 0) + (s.party.some(c => c.kind === 'elf' && c.id !== 'prince') ? 1 : 0) + (trueLove(s) ? 1 : 0);
}

/** Your one true love, if there is no rival (r228). */
export const trueLove = (s: GameState) => { const all = s.party.filter(c => c.love); return all.length === 1 ? all[0] : null; };

/** Is this character one of these, by kind or by calling? */
export const isA = (c: Character, kinds: string[]) => kinds.includes(c.kind) || (!!c.calling && kinds.includes(c.calling));

// ---- Transport (r206)

export const allMounts = (s: GameState): Mount[] => [...s.party.flatMap(c => (c.mount ? [c.mount] : [])), ...s.spareMounts];
const halved = (n: number, days: number) => Math.floor(n / 2 ** days);
const mountCarries = (m: Mount) => halved(30, m.starvedDays);
/** Worn out by the desert: no riding, and half loads (e120). */
export const exhausted = (s: GameState) => s.effects.some(e => e.type === 'e120');
const parched = (s: GameState) => exhausted(s) && hexInfo(s.hex).terrain === 'desert';
/** Everyone who needs something to ride. */
export const riders = (s: GameState) => s.party.filter(c => !c.flies);
const steeds = (s: GameState) => s.party.filter(c => c.steed && isUp(c)).length;
const tooBig = (s: GameState) => s.party.some(c => c.noMount);

/** What the party can carry on foot, leading its mounts. */
export const capacity = (s: GameState) =>
  Math.floor((s.party.filter(isUp).reduce((n, c) => n + halved(10, c.starvedDays), 0) + allMounts(s).reduce((n, m) => n + mountCarries(m), 0)) / (parched(s) ? 2 : 1));

/** What it can carry with everyone riding; a rider takes up 20. Null when there are not enough fit mounts. */
export function ridingCapacity(s: GameState, mounts = allMounts(s)): number | null {
  if (tooBig(s) || exhausted(s)) return null;
  const fit = [...mounts.map(mountCarries), ...Array(steeds(s)).fill(30)].sort((a, b) => b - a), n = riders(s).length;
  if (fit.length < n || (n && fit[n - 1] < 20)) return null;
  return fit.reduce((a, c) => a + c, 0) - 20 * n;
}
export const anyMount = (s: GameState) => allMounts(s).length > 0;
/** Somebody could ride away. */
export const canRide = (s: GameState) => anyMount(s) && !exhausted(s);
/** Winged mounts that have been fed (r216). */
const winged = (s: GameState) => allMounts(s).filter(m => m.kind === 'pegasus' && !m.starvedDays);
export const allWinged = (s: GameState) => !tooBig(s) && !exhausted(s) && winged(s).length + steeds(s) >= riders(s).length;
export const allMounted = (s: GameState) => !tooBig(s) && !exhausted(s) && allMounts(s).length + steeds(s) >= riders(s).length;
/** What an all-winged party can carry through the air, or null if it cannot fly. */
export const flyingCapacity = (s: GameState) => (allWinged(s) ? ridingCapacity(s, winged(s)) : null);
/** Who has something to ride: owners first, then spare mounts go to the prince and on down the line. */
export function mountedIds(s: GameState): string[] {
  let spare = s.spareMounts.length + steeds(s);
  return s.party.filter(c => c.flies || (!exhausted(s) && !c.noMount && (c.mount || spare-- > 0))).map(c => c.id);
}

/** Food, everyone's gold and heavy possessions (r206a). */
export const goods = (s: GameState) => s.food + Math.ceil(s.party.reduce((n, c) => n + c.gold, 0) / 100) + s.possessions.filter(i => HEAVY.includes(i)).length;
export const load = (s: GameState) => goods(s) + 20 * s.party.filter(c => !isUp(c)).length;

export function partySpeed(s: GameState): 1 | 2 {
  const riding = ridingCapacity(s);
  // Someone unconscious rides like anyone else, so only goods count.
  return riding !== null && goods(s) <= riding ? 2 : 1;
}
/** Nobody is fit, or nobody can carry the unconscious prince. */
export const stranded = (s: GameState) => !s.party.some(isUp) || (!isUp(prince(s)) && capacity(s) < 20 && ridingCapacity(s) === null);
const canMove = (s: GameState) => load(s) <= capacity(s) || partySpeed(s) === 2;

/** Drop or leave things until the party can move. False when it stays where it is instead. */
export function* settleLoads(ctx: Ctx, mayStay = false): Flow<boolean> {
  const { s } = ctx;
  while (!canMove(s)) {
    const over = load(s) - capacity(s);
    const out = followers(s).filter(c => !isUp(c)), love = trueLove(s);
    const options = [
      ...(s.food > 0 ? [{ id: 'food', label: 'Leave some food' }] : []),
      ...(prince(s).gold > 0 ? [{ id: 'gold', label: s.today.noCache ? 'Leave some gold' : 'Bury some gold here' }] : []),
      ...HEAVY.filter(i => s.possessions.includes(i)).map(i => ({ id: 'item:' + i, label: `${s.today.noCache ? 'Leave' : 'Bury'} the ${itemName(i)}` })),
      ...followers(s).filter(c => c.gold > 0).map(c => ({ id: 'purse:' + c.id, label: `Have ${c.name} leave ${c.gold} gold behind` })),
      ...out.filter(c => c !== love).map(c => ({ id: 'leave:' + c.id, label: `Leave ${c.name} behind` })),
    ];
    if (!options.length && !out.length) return true; // only the prince himself is left to carry
    if (!options.length && !mayStay) {
      say(ctx, 'r228', `You will not leave ${love!.name} behind, and nobody can carry her.`);
      return false;
    }
    if (mayStay) options.push({ id: 'stay', label: 'Do not travel after all' });
    const a = yield* choose(ctx, 'r206', `Your party is carrying ${over} load${over === 1 ? '' : 's'} too many.`, options);
    if (a === 'stay') return false;
    if (a === 'food') {
      const n = yield* amount(ctx, 'r206', `Leave how much food? You have ${s.food}.`, 0, s.food, over);
      s.food -= n;
      say(ctx, 'r206', `Left ${n} food behind.`);
    } else if (a === 'gold') {
      const n = yield* amount(ctx, 'r206', `Leave how much gold? You have ${prince(s).gold}.`, 0, prince(s).gold);
      bury(ctx, n, []);
    } else if (a.startsWith('item:')) bury(ctx, 0, [a.slice(5)]);
    else if (a.startsWith('purse:')) {
      // Not into your cache: it was never yours to take back (r225).
      const c = find(s, a.slice(6))!;
      say(ctx, 'r206', `${c.name} leaves ${c.gold} gold behind.`);
      c.gold = 0;
    }
    else yield* removeFromParty(ctx, a.slice(6), 'abandoned', 'r206');
  }
  return true;
}

/** Hide gold and possessions here (r214). In a blizzard they are simply lost (e086). */
export function bury(ctx: Ctx, gold: number, items: string[]) {
  const { s } = ctx, what = [...(gold ? [`${gold} gold`] : []), ...items.map(itemName)].join(', ');
  if (!what) return;
  const teeth = items.includes('e141') ? s.teeth : 0;
  prince(s).gold -= gold;
  for (const i of items) loseItem(s, i);
  if (s.today.noCache) { say(ctx, 'e086', `Left behind in the snow: ${what}.`); return; }
  (memory(s).caches ??= []).push({ gold, items, ...(teeth ? { teeth } : {}) });
  say(ctx, 'r214', `Hidden in a cache in hex ${s.hex}: ${what}.`);
}

// ---- Joining and leaving

/** Those who do not shrink from the mark of Cain (e018). Ask before any gold changes hands. */
export function willing(ctx: Ctx, cs: Character[], section: string): Character[] {
  if (!ctx.s.effects.some(e => e.type === 'markOfCain')) return cs;
  return cs.filter(c => {
    if (!isA(c, ['priest', 'monk'])) return true;
    say(ctx, section, `${c.name} sees the mark of Cain and will not join you.`);
    return false;
  });
}
/** Returns those who actually joined. */
export function join(ctx: Ctx, cs: Character[], terms: Terms, section: string): Character[] {
  const { s } = ctx;
  if (s.today.elsewhere) { if (cs.length) say(ctx, 'e042', 'Nobody can come back with you.'); return []; }
  return willing(ctx, cs, section).map(c => {
    const joined: Character = { ...c, terms: { ...terms }, ...(isNorth(s.hex) ? {} : { south: true }) };
    s.party.push(joined);
    saying(ctx, section, `${c.name} joins your party.`);
    return joined;
  });
}

export type Why = 'dead' | 'lost' | 'deserted' | 'abandoned' | 'left' | 'dismissed';
/** Comings and goings stand out in the journey. */
function saying(ctx: Ctx, section: string, text: string) {
  say(ctx, section, text);
  ctx.s.log.at(-1)!.people = true;
}
const verbs: Record<Why, string> = { dead: 'is dead', lost: 'is lost', deserted: 'deserts you', abandoned: 'is left behind', left: 'leaves your party', dismissed: 'is sent away' };

export function* removeFromParty(ctx: Ctx, id: string, why: Why, section: string): Flow {
  const { s } = ctx;
  const c = find(s, id);
  if (!c || c.id === 'prince') return;
  s.party = s.party.filter(x => x !== c);
  saying(ctx, section, `${c.name} ${verbs[why]}.`);
  if (why === 'dead') {
    if (c.gold) { prince(s).gold += c.gold; say(ctx, 'r225', `You take back ${c.gold} gold.`); }
    if (c.mount) s.spareMounts.push(c.mount);
    for (const i of c.items ?? []) { s.possessions.push(i); say(ctx, 'r225', `You take back: ${itemName(i)}.`); }
  } else if (c.terms.groupId && why !== 'lost') {
    for (const o of s.party.filter(o => o.terms.groupId === c.terms.groupId)) yield* removeFromParty(ctx, o.id, why, section);
  }
  if (!c.tooth && (why === 'dead' || why === 'lost' || why === 'abandoned' || why === 'dismissed'))
    for (const o of s.party.filter(o => o.terms.fickle)) yield* removeFromParty(ctx, o.id, 'left', 'r331');
}

/** They desert if the roll says so. Your true love never does, and is not rolled for; a rival for your love stays on a 3 or more (r228). */
export function* mayDesert(ctx: Ctx, c: Character, goes: Flow<boolean>, section: string, bookkeeping = false): Flow {
  if (!ctx.s.party.includes(c) || c === trueLove(ctx.s) || !(yield* goes)) return;
  if (c.love && (yield* roll(ctx, 1, `Does ${c.name} stay for love? 3 or more: yes`, { section: 'r228', bookkeeping })).total >= 3) return;
  yield* removeFromParty(ctx, c.id, 'deserted', section);
}

/** You lose your true love, but not for good: from now on she looks for you (r228). */
export function partFromLove(s: GameState) {
  const love = trueLove(s)!;
  s.lostLove = { ...love, mount: null, gold: 0 };
  s.party = s.party.filter(c => c !== love);
}
/** Everyone else is gone. Your true love will look for you (r228). */
export function scatter(ctx: Ctx, section: string, how: string) {
  const { s } = ctx, love = trueLove(s);
  if (!followers(s).length) return;
  saying(ctx, section, how);
  if (love) { partFromLove(s); say(ctx, 'r228', `${love.name} will look for you.`); }
  s.party = [prince(s)];
}
/** You, and whoever is still with you, lose every coin, mount and possession. */
export function strip(s: GameState) {
  for (const c of s.party) Object.assign(c, { gold: 0, mount: null, items: [] });
  s.spareMounts = []; s.food = 0; s.possessions = []; s.teeth = 0;
  wearSashes(s);
}

// ---- Wounds (r221)

/** Mark wounds without working out what follows. Combat uses this between strikes. */
export function* hurt(ctx: Ctx, c: Character, n: number, poison: number, magic = false): Flow<number> {
  const left = yield* soak(ctx, c, n, poison, magic);
  c.wounds += left.n;
  c.poison += left.poison;
  return left.n;
}

/** The same, and say so. */
export function* harm(ctx: Ctx, c: Character, n: number, section: string, { poison = false, magic = false } = {}): Flow<number> {
  const took = yield* hurt(ctx, c, n, poison ? n : 0, magic);
  if (took > 0) say(ctx, section, `${c.id === 'prince' ? 'You suffer' : c.name + ' suffers'} ${took} ${poison ? 'poison ' : ''}wound${took === 1 ? '' : 's'}.`);
  return took;
}
export function* wound(ctx: Ctx, id: string, n: number, section: string, poison = false, magic = false): Flow {
  const c = find(ctx.s, id);
  if (!c || n <= 0) return;
  const before = isUp(prince(ctx.s));
  if ((yield* harm(ctx, c, n, section, { poison, magic })) > 0) yield* afterWounds(ctx, section, before);
}

/** Deaths, and what the followers do if the prince goes down. */
export function* afterWounds(ctx: Ctx, section: string, princeWasUp: boolean): Flow {
  const { s } = ctx, p = prince(s);
  if (isDead(p)) princeDies(ctx, 'The Barbarian Prince is dead.');
  for (const c of followers(s)) if (isDead(c)) yield* removeFromParty(ctx, c.id, 'dead', section);
  // Warriors raised from hydra's teeth only fight: they neither carry you nor rob you (e141).
  if (princeWasUp && !isUp(p) && followers(s).some(c => isUp(c) && !c.tooth)) {
    say(ctx, 'r221', 'You fall unconscious.');
    const r = yield* roll(ctx, 1, 'Do your followers carry you? 4 or more: yes', { section: 'r221' });
    if (r.total <= 3) {
      const teeth = s.party.filter(c => c.tooth);
      scatter(ctx, 'r221', 'They leave you for dead and take everything you own.');
      strip(s);
      s.party.push(...teeth);
    }
  }
}

/** The end, unless the Resurrection Necklace brings you back (e192). */
export function princeDies(ctx: Ctx, reason: string): never {
  const { s } = ctx, p = prince(s);
  if (!s.possessions.includes('e192')) finish(ctx, false, reason);
  say(ctx, 'e192', `${reason} But as the day ends the necklace crumbles, and you rise again: alone, with nothing, and a little weaker.`);
  scatter(ctx, 'e192', 'Your party has scattered.');
  strip(s);
  Object.assign(p, { endurance: p.endurance - 1, wounds: 0, poison: 0, starvedDays: 0, sunstruck: false });
  s.effects = s.effects.filter(e => e.type !== 'r227' || (e.data as { by: string }).by !== 'prince');
  s.ghoulish = true;
  s.captive = null; // left for dead, and so free tomorrow
  throw new DayEnds();
}

// ---- Gold (r225)

/** What something costs you. A merchant in the party halves it (e048). */
export const cost = (s: GameState, n: number) => (haggling(s) ? Math.ceil(n / 2) : n);
export const haggling = (s: GameState) => s.party.some(c => c.haggles && isUp(c));

export function* gainGold(ctx: Ctx, n: number, section: string): Flow {
  const { s } = ctx;
  if (n <= 0) return;
  const sharers = followers(s).filter(c => c.terms.type === 'share');
  if (sharers.length) {
    const each = Math.ceil(n / (sharers.length + 1)), mine = Math.max(0, n - each * sharers.length);
    const a = yield* choose(ctx, section, `You gain ${n} gold. ${sharers.map(c => c.name).join(', ')} expect${sharers.length === 1 ? 's' : ''} an equal share.`, [
      { id: 'share', label: `Share it: ${each} each, ${mine} for you` }, { id: 'keep', label: 'Keep it all' }]);
    if (a === 'share') {
      let left = n;
      for (const c of sharers) { const g = Math.min(each, left); c.gold += g; left -= g; }
      prince(s).gold += left;
      say(ctx, section, `You share out ${n} gold and keep ${left}.`);
      return;
    }
    prince(s).gold += n;
    say(ctx, section, `You keep all ${n} gold.`);
    yield* refusedShare(ctx, sharers);
    return;
  }
  prince(s).gold += n;
  say(ctx, section, `You gain ${n} gold.`);
}

/** Set by refs.ts: what looters do when denied their share (r340). */
let refusedShare: (ctx: Ctx, cs: Character[]) => Flow = function* () {};
export const onRefusedShare = (f: typeof refusedShare) => { refusedShare = f; };

/** Buy as many of something as you like and can afford, up to `most`. `full` is the price of one, before any haggling. Returns how many. */
export function* buySome(ctx: Ctx, section: string, what: string, full: number, most = Infinity, about = ''): Flow<number> {
  const { s } = ctx, each = cost(s, full), { gold } = prince(s);
  const n = yield* amount(ctx, section, `Buy how many ${what}s, at ${each} gold each? ${about}You have ${gold} gold.`, 0, Math.min(most, Math.floor(gold / each)));
  pay(ctx, n * each, section, `for ${n} ${what}${n === 1 ? '' : 's'}`);
  return n;
}
export function pay(ctx: Ctx, n: number, section: string, forWhat: string) {
  const p = prince(ctx.s);
  if (p.gold < n) throw new Error(`cannot pay ${n} with ${p.gold}`);
  p.gold -= n;
  if (n) say(ctx, section, `You pay ${n} gold ${forWhat}.`);
}

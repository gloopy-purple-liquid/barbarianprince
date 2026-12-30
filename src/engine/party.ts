import { choose, amount, finish, roll, say, type Ctx } from './flow.ts';
import type { Character, Flow, GameState, Mount, Terms } from './types.ts';

export const prince = (s: GameState) => s.party[0];
export const followers = (s: GameState) => s.party.slice(1);
export const find = (s: GameState, id: string) => s.party.find(c => c.id === id);
export const newId = (s: GameState, prefix: string) => prefix + s.nextId++;
export const newHorse = (s: GameState, kind: Mount['kind'] = 'horse'): Mount => ({ id: newId(s, 'm'), kind, starvedDays: 0 });

export const isDead = (c: Character) => c.wounds >= c.endurance;
export const isUnconscious = (c: Character) => !isDead(c) && c.wounds >= c.endurance - 1;
export const isSerious = (c: Character) => c.wounds * 2 >= c.endurance;
export const isUp = (c: Character) => c.wounds < c.endurance - 1;
export const effectiveSkill = (c: Character) => (isUp(c) ? Math.max(0, c.skill - c.starvedDays) : 0);

/** The prince's wit & wiles, with help from an elf (e007) and his true love (r228). */
export function wits(s: GameState): number {
  return s.witsBase + (s.party.some(c => c.kind === 'elf' && c.id !== 'prince') ? 1 : 0) + (trueLove(s) ? 1 : 0);
}

/** Your one true love, if there is no rival (r228). */
export const trueLove = (s: GameState) => { const all = s.party.filter(c => c.love); return all.length === 1 ? all[0] : null; };

/** Is this character one of these, by kind or by calling? */
export const isA = (c: Character, kinds: string[]) => kinds.includes(c.kind) || (!!c.calling && kinds.includes(c.calling));

// ---- Transport (r206)

export const allMounts = (s: GameState): Mount[] => [...s.party.flatMap(c => (c.mount ? [c.mount] : [])), ...s.spareMounts];
const halved = (n: number, days: number) => Math.floor(n / 2 ** days);
const mountCarries = (m: Mount) => halved(30, m.starvedDays);

/** What the party can carry on foot, leading its mounts. */
export const capacity = (s: GameState) =>
  s.party.filter(isUp).reduce((n, c) => n + halved(10, c.starvedDays), 0) + allMounts(s).reduce((n, m) => n + mountCarries(m), 0);

/** What it can carry with everyone riding; a rider takes up 20. Null when there are not enough fit mounts. */
export function ridingCapacity(s: GameState): number | null {
  const fit = allMounts(s).map(mountCarries).sort((a, b) => b - a);
  const riders = s.party.length;
  if (fit.length < riders || fit[riders - 1] < 20) return null;
  return fit.reduce((n, c) => n + c, 0) - 20 * riders;
}
export const anyMount = (s: GameState) => allMounts(s).length > 0;
export const allWinged = (s: GameState) => allMounts(s).filter(m => m.kind === 'pegasus').length >= s.party.length;
export const allMounted = (s: GameState) => allMounts(s).length >= s.party.length;
/** Who has something to ride: owners first, then spare mounts go to the prince and on down the line. */
export function mountedIds(s: GameState): string[] {
  let spare = s.spareMounts.length;
  return s.party.filter(c => c.mount || spare-- > 0).map(c => c.id);
}

/** Followers look after their own gold; only yours counts as a load. */
const goods = (s: GameState) => s.food + Math.ceil(prince(s).gold / 100);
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
      ...(prince(s).gold > 0 ? [{ id: 'gold', label: 'Leave some gold' }] : []),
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
      prince(s).gold -= n;
      say(ctx, 'r206', `Left ${n} gold behind.`);
    } else yield* removeFromParty(ctx, a.slice(6), 'abandoned', 'r206');
  }
  return true;
}

// ---- Joining and leaving

/** Returns those who actually joined. */
export function join(ctx: Ctx, cs: Character[], terms: Terms, section: string): Character[] {
  const { s } = ctx;
  const marked = s.effects.some(e => e.type === 'markOfCain');
  return cs.flatMap(c => {
    if (marked && isA(c, ['priest', 'monk'])) {
      say(ctx, section, `${c.name} sees the mark of Cain and will not join you.`);
      return [];
    }
    const joined = { ...c, terms: { ...terms } };
    s.party.push(joined);
    say(ctx, section, `${c.name} joins your party.`);
    return [joined];
  });
}

export type Why = 'dead' | 'deserted' | 'abandoned' | 'left' | 'dismissed';
const verbs: Record<Why, string> = { dead: 'is dead', deserted: 'deserts you', abandoned: 'is left behind', left: 'leaves your party', dismissed: 'is sent away' };

export function* removeFromParty(ctx: Ctx, id: string, why: Why, section: string): Flow {
  const { s } = ctx;
  const c = find(s, id);
  if (!c || c.id === 'prince') return;
  s.party = s.party.filter(x => x !== c);
  say(ctx, section, `${c.name} ${verbs[why]}.`);
  if (why === 'dead') {
    if (c.gold) { prince(s).gold += c.gold; say(ctx, 'r225', `You take back ${c.gold} gold.`); }
    if (c.mount) s.spareMounts.push(c.mount);
  } else if (c.terms.groupId) {
    for (const o of s.party.filter(o => o.terms.groupId === c.terms.groupId)) yield* removeFromParty(ctx, o.id, why, section);
  }
  if (why === 'dead' || why === 'abandoned' || why === 'dismissed')
    for (const o of s.party.filter(o => o.terms.fickle)) yield* removeFromParty(ctx, o.id, 'left', 'r331');
}

// ---- Wounds (r221)

/** Mark wounds without working out what follows. Combat uses this between strikes. */
export function addWounds(c: Character, n: number, poison = false) {
  c.wounds += n;
  if (poison) c.poison += n;
}

export function* wound(ctx: Ctx, id: string, n: number, section: string, poison = false): Flow {
  const c = find(ctx.s, id);
  if (!c || n <= 0) return;
  const before = isUp(prince(ctx.s));
  addWounds(c, n, poison);
  say(ctx, section, `${c.id === 'prince' ? 'You suffer' : c.name + ' suffers'} ${n} ${poison ? 'poison ' : ''}wound${n === 1 ? '' : 's'}.`);
  yield* afterWounds(ctx, section, before);
}

/** Deaths, and what the followers do if the prince goes down. */
export function* afterWounds(ctx: Ctx, section: string, princeWasUp: boolean): Flow {
  const { s } = ctx, p = prince(s);
  if (isDead(p)) finish(ctx, false, 'The Barbarian Prince is dead.');
  for (const c of followers(s)) if (isDead(c)) yield* removeFromParty(ctx, c.id, 'dead', section);
  if (princeWasUp && !isUp(p) && followers(s).some(isUp)) {
    say(ctx, 'r221', 'You fall unconscious.');
    const r = yield* roll(ctx, 1, 'Do your followers carry you? 4 or more: yes', { section: 'r221' });
    if (r.total <= 3) {
      for (const c of followers(s)) yield* removeFromParty(ctx, c.id, 'deserted', 'r221');
      p.gold = 0; s.food = 0; s.possessions = []; s.spareMounts = []; p.mount = null;
      say(ctx, 'r221', 'They leave you for dead and take everything you own.');
    }
  }
}

// ---- Gold (r225)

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

export function pay(ctx: Ctx, n: number, section: string, forWhat: string) {
  const p = prince(ctx.s);
  if (p.gold < n) throw new Error(`cannot pay ${n} with ${p.gold}`);
  p.gold -= n;
  if (n) say(ctx, section, `You pay ${n} gold ${forWhat}.`);
}

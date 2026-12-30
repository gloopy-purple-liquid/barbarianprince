import { confirm, roll, say, type Ctx } from './flow.ts';
import { addWounds, afterWounds, effectiveSkill, isDead, isSerious, isUp, prince, removeFromParty, wound } from './party.ts';
import { tables } from './tables.ts';
import { loot } from './treasure.ts';
import type { Character, FightStart, Flow, Mod } from './types.ts';

export function strikeMods(striker: Character, target: Character): Mod[] {
  return [
    { label: `${striker.name}'s combat skill`, value: effectiveSkill(striker) },
    { label: `${target.name}'s combat skill`, value: -effectiveSkill(target) },
    { label: 'target badly wounded', value: isSerious(target) ? 2 : 0 },
    { label: 'striker wounded', value: striker.wounds > 0 ? -1 : 0 },
    { label: 'striker badly wounded', value: isSerious(striker) ? -1 : 0 },
  ];
}
export const woundsFor = (total: number) => tables.combat[total] ?? 0;

export function strikeResult(striker: Character, target: Character, dice: number[]) {
  const mods = strikeMods(striker, target);
  const total = [...dice, ...mods.map(m => m.value)].reduce((a, b) => a + b, 0);
  return { total, wounds: woundsFor(total), mods };
}

export interface FightOptions {
  section: string;
  foes: Character[];
  start: FightStart;
  noEscape?: boolean;
  noLoot?: boolean;
  /** They strike only at the prince (r340, r341). */
  onlyPrince?: boolean;
  afterRound?: (ctx: Ctx, foes: Character[]) => Flow;
}

/** Spread both sides evenly, in order. */
export function suggest(ours: Character[], theirs: Character[]): Record<string, string> {
  const m: Record<string, string> = {}, [few, many] = theirs.length >= ours.length ? [ours, theirs] : [theirs, ours];
  many.forEach((c, i) => { m[c.id] = few[i % few.length].id; });
  few.forEach((c, i) => { m[c.id] = many[i].id; });
  return m;
}

/**
 * Combat (r220). 'escaped' means the party got away from the fight; the caller moves it (r218).
 * 'routed' means the survivors ran.
 */
export function* fight(ctx: Ctx, o: FightOptions): Flow<'won' | 'escaped' | 'routed'> {
  const { s } = ctx, alive = () => o.foes.filter(f => !isDead(f));
  const ourStart = [...s.party], weFirst = o.start === 'weSurprise' || o.start === 'weFirst';
  s.today.fought = true;
  say(ctx, o.section, { weSurprise: 'You surprise them.', weFirst: 'You strike first.', theyFirst: 'They strike first.', theySurprise: 'They surprise you.' }[o.start]);

  if (o.start === 'theySurprise' && (yield* theirBomb(ctx, o))) return 'escaped';

  for (let round = o.start === 'theySurprise' && bombed(o.foes) ? 1 : o.start === 'weSurprise' || o.start === 'theySurprise' ? 0 : 1; ; round++) {
    const free = round === 0; // only the side with surprise strikes
    const theirs = alive(), up = s.party.filter(isUp), ours = up.length ? up : [...s.party];
    if (!theirs.length) break;
    if (!up.length && !theirs.some(isUp)) return 'routed'; // nobody is left standing
    const a = yield { kind: 'match', sectionId: 'r220', ours: [...ours], theirs, suggested: suggest(ours, theirs), canEscape: !free && !o.noEscape && up.length > 0 };
    const fleeing = a === 'escape', targets = a as Record<string, string>;
    // When fleeing nobody is matched up again: they strike whoever is in front of them.
    const pick = (c: Character) => (fleeing ? suggest(ours, theirs) : targets)[c.id];

    for (const side of free ? [weFirst] : [weFirst, !weFirst]) {
      if (side) {
        if (fleeing) {
          if ((yield* roll(ctx, 1, 'Escape the battle? 4 or more: yes', { section: 'r220' })).total >= 4) {
            leaveTheDead(ctx, ourStart);
            say(ctx, o.section, 'You escape the battle.');
            return 'escaped';
          }
          continue;
        }
        const before = alive().length;
        yield* strikes(ctx, ours.filter(c => s.party.includes(c)), theirs, pick);
        const left = alive(), killed = before - left.length;
        if (!left.length) break;
        if (killed && !left.some(f => f.skill >= 9 || f.endurance >= 9)
          && (yield* confirm(ctx, 'r220', 'You have killed one of them. Try to frighten the rest into running? Those who run take their wealth with them.', 'Try to frighten them', 'Fight on'))) {
          for (let k = 0; k < killed; k++)
            if ((yield* roll(ctx, 1, 'Do they run? 6: yes', { section: 'r220' })).total === 6) {
              say(ctx, o.section, 'The rest run away.');
              if (!o.noLoot) yield* loot(ctx, o.foes.filter(isDead), o.section);
              return 'routed';
            }
        }
      } else {
        const wasUp = isUp(prince(s));
        yield* strikes(ctx, alive(), [...s.party], o.onlyPrince ? () => 'prince' : pick);
        yield* afterWounds(ctx, 'r220', wasUp);
      }
    }
    if (!free && o.afterRound) yield* o.afterRound(ctx, alive());
  }
  if (o.foes.some(isDead)) say(ctx, o.section, 'You have won the fight.');
  if (!o.noLoot) yield* loot(ctx, o.foes, o.section);
  return 'won';
}

/** Someone who surprises you with a nerve gas bomb throws it instead of striking (e190). True if the Prince flees. */
const BOMB = 'e190';
const thrown = new WeakSet<Character[]>();
const bombed = (foes: Character[]) => thrown.has(foes);
function* theirBomb(ctx: Ctx, o: FightOptions): Flow<boolean> {
  const { s } = ctx, thrower = o.foes.find(f => f.items?.includes(BOMB));
  if (!thrower) return false;
  thrower.items = thrower.items!.filter(i => i !== BOMB);
  thrown.add(o.foes);
  say(ctx, BOMB, `${thrower.name} throws a nerve gas bomb.`);
  let fled = false;
  for (const c of [...s.party].reverse()) {
    if (!s.party.includes(c)) continue;
    const { total } = yield* roll(ctx, 1, `The gas reaches ${c.name}. 1 to 4: killed, 5: flees, 6: unharmed`, { section: BOMB });
    if (total <= 4) yield* wound(ctx, c.id, c.endurance, BOMB);
    else if (total === 5 && c.id === 'prince') fled = true;
    else if (total === 5) yield* removeFromParty(ctx, c.id, 'deserted', BOMB);
  }
  return fled;
}

/** One side strikes; the wounds count only after everyone on it has struck. */
function* strikes(ctx: Ctx, strikers: Character[], targets: Character[], pick: (c: Character) => string): Flow {
  const hits: [Character, number][] = [];
  for (const c of strikers) {
    if (!isUp(c)) continue;
    const t = targets.find(t => t.id === pick(c));
    if (!t || isDead(t)) continue;
    const { total } = yield* roll(ctx, 2, `${c.name} strikes at ${t.name}`, { section: 'r220', mods: strikeMods(c, t) });
    const n = woundsFor(total);
    say(ctx, 'r220', n ? `${total}: ${t.name} takes ${n} wound${n === 1 ? '' : 's'}.` : `${total}: a miss.`);
    hits.push([t, n]);
  }
  for (const [t, n] of hits) addWounds(t, n);
}

/** What a dead friend carried is lost if you flee from where they fell (r225). */
function leaveTheDead(ctx: Ctx, ourStart: Character[]) {
  const { s } = ctx;
  for (const c of ourStart.filter(isDead)) {
    prince(s).gold = Math.max(0, prince(s).gold - c.gold);
    s.spareMounts = s.spareMounts.filter(m => m !== c.mount);
  }
}

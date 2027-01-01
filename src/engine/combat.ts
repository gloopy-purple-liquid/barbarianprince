import { FIRST, confirm, roll, say, type Ctx } from './flow.ts';
import { carries, loseItem, shed } from './items.ts';
import { afterWounds, effectiveSkill, find, followers, hurt, isA, isDead, isSerious, isUp, newId, prince, removeFromParty, wound } from './party.ts';
import { LEARNED } from './possessions.ts';
import { newCharacter } from './state.ts';
import { tables } from './tables.ts';
import { loot } from './treasure.ts';
import type { Character, FightStart, Flow, Mod, Strike } from './types.ts';

function strikeMods(striker: Character, target: Character, extra: Mod[] = []): Mod[] {
  return [
    { label: `${striker.name}'s combat skill`, value: effectiveSkill(striker) },
    { label: `${target.name}'s combat skill`, value: -effectiveSkill(target) },
    { label: 'target badly wounded', value: isSerious(target) ? 2 : 0 },
    { label: 'striker wounded', value: striker.wounds > 0 ? -1 : 0 },
    { label: 'striker badly wounded', value: isSerious(striker) ? -1 : 0 },
    ...extra,
  ];
}
const woundsFor = (total: number) => tables.combat[total] ?? 0;

export interface FightOptions {
  section: string;
  foes: Character[];
  start: FightStart;
  noEscape?: boolean;
  noLoot?: boolean;
  /** They strike only at the prince (r340, r341). */
  onlyPrince?: boolean;
  /** Which of your party take part. Everyone, unless given. */
  ours?: (c: Character) => boolean;
  /** They all strike at this one of yours: a hunting cat, a boar or a bear picks its victim. */
  prey?: { id: string };
  /** The prey is dragged away when it dies, with all it carries (e076). */
  carriesOff?: boolean;
  /** Runs before each of their strikes. True if it replaces the strike (e023). */
  beforeStrike?: (ctx: Ctx, foe: Character) => Flow<boolean>;
  /** Runs before each of your strikes. True if it goes wrong (e047). */
  misled?: (ctx: Ctx, striker: Character) => Flow<boolean>;
  /** Changes to the total of your strikes, and of theirs in the round of surprise. */
  ourMod?: Mod;
  surpriseMod?: Mod;
  /** Their wounds are poison (e074). */
  venom?: boolean;
  /** Only poison and magic hurt them (e034). */
  ghostly?: boolean;
  /** Runs before each round. Says who strikes first in it (e123). */
  beforeRound?: (ctx: Ctx) => Flow<boolean>;
  /** Ends the fight early, as neither won nor lost (e123). */
  over?: () => boolean;
  /** Runs after each round. 'theyFirst' gives them the first strike from now on (e012). */
  afterRound?: (ctx: Ctx, foes: Character[]) => Flow<void | 'theyFirst'>;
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
 * 'won' means you killed them all. 'routed' that some ran, but the field is yours; 'over' that the fight stopped for another reason.
 */
export type FightResult = 'won' | 'escaped' | 'routed' | 'over';
export function* fight(ctx: Ctx, o: FightOptions): Flow<FightResult> {
  const { s } = ctx, able = o.ours ?? (() => true);
  s.today.fought = true;
  if (s.today.escorted) {
    say(ctx, 'e151', 'Your escort rides them down.');
    for (const f of o.foes) f.wounds = f.endurance;
    if (!o.noLoot) yield* loot(ctx, o.foes, o.section);
    rememberKilling(ctx, o);
    return 'won';
  }
  say(ctx, o.section, { weSurprise: 'You surprise them.', weFirst: 'You strike first.', theyFirst: 'They strike first.', theySurprise: 'They surprise you.' }[o.start]);
  s.fight = { ours: s.party.filter(able), foes: o.foes };
  let gear: Gear, result: FightResult;
  try {
    gear = yield* prepare(ctx, o);
    result = yield* rounds(ctx, o, able, gear);
  } finally { s.fight = null; rememberKilling(ctx, o); } // also when the day ends in the middle of it
  yield* putAway(ctx, gear);
  return result;
}
/** Killing in a hidden town or temple is not forgotten (e066, e070). */
function rememberKilling(ctx: Ctx, o: FightOptions) {
  const hidden = ctx.s.hexMemory[ctx.s.hex]?.hidden;
  if (hidden && o.foes.some(isDead)) ctx.s.hexMemory[ctx.s.hex].shunned = true;
}

function* rounds(ctx: Ctx, o: FightOptions, able: (c: Character) => boolean, gear: Gear): Flow<FightResult> {
  const { s } = ctx, alive = () => o.foes.filter(f => !isDead(f)), here = () => s.party.filter(able);
  const ourStart = here();
  let weFirst = o.start === 'weSurprise' || o.start === 'weFirst', bombed = false;
  const met = o.foes.length;
  if (o.start === 'theySurprise') {
    const b = yield* theirBomb(ctx, o);
    if (b === 'fled') { leaveTheDead(ctx, ourStart); return 'escaped'; }
    bombed = b === 'thrown';
  }
  if (o.start === 'weSurprise') bombed = yield* ourBomb(ctx, o);
  const gassed = o.foes.length < met; // some of them fled from it (e190)

  for (let round = !bombed && (o.start === 'weSurprise' || o.start === 'theySurprise') ? 0 : 1; ; round++) {
    const free = round === 0; // only the side with surprise strikes
    if (alive().length && !o.over?.()) yield* scatterTeeth(ctx, o);
    const theirs = alive(), up = here().filter(isUp), ours = up.length ? up : here();
    if (!theirs.length) break;
    if (!ours.length || (!up.length && !theirs.some(isUp))) return 'over'; // nobody is left standing
    if (o.over?.()) return 'over';
    if (s.fight) s.fight.ours = [...new Set([...s.fight.ours, ...ours])]; // those who came in later
    const canEscape = !free && !o.noEscape && up.some(c => !c.tooth) && !s.today.stranded;
    const a = yield { kind: 'match', sectionId: 'r220', ours: [...ours], theirs, suggested: suggest(ours, theirs), canEscape };
    const fleeing = a === 'escape', targets = a as Record<string, string>;
    // When fleeing nobody is matched up again: they strike whoever is in front of them.
    const pick = (c: Character) => (fleeing ? suggest(ours, theirs) : targets)[c.id];
    if (!free && o.beforeRound) weFirst = yield* o.beforeRound(ctx);

    for (const side of free ? [weFirst] : [weFirst, !weFirst]) {
      if (side) {
        if (fleeing) {
          if (!here().some(c => isUp(c) && !c.tooth)) continue; // struck down before they could run (r221b)
          if ((yield* roll(ctx, 1, 'Escape the battle? 4 or more: yes', { section: 'r220' })).total >= 4) {
            leaveTheDead(ctx, ourStart);
            say(ctx, o.section, 'You escape the battle.');
            return 'escaped';
          }
          continue;
        }
        const before = alive().length, wasUp = isUp(prince(s));
        yield* strikes(ctx, ours.filter(c => s.party.includes(c)), theirs, pick, o, gear, true);
        if (o.misled) yield* afterWounds(ctx, o.section, wasUp);
        const left = alive(), killed = before - left.length;
        if (!left.length || o.over?.()) break;
        if (killed && !left.some(f => f.skill >= 9 || f.endurance >= 9)
          && (yield* confirm(ctx, 'r220', 'You have killed one of them. Try to frighten the rest into running? Those who run take their wealth with them.', 'Try to frighten them', 'Fight on'))) {
          for (let k = 0; k < killed; k++)
            if ((yield* roll(ctx, 1, 'Do they run? 6: yes', { section: 'r220' })).total === 6) {
              say(ctx, o.section, 'The rest run away.');
              s.fight = null;
              if (!o.noLoot) yield* loot(ctx, o.foes.filter(isDead), o.section);
              return 'routed';
            }
        }
      } else {
        const wasUp = isUp(prince(s)), prey = o.prey && find(s, o.prey.id) ? o.prey.id : null;
        yield* strikes(ctx, alive(), here(), prey ? () => prey : o.onlyPrince ? () => 'prince' : pick, o, gear, false, free);
        const dragged = o.carriesOff && prey && prey !== 'prince' ? find(s, prey) : null;
        if (dragged && isDead(dragged)) yield* removeFromParty(ctx, dragged.id, 'lost', o.section);
        yield* afterWounds(ctx, 'r220', wasUp);
        if (o.over?.()) break;
      }
    }
    if (!free && o.afterRound && (yield* o.afterRound(ctx, alive())) === 'theyFirst') weFirst = false;
  }
  if (o.foes.some(isDead)) say(ctx, o.section, 'You have won the fight.');
  s.fight = null;
  if (!o.noLoot) yield* loot(ctx, o.foes, o.section);
  return o.foes.some(isDead) && !gassed ? 'won' : 'routed';
}

// ---- Special possessions in combat

/** What is in use in this fight. */
interface Gear { shield: boolean; drugged: Set<string> }

const facing = (foes: Character[]) => `You face ${foes.length === 1 ? foes[0].name : `${foes.length} enemies`}.`;
/** Choices made as the fight begins: the Shield of Light (e193). */
function* prepare(ctx: Ctx, o: FightOptions): Flow<Gear> {
  const { s } = ctx, p = prince(s), able = !o.ours || o.ours(p);
  const shield = able && isUp(p) && s.possessions.includes('e193') && (yield* confirm(ctx, 'e193',
    `${facing(o.foes)} The Shield of Light takes 1 from the combat skill of whoever strikes at you, but may break.`, 'Use the shield', 'Keep it safe'));
  return { shield, drugged: new Set() };
}
/** Hydra's teeth work once, at any moment of a fight (e141), so they are offered before every round. */
function* scatterTeeth(ctx: Ctx, o: FightOptions): Flow {
  const { s } = ctx, foes = o.foes.filter(f => !isDead(f));
  if (!s.teeth || !isUp(prince(s)) || o.ours) return;
  const question = `${facing(foes)} Scatter the hydra’s teeth? ${s.teeth} undead warriors would fight for you, this once.`;
  if (yield* confirm(ctx, 'e141', question, 'Scatter the teeth', 'Keep them')) {
    for (let i = 1; i <= s.teeth; i++)
      s.party.push(newCharacter(newId(s, 'tooth'), `Tooth warrior ${i}`, 'undead', 5, 4, { tooth: true }));
    say(ctx, 'e141', `${s.teeth} undead warriors rise from the ground.`);
    loseItem(s, 'e141');
  }
}
function* putAway(ctx: Ctx, gear: Gear): Flow {
  const { s } = ctx;
  s.party = s.party.filter(c => !c.tooth);
  const p = prince(s);
  if (gear.shield && s.possessions.includes('e193') && (yield* roll(ctx, 1, 'Is the Shield of Light ruined? 6: yes', { section: 'e193' })).total === 6) { loseItem(s, 'e193'); say(ctx, 'e193', 'The shield is battered beyond use.'); }
  for (const c of [p, ...followers(s)].filter(c => gear.drugged.has(c.id))) {
    const { total } = yield* roll(ctx, 1, `Has the poison on ${c.id === 'prince' ? 'your' : c.name + '’s'} weapon worn off? 6: yes`, { section: 'e185' });
    if (total === 6) { shed(s, c, 'e185'); say(ctx, 'e185', 'The poison has worn off.'); }
  }
}

/** Hurl a nerve gas bomb instead of the first strike when you surprise them (e190). */
function* ourBomb(ctx: Ctx, o: FightOptions): Flow<boolean> {
  const { s } = ctx;
  if (!s.possessions.includes(BOMB) || !(yield* confirm(ctx, BOMB, `You have surprised ${o.foes.length === 1 ? o.foes[0].name : `${o.foes.length} enemies`}. Throw the nerve gas bomb instead of striking?`, 'Throw the bomb', 'Strike'))) return false;
  loseItem(s, BOMB);
  for (const f of [...o.foes]) {
    const { total } = yield* roll(ctx, 1, `The gas reaches ${f.name}. 1 to 4: killed, 5: flees, 6: unharmed`, { section: BOMB, reads: FIRST });
    if (total <= 4) { f.wounds = f.endurance; s.kills++; say(ctx, BOMB, `${f.name} dies.`); }
    else if (total === 5) { o.foes.splice(o.foes.indexOf(f), 1); say(ctx, BOMB, `${f.name} flees.`); }
  }
  return true;
}

/** Someone who surprises you with a nerve gas bomb throws it instead of striking (e190). */
const BOMB = 'e190';
function* theirBomb(ctx: Ctx, o: FightOptions): Flow<'thrown' | 'fled' | null> {
  const { s } = ctx, thrower = o.foes.find(f => f.items?.includes(BOMB));
  if (!thrower) return null;
  thrower.items = thrower.items!.filter(i => i !== BOMB);
  say(ctx, BOMB, `${thrower.name} throws a nerve gas bomb.`);
  let fled = false;
  for (const c of [...s.party].reverse()) {
    if (!s.party.includes(c)) continue;
    const { total } = yield* roll(ctx, 1, `The gas reaches ${c.name}. 1 to 4: killed, 5: flees, 6: unharmed`, { section: BOMB, reads: FIRST });
    if (total <= 4) yield* wound(ctx, c.id, c.endurance, BOMB);
    else if (total === 5 && c.id === 'prince') fled = true;
    else if (total === 5) yield* removeFromParty(ctx, c.id, 'deserted', BOMB);
  }
  return fled ? 'fled' : 'thrown';
}

/** One side strikes; the wounds count only after everyone on it has struck. */
function* strikes(ctx: Ctx, strikers: Character[], targets: Character[], pick: (c: Character) => string, o: FightOptions, gear: Gear, ours: boolean, surprise = false): Flow {
  const { s } = ctx, hits: { by: Character; at: Character; n: number; poison: number }[] = [];
  if (s.fight) s.fight.hits = hits;
  for (const c of strikers) {
    if (!isUp(c) || isDead(c)) continue;
    if (!ours && o.beforeStrike && (yield* o.beforeStrike(ctx, c))) continue;
    let t = targets.find(t => t.id === pick(c) && (!ours || o.foes.includes(t))); // an enemy may have left since the round began (e023)
    if (ours && o.misled && t && (yield* o.misled(ctx, c))) t = prince(s);
    if (!t || (isDead(t) && t.id !== 'prince')) continue;
    const sword = ours ? carries(s, c, 'e186') : !!c.items?.includes('e186'), drug = ours && carries(s, c, 'e185');
    const extra: Mod[] = [
      ...(sword ? [{ label: 'magic sword', value: 1 }] : []),
      ...(ours && o.ourMod ? [o.ourMod] : []),
      ...(!ours && surprise && o.surpriseMod ? [o.surpriseMod] : []),
      ...(t.id === 'prince' && gear.shield ? [{ label: 'Shield of Light', value: -1 }] : []),
    ];
    const strike: Strike = { by: c.id, name: c.name, at: t.id, wounds: 0 };
    const { total } = yield* roll(ctx, 2, `${c.name} strikes at ${t.name}`, { section: 'r220', mods: strikeMods(c, t, extra), reads: { table: 1 }, strike });
    let n = woundsFor(total), poison = sword || (!ours && o.venom) || (ours && isA(c, LEARNED) && o.ghostly) ? n : 0;
    if (drug && n) { gear.drugged.add(c.id); poison += n; n += n; }
    if (ours && o.ghostly) n = poison;
    strike.wounds = n;
    say(ctx, 'r220', n ? `${total}: ${t.name} takes ${n} ${poison === n ? 'poison ' : ''}wound${n === 1 ? '' : 's'}.` : woundsFor(total) ? `${total}: a hit, but ordinary weapons cannot hurt ${t.name}.` : `${total}: a miss.`);
    hits.push({ by: c, at: t, n, poison: Math.min(poison, n) });
  }
  for (let h = hits.shift(); h; h = hits.shift()) {
    if (h.n > 0 && !isDead(h.at)) {
      if (s.party.includes(h.at)) yield* hurt(ctx, h.at, h.n, h.poison);
      else { h.at.wounds += h.n; h.at.poison += h.poison; }
      if (ours && h.by.id === 'prince' && isDead(h.at)) s.kills++;
    }
  }
}

/** What a dead friend carried is lost if you flee from where they fell (r225). */
function leaveTheDead(ctx: Ctx, ourStart: Character[]) {
  const { s } = ctx;
  for (const c of ourStart.filter(isDead)) {
    prince(s).gold = Math.max(0, prince(s).gold - c.gold);
    s.spareMounts = s.spareMounts.filter(m => m !== c.mount);
    for (const i of c.items ?? []) loseItem(s, i);
  }
}

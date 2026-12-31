// The encounter references r300 to r343.
import { fight, type FightOptions } from './combat.ts';
import { runSection } from './events/index.ts';
import { FIRST, amount, choose, confirm, roll, say, turnTo, type Ctx } from './flow.ts';
import { charisma, giveCharm, wearCharisma } from './items.ts';
import { allWinged, cost, exhausted, find, followers, isUp, join, mountedIds, newId, onRefusedShare, pay, prince, removeFromParty, trueLove, willing, wits } from './party.ts';
import { sections } from './sections.ts';
import { tables } from './tables.ts';
import { escape, hide } from './travel.ts';
import { who } from './who.ts';
import type { Character, FightStart, Flow, GameState, Mod, Odds, Option, Outcome, Terms } from './types.ts';

export interface Encounter {
  section: string;
  foes: Character[];
  /** Changes wit & wiles while this encounter lasts. */
  witsMod?: Mod;
  fightOptions?: Partial<FightOptions>;
  /** After every one of them has been killed: for what they carry on them, and for who must not get away. */
  onKilled?: (ctx: Ctx) => Flow;
  /** After they have all been killed or have run, which is as good (r220f): for what they were guarding. */
  onCleared?: (ctx: Ctx) => Flow;
  /** They only hire out together. */
  oneGroup?: boolean;
  /** The option and result that led here. */
  via?: { option: string; result: number };
  onJoined?: (ctx: Ctx, joined: Character[]) => Flow;
  /** What happens instead when they would join you or hire out (e130). */
  instead?: (ctx: Ctx) => Flow<Outcome>;
  /** How a fight at their campsite starts: r306 unless given (e053). */
  camp?: FightStart;
}
export interface RefOptions { amount?: number; dieMod?: number }

const met = (enc: Encounter) => who(enc.foes);
/** As the subject of a sentence: "the magician", "they". */
const they = (enc: Encounter) => (met(enc).them === 'them' ? 'they' : met(enc).them);
const takes = (enc: Encounter) => `How ${met(enc).one ? 'does' : 'do'} ${they(enc)} take it?`;

/** Roll one die against wit & wiles. Returns how far wit & wiles exceeds the die. */
function* witsMargin(ctx: Ctx, ref: string, enc: Encounter, need: number, purpose: string): Flow<number> {
  const talking = enc.via !== undefined && ['talk', 'negotiate'].includes(enc.via.option), charm = talking ? charisma(ctx.s) : 0;
  const w = wits(ctx.s) + (enc.witsMod?.value ?? 0) + charm;
  const note = `${enc.witsMod ? `, ${enc.witsMod.label}` : ''}${charm ? ', +1 for the Charisma Talisman' : ''}`;
  const margin = w - (yield* roll(ctx, 1, `${purpose} ${w - need} or less: yes (wit & wiles ${w}${note})`, { section: ref })).total;
  if (charm) yield* wearCharisma(ctx);
  return margin;
}
function* witsRoll(ctx: Ctx, ref: string, enc: Encounter, how: 'equal' | 'exceed', purpose: string): Flow<boolean> {
  const need = how === 'equal' ? 0 : 1;
  return (yield* witsMargin(ctx, ref, enc, need, purpose)) >= need;
}

export function* battle(ctx: Ctx, enc: Encounter, start: FightStart, extra: Partial<FightOptions> = {}): Flow<Outcome> {
  const from = ctx.s.hex, result = yield* fight(ctx, { section: enc.section, foes: enc.foes, start, ...enc.fightOptions, ...extra });
  if (result === 'escaped') return yield* escape(ctx);
  if (result === 'won' && enc.onKilled) yield* enc.onKilled(ctx);
  // You may have won, and then run from a follower who wanted a share of the loot (r340): what they guarded is behind you.
  if (ctx.s.hex !== from) return 'dayOver';
  if ((result === 'won' || result === 'routed') && enc.onCleared) yield* enc.onCleared(ctx);
  return 'done';
}

function* joinAll(ctx: Ctx, enc: Encounter, cs: Character[], terms: Terms): Flow<Outcome> {
  if (enc.instead) return yield* enc.instead(ctx);
  const joined = join(ctx, cs, enc.oneGroup && !terms.groupId ? { ...terms, groupId: newId(ctx.s, 'g') } : terms, enc.section);
  if (joined.length && enc.onJoined) yield* enc.onJoined(ctx, joined);
  return joined.length ? 'joined' : 'done';
}

/** Offer to pay. Someone who cannot afford it can only refuse. */
function* offer(ctx: Ctx, ref: string, full: number, text: string, yes: string, wages = false): Flow<boolean> {
  const n = wages ? full : cost(ctx.s, full);
  const short = prince(ctx.s).gold < n;
  const a = yield* choose(ctx, ref, text, [{ id: 'yes', label: `${yes} (${n} gold)`, ...(short ? { disabled: 'You do not have enough gold.' } : {}) }, { id: 'no', label: 'Refuse' }]);
  if (a === 'yes') pay(ctx, n, ref, yes === 'Pay' ? 'to be left alone' : 'to win them over');
  return a === 'yes';
}

/** Hire any number of them, paying today's wages now. */
function* hireSome(ctx: Ctx, ref: string, enc: Encounter, wage: number): Flow<Outcome | null> {
  const { s } = ctx;
  if (enc.instead) return yield* enc.instead(ctx);
  const all = willing(ctx, enc.foes, enc.section), most = Math.min(all.length, Math.floor(prince(s).gold / wage));
  if (!all.length) return 'done';
  if (!most) say(ctx, ref, 'You cannot pay the first day’s wages.');
  if (enc.oneGroup) {
    if (!(yield* offer(ctx, ref, all.length * wage, `${met(enc).They} only hire out together, at ${wage} gold a day each. Today's pay is due now.`, `Hire all ${all.length}`, true))) return null;
    return yield* joinAll(ctx, enc, all, { type: 'wage', wage, paidThroughDay: s.day });
  }
  const n = yield* amount(ctx, ref, `${met(enc).one ? `Hire ${met(enc).them} (1) or not (0), at ${wage} gold a day?` : `Hire how many of ${met(enc).them}, at ${wage} gold a day each?`} Today's pay is due now.`, 0, most);
  if (!n) return null;
  pay(ctx, n * wage, ref, 'in wages');
  return yield* joinAll(ctx, enc, all.slice(0, n), { type: 'wage', wage, paidThroughDay: s.day });
}

/** The flood keeps you here, and so whoever you face too (e092). */
function cannotLeave(ctx: Ctx): boolean {
  if (ctx.s.today.stranded) say(ctx, 'e092', 'There is water all around. You cannot get away.');
  return ctx.s.today.stranded;
}
/** Leave behind whoever cannot keep up, or stand and fight (r312, r313). */
function* rideAway(ctx: Ctx, ref: string, enc: Encounter, flying: boolean): Flow<Outcome> {
  const { s } = ctx;
  if (cannotLeave(ctx)) return 'retry';
  const winged = [...s.party.map(c => c.mount), ...s.spareMounts].filter(m => m?.kind === 'pegasus').length + s.party.filter(c => c.steed).length;
  let spare = winged - s.party.filter(c => c.mount?.kind === 'pegasus').length;
  const able = flying ? s.party.filter(c => c.flies || (!exhausted(s) && !c.noMount && (c.mount?.kind === 'pegasus' || spare-- > 0))).map(c => c.id) : mountedIds(s);
  const left = s.party.filter(c => !able.includes(c.id));
  if (!left.length) return yield* escape(ctx);
  if (!able.includes('prince')) {
    say(ctx, ref, `You have nothing to ${flying ? 'fly' : 'ride'} away on.`);
    return yield* runRef(ctx, 'r330', enc);
  }
  const love = trueLove(s);
  if (love && left.includes(love)) {
    say(ctx, 'r228', `You will not leave ${love.name} behind.`);
    return yield* runRef(ctx, 'r330', enc);
  }
  if (!(yield* confirmLeave(ctx, ref, left))) return yield* runRef(ctx, 'r330', enc);
  for (const c of left) yield* removeFromParty(ctx, c.id, 'abandoned', ref);
  return yield* escape(ctx);
}
function* confirmLeave(ctx: Ctx, ref: string, left: Character[]): Flow<boolean> {
  return (yield* choose(ctx, ref, `${left.map(c => c.name).join(', ')} cannot keep up.`, [{ id: 'leave', label: 'Leave them behind and escape' }, { id: 'stay', label: 'Stay together and face them' }])) === 'leave';
}

function* hideIfFew(ctx: Ctx, ref: string, spare: 0 | 1): Flow<Outcome> {
  const n = ctx.s.party.length + spare;
  return (yield* roll(ctx, 1, `Room to hide? ${n} or more: yes`, { section: ref })).total >= n ? yield* hide(ctx) : 'retry';
}

const BATTLE = ['r310', 'r309', 'r308', 'r307', 'r306', 'r305', 'r304', 'r303', 'r302', 'r301', 'r300'];

type Handler = (ctx: Ctx, enc: Encounter, o: RefOptions, ref: string) => Flow<Outcome>;
const surprise = (how: 'equal' | 'exceed'): Handler => function* (ctx, enc, _o, ref) {
  return yield* battle(ctx, enc, (yield* witsRoll(ctx, ref, enc, how, `Do you surprise ${met(enc).them}?`)) ? 'weSurprise' : 'weFirst');
};
const attack = (how: 'equal' | 'exceed'): Handler => function* (ctx, enc, _o, ref) {
  return yield* battle(ctx, enc, (yield* witsRoll(ctx, ref, enc, how, 'Do you strike first?')) ? 'weFirst' : 'theyFirst');
};
const surprised = (how: 'equal' | 'exceed'): Handler => function* (ctx, enc, _o, ref) {
  return yield* battle(ctx, enc, (yield* witsRoll(ctx, ref, enc, how, 'Do you sense danger?')) ? 'theyFirst' : 'theySurprise');
};
const start = (how: FightStart): Handler => (ctx, enc) => battle(ctx, enc, how);
const escapeIf = (how: 'equal' | 'exceed'): Handler => function* (ctx, enc, _o, ref) {
  if (cannotLeave(ctx)) return 'retry';
  return (yield* witsRoll(ctx, ref, enc, how, 'Do you talk your way out?')) ? yield* escape(ctx) : 'retry';
};
const hideIf = (how: 'equal' | 'exceed'): Handler => function* (ctx, enc, _o, ref) {
  return (yield* witsRoll(ctx, ref, enc, how, 'Do you find a hiding place?')) ? yield* hide(ctx) : 'retry';
};
const bribe = (dieMod: number): Handler => function* (ctx, enc, o, ref) {
  return (yield* offer(ctx, ref, o.amount ?? 10, `${met(enc).They} want${met(enc).s} gold to let you pass.`, 'Pay')) ? 'done' : yield* runRef(ctx, 'r330', enc, { dieMod });
};
const pass = (how: 'equal' | 'exceed', dieMod: number): Handler => function* (ctx, enc, _o, ref) {
  return (yield* witsRoll(ctx, ref, enc, how, `${met(enc).Do} let you pass?`)) ? 'done' : yield* runRef(ctx, 'r330', enc, { dieMod });
};
/** Roll a die and turn to the section listed for it. */
function* onward(ctx: Ctx, enc: Encounter, ref: string, purpose: string, six: string[], o: RefOptions = {}): Flow<Outcome> {
  return yield* runRef(ctx, six[(yield* roll(ctx, 1, purpose, { section: ref, reads: FIRST })).total - 1], enc, o);
}

const refs: Record<string, Handler> = {
  r300: start('weSurprise'), r301: surprise('equal'), r302: surprise('exceed'),
  *r303(ctx, enc) {
    const n = ctx.s.party.length;
    return yield* battle(ctx, enc, (yield* roll(ctx, 1, `Do you surprise ${met(enc).them}? ${n + 1} or more: yes`, { section: 'r303' })).total > n ? 'weSurprise' : 'weFirst');
  },
  r304: start('weFirst'), r305: attack('equal'), r306: attack('exceed'), r307: start('theyFirst'),
  r308: surprised('equal'), r309: surprised('exceed'), r310: start('theySurprise'),
  *r311(ctx) { return cannotLeave(ctx) ? 'retry' : yield* escape(ctx); },
  r312: (ctx, enc, _o, ref) => rideAway(ctx, ref, enc, false),
  r313: (ctx, enc, _o, ref) => rideAway(ctx, ref, enc, true),
  r314: escapeIf('equal'), r315: escapeIf('exceed'),
  r316: ctx => hide(ctx), r317: hideIf('equal'), r318: hideIf('exceed'),
  r319: ctx => hideIfFew(ctx, 'r319', 0), r320: ctx => hideIfFew(ctx, 'r320', 1),
  r321: bribe(1), r322: bribe(0), r323: bribe(-1),
  *r324(ctx, enc, o) {
    return (yield* offer(ctx, 'r324', o.amount ?? 10, `${met(enc).They} stand${met(enc).s} with weapons drawn, and want${met(enc).s} gold.`, 'Pay')) ? 'done' : yield* battle(ctx, enc, 'theyFirst');
  },
  *r325(ctx, enc) { say(ctx, enc.section, `${met(enc).They} lose${met(enc).s} interest in you.`); return 'done'; },
  r326: pass('equal', 1), r327: pass('equal', 0), r328: pass('exceed', 0), r329: pass('exceed', -1),
  *r330(ctx, enc, o) {
    const { total } = yield* roll(ctx, 2, 'How does the battle start?', { section: 'r330', reads: FIRST, mods: [{ label: 'the way you came here', value: o.dieMod ?? 0 }] });
    return yield* runRef(ctx, BATTLE[Math.min(12, Math.max(2, total)) - 2], enc);
  },
  *r331(ctx, enc, o) {
    if (enc.instead) return yield* enc.instead(ctx);
    const all = willing(ctx, enc.foes, enc.section);
    if (!all.length) return 'done';
    if (yield* offer(ctx, 'r331', o.amount ?? 10, `${met(enc).They} will join you for gold, and a share of all you find.`, `Take ${met(enc).them} on`)) return yield* joinAll(ctx, enc, all, { type: 'share', fickle: true });
    return yield* onward(ctx, enc, 'r331', takes(enc), ['r325', 'r325', 'r325', 'r321', 'r322', 'r323'], o);
  },
  *r332(ctx, enc, o) {
    if (enc.instead) return yield* enc.instead(ctx);
    const all = willing(ctx, enc.foes, enc.section);
    if (!all.length) return 'done';
    if (yield* offer(ctx, 'r332', o.amount ?? 5, `${met(enc).They} will serve you for 2 gold a day${met(enc).one ? '' : ' each'} from tomorrow, and a bonus now.`, `Hire ${met(enc).them}`))
      return yield* joinAll(ctx, enc, all, { type: 'wage', wage: 2, groupId: newId(ctx.s, 'g'), paidThroughDay: ctx.s.day });
    return yield* onward(ctx, enc, 'r332', takes(enc), ['r325', 'r325', 'r321', 'r322', 'r323', 'r324'], o);
  },
  *r333(ctx, enc, o) {
    return (yield* hireSome(ctx, 'r333', enc, 2)) ?? (yield* onward(ctx, enc, 'r333', takes(enc), ['r325', 'r325', 'r325', 'r325', 'r326', 'r327'], o));
  },
  r334: (ctx, enc) => joinAll(ctx, enc, enc.foes, { type: 'free' }),
  *r335(ctx, enc) {
    if (enc.instead) return yield* enc.instead(ctx);
    if (!(yield* confirm(ctx, 'r335',
      `${met(enc).They} ${met(enc).one ? 'is' : 'are'} running from someone and ask${met(enc).s} to travel with you, but will slip away at the first town, castle or temple.`,
      `Let ${met(enc).them} come`, `Send ${met(enc).them} on`))) return 'done';
    return yield* joinAll(ctx, enc, enc.foes, { type: 'escapee', leavesAtSettlement: true });
  },
  *r336(ctx, enc) {
    if (yield* witsRoll(ctx, 'r336', enc, 'equal', `${met(enc).Do} join you?`)) return yield* joinAll(ctx, enc, enc.foes, { type: 'free' });
    say(ctx, enc.section, `${met(enc).They} will not join you.`);
    return 'done';
  },
  *r337(ctx, enc, o) {
    if (yield* witsRoll(ctx, 'r337', enc, 'exceed', `${met(enc).Do} join you?`)) return yield* joinAll(ctx, enc, enc.foes, { type: 'free' });
    return yield* onward(ctx, enc, 'r337', `What ${met(enc).one ? 'does' : 'do'} ${they(enc)} do?`, ['r325', 'r330', 'r340', 'r341', 'r341', 'r342'], o);
  },
  *r338(ctx, enc) {
    const margin = yield* witsMargin(ctx, 'r338', enc, 0, `Will ${they(enc)} work for you?`);
    return (margin >= 0 ? yield* hireSome(ctx, 'r338', enc, margin > 0 ? 1 : 2) : null) ?? 'done';
  },
  *r339(ctx, enc) {
    if (!(yield* confirm(ctx, 'r339', `${met(enc).They} look${met(enc).s} at you askance, and will pass by unless you stop to talk.`, `Talk to ${met(enc).them}`, `Let ${met(enc).them} pass`))) return 'done';
    if (yield* witsRoll(ctx, 'r339', enc, 'exceed', `Will ${they(enc)} work for you?`)) return (yield* hireSome(ctx, 'r339', enc, 2)) ?? 'done';
    return yield* onward(ctx, enc, 'r339', takes(enc), ['r325', 'r325', 'r325', 'r330', 'r330', 'r330']);
  },
  *r340(ctx, enc) {
    if (!(yield* confirm(ctx, 'r340',
      `${met(enc).They} look${met(enc).s} in need of money. As ${met(enc).one ? 'a follower' : 'followers'}, ${they(enc)} would want an equal share of any gold you gain.`,
      `Ask ${met(enc).them} to join you`, `Let ${met(enc).them} pass`))) return 'done';
    if (yield* witsRoll(ctx, 'r340', enc, 'equal', `${met(enc).Do} join you?`)) return yield* joinAll(ctx, enc, enc.foes, { type: 'share' });
    return yield* hostile(ctx, enc);
  },
  *r341(ctx, enc) {
    const { total } = yield* roll(ctx, 2, 'Where does the talk lead?', { section: 'r341', reads: FIRST });
    if (total === 2) yield* battle(ctx, enc, 'theySurprise', { onlyPrince: true });
    else if (total === 5) {
      yield* runRef(ctx, 'r331', { ...enc, *onJoined(c, joined) {
        for (const j of joined) j.terms.leavesAtSettlement = true;
        if (enc.onJoined) yield* enc.onJoined(c, joined);
      } }, { amount: 10 });
    } else yield* runRef(ctx, { 3: 'r308', 4: 'r305', 6: 'r332', 7: 'r333', 8: 'r338', 9: 'r335', 10: 'r336', 11: 'r340', 12: 'r334' }[total]!, enc, { amount: 5 });
    say(ctx, 'r341', 'The rest of the day is gone.');
    return 'dayOver';
  },
  *r342(ctx, enc) {
    const { total } = yield* roll(ctx, 2, `What ${met(enc).one ? 'is' : 'are'} ${they(enc)} after?`, { section: 'r342', reads: FIRST });
    if (total === 7) return (yield* confirm(ctx, 'r342', `${met(enc).They} open${met(enc).s} up a little.`, 'Talk further (r341)', `Let ${met(enc).them} pass`)) ? yield* runRef(ctx, 'r341', enc) : 'done';
    return yield* runRef(ctx, { 2: 'r309', 3: 'r330', 4: 'r340', 5: 'r306', 6: 'r325', 8: 'r333', 9: 'r339', 10: 'r337', 11: 'r338', 12: 'r336' }[total]!, enc);
  },
};

/** The table at the end of r340. */
function* hostile(ctx: Ctx, enc: Encounter): Flow<Outcome> {
  const { total } = yield* roll(ctx, 1, takes(enc), { section: 'r340', reads: FIRST });
  if (total <= 2) return yield* battle(ctx, enc, 'theyFirst', { onlyPrince: true });
  if (total <= 4) return yield* runRef(ctx, 'r330', enc);
  say(ctx, enc.section, `${met(enc).They} leave${met(enc).s} angry, but without a fight.`);
  return 'done';
}

onRefusedShare(function* (ctx, sharers) {
  const looters = sharers.filter(c => !c.terms.fickle);
  for (const c of sharers) yield* removeFromParty(ctx, c.id, 'left', c.terms.fickle ? 'r331' : 'r340');
  if (looters.length) yield* hostile(ctx, { section: 'r340', foes: looters });
});

export function* runRef(ctx: Ctx, ref: string, enc: Encounter, o: RefOptions = {}): Flow<Outcome> {
  if (!refs[ref]) return yield* onto(ctx, ref, enc);
  turnTo(ctx, ref);
  return yield* refs[ref](ctx, enc, o, ref);
}
/** Turn to another event that is still about these people (e024, e053, e072). */
export function* onto(ctx: Ctx, id: string, enc: Encounter): Flow<Outcome> {
  const before = ctx.band;
  ctx.band = enc;
  try { return yield* runSection(ctx, id); } finally { ctx.band = before; }
}
/** Those who neither joined you nor died. */
export const remaining = (s: Ctx['s'], enc: Encounter) => enc.foes.filter(f => !find(s, f.id) && isUp(f));

export interface EncounterOptions {
  dieMods?: (option: string) => Mod[];
  /** Options that skip the die roll, such as riding away. */
  shortcuts?: { id: string; label: string; ref: string }[];
  /** Runs once, after the first choice and before the roll. A result ends the encounter. */
  afterChoice?: (option: string) => Flow<Outcome | null>;
  /** Options from the table that are closed (e072, e112). */
  without?: string[];
  /** Stands in for a result the table spells out in words (e130). */
  special?: (ctx: Ctx) => Flow<Outcome>;
  /** Being arrested here is not like elsewhere (e130). */
  jailed?: () => Flow<Outcome>;
}
const labels: Record<string, string> = { talk: 'Talk', negotiate: 'Negotiate', evade: 'Evade', avoid: 'Avoid', fight: 'Fight', follow: 'Follow' };

/** The results one die can bring in a column of an options table. "Roll again" is no result (e021). */
export function oddsOf(col: Record<string, { ref: string; label: string; amount?: number }>, mods: Mod[] = []): Odds[] {
  const rolls = Object.keys(col).map(Number), shift = mods.reduce((n, m) => n + m.value, 0), out: Odds[] = [];
  const rows = [1, 2, 3, 4, 5, 6].map(d => col[Math.min(Math.max(...rolls), Math.max(Math.min(...rolls), d + shift))]).filter(r => r.label !== 'roll again');
  for (const { ref, label, amount } of rows) {
    const same = out.find(o => o.ref === ref && o.amount === amount);
    if (same) same.faces++;
    else out.push({ ref, label, ...(amount === undefined ? {} : { amount }), faces: 1, of: rows.length });
  }
  return out;
}

/** Ways out that need no roll: on horseback (r312) or through the air (r313). */
export const ride = { id: 'ride', label: 'Ride away', ref: 'r312' };
export const fly = (s: GameState) => (allWinged(s) ? [{ id: 'fly', label: 'Fly away', ref: 'r313' }] : []);

/** Offer an event's options and roll on its table. A failed option returns you to the others. */
export function* encounter(ctx: Ctx, enc: Encounter, o: EncounterOptions = {}): Flow<Outcome> {
  const table = tables.options[enc.section], tried = new Set<string>(), trail = [...ctx.s.trail];
  for (;;) {
    const options: Option[] = [
      ...Object.keys(table).filter(id => !o.without?.includes(id)).map(id => ({ id, label: labels[id] ?? id, odds: oddsOf(table[id], o.dieMods?.(id)), ...(tried.has(id) ? { disabled: 'You tried that already.' } : {}) })),
      ...(ctx.s.today.stranded ? [] : o.shortcuts ?? []).filter(x => !tried.has(x.id)).map(({ id, label }) => ({ id, label })),
    ];
    if (options.every(x => x.disabled)) return yield* runRef(ctx, 'r330', enc);
    ctx.s.trail = [...trail];
    const names = enc.foes.length > 1 ? `${enc.foes[0].name} and ${enc.foes.length - 1} more` : enc.foes[0].name;
    const pick = yield* choose(ctx, enc.section, `You face ${names}. What do you do?`, options);
    tried.add(pick);
    const short = o.shortcuts?.find(x => x.id === pick);
    if (tried.size === 1 && o.afterChoice) {
      const end = yield* o.afterChoice(pick);
      if (end) return end;
    }
    let out: Outcome;
    if (short) out = yield* runRef(ctx, short.ref, enc);
    else {
      const col = table[pick], rolls = Object.keys(col).map(Number);
      const rollFor = function* (): Flow<number> {
        for (;;) {
          const { total } = yield* roll(ctx, 1, labels[pick] ?? pick, { section: enc.section, mods: o.dieMods?.(pick), reads: { column: labels[pick] ?? pick } });
          const result = Math.min(Math.max(...rolls), Math.max(Math.min(...rolls), total));
          if (col[result].label !== 'roll again') return result; // e021
          say(ctx, enc.section, 'Roll again.');
        }
      };
      let result = yield* rollFor();
      const words = (r: number) => `${r}: ${sections[col[r].ref]?.title ?? col[r].label}`;
      if (['talk', 'negotiate'].includes(pick) && (yield* giveCharm(ctx, enc.section, enc.foes[0], words(result)))) {
        const all = [...new Set([result, yield* rollFor(), yield* rollFor()])];
        if (all.length > 1) result = +(yield* choose(ctx, enc.section, 'Which result do you want?', all.map(r => ({ id: String(r), label: words(r) }))));
      }
      enc.via = { option: pick, result };
      const row = col[result];
      out = row.ref === 'special' && o.special ? yield* o.special(ctx) : row.ref === 'e060' && o.jailed ? yield* o.jailed() : yield* runRef(ctx, row.ref, enc, { amount: row.amount });
    }
    if (out !== 'retry') return out;
    say(ctx, enc.section, 'That did not work.');
  }
}

/** r343: pick characters one at a time until a 6 comes up. */
export function* victim(ctx: Ctx, section: string, among = ctx.s.party): Flow<Character> {
  const { s } = ctx;
  if (among.length === 1) { say(ctx, section, `The victim is ${among[0].name}.`); return among[0]; }
  turnTo(ctx, 'r343');
  for (let left = [...among]; ; left = left.length ? left : [...among]) {
    if (!followers(s).length) return prince(s);
    const id = left.length === 1 ? left[0].id : yield* choose(ctx, 'r343', 'Someone is about to be struck. Who do you roll for next?', left.map(c => ({ id: c.id, label: c.name })));
    const c = left.find(c => c.id === id)!;
    if ((yield* roll(ctx, 1, `Is it ${c.name}? 6: yes`, { section: 'r343' })).total === 6) { say(ctx, section, `The victim is ${c.name}.`); return c; }
    left = left.filter(x => x !== c);
  }
}

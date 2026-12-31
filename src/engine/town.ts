// Actions in towns, castles, temples and ruins (r208 to r212) and searching for a cache (r214).
import { allSites, hexInfo, nearest } from './board.ts';
import { make, makeMany } from './events/build.ts';
import { runSection } from './events/index.ts';
import { amount, choose, confirm, roll, say, type Ctx } from './flow.ts';
import { digUp } from './events/delves.ts';
import { offered } from './events/lords.ts';
import { loseItem } from './items.ts';
import { cost, followers, gainGold, join, newHorse, pay, prince, find, removeFromParty, trueLove, wits } from './party.ts';
import { itemName } from './sections.ts';
import { escape, memory, travelEvent } from './travel.ts';
import { rollWealth } from './treasure.ts';
import type { Character, Flow, Mod, Outcome } from './types.ts';

const here = (ctx: Ctx) => memory(ctx.s, ctx.s.hex);

/** Halflings remember bloodshed (e070). */
const dislike = (ctx: Ctx): Mod => ({ label: 'they dislike you', value: here(ctx).shunned ? -1 : 0 });

// ---- r210

/** Take on up to `most` people. Their first wage is due at the evening meal. */
function* hire(ctx: Ctx, what: string, most: number, wage: number, create: (i: number) => Character): Flow {
  const { s } = ctx;
  const n = yield* amount(ctx, 'r210', `${what} Hire how many, at ${wage === 0.5 ? 'half a' : wage} gold a day each? The first wage is due this evening. You have ${prince(s).gold} gold.`, 0, most);
  const elven = ['e165', 'e166'].includes(here(ctx).hidden?.id ?? '');
  join(ctx, makeMany(n, i => ({ ...create(i), ...(elven ? { kind: 'elf' } : {}) })), { type: 'wage', wage, paidThroughDay: s.day - 1 }, 'r210');
}
export function* buyMounts(ctx: Ctx, section: string, full: number, most = 99): Flow {
  const { s } = ctx, price = cost(s, full);
  const n = yield* amount(ctx, section, `Buy how many horses, at ${price} gold each? You have ${prince(s).gold} gold.`, 0, Math.min(most, Math.floor(prince(s).gold / price)));
  pay(ctx, n * price, section, `for ${n} horse${n === 1 ? '' : 's'}`);
  for (let i = 0; i < n; i++) s.spareMounts.push(newHorse(s));
}
function* freeFollower(ctx: Ctx, who: Character): Flow {
  if (yield* confirm(ctx, 'r210', `A ${who.name.toLowerCase()} would join you at no cost beyond food and lodging.`, 'Welcome', 'Decline')) join(ctx, [who], { type: 'free' }, 'r210');
}

export function* hireAction(ctx: Ctx): Flow {
  const home = here(ctx).newsBonus ? 1 : 0;
  const { total } = yield* roll(ctx, 2, 'Who is looking for work?', { section: 'r210', mods: [{ label: 'you feel at home here', value: home }, dislike(ctx)] });
  const guide = (skill: number, endurance: number) => () => ({ ...make(ctx, 'Local guide', 'guide', skill, endurance, 0), guide: true });
  switch (Math.min(12, Math.max(2, total))) {
    case 2: return yield* freeFollower(ctx, make(ctx, 'Freeman', 'human', 3, 4, 0));
    case 3: return yield* hire(ctx, 'A lancer with a horse is for hire.', 1, 3, () => make(ctx, 'Lancer', 'human', 5, 5, 0, true));
    case 4: return yield* hire(ctx, 'One or two mercenaries are for hire.', 2, 2, i => make(ctx, `Mercenary ${i}`, 'human', 4, 4, 0));
    case 5: return yield* buyMounts(ctx, 'r210', 10);
    case 6: return yield* hire(ctx, 'A local guide is for hire.', 1, 2, guide(2, 3));
    case 7: {
      const { total: n } = yield* roll(ctx, 1, 'How many henchmen are there?', { section: 'r210' });
      return yield* hire(ctx, `${n} henchm${n === 1 ? 'an is' : 'en are'} for hire.`, n, 1, i => make(ctx, `Henchman ${i}`, 'human', 3, 3, 0));
    }
    case 8: yield* runSection(ctx, 'e163'); return;
    case 9: return yield* news(ctx, -1);
    case 10: return yield* buyMounts(ctx, 'r210', 7);
    case 11: return yield* freeFollower(ctx, make(ctx, 'Runaway', 'human', 1, 3, 0));
    case 12:
      yield* hire(ctx, 'Porters are for hire.', 50, 0.5, i => make(ctx, `Porter ${i}`, 'porter', 1, 2, 0));
      return yield* hire(ctx, 'A local guide is for hire too.', 1, 2, guide(1, 2));
  }
}

// ---- r209

export const newsAction = (ctx: Ctx) => news(ctx, 0);

function* news(ctx: Ctx, dieMod: number): Flow {
  const { s } = ctx, p = prince(s), mods: Mod[] = [];
  if (p.gold >= 5 && (yield* confirm(ctx, 'r209', 'Spend 5 gold on drinks and gifts for +1 on the roll?', 'Spend 5 gold', 'Spend nothing'))) {
    pay(ctx, 5, 'r209', 'on drinks and gifts');
    mods.push({ label: '5 gold spent', value: 1 });
  }
  mods.push({ label: 'wit & wiles 5 or more', value: wits(s) >= 5 ? 1 : 0 }, { label: 'you feel at home here', value: here(ctx).newsBonus ? 1 : 0 }, { label: 'from r210', value: dieMod }, dislike(ctx));
  if (here(ctx).hidden?.id === 'e070' && !here(ctx).shunned) { s.today.fed = true; say(ctx, 'e070', 'The halflings wine and dine you all. Nobody needs supper tonight.'); }
  const { total } = yield* roll(ctx, 2, 'What do you hear?', { section: 'r209', mods });
  switch (Math.min(12, Math.max(2, total))) {
    case 2: say(ctx, 'r209', 'Nothing seems to be happening.'); return;
    case 3: say(ctx, 'r209', 'You find a thieves’ den and pillage it while they are out.'); return yield* gainGold(ctx, 50, 'r209');
    case 4: {
      const temple = nearest(s.hex, allSites('temple'));
      memory(s, temple).offeringBonus = 1;
      say(ctx, 'r209', `You hear of secret rites at ${hexInfo(temple).name ?? 'the temple'} (${temple}): +1 on offerings there from now on.`);
      return;
    }
    case 5: here(ctx).newsBonus = true; say(ctx, 'r209', 'You feel at home: +1 on news and hiring here from now on.'); return;
    case 6: if (yield* confirm(ctx, 'e129', 'A large caravan is in town.', 'Visit it', 'Stay away')) yield* runSection(ctx, 'e129'); return;
    case 7: here(ctx).halfPrice = true; say(ctx, 'r209', 'You find cheaper lodgings and food: half price here from now on.'); return;
    case 8: { const n = Math.floor(p.gold / 2); p.gold -= n; say(ctx, 'r209', `A cutpurse takes ${n} gold.`); return; }
    case 9: yield* runSection(ctx, 'e050'); return;
    case 10: if (yield* confirm(ctx, 'e016', 'You learn where the local magician lives.', 'Pay a friendly visit', 'Stay away')) yield* runSection(ctx, 'e016'); return;
    case 11:
      if (yield* confirm(ctx, 'r209', 'The thieves’ guild invites you to join a theft of 200 gold tonight after dinner. You would have to flee afterwards.', 'Join them', 'Decline')) s.today.afterMeal.push('r209');
      return;
    case 12: {
      if (p.gold < 10 || !(yield* confirm(ctx, 'r209', 'An informant offers valuable information for 10 gold.', 'Buy it (10 gold)', 'Decline'))) return;
      pay(ctx, 10, 'r209', 'for information');
      const { total: d } = yield* roll(ctx, 1, 'What do you learn?', { section: 'r209' });
      if (d === 1) say(ctx, 'r209', 'The secrets are bogus.');
      else yield* runSection(ctx, ['e147', 'e143', 'e144', 'e145', 'e146'][d - 2]);
    }
  }
}

/** r209 result 11, after dinner. */
export function* theft(ctx: Ctx): Flow<Outcome> {
  const den = here(ctx);
  say(ctx, 'r209', 'You take part in the theft.');
  yield* gainGold(ctx, 200, 'r209');
  if (prince(ctx.s).gold >= 20 && (yield* confirm(ctx, 'r209', 'The guild wants its 10%. If you do not pay, you can never come back here.', 'Pay 20 gold', 'Refuse'))) pay(ctx, 20, 'r209', 'to the guild');
  else den.barred = true;
  return yield* escape(ctx);
}

// ---- r212

export function* offeringAction(ctx: Ctx): Flow {
  const { s } = ctx, gold = prince(s).gold, m = here(ctx);
  if (gold < 1) { say(ctx, 'r212', 'You cannot afford even the plainest offering.'); return; }
  const spend = +(yield* choose(ctx, 'r212', 'What will you offer?', [
    { id: '1', label: 'Proper herbs and sacrifice (1 gold)' }, { id: '10', label: 'Exceptionally fine ones (10 gold, +1 on the roll)', ...(gold < 10 ? { disabled: 'You do not have enough gold.' } : {}) }]));
  pay(ctx, spend, 'r212', 'for the offering');
  offered(s);
  const chaga = s.possessions.includes('chaga') && (yield* confirm(ctx, 'e143', 'Offer the Chaga drug to the priest, for +1 on the roll?', 'Offer it', 'Keep it'));
  if (chaga) loseItem(s, 'chaga');
  const again = s.effects.find(e => e.type === 'offering' && e.untilDay === s.day && (e.data as { hex: string }).hex === s.hex);
  const { total } = yield* roll(ctx, 2, 'How do the gods answer?', { section: 'r212', mods: [
    { label: 'fine offerings', value: spend === 10 ? 1 : 0 },
    { label: 'Chaga drug', value: chaga ? 1 : 0 },
    { label: 'secret rites', value: m.offeringBonus ?? 0 },
    { label: 'yesterday’s omens', value: again ? (again.data as { bonus: number }).bonus : 0 },
  ] });
  const tomorrow = (bonus: number) => { s.effects.push({ type: 'offering', untilDay: s.day + 1, data: { hex: s.hex, bonus } }); say(ctx, 'r212', `+${bonus} if you make an offering here again tomorrow.`); };
  switch (Math.min(14, total)) {
    case 2: m.abandoned = m.noAudience = true; say(ctx, 'r212', 'Your error in the rites defiles the temple. It is abandoned.'); yield* runSection(ctx, 'e061'); return;
    case 3: say(ctx, 'r212', 'Good omens, but nothing more.'); return;
    case 4:
      m.noHire = true;
      say(ctx, 'r212', 'Bad omens: you travel under a curse.');
      for (const c of followers(s)) {
        if (!find(s, c.id) || c === trueLove(s)) continue; // r228
        if ((yield* roll(ctx, 1, `Does ${c.name} stay? Only on a 1`, { section: 'r212' })).total === 1) continue;
        if (c.love && (yield* roll(ctx, 1, `Does ${c.name} stay for love? 3 or more: yes`, { section: 'r228' })).total >= 3) continue;
        yield* removeFromParty(ctx, c.id, 'deserted', 'r212');
      }
      return;
    case 5: yield* runSection(ctx, 'e060'); return;
    case 6: s.today.guest = true; say(ctx, 'r212', 'Good omens: food and lodging are free tonight.'); return;
    case 7: say(ctx, 'r212', 'Favourable omens.'); tomorrow(1); return;
    case 8: join(ctx, [{ ...make(ctx, 'Monk', 'monk', 2, 3, 0), guide: true, guideNear: s.hex }], { type: 'free' }, 'r212'); return;
    case 9: yield* runSection(ctx, 'e147'); return;
    case 10: {
      say(ctx, 'r212', 'You and a priestess fall in love, and flee together with treasures of the temple.');
      join(ctx, [{ ...make(ctx, 'Priestess', 'priestess', 2, 4, 0), love: true }], { type: 'free' }, 'r212');
      yield* gainGold(ctx, yield* rollWealth(ctx, 100, 'r212', 'The stolen treasures'), 'r212');
      m.barred = true;
      yield* escape(ctx);
      return;
    }
    case 11: yield* runSection(ctx, 'e155'); return;
    case 12: case 13:
      if ((yield* choose(ctx, 'r212', 'The High Priest talks with you all afternoon.', [
        { id: 'secret', label: 'Ask for secret information' },
        { id: 'bonus', label: 'Ask for his help tomorrow (+3 on offerings)' },
      ])) === 'bonus') { tomorrow(3); return; }
      yield* runSection(ctx, ['e144', 'e144', 'e145', 'e145', 'e146', 'e146'][(yield* roll(ctx, 1, 'Which secret?', { section: 'r212' })).total - 1]);
      return;
    case 14:
      s.possessions.push('staff');
      say(ctx, 'r212', 'The gods declare a crusade. You are given the Staff of Command: bring it north of the Tragoth and you win.');
      join(ctx, makeMany(2, i => make(ctx, `Warrior monk ${i}`, 'monk', 5, 6, 0, true)), { type: 'free' }, 'r212');
  }
}

// ---- r208, r214

export const searchRuins = function* (ctx: Ctx): Flow<Outcome> {
  const { total } = yield* roll(ctx, 2, 'What do you find?', { section: 'r208' });
  return yield* runSection(ctx, ['e133', 'e135', 'e136', 'e137', 'e139', 'e131', 'e132', 'e134', 'e138', 'e135', 'e035'][total - 2]);
};
export function* ruinsAction(ctx: Ctx): Flow {
  if (here(ctx).unstable) yield* runSection(ctx, 'e134');
  else yield* searchRuins(ctx);
}

export function* cacheAction(ctx: Ctx): Flow {
  const { s } = ctx, hex = s.hex, o = yield* travelEvent(ctx, hexInfo(hex).terrain), m = memory(s, hex);
  if (o === 'dayOver' || s.hex !== hex || s.today.escaped || s.today.hiding) return;
  s.trail = ['r214'];
  const what = [...(m.caches?.length ? [{ id: 'cache', label: 'Your cache' }] : []), ...[...new Set(m.clues ?? [])].map(id => ({ id, label: id === 'e026' ? 'The wizard’s treasure (e026)' : 'The treasure you heard of (e147)' }))];
  const a = what.length === 1 ? what[0].id : yield* choose(ctx, 'r214', 'What do you search for?', what);
  if (a !== 'cache') { if (a === 'e026') yield* runSection(ctx, 'e026'); else yield* digUp(ctx); return; }
  const { total } = yield* roll(ctx, 1, 'Do you find your cache? 1 to 4: yes, 5: not today, 6: it has been looted', { section: 'r214' });
  if (total === 5) { say(ctx, 'r214', 'You cannot find the place. You can try again.'); return; }
  const found = m.caches!;
  delete m.caches;
  if (total === 6) { say(ctx, 'r214', 'Somebody has been here before you. There is nothing left.'); return; }
  const gold = found.reduce((n, c) => n + c.gold, 0), items = found.flatMap(c => c.items);
  prince(s).gold += gold;
  s.possessions.push(...items.filter(i => i !== 'e141' || !s.possessions.includes(i))); // one box holds all the teeth
  s.teeth += found.reduce((n, c) => n + (c.teeth ?? 0), 0);
  say(ctx, 'r214', `You recover ${[...(gold ? [`${gold} gold`] : []), ...items.map(itemName)].join(', ')}.`);
}

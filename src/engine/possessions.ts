// Using what you carry: in the morning, and at the evening meal (r214, e040, e140, e180 to e195).
import { FIRST, amount, choose, roll, say, type Ctx } from './flow.ts';
import { gainItem, loseItem, takeOne, wearSashes } from './items.ts';
import { bury, find, followers, isA, isUp, newHorse, prince } from './party.ts';
import { itemName } from './sections.ts';
import type { Character, Flow, GameState, Option } from './types.ts';

export const MAGIC = ['magician', 'wizard', 'witch'], CLERGY = ['priest', 'monk'], LEARNED = [...MAGIC, ...CLERGY];
export const anyOf = (s: GameState, kinds: string[]) => followers(s).find(c => isA(c, kinds) && isUp(c));
/** Things a follower can wear or wield. */
const WORN = ['e183', 'e185', 'e186', 'e187', 'e191'];

export function morningUses(s: GameState): Option[] {
  const magic = anyOf(s, MAGIC), learned = anyOf(s, LEARNED), out: Option[] = [];
  if (s.possessions.includes('e140') && magic) out.push({ id: 'box', label: `Let ${magic.name} open the magic box` });
  if (s.possessions.includes('pegasusTalisman') && learned) out.push({ id: 'call', label: `Call a pegasus with ${learned.name}’s help` });
  for (const i of new Set(s.possessions.filter(i => WORN.includes(i)))) if (followers(s).length) out.push({ id: 'give:' + i, label: `Give the ${itemName(i)} to a follower` });
  if (prince(s).gold > 0 || s.possessions.length) out.push({ id: 'bury', label: 'Hide gold or possessions in a cache here' });
  return out;
}

/** The morning's "use a possession" menu. Takes no time. */
export function* usePossession(ctx: Ctx, open: (ctx: Ctx) => Flow<unknown>): Flow {
  const { s } = ctx;
  const a = yield* choose(ctx, 'r225', 'What will you do with what you carry?', [...morningUses(s), { id: 'back', label: 'Nothing' }]);
  if (a === 'box') { loseItem(s, 'e140'); yield* open(ctx); }
  else if (a === 'call') {
    loseItem(s, 'pegasusTalisman');
    s.spareMounts.push(newHorse(s, 'pegasus'));
    say(ctx, 'e040', 'A pegasus appears, and lets you mount.');
  } else if (a.startsWith('give:')) {
    const item = a.slice(5);
    const to = yield* choose(ctx, item, `Who gets the ${itemName(item)}? It will be theirs for good.`, [...followers(s).map(c => ({ id: c.id, label: c.name })), { id: 'back', label: 'Nobody' }]);
    if (to === 'back') return;
    const c = find(s, to)!;
    loseItem(s, item);
    (c.items ??= []).push(item);
    wearSashes(s);
    say(ctx, item, `${c.name} now has the ${itemName(item)}.`);
  } else if (a === 'bury') yield* makeCache(ctx);
}
function* makeCache(ctx: Ctx): Flow {
  const { s } = ctx, left = [...s.possessions], items: string[] = [];
  const gold = yield* amount(ctx, 'r214', `Hide how much gold? You have ${prince(s).gold}.`, 0, prince(s).gold);
  while (left.length) {
    const a = yield* choose(ctx, 'r214', 'What else will you hide here?', [{ id: 'done', label: 'Nothing more' }, ...[...new Set(left)].map(i => ({ id: i, label: itemName(i) }))]);
    if (a === 'done') break;
    takeOne(left, a);
    items.push(a);
  }
  bury(ctx, gold, items);
  wearSashes(s);
}

/** Vials at the meal, potions after it (e180, e181). */
export function* medicine(ctx: Ctx): Flow {
  const { s } = ctx;
  const treat = function* (item: string, sick: (c: Character) => boolean, text: string, cure: (c: Character) => void): Flow {
    while (s.possessions.includes(item) && s.party.some(sick)) {
      const a = yield* choose(ctx, item, text, [...s.party.filter(sick).map(c => ({ id: c.id, label: `${c.name} (${c.wounds} wound${c.wounds === 1 ? '' : 's'}${c.poison ? `, ${c.poison} of them poison` : ''})` })), { id: 'none', label: 'Save it' }]);
      if (a === 'none') return;
      loseItem(s, item);
      const c = find(s, a)!;
      cure(c);
      say(ctx, item, `${c.id === 'prince' ? 'You are' : `${c.name} is`} cured.`);
    }
  };
  yield* treat('e181', c => c.poison > 0, 'You have a cure-poison vial. Who drinks it?', c => { c.wounds -= c.poison; c.poison = 0; });
  yield* treat('e180', c => c.wounds > c.poison, 'You have a healing potion. Who drinks it?', c => { c.wounds = c.poison; });
}

/** e195: roll for a possession. */
export function* anyItem(ctx: Ctx): Flow<string> {
  const { total } = yield* roll(ctx, 2, 'Which special possession is it?', { section: 'e195', reads: FIRST });
  const item = ['e191', 'e186', 'e182', 'e184', 'e181', 'e180', 'e185', 'e193', 'e183', 'e189', 'e192'][total - 2];
  gainItem(ctx, item, 'e195');
  return item;
}

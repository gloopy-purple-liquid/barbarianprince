// Events about meeting people: e002 to e008, e018, e022, e050 to e052 and e128.
import { hexInfo, nearestSettlement, neighbor } from '../board.ts';
import { eventHex } from '../places.ts';
import { amount, choose, confirm, roll, say, type Ctx } from '../flow.ts';
import { sellTrophies } from '../evening.ts';
import { allMounted, allWinged, anyMount, cost, followers, newHorse, pay, prince, removeFromParty, wits } from '../party.ts';
import { battle, encounter, onto, runRef, type Encounter } from '../refs.ts';
import { buyMounts } from '../town.ts';
import { escape, follow, memory } from '../travel.ts';
import { DIRS, type Character, type Flow, type GameState, type HexId, type Outcome } from '../types.ts';
import { make, makeMany, mod } from './build.ts';
import { runSection } from './index.ts';

const ride = { id: 'ride', label: 'Ride away', ref: 'r312' };
const fly = (s: GameState) => (allWinged(s) ? [{ id: 'fly', label: 'Fly away', ref: 'r313' }] : []);

export function* e002(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, border = s.hex === '0101' || s.hex === '1501';
  const { total } = yield* roll(ctx, 1, 'Do the royal guardsmen find you? 1 or more: yes', { section: 'e002', mods: [mod('booklet', -3), mod('Ogon or Weshor', border ? 1 : 0)] });
  if (total < 1) return 'done';
  const { total: n } = yield* roll(ctx, 1, 'How many guardsmen?', { section: 'e002' });
  say(ctx, 'e002', `${n} royal guardsm${n === 1 ? 'an rides' : 'en ride'} toward you.`);
  const foes = makeMany(n, i => make(ctx, n > 1 ? `Guardsman ${i}` : 'Guardsman', 'human', 5, 4, 4, true));
  return yield* encounter(ctx, { section: 'e002', foes }, { shortcuts: fly(s), dieMods: o => (o === 'evade' ? [mod('all mounted', allMounted(s) ? 1 : 0)] : []) });
}

export function* e003(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e003', foes: [make(ctx, 'Swordsman', 'human', 6, 6, 7, true)] }, { shortcuts: fly(ctx.s) });
}

export function* e004(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many men are with the leader?', { section: 'e004' });
  const foes = [make(ctx, 'Mercenary leader', 'human', 6, 6, 50, true), ...makeMany(n, i => make(ctx, `Trooper ${i}`, 'human', 5, 4, 4, n <= 2))];
  return yield* encounter(ctx, { section: 'e004', foes }, { shortcuts: fly(ctx.s), dieMods: o => (o === 'evade' ? [mod('you have mounts', anyMount(ctx.s) ? 1 : 0)] : []) });
}

export function* e005(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many Amazons?', { section: 'e005', mods: [mod('booklet', 1)] });
  return yield* encounter(ctx, { section: 'e005', foes: makeMany(n, i => make(ctx, `Amazon ${i}`, 'human', 6, 5, 4)), oneGroup: true }, { shortcuts: anyMount(ctx.s) ? [ride] : [] });
}

export function* e006(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, foes = [make(ctx, 'Dwarf warrior', 'dwarf', 6, 7, 21)];
  const friend = (i: number) => make(ctx, `Dwarf friend ${i}`, 'dwarf', 5, 6, 12);
  const enc: Encounter = {
    section: 'e006', foes,
    *onJoined(ctx) { if (enc.via?.option === 'talk' && enc.via.result >= 6) yield* mines(ctx); },
  };
  return yield* encounter(ctx, enc, {
    shortcuts: anyMount(s) ? [ride] : [],
    *afterChoice() {
      const { total } = yield* roll(ctx, 1, 'Is he alone? 1 to 3: yes', { section: 'e006' });
      if (total === 6) return yield* runSection(ctx, 'e058');
      if (total === 4) foes.push(friend(1));
      if (total === 5) foes.push(...makeMany((yield* roll(ctx, 1, 'How many friends?', { section: 'e006' })).total, friend));
      say(ctx, 'e006', foes.length === 1 ? 'The dwarf is alone.' : `The dwarf has ${foes.length - 1} friend${foes.length === 2 ? '' : 's'} with him.`);
      return null;
    },
    dieMods: () => [mod('he is alone', foes.length === 1 ? 1 : 0)],
  });
}
/** Dwarves who join after a good talk tell you where to find ancient mines. */
function* mines(ctx: Ctx): Flow {
  const { s } = ctx;
  const d = DIRS[(yield* roll(ctx, 1, 'In which direction are the ancient mines?', { section: 'e006' })).total - 1];
  const { total: far } = yield* roll(ctx, 1, 'How many hexes away?', { section: 'e006' });
  let h: HexId = s.hex;
  for (let i = 0; i < far; i++) h = neighbor(h, d) ?? h;
  memory(s, h).secret = 'mines';
  say(ctx, 'e006', `Ancient mines lie in hex ${h}.`);
}

export function* e007(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, forest = hexInfo(eventHex(s)).terrain === 'forest', elf = make(ctx, 'Elf', 'elf', 5, 5, 15), foes = [elf];
  return yield* encounter(ctx, { section: 'e007', foes, witsMod: mod('-1 against an elf', -1) }, {
    shortcuts: !forest && anyMount(s) ? [ride] : [],
    *afterChoice() {
      const { total } = yield* roll(ctx, 1, 'What else is there to know about him?', { section: 'e007' });
      switch (total) {
        case 2: return yield* runSection(ctx, 'e071');
        case 3: elf.calling = 'magician'; elf.items = ['e190']; say(ctx, 'e007', 'He is a magician with a nerve gas bomb.'); break;
        case 4: elf.calling = 'magician'; elf.items = ['e181']; foes.push(make(ctx, 'Assistant', 'human', 3, 3, 2)); say(ctx, 'e007', 'He is a magician with a cure-poison vial and an assistant.'); break;
        case 5: elf.calling = 'priest'; elf.items = ['e180']; say(ctx, 'e007', 'He is a priest of a forest cult with a healing potion.'); break;
        case 6: foes.push(make(ctx, 'Elf’s friend', 'human', 4, 4, 7)); say(ctx, 'e007', 'He has a friend with him.'); break;
        default: say(ctx, 'e007', 'Nothing else.');
      }
      return null;
    },
    dieMods: () => [mod('in a forest', forest ? 2 : 0)],
  });
}

export function* e008(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, foes = [make(ctx, 'Halfling', 'halfling', 3, 6, 4)];
  // "Regardless of the outcome of the conversation, the halfling will wander off."
  const enc: Encounter = { section: 'e008', foes, *instead(ctx) { say(ctx, 'e008', 'He likes the idea, but wanders off all the same.'); return 'done'; } };
  const a = yield* choose(ctx, 'e008', 'You meet a halfling.', [{ id: 'attack', label: 'Attack him' }, { id: 'talk', label: 'Talk with him' }, { id: 'pass', label: 'Pass by' }]);
  if (a === 'pass') return 'done';
  if (a === 'attack') return yield* battle(ctx, { ...enc, fightOptions: { *afterRound(ctx, alive) {
    if (!alive.length || (yield* roll(ctx, 1, 'Does the halfling slip away? 2 or more: yes', { section: 'e008' })).total < 2) return;
    foes.length = 0;
    say(ctx, 'e008', 'The halfling escapes into the brush.');
  } } }, 'weFirst');
  const { total } = yield* roll(ctx, 1, 'What comes of the talk?', { section: 'e008' });
  if (total === 1) say(ctx, 'e008', 'A banal conversation wastes your time.');
  else if (total === 2) {
    let village: HexId | null = null;
    while (!village) village = neighbor(s.hex, DIRS[(yield* roll(ctx, 1, 'In which direction is his village?', { section: 'e008' })).total - 1]);
    memory(s, village).secret = 'halflings';
    say(ctx, 'e008', `His village is in hex ${village}.`);
  } else if (total === 3) yield* runRef(ctx, 'r342', enc);
  else if (total <= 5) yield* runRef(ctx, 'r341', enc);
  else yield* runSection(ctx, (yield* roll(ctx, 1, 'What does he know?', { section: 'e008' })).total <= 3 ? 'e147' : 'e162');
  return 'dayOver';
}

export function* e018(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e018', foes: [make(ctx, 'Priest', 'priest', 3, 3, 25, true)], onKilled: markOfCain }, { shortcuts: [{ id: 'pass', label: 'Let him pass', ref: 'r325' }] });
}
function* markOfCain(ctx: Ctx): Flow {
  const { s } = ctx;
  if ((yield* roll(ctx, 1, 'Does he curse you with his last breath? 5 or 6: yes', { section: 'e018' })).total < 5) return;
  s.effects.push({ type: 'markOfCain', untilDay: Infinity });
  say(ctx, 'e018', 'You bear the mark of Cain. No monk or priest will join you, and no temple will receive you.');
  const w = wits(s);
  for (const c of followers(s)) {
    if (!s.party.includes(c)) continue;
    const { total } = yield* roll(ctx, 1, `Does ${c.name} desert? More than ${w}: yes`, { section: 'e018' });
    if (total > w && !c.love) yield* removeFromParty(ctx, c.id, 'deserted', 'e018');
  }
}

export function* e022(ctx: Ctx): Flow<Outcome> {
  const { total } = yield* roll(ctx, 1, 'What kind of monks?', { section: 'e022' });
  return yield* runSection(ctx, total <= 2 ? 'e019' : total <= 4 ? 'e020' : 'e021');
}

export function* e050(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, near = nearestSettlement(s.hex), known = s.hexMemory[near.id] ?? {};
  if (near.distance > 3) return 'done';
  if (near.id === '0101' || near.id === '1501') return yield* runSection(ctx, 'e002');
  const mounted = (yield* roll(ctx, 1, 'Are the constables mounted? 5 or more: yes', { section: 'e050' })).total >= 5;
  const { total: n } = yield* roll(ctx, 1, 'How many constables?', { section: 'e050', mods: [mod(mounted ? 'mounted' : 'on foot', mounted ? 1 : 3)] });
  say(ctx, 'e050', mounted ? `${n} mounted constables stop you.` : `${n} constables on foot stop you.`);
  const standing = known.escaped || s.wanted ? mod('wanted', 0) : known.visited ? mod('known at the nearest settlement', 2) : mod('never been there', 1);
  let beaten = false;
  const enc: Encounter = { section: 'e050', *onKilled() { beaten = true; }, foes: makeMany(n, i => make(ctx, `Constable ${i}`, 'human', 5, 4, 4, mounted)) };
  const o = yield* encounter(ctx, enc, {
    shortcuts: [...(anyMount(s) && !mounted ? [ride] : []), ...fly(s)], dieMods: () => [standing, mod('caught hunting', s.today.pursued ? 2 : 0)],
  });
  if (!beaten) for (const c of followers(s).filter(c => c.fugitive && !c.love)) yield* removeFromParty(ctx, c.id, 'deserted', 'e048');
  return o;
}

export function* e051(ctx: Ctx): Flow<Outcome> {
  const foes = [make(ctx, 'Bandit leader', 'human', 6, 6, 15), ...makeMany(ctx.s.party.length + 1, i => make(ctx, `Bandit ${i}`, 'human', 5, 4, 1))];
  say(ctx, 'e051', `${foes.length} bandits ambush you.`);
  return yield* battle(ctx, { section: 'e051', foes }, 'theySurprise');
}

export function* e052(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 2, 'How many goblins?', { section: 'e052' });
  const foes: Character[] = [make(ctx, 'Hobgoblin', 'hobgoblin', 6, 5, 5), ...makeMany(n, i => make(ctx, `Goblin ${i}`, 'goblin', 3, 3, 1))];
  if ((yield* choose(ctx, 'e052', `You see ${n} goblins and a hobgoblin before they see you.`, [{ id: 'escape', label: 'Escape' }, { id: 'follow', label: 'Follow them' }])) === 'escape') return yield* escape(ctx);
  yield* follow(ctx, 'e052');
  const w = wits(ctx.s);
  if ((yield* roll(ctx, 1, `Do they discover you? More than ${w}: yes`, { section: 'e052' })).total > w) yield* battle(ctx, { section: 'e052', foes }, 'weFirst');
  else {
    say(ctx, 'e052', `You follow them unseen: ${n} goblins (combat skill 3, endurance 3, wealth 1) and a hobgoblin (6, 5, 5).`);
    yield* onto(ctx, (yield* roll(ctx, 1, 'Where do they lead you?', { section: 'e052' })).total === 1 ? 'e054' : 'e053', { section: 'e052', foes });
  }
  return 'dayOver';
}

export function* e128(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, p = prince(s);
  if (!(yield* choose(ctx, 'e128', 'You meet a friendly merchant.', [{ id: 'stop', label: 'Stop to chat and barter' }, { id: 'pass', label: 'Pass by' }])).startsWith('stop')) return 'done';
  const visit = function* (text: string, id: string): Flow<Outcome> { return (yield* confirm(ctx, 'e128', text, 'Go and look', 'Move on')) ? yield* runSection(ctx, id) : 'done'; };
  const buyItem = function* (what: string, id: string, full: number): Flow<Outcome> {
    const price = cost(s, full);
    const n = yield* amount(ctx, 'e128', `Buy how many ${what}, at ${price} gold each? You have ${p.gold} gold.`, 0, Math.floor(p.gold / price));
    pay(ctx, n * price, 'e128', `for ${n} ${what}`);
    for (let i = 0; i < n; i++) s.possessions.push(id);
    return 'done';
  };
  yield* sellTrophies(ctx);
  const { total } = yield* roll(ctx, 2, 'What does the merchant have?', { section: 'e128' });
  switch (total) {
    case 2:
      if (p.gold < 50) say(ctx, 'e128', 'He has a pegasus for 50 gold, which you cannot afford.');
      else if (yield* confirm(ctx, 'e128', 'He has a pegasus, a winged horse, for sale.', 'Buy it (50 gold)', 'Decline')) { pay(ctx, 50, 'e128', 'for a pegasus'); s.spareMounts.push(newHorse(s, 'pegasus')); }
      return 'done';
    case 3: return yield* visit('He mentions cave tombs in this hex.', 'e028');
    case 4: return yield* buyItem('cure-poison vials', 'e181', 10);
    case 5: return yield* visit('He mentions a farm nearby.', 'e009');
    case 6: {
      const n = yield* amount(ctx, 'e128', `Buy how much food, at 1 gold for 2? You have ${p.gold} gold.`, 0, Math.min(8, p.gold * 2));
      pay(ctx, Math.ceil(n / 2), 'e128', `for ${n} food`);
      s.food += n;
      return 'done';
    }
    case 7: {
      const w = wits(s);
      if ((yield* roll(ctx, 1, `Does he outwit you? More than ${w}: yes`, { section: 'e128' })).total > w) pay(ctx, Math.min(10, p.gold), 'e128', 'for nothing useful');
      else say(ctx, 'e128', 'You see through his offers.');
      return 'done';
    }
    case 8: return yield* buyItem('healing potions', 'e180', 5);
    case 9: yield* buyMounts(ctx, 'e128', 6, 2); return 'done';
    case 10: return yield* runSection(ctx, 'e163');
    case 11: return yield* runSection(ctx, 'e147');
    default: return yield* runSection(ctx, 'e162');
  }
}

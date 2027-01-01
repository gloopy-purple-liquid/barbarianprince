// People and creatures met on the way: e009 to e025, e048 to e059, e069 to e077, e080 to e084, e094, e098 to e101, e118, e129 and e164.
import { hexInfo, neighbor } from '../board.ts';
import { FIRST, atLeast, choose, confirm, oneOf, roll, say, type Ctx } from '../flow.ts';
import { gainItem, loseItem, resist } from '../items.ts';
import { buySome, allMounted, canRide, cost, followers, gainGold, harm, isA, isDead, isUp, join, keepOwnMount, newHorse, pay, prince, princeDies, removeFromParty, scatter, settleLoads, stranded, strip, trueLove, wits, wound } from '../party.ts';
import { eventHex, flooded, memory, settled, transport } from '../places.ts';
import { anyItem, anyOf, CLERGY, LEARNED, MAGIC } from '../possessions.ts';
import { battle, encounter, fly, onto, remaining, ride, runRef, victim, type Encounter, type EncounterOptions } from '../refs.ts';
import { buyMounts } from '../town.ts';
import { escape, follow, hide } from '../travel.ts';
import { rollItem, rollWealth } from '../treasure.ts';
import { DIRS, type Character, type Clue, type Flow, type HexId, type Outcome } from '../types.ts';
import { sellFood, tomorrow } from './aftermath.ts';
import { make, makeMany, mod } from './build.ts';
import { runSection } from './index.ts';
import { find as found } from './places.ts';

/** One die against wit & wiles. True when it is higher, or as high if `equal`. */
export function* outwits(ctx: Ctx, section: string, question: string, equal = false, mods: { label: string; value: number }[] = []): Flow<boolean> {
  const w = wits(ctx.s);
  return (yield* roll(ctx, 1, `${question} ${equal ? `${w} or more` : `More than ${w}`}: yes`, { section, mods })).total >= w + (equal ? 0 : 1);
}
/** A place some way off, in a random direction. It never lies off the map. */
export function* clue(ctx: Ctx, section: string, what: Clue): Flow {
  const d = DIRS[(yield* roll(ctx, 1, 'In which direction is the treasure?', { section })).total - 1], { total: far } = yield* roll(ctx, 1, 'How many hexes away?', { section });
  let h: HexId = ctx.s.hex;
  for (let i = 0; i < far; i++) h = neighbor(h, d) ?? h;
  (memory(ctx.s, h).clues ??= []).push(what);
  say(ctx, section, `A treasure lies hidden in hex ${h}. Search for it there as a day’s action.`);
}

// ---- The farm (e009 to e017)

const raiding = (ctx: Ctx) => ctx.raid === true;
export function* e009(ctx: Ctx): Flow<Outcome> {
  const a = yield* choose(ctx, 'e009', 'You spot a small farm ahead.', [{ id: 'friendly', label: 'Go up to it in friendship' }, { id: 'raid', label: 'Raid it' }, { id: 'detour', label: 'Go around it (takes the rest of the day)' }]);
  if (a === 'detour') return 'dayOver';
  if (a === 'raid') tomorrow(ctx.s, { id: 'e009', hex: ctx.s.hex });
  const { total } = yield* roll(ctx, 2, 'Whose farm is it?', { section: 'e009', reads: FIRST });
  return yield* visit(ctx, ['e012', 'e012', 'e011', 'e014', 'e010', 'e011', 'e013', 'e015', 'e012', 'e016', 'e016'][total - 2], a === 'raid');
}
export function* visit(ctx: Ctx, id: string, raid: boolean): Flow<Outcome> {
  ctx.raid = raid;
  try { return yield* runSection(ctx, id); } finally { ctx.raid = false; }
}
function* plunder(ctx: Ctx, section: string, times: number): Flow {
  if (ctx.s.today.escaped) return; // you ran from a follower who wanted a share
  const { total } = yield* roll(ctx, 1, `How much food do you find? (${times} times the die)`, { section });
  ctx.s.food += times * total;
  say(ctx, section, `You take ${times * total} food.`);
}
export function* e010(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (raiding(ctx)) { say(ctx, 'e010', 'The farmer and his family die quickly. They were starving, and had nothing.'); return 'done'; }
  if (s.food < 5) { say(ctx, 'e010', 'The farmer begs for food, but you have too little to give.'); return 'done'; }
  if (yield* confirm(ctx, 'e010', `The farmer’s family is starving. He begs you for 5 food. You have ${s.food}.`, 'Give 5 food', 'Refuse')) { s.food -= 5; say(ctx, 'e010', 'You give them 5 food.'); }
  else if (followers(s).length) { say(ctx, 'e010', 'Your followers are disgusted.'); tomorrow(s, { id: 'e010' }); }
  return 'done';
}
export function* e011(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (raiding(ctx)) return yield* runRef(ctx, 'r330', { section: 'e011', foes: [make(ctx, 'Farmer and family', 'human', 4, 7, 1)], onKilled: ctx => plunder(ctx, 'e011', 4) });
  s.today.guest = true;
  memory(s).farmSon = true;
  tomorrow(s, { id: 'e011', hex: s.hex });
  say(ctx, 'e011', 'The farmer feeds and houses you all tonight, and will sell you food in the morning.');
  return 'dayOver';
}
export function* e012(ctx: Ctx): Flow<Outcome> {
  if (!raiding(ctx)) { say(ctx, 'e012', 'The farmer warns you off, but will sell you food.'); yield* sellFood(ctx, 'e012', 2); return 'done'; }
  const foes = [make(ctx, 'Farmer and family', 'human', 4, 7, 2)];
  let arrived = false;
  return yield* battle(ctx, {
    section: 'e012', foes,
    fightOptions: { *afterRound(ctx, alive) {
      if (arrived || !alive.length || !(yield* atLeast(ctx, 'e012', 3, 'Does the Protector arrive?'))) return;
      arrived = true;
      foes.push(make(ctx, 'Protector', 'human', 6, 5, 25), ...makeMany(4, i => make(ctx, `Protector’s man ${i}`, 'human', 5, 5, 4)));
      say(ctx, 'e012', 'The Protector arrives with four men. They strike first.');
      return 'theyFirst';
    } },
    *onCleared(ctx) { say(ctx, 'e012', 'You find the treasure the farmer tried to hide.'); yield* runSection(ctx, 'e040'); },
  }, 'weFirst');
}
export function* e013(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (raiding(ctx)) {
    const family: Encounter = { section: 'e013', foes: [make(ctx, 'Peasant family', 'human', 5, 6, 30)], onKilled: ctx => plunder(ctx, 'e013', 6) };
    return yield* runRef(ctx, 'r306', { section: 'e013', foes: makeMany(4, i => make(ctx, `Retainer ${i}`, 'human', 4, 4, 1)), *onCleared(ctx) { yield* runRef(ctx, 'r305', family); } });
  }
  s.today.asTown = true;
  say(ctx, 'e013', 'You may eat and sleep here tonight, at town prices.');
  if (yield* atLeast(ctx, 'e013', 4, 'Do they have stables?')) {
    const { total: n } = yield* roll(ctx, 1, 'How many horses are for sale?', { section: 'e013' }), { total: price } = yield* roll(ctx, 1, 'What does a horse cost? (twice the die)', { section: 'e013' });
    yield* buyMounts(ctx, 'e013', price * 2, n);
  }
  yield* sellFood(ctx, 'e013', 2);
  return 'dayOver';
}
/** An inquiry (r342), and whether it came to blows. A fight earlier today does not count. */
function* inquire(ctx: Ctx, enc: Encounter): Flow<{ o: Outcome; fought: boolean }> {
  const t = ctx.s.today, before = t.fought;
  t.fought = false;
  try { const o = yield* runRef(ctx, 'r342', enc); return { o, fought: t.fought }; } finally { t.fought ||= before; }
}
export function* e014(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total: n } = yield* roll(ctx, 1, 'How many are in the clan?', { section: 'e014', mods: [mod('booklet', 2)] });
  const enc: Encounter = { section: 'e014', foes: [make(ctx, 'Reaver leader', 'human', 5, 5, 10), ...makeMany(n - 1, i => make(ctx, `Reaver ${i}`, 'human', 4, 4, 4))] };
  if (raiding(ctx)) return yield* runRef(ctx, 'r330', enc);
  if (n >= s.party.length) { say(ctx, 'e014', `${n} reavers are hostile, and not afraid of you.`); return yield* runRef(ctx, 'r307', enc); }
  if ((yield* choose(ctx, 'e014', `${n} reavers bar the house and bid you pass on.`, [{ id: 'pass', label: 'Pass on' }, { id: 'ask', label: 'Make inquiries' }])) === 'pass') return 'done';
  const { o, fought } = yield* inquire(ctx, enc), rest = remaining(s, enc);
  if (fought || s.today.escaped || s.today.hiding || !rest.length) return o;
  const joined = new Set(enc.foes.filter(f => !rest.includes(f)).map(f => f.id));
  say(ctx, 'e014', 'The reavers who did not join you attack.');
  return yield* runRef(ctx, 'r307', { ...enc, foes: rest, fightOptions: { ours: c => !joined.has(c.id) } });
}
export function* e015(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total: n } = yield* roll(ctx, 1, 'How many are in the clan?', { section: 'e015', mods: [mod('booklet', 1)] });
  const enc: Encounter = { section: 'e015', foes: [make(ctx, 'Reaver leader', 'human', 5, 4, 7), ...makeMany(n - 1, i => make(ctx, `Reaver ${i}`, 'human', 4, 4, 4))] };
  if (raiding(ctx)) return yield* runRef(ctx, 'r330', enc);
  const { o, fought } = yield* inquire(ctx, enc);
  if (fought || s.today.escaped) return o;
  yield* sellFood(ctx, 'e015', 2);
  yield* buyMounts(ctx, 'e015', 6);
  return o;
}
export function* e016(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, enc: Encounter = { section: 'e016', foes: [make(ctx, 'Magician', 'magician', 3, 5, 0)] };
  if (!raiding(ctx)) {
    say(ctx, 'e016', 'The magician insists that you stay the night. You must bring your own supper.');
    const fought = (yield* confirm(ctx, 'e016', 'He might be willing to join you.', 'Talk about it (r342)', 'Only tell your tale')) && (yield* inquire(ctx, enc)).fought;
    if (!fought && !s.today.escaped) {
      say(ctx, 'e016', 'You have not fought him, so the magician gives you a magic gift, from line B of the Treasure Table.');
      yield* rollItem(ctx, 'B', 'e016', 'The magician’s gift');
    }
    return 'dayOver';
  }
  if (s.possessions.includes('e184') && (yield* confirm(ctx, 'e016', 'The magician calls upon his powers.', 'Break them with the Resistance Talisman, and lose it', 'Face the magic'))) {
    loseItem(s, 'e184');
    enc.foes[0].wealth = yield* oneOf(ctx, 'e016', 'How rich is the magician?', [5, 25, 25, 60, 60, 110]);
    return yield* battle(ctx, enc, 'weFirst');
  }
  const { total: n } = yield* roll(ctx, 1, 'How many wounds does the magic do? One of them is poison', { section: 'e016' });
  scatter(ctx, 'e016', 'All your followers die or flee.');
  keepOwnMount(s);
  yield* wound(ctx, 'prince', 1, 'e016', true, true);
  yield* wound(ctx, 'prince', n - 1, 'e016', false, true);
  if (!stranded(s)) yield* settleLoads(ctx);
  return 'dayOver';
}
export function* e017(ctx: Ctx): Flow<Outcome> {
  const { total } = yield* roll(ctx, 2, 'How big is the mob? (twice the dice)', { section: 'e017' });
  return yield* runRef(ctx, 'r330', { section: 'e017', foes: [make(ctx, 'Mob leader', 'human', 3, 2, 2), ...makeMany(2 * total - 1, i => make(ctx, `Peasant ${i}`, 'human', 2, 2, 0))] });
}

// ---- Monks (e019 to e021)

export function* e019(ctx: Ctx): Flow<Outcome> {
  const alone = !anyOf(ctx.s, CLERGY);
  return yield* encounter(ctx, { section: 'e019', foes: [make(ctx, 'Hermit monk', 'monk', 3, 6, 0)], ...(alone ? { witsMod: mod('-1 as hermits listen poorly', -1) } : {}) });
}
export function* e020(ctx: Ctx): Flow<Outcome> {
  const two = yield* atLeast(ctx, 'e020', 5, 'Does he have a companion?');
  return yield* encounter(ctx, { section: 'e020', foes: makeMany(two ? 2 : 1, i => make(ctx, two ? `Travelling monk ${i}` : 'Travelling monk', 'monk', 4, 5, 4)) });
}
export function* e021(ctx: Ctx): Flow<Outcome> {
  const { total } = yield* roll(ctx, 2, 'How many warrior monks? (half the dice, rounded up)', { section: 'e021' }), n = Math.ceil(total / 2);
  const mounted = yield* atLeast(ctx, 'e021', 4, 'Are they mounted?');
  return yield* encounter(ctx, { section: 'e021', foes: makeMany(n, i => make(ctx, `Warrior monk ${i}`, 'monk', 6, 6, 10, mounted)) }, { shortcuts: [...(canRide(ctx.s) && !mounted ? [ride] : []), ...fly(ctx.s)] });
}

// ---- The wizard (e023, e025)

/** He throws fireballs instead of striking, on a 5 or 6. */
function fireballs(foes: Character[], wizard: Character): Encounter['fightOptions'] {
  return { *beforeStrike(ctx, foe) {
    if (foe !== wizard || !(yield* atLeast(ctx, 'e023', 5, 'Does the wizard throw a fireball?'))) return false;
    if (!(yield* resist(ctx, 'e023', 'A fireball roars toward you.'))) {
      const { total: n } = yield* roll(ctx, 1, 'How many wounds does the fireball do to each of you?', { section: 'e023' });
      // What follows from the wounds is settled once, after all their strikes. Only death does not wait.
      for (const c of [...ctx.s.party]) yield* harm(ctx, c, n, 'e023', { magic: true });
      if (isDead(prince(ctx.s))) princeDies(ctx, 'The Barbarian Prince is dead.');
    }
    if (wizard.wounds > 0) { foes.splice(foes.indexOf(wizard), 1); say(ctx, 'e023', 'The wizard escapes in the smoke.'); }
    return true;
  } };
}
export function* e023(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, mounted = yield* atLeast(ctx, 'e023', 3, 'Are they mounted?');
  const wizard = make(ctx, 'Wizard', 'wizard', 4, 4, 60, mounted), foes = [wizard, make(ctx, 'Henchman', 'human', 5, 4, 4, mounted)];
  return yield* encounter(ctx, { section: 'e023', foes, fightOptions: fireballs(foes, wizard), *onJoined(ctx, joined) {
    if (!joined.some(c => c.kind === 'wizard')) return;
    if (s.today.mealOver) yield* runSection(ctx, 'e025'); else s.today.afterMeal.push('e025');
  } });
}
export function* e025(ctx: Ctx): Flow<Outcome> { yield* clue(ctx, 'e025', 'e026'); return 'done'; }

// ---- e048, e049

export function* e048(ctx: Ctx): Flow<Outcome> {
  const who = yield* oneOf(ctx, 'e048', 'Who is the fugitive?', ['swordsman', 'slave', 'priest', 'magician', 'merchant', 'deserter']);
  const more = (n: number, q: string) => atLeast(ctx, 'e048', n, q);
  let c: Character;
  if (who === 'swordsman') c = (yield* more(6, 'Is it a woman, who will be your love?')) ? { ...make(ctx, 'Swordswoman', 'human', 7, 6, 4), love: true } : make(ctx, 'Swordsman', 'human', 7, 7, 1);
  else if (who === 'slave') c = { ...make(ctx, 'Runaway slave', 'human', 2, 4, 0), love: yield* more(6, 'Is it a woman, who will be your love?'), guide: true, guideNear: ctx.s.hex, guideWithin: 5 };
  else if (who === 'priest') c = { ...make(ctx, 'Priest', 'priest', 3, 3, 10), guide: true };
  else if (who === 'magician') c = make(ctx, 'Magician', 'magician', 3, 2, 5);
  else if (who === 'merchant') c = { ...make(ctx, 'Merchant', 'human', 2, 3, 0, yield* more(5, 'Does he have a horse?')), guide: true, haggles: true };
  else c = make(ctx, 'Army deserter', 'human', 4, 4, 2, yield* more(5, 'Does he have a horse?'));
  if (!c.love) delete c.love;
  const enc: Encounter = { section: 'e048', foes: [c] };
  const a = yield* choose(ctx, 'e048', `${c.name} is running from justice, and will join you until you reach a town, castle or temple, or meet constables.`, [{ id: 'join', label: 'Welcome' }, { id: 'fight', label: 'Attack' }]);
  if (a === 'fight') return yield* runRef(ctx, 'r300', enc);
  const [j] = join(ctx, [{ ...c, fugitive: true }], c.love ? { type: 'free' } : { type: 'free', leavesAtSettlement: true }, 'e048');
  if (j && who === 'priest') { const n = Math.floor((yield* rollWealth(ctx, 10, 'e048', 'The priest’s wealth, half of it for you')) / 2); yield* gainGold(ctx, n, 'e048'); }
  if (j && who === 'magician') yield* runSection(ctx, 'e025');
  return 'joined';
}
export function* e049(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, man = make(ctx, 'Minstrel', 'human', 2, 3, 0);
  if (s.today.mealOver) {
    if (yield* confirm(ctx, 'e049', 'The songs are over, and the minstrel lingers by the fire.', 'Talk with him (r341)', 'Say goodnight'))
      yield* runRef(ctx, 'r341', { section: 'e049', foes: [man], *onJoined(_c, joined) { for (const j of joined) j.song = true; } });
    return 'done';
  }
  const a = yield* choose(ctx, 'e049', 'You meet a travelling minstrel. If you feed him tonight, he will sing, and nobody will desert.', [
    { id: 'yes', label: 'Invite him to dinner (1 food)', ...(s.food < 1 ? { disabled: 'You have no food for him.' } : {}) }, { id: 'no', label: 'Pass by' }]);
  if (a === 'no') return 'done';
  s.food--;
  s.today.loyal = true;
  s.today.afterMeal.push('e049');
  say(ctx, 'e049', 'The minstrel will dine and sing with you tonight.');
  return 'done';
}

// ---- Bands and their camps (e053 to e059)

/** As many again, with ids and names of their own. */
function joinedByAnother(foes: Character[]) {
  const base = (f: Character) => f.name.replace(/ \d+$/, '');
  for (const f of [...foes]) {
    let x = 'x';
    while (foes.some(o => o.id === f.id + x)) x += 'x';
    foes.push({ ...f, id: f.id + x, name: `${base(f)} ${foes.filter(o => base(o) === base(f)).length + 1}`, mount: f.mount && { ...f.mount, id: f.mount.id + x } });
  }
}

/** e053. ctx.band says who is camping here, and how a fight with them would start. */
export function* e053(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, camp = ctx.band!, start = camp.camp ?? 'r306';
  const go = function* (gained: boolean): Flow<Outcome> {
    for (;;) {
      const { total } = yield* roll(ctx, 2, gained ? 'Where exactly is the campsite?' : 'Where is the campsite?', { section: 'e053', reads: FIRST });
      if (total === 5 && !gained) {
        joinedByAnother(camp.foes);
        say(ctx, 'e053', `They meet another group. Now there are ${camp.foes.length}.`);
        if (yield* outwits(ctx, 'e053', 'Do they discover you?')) return yield* battle(ctx, camp, 'weFirst');
        continue;
      }
      if (gained && (total === 9 || total === 5)) continue;
      if (gained) return yield* site(total);
      const where = {
        2: 'at a small altar', 3: 'at unknown ruins', 4: 'at the entrance to cave tombs',
        9: 'hidden by the trees', 10: 'at a small building', 11: 'near a place where you sense magic', 12: 'near a place of hidden magic',
      }[total] ?? 'in open ground';
      const a = yield* choose(ctx, 'e053', `They camp ${where}. There are ${camp.foes.length} of them.`, [
        { id: 'fight', label: start === 'weSurprise' ? 'Surprise them and fight' : 'Attack them' },
        { id: 'leave', label: start === 'weSurprise' ? 'Slip away to another hex' : 'Hide until tomorrow' },
      ]);
      if (a === 'leave') return start === 'weSurprise' ? yield* escape(ctx) : yield* hide(ctx);
      let won = false;
      const enc: Encounter = { ...camp, *onCleared() { won = true; } };
      const o = start === 'r306' ? yield* runRef(ctx, 'r306', enc) : yield* battle(ctx, enc, start);
      if (!won) return o;
      say(ctx, 'e053', 'The campsite is yours.');
      yield* total === 9 ? go(true) : site(total);
      return 'dayOver';
    }
  };
  const site = function* (total: number): Flow<Outcome> {
    switch (total) {
      case 2: return yield* runSection(ctx, 'e043');
      case 3: return yield* runSection(ctx, 'e064');
      case 4: return yield* runSection(ctx, 'e028');
      case 10: {
        if (!(yield* confirm(ctx, 'e053', 'A small building stands by the campsite.', 'Look inside', 'Leave it alone'))) return 'dayOver';
        const id = yield* oneOf(ctx, 'e053', 'What is inside?', ['e042', 'e037', 'e038', 'e039', '', ''], null);
        if (id) return yield* runSection(ctx, id);
        say(ctx, 'e053', 'There is nothing inside.');
        return 'dayOver';
      }
      case 11: return yield* runSection(ctx, yield* oneOf(ctx, 'e053', 'What magic is near?', ['e032', 'e036', 'e043', 'e044', 'e045', 'e046'], null));
      case 12:
        if (anyOf(s, LEARNED)) return yield* runSection(ctx, yield* oneOf(ctx, 'e053', 'What magic is hidden here?', ['e022', 'e036', 'e043', 'e044', 'e045', 'e046'], null));
        say(ctx, 'e053', 'Nobody in your party notices anything.');
    }
    return 'dayOver';
  };
  yield* go(false);
  return 'dayOver';
}
const GOBLIN = (ctx: Ctx, i: number) => make(ctx, `Goblin ${i}`, 'goblin', 3, 3, 1);
export function* e054(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, home = eventHex(s), from = s.hex;
  memory(s, home).keep = true;
  const back = function* (): Flow<Outcome> { transport(s, home); return yield* runSection(ctx, 'e061'); };
  if ((yield* choose(ctx, 'e054', 'Goblins charge at you from the Goblin King’s keep.', [{ id: 'run', label: 'Run for it' }, { id: 'yield', label: 'Surrender' }])) === 'yield') return yield* back();
  yield* escape(ctx);
  if (s.hex === from) return yield* back(); // nowhere to run (e092)
  if (!(yield* outwits(ctx, 'e054', 'Do the goblins keep up with you?', true))) { say(ctx, 'e054', 'You lose them.'); return 'dayOver'; }
  if ((yield* choose(ctx, 'e054', 'The goblins have caught up with you.', [{ id: 'fight', label: 'Fight to the death' }, { id: 'yield', label: 'Surrender' }])) === 'yield') return yield* back();
  const { total: n } = yield* roll(ctx, 3, 'How many goblins?', { section: 'e054' });
  yield* battle(ctx, { section: 'e054', foes: [make(ctx, 'Hobgoblin leader', 'hobgoblin', 6, 5, 4), ...makeMany(n, i => GOBLIN(ctx, i))] }, 'weFirst', { noEscape: true });
  return 'dayOver';
}
/** On a knoll in the flood you can neither run from a band that has not seen you nor follow it (e092). */
export function cutOff(ctx: Ctx, section: string): boolean {
  if (!ctx.s.today.stranded) return false;
  say(ctx, section, 'With water all around you can neither follow them nor get away. They pass by without seeing you.');
  return true;
}
export function* e055(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 2, 'How many orcs?', { section: 'e055' });
  const enc: Encounter = { section: 'e055', camp: 'weSurprise', foes: [make(ctx, 'Orc chieftain', 'orc', 5, 6, 7), ...makeMany(n - 1, i => make(ctx, `Orc ${i}`, 'orc', 4, 5, 1))] };
  if (cutOff(ctx, 'e055')) return 'done';
  if ((yield* choose(ctx, 'e055', `You see ${n} orcs in the distance.`, [{ id: 'escape', label: 'Escape' }, { id: 'follow', label: 'Follow them' }])) === 'escape') return yield* escape(ctx);
  yield* follow(ctx, 'e055');
  if (yield* outwits(ctx, 'e055', 'Do they discover you?')) { yield* battle(ctx, enc, 'weFirst'); return 'dayOver'; }
  yield* onto(ctx, (yield* roll(ctx, 1, 'Where do they lead you? 1: their tower', { section: 'e055', reads: FIRST })).total === 1 ? 'e056' : 'e053', enc);
  return 'dayOver';
}
export function* e056(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many orcs are in the patrol?', { section: 'e056', mods: [mod('booklet', 1)] });
  const a = yield* choose(ctx, 'e056', `A demi-troll (combat skill 8, endurance 7) and ${n} orcs (5, 5) come at you from a dark tower.`, [{ id: 'run', label: 'Escape' }, { id: 'yield', label: 'Surrender' }]);
  return a === 'run' && !ctx.s.today.stranded ? yield* escape(ctx) : yield* runSection(ctx, 'e061');
}
export function* e057(ctx: Ctx): Flow<Outcome> {
  const troll = make(ctx, 'Troll', 'troll', 8, 8, 15);
  const start = (yield* outwits(ctx, 'e057', 'Does the troll strike first?')) ? 'theyFirst' : 'weFirst';
  return yield* battle(ctx, { section: 'e057', foes: [troll], *onKilled(ctx) { gainItem(ctx, 'trollskin', 'e057'); }, fightOptions: { *afterRound(ctx, alive) {
    if (!alive.length || !troll.wounds) return;
    troll.wounds--;
    troll.poison = Math.min(troll.poison, troll.wounds);
    say(ctx, 'e057', 'One of the troll’s wounds closes.');
  } } }, start);
}
export function* e058(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total: n } = yield* roll(ctx, 1, 'How many dwarves?', { section: 'e058', mods: [mod('booklet', 1)] });
  const enc: Encounter = { section: 'e058', foes: makeMany(n, i => make(ctx, `Dwarf ${i}`, 'dwarf', 5, 6, 10)) };
  if (s.party.length < n) {
    const a = yield* choose(ctx, 'e058', `You see ${n} dwarves before they see you.`, [{ id: 'meet', label: 'Go to meet them' }, { id: 'follow', label: 'Follow them', ...flooded(s) }, { id: 'hide', label: 'Hide' }, { id: 'escape', label: 'Escape', ...flooded(s) }]);
    if (a === 'hide') return yield* hide(ctx);
    if (a === 'escape') return yield* escape(ctx);
    if (a === 'follow') {
      yield* follow(ctx, 'e058');
      if (yield* outwits(ctx, 'e058', 'Do they discover you?', true)) { yield* battle(ctx, enc, 'theyFirst'); return 'dayOver'; }
      yield* onto(ctx, (yield* roll(ctx, 1, 'Where do they end the day? 1: their mines', { section: 'e058', reads: { table: 1 } })).total === 1 ? 'e059' : 'e053', enc);
      return 'dayOver';
    }
  }
  return yield* encounter(ctx, enc, { shortcuts: canRide(s) ? [ride] : [] });
}

// ---- e069 to e073

export function* e069(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e069', 'A heroic fighter lies near death. Until he heals he must be carried, or wait here with you.', 'Take care of him', 'Leave him'))) return 'done';
  join(ctx, [{ ...make(ctx, 'Wounded warrior', 'human', 7, 6, 0), wounds: 5 }], { type: 'free' }, 'e069');
  return 'joined';
}
function* elfBand(ctx: Ctx): Flow<Encounter> {
  const { total: n } = yield* roll(ctx, 1, 'How many elves?', { section: 'e071', mods: [mod('booklet', 1)] });
  return { section: 'e071', foes: makeMany(n, i => make(ctx, `Elf ${i}`, 'elf', 5, 4, 7)) };
}
const elfOptions = (ctx: Ctx, without: string[] = []): EncounterOptions => ({ without, dieMods: () => [
  mod('an elf in your party', followers(ctx.s).some(c => c.kind === 'elf') ? -1 : 0), mod('a dwarf in your party', followers(ctx.s).some(c => c.kind === 'dwarf') ? 1 : 0)] });
export function* e071(ctx: Ctx): Flow<Outcome> { return yield* encounter(ctx, yield* elfBand(ctx), elfOptions(ctx)); }
export function* e072(ctx: Ctx): Flow<Outcome> {
  const met = ctx.band?.section === 'e071', enc = met ? ctx.band! : yield* elfBand(ctx);
  if ((yield* choose(ctx, 'e072', `${enc.foes.length} elves bid you follow them.`, [{ id: 'yes', label: 'Follow them', ...flooded(ctx.s) }, { id: 'no', label: 'Refuse' }])) === 'no') return met ? 'retry' : yield* encounter(ctx, enc, elfOptions(ctx, ['talk']));
  yield* byTheElves(ctx, enc);
  return 'dayOver';
}
/** A day in the company of elves (e072). */
export function* byTheElves(ctx: Ctx, enc: Encounter): Flow {
  const { s } = ctx;
  yield* follow(ctx, 'e072');
  const end = yield* oneOf(ctx, 'e072', 'Where do they lead you? 1: their town, 2: their castle, 3 to 6: a campsite', ['e165', 'e166', '', '', '', '']);
  if (end) { yield* runSection(ctx, end); return; }
  if (yield* confirm(ctx, 'e072', 'The elves make camp, and offer to share it.', 'Share the camp', 'Fight them for it')) { s.effects.push({ type: 'elves', untilDay: s.day + 1, data: enc.foes.length }); return; }
  yield* onto(ctx, 'e053', { ...enc, camp: 'theyFirst' });
}
export function* e073(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, w = wits(s), witch = make(ctx, 'Witch', 'witch', 1, 3, 5), enc: Encounter = { section: 'e073', foes: [witch] };
  const { total } = yield* roll(ctx, 1, `Is the witch hostile? More than ${w}: yes, less: friendly`, { section: 'e073' });
  if (total === w) { say(ctx, 'e073', 'She ignores you.'); return 'done'; }
  if (total < w) {
    const { total: n } = yield* roll(ctx, 1, 'The witch is friendly. What does she do? 1, 2: joins you, 3, 4: hires out, 5, 6: a gift', { section: 'e073', reads: FIRST });
    if (n <= 2) return yield* runRef(ctx, 'r334', enc);
    if (n <= 4) { const o = yield* runRef(ctx, 'r333', enc); return o === 'retry' ? 'done' : o; }
    yield* anyItem(ctx);
    return 'done';
  }
  if (!(yield* resist(ctx, 'e073', 'The witch curses you all.'))) {
    let frog = false;
    for (const c of [...s.party].reverse()) {
      if (!s.party.includes(c) || !(yield* atLeast(ctx, 'e073', 6, `Is ${c.name} turned into a frog?`))) continue;
      if (c.id === 'prince') frog = true; else yield* removeFromParty(ctx, c.id, 'lost', 'e073');
    }
    const help = trueLove(s) ?? anyOf(s, MAGIC);
    if (frog && help) say(ctx, 'e073', `You are a frog for a moment, until ${help.name} turns you back.`);
    else if (frog) princeDies(ctx, 'You are turned into a frog, and there is nobody to turn you back.');
  }
  return yield* escape(ctx);
}

// ---- Beasts and monsters

export function* e074(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many spiders?', { section: 'e074' });
  return yield* runRef(ctx, 'r309', { section: 'e074', foes: makeMany(n, i => make(ctx, `Giant spider ${i}`, 'spider', 4, 3, 0)), fightOptions: { venom: true, ourMod: mod('caught in webs', -1) } });
}
export function* e076(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (settled(s)) return 'done';
  const v = yield* victim(ctx, 'e076'), prey = { id: v.id }, taken = () => v.id !== 'prince' && !s.party.includes(v);
  const o = yield* battle(ctx, { section: 'e076', foes: [make(ctx, 'Great hunting cat', 'cat', 6, 3, 0)] }, 'theySurprise', { prey, carriesOff: true, noEscape: v.id === 'prince', over: taken });
  if (taken()) say(ctx, 'e076', 'The cat disappears into the wilds.');
  else if (s.today.escaped) yield* removeFromParty(ctx, v.id, 'lost', 'e076');
  return o;
}
/** A beast that goes for one of you at a time. */
function* beast(ctx: Ctx, section: string, foe: Character, start: 'theySurprise' | 'theyFirst', extra: Encounter['fightOptions'] = {}, onKilled?: Encounter['onKilled']): Flow<Outcome> {
  const { s } = ctx, prey = { id: (yield* victim(ctx, section)).id };
  return yield* battle(ctx, { section, foes: [foe], onKilled }, start, { ...extra, prey, *afterRound(ctx, alive) {
    const c = s.party.find(c => c.id === prey.id);
    if (alive.length && (!c || (!isUp(c) && s.party.some(isUp)))) prey.id = (yield* victim(ctx, section, s.party.some(isUp) ? s.party.filter(isUp) : s.party)).id;
  } });
}
export function* e083(ctx: Ctx): Flow<Outcome> {
  return yield* beast(ctx, 'e083', make(ctx, 'Wild boar', 'boar', 5, 4, 0), 'theySurprise', { surpriseMod: mod('charge', 3) }, function* (ctx) {
    const { total } = yield* roll(ctx, 2, 'How much meat is on the boar?', { section: 'e083' });
    ctx.s.food += total;
    say(ctx, 'e083', `The boar gives ${total} food.`);
  });
}
export function* e084(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, t = s.today;
  if (!t.supper) { if (!t.beforeMeal.includes('e084')) t.beforeMeal.push('e084'); return 'done'; }
  if (settled(s) || t.asTown || t.guest || t.fed || hexInfo(s.hex).terrain === 'desert') return 'done';
  say(ctx, 'e084', 'As you sit down to eat, a large black bear wanders in.');
  return yield* beast(ctx, 'e084', make(ctx, 'Black bear', 'bear', 5, 5, 0), 'theyFirst');
}
export function* e077(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, n = s.party.filter(isUp).length;
  if (settled(s, eventHex(s)) || hexInfo(eventHex(s)).terrain === 'swamp') return 'done';
  const herd = Array.from({ length: n }, () => newHorse(s));
  s.spareMounts.push(...herd);
  const tamer = anyOf(s, MAGIC);
  if (tamer) say(ctx, 'e077', `You catch ${n} wild horse${n === 1 ? '' : 's'}, and ${tamer.name} trains them with a spell.`);
  else {
    s.effects.push({ type: 'e077', untilDay: s.day + 1, data: herd.map(m => m.id) });
    say(ctx, 'e077', `You catch ${n} wild horse${n === 1 ? '' : 's'}. Rest tomorrow to train them, or lose them.`);
  }
  return 'dayOver';
}
export function* e080(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!followers(s).some(c => isA(c, [...MAGIC, 'elf', 'halfling']))) { say(ctx, 'e080', 'The pixies dance around you, and away.'); return 'done'; }
  const id = yield* oneOf(ctx, 'e080', 'What boon do the pixies grant?', ['', 'e025', 'e038', 'e195', 'e195', 'e188']);
  if (!id) { say(ctx, 'e080', 'Nothing of use.'); return 'done'; }
  if (id === 'e195') { yield* anyItem(ctx); return 'done'; }
  if (id === 'e188') { s.spareMounts.push(newHorse(s, 'pegasus')); say(ctx, 'e188', 'The pixies give you a pegasus.'); return 'done'; }
  return yield* runSection(ctx, id);
}
export function* e081(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many soldiers?', { section: 'e081' });
  return yield* encounter(ctx, { section: 'e081', foes: makeMany(n, i => make(ctx, i === 1 ? 'Patrol leader' : `Soldier ${i - 1}`, 'human', 6, 5, i === 1 ? 10 : 4, true)) }, { shortcuts: fly(ctx.s) });
}
export function* e082(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, first = followers(s).filter(c => isA(c, LEARNED));
  const v = yield* victim(ctx, 'e082', first.length ? first : s.party);
  if (yield* resist(ctx, 'e082', `The spectre reaches for ${v.name}.`)) return 'done';
  if (v.id === 'prince' && s.possessions.includes('e191')) {
    const rolls = [(yield* roll(ctx, 2, 'Does the ring ward you?', { section: 'e191', reads: FIRST })).total, (yield* roll(ctx, 2, 'And again? The worse result counts', { section: 'e191' })).total];
    if (Math.max(...rolls) <= 8) { say(ctx, 'e191', 'The ring wards off the spectre.'); return 'done'; }
    loseItem(s, 'e191');
  }
  if (v.id === 'prince') { strip(s); princeDies(ctx, 'The spectre turns you to smoke and takes you to the astral plane.'); }
  yield* removeFromParty(ctx, v.id, 'lost', 'e082');
  return 'done';
}
export function* e094(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many crocodiles?', { section: 'e094' }), swamp = hexInfo(eventHex(ctx.s)).terrain === 'swamp';
  return yield* battle(ctx, { section: 'e094', foes: makeMany(n, i => make(ctx, `Crocodile ${i}`, 'crocodile', 4, 6, 0)) }, swamp ? 'theySurprise' : 'theyFirst', { noEscape: swamp });
}
export function* e098(ctx: Ctx): Flow<Outcome> {
  const lair = (yield* roll(ctx, 1, 'Is the dragon at its lair? 1 or 2: yes', { section: 'e098' })).total <= 2;
  return yield* encounter(ctx, { section: 'e098', foes: [make(ctx, 'Dragon', 'dragon', 10, 11, lair ? 110 : 30)], fightOptions: { noEscape: true }, *onKilled(ctx) {
    if (lair && !ctx.s.today.escaped) yield* gainGold(ctx, yield* rollWealth(ctx, 60, 'e098', 'The rest of the hoard'), 'e098');
    gainItem(ctx, 'dragonsEye', 'e098');
  } });
}
export function* e099(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e099', foes: [make(ctx, 'Roc', 'roc', 9, 8, 10)], *onKilled(ctx) { gainItem(ctx, 'rocsBeak', 'e099'); } });
}
export function* e100(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e100', foes: [{ ...make(ctx, 'Griffon', 'griffon', 7, 6, 12), flies: true, steed: true }], *onKilled(ctx) { gainItem(ctx, 'griffonsClaw', 'e100'); } });
}
export function* e101(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e101', foes: [{ ...make(ctx, 'Harpy', 'harpy', 5, 4, 4), flies: true }] });
}
export function* e118(ctx: Ctx): Flow<Outcome> {
  return yield* encounter(ctx, { section: 'e118', foes: [{ ...make(ctx, 'Giant', 'giant', 9, 8, 10), noMount: true, eats: 2 }] });
}
export function* e164(ctx: Ctx): Flow<Outcome> {
  // Those on foot cannot get away.
  return yield* battle(ctx, { section: 'e164', foes: [make(ctx, 'Giant lizard', 'lizard', 10, 12, 0)] }, 'weFirst', { noEscape: !allMounted(ctx.s) });
}

// ---- e129

export function* e129(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!(yield* confirm(ctx, 'e129', 'A merchant caravan is camped for the night.', 'Halt for the day to talk and trade', 'Pass by'))) return 'done';
  const look = function* (text: string, id: string): Flow { if (yield* confirm(ctx, 'e129', text, 'Go and look', 'Stay here')) yield* runSection(ctx, id); };
  const sell = function* (what: string, item: string, full: number): Flow {
    const n = yield* buySome(ctx, 'e129', what, full);
    for (let i = 0; i < n; i++) gainItem(ctx, item, 'e129');
  };
  const { total } = yield* roll(ctx, 2, 'What comes of your visit to the caravan?', { section: 'e129', reads: FIRST });
  switch (total) {
    case 2: yield* runSection(ctx, 'e162'); break;
    case 3: yield* look('They tell you of a monastery in this hex.', 'e022'); break;
    case 4: {
      const n = cost(s, 25);
      if (prince(s).gold < n) say(ctx, 'e129', `They have an anti-poison amulet for ${n} gold, which you cannot afford.`);
      else if (yield* confirm(ctx, 'e129', 'They have an anti-poison amulet for sale.', `Buy it (${n} gold)`, 'Decline')) { pay(ctx, n, 'e129', 'for the amulet'); gainItem(ctx, 'e187', 'e129'); }
      break;
    }
    case 5: yield* look('They noticed farms in this hex.', 'e009'); break;
    case 6: yield* runSection(ctx, 'e128'); break;
    case 7: say(ctx, 'e129', 'The caravan guards turn on you.'); yield* escape(ctx); break;
    case 8: yield* sell('healing potion', 'e180', 6); break;
    case 9: yield* buyMounts(ctx, 'e129', 7, 6); break;
    case 10: yield* runSection(ctx, 'e163'); break;
    case 11: yield* runSection(ctx, 'e147'); break;
    default: {
      let h: HexId | null = null;
      while (!h) h = neighbor(s.hex, DIRS[(yield* roll(ctx, 1, 'In which direction are the ruins?', { section: 'e129' })).total - 1]);
      found(ctx, 'e129', { site: 'ruins', id: 'e064', open: true }, h);
    }
  }
  return 'dayOver';
}

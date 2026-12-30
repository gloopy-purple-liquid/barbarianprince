// Lords, audiences and secrets (r211, e130, e143 to e163).
import { allHexes, distance, hexInfo } from '../board.ts';
import { amount, choose, confirm, finish, oneOf, passDays, roll, say, type Ctx } from '../flow.ts';
import { loseItem } from '../items.ts';
import { allMounts, cost, followers, gainGold, isA, join, newHorse, pay, prince, removeFromParty, trueLove } from '../party.ts';
import { memory, siteOf, transport } from '../places.ts';
import { anyOf, CLERGY, MAGIC } from '../possessions.ts';
import { battle, encounter, type Encounter } from '../refs.ts';
import { escape } from '../travel.ts';
import { rollWealth } from '../treasure.ts';
import type { Flow, GameState, HexId, Mod, Outcome } from '../types.ts';
import { tomorrow } from './aftermath.ts';
import { make, makeMany, mod } from './build.ts';
import { arrest } from './captivity.ts';
import { runSection } from './index.ts';
import { byTheElves } from './meetings.ts';

const HULDRA = '1212', DROGAT = '0323', AERAVIR = '1923';
/** Whose court this is: here, unless magic or a meeting on the road put you before them. */
const court = (ctx: Ctx): HexId => ctx.place ?? ctx.s.hex;
const elsewhere = (ctx: Ctx) => court(ctx) !== ctx.s.hex;
const treasure = function* (ctx: Ctx, code: number, section: string, times = 1): Flow {
  let n = 0;
  for (let i = 0; i < times; i++) n += yield* rollWealth(ctx, code, section);
  yield* gainGold(ctx, n, section);
};

// ---- Seeking an audience (r211)

const REFUSED = 'refused';
const TABLES: Record<string, string[]> = {
  town: ['e062', 'e060', 'e158', 'e153', REFUSED, REFUSED, REFUSED, 'e156', 'e156', 'e154', 'e156'],
  temple: ['e063', 'e060', 'e158', REFUSED, 'e159', REFUSED, 'dragonsEye:e155:e153', 'e150', 'e159', 'e155'],
  [HULDRA]: ['never', 'e154', 'e149', 'e158', REFUSED, REFUSED, 'e153', 'e148', 'e150', 'e150', 'e151', 'e152'],
  [DROGAT]: ['e061', 'e062', 'e154', 'e153', 'e158', 'rocsBeak:e161:e060', 'e148', 'e149', 'e151', 'e161'],
  [AERAVIR]: ['e060', 'e159', 'e158', 'e149', 'e153', `griffonsClaw:e160:${REFUSED}`, REFUSED, 'e148', 'e160', 'e154', 'e160'],
};
/** Which table to use. A wizard's tower is judged like a temple (e068); hidden castles like Huldra (e059). */
export function tableHere(s: GameState): string {
  const site = siteOf(s) ?? 'town';
  return site !== 'castle' ? site : hexInfo(s.hex).site ? s.hex : memory(s).hidden?.id === 'e068' ? 'temple' : HULDRA;
}

/** Why no audience can be sought here today, or null. */
export function barrier(s: GameState): string | null {
  const m = s.hexMemory[s.hex], b = m?.audience;
  if (!b) return null;
  if (b.until !== undefined) return s.day < b.until ? `Not before day ${b.until}.` : null;
  switch (b.needs) {
    case 'clothes': return 'You need better clothes first (10 gold, in the evening in any town, castle or temple).';
    case 'offering': return 'You must make an offering at a temple first.';
    case 'offeringHere': return 'You must make an offering here first.';
    case 'letter': return m.letter ? null : 'You need a letter of recommendation.';
    case 'kills': return s.kills >= 5 ? null : `You must have killed five foes yourself. So far: ${s.kills}.`;
    case 'clergy': return anyOf(s, CLERGY) ? null : 'You need a priest or monk in your party.';
    case 'used': return s.hexMemory[b.at!]?.letter ? 'You must use your letter first.' : null;
    case 'assistant': return s.hexMemory[b.at!]?.letter && s.party.some(c => c.assistantOf === s.hex) ? 'You must use your letter first.' : null;
    default: return null;
  }
}

export function* audienceAction(ctx: Ctx): Flow {
  const { s } = ctx, m = memory(s), key = tableHere(s), temple = key === 'temple', mods: Mod[] = [];
  delete m.audience;
  const magic = followers(s).filter(c => isA(c, MAGIC));
  if (temple) mods.push(mod('clergy in your party', followers(s).some(c => isA(c, CLERGY)) ? 1 : 0));
  if (magic.length && (temple || key === HULDRA)) {
    const names = magic.map(c => c.name).join(', ');
    const go = (yield* choose(ctx, 'r211', temple ? `The temple dislikes ${names}: -2 on the roll unless you send them away.` : `The Baron would take ${names} into his service: +1 on the roll if you let them go.`, [
      { id: 'keep', label: 'Keep them with you' }, { id: 'dismiss', label: 'Let them go' }])) === 'dismiss';
    if (go) for (const c of magic) yield* removeFromParty(ctx, c.id, 'dismissed', 'r211');
    if (temple && !go) mods.push(mod('magic users in your party', -2));
    if (key === HULDRA && go) mods.push(mod('a gift to the Baron', 1));
  }
  if (m.shunned) mods.push(mod('they dislike you', -1));
  if (m.letter) { mods.push(mod('letter of recommendation', 2)); m.letter = false; }
  if (m.purified) { mods.push(mod('your devotion', 2)); m.purified = false; }
  if (temple && s.possessions.includes('chaga') && (yield* confirm(ctx, 'e143', 'Offer the Chaga drug, for +1 on the roll?', 'Offer it', 'Keep it'))) { loseItem(s, 'chaga'); mods.push(mod('Chaga drug', 1)); }
  if (key === DROGAT) {
    if (s.ghoulish) mods.push(mod('your ghoulish looks', 1));
    if (s.possessions.includes('foulbane')) mods.push(mod('foulbane', 1));
  }
  if (key === AERAVIR && s.secrets.includes('e145')) mods.push(mod('what you know about her', 1));
  yield* seek(ctx, mods);
}

/** The roll itself. Some results let you roll again, with something added. */
function* seek(ctx: Ctx, mods: Mod[]): Flow<Outcome> {
  const { s } = ctx, key = tableHere(s), results = TABLES[key];
  s.trail = ['r211'];
  const { total } = yield* roll(ctx, 2, 'Are you received?', { section: 'r211', mods });
  if (s.hex === HULDRA && total >= 10 && followers(s).some(c => c.heir)
    && (yield* confirm(ctx, 'e144', 'You stand before the Baron, with the true heir beside you.', 'Reveal the heir', 'Say nothing'))) finish(ctx, true, 'You reveal the true heir of Huldra and depose the Baron. The new Baron marches north with you, and the throne is yours.');
  let result = results[Math.min(results.length - 1, Math.max(0, total - 2))];
  if (result.includes(':')) {
    const [item, yes, no] = result.split(':');
    const give = s.possessions.includes(item) && (yield* confirm(ctx, 'r211', 'You may give up your treasure for an audience.', 'Give it', 'Keep it'));
    if (give) loseItem(s, item);
    result = give ? yes : no;
  }
  if (result === 'never') { memory(s).noAudience = true; say(ctx, 'r211', 'You are refused, and will never be received here.'); return 'dayOver'; }
  if (result === REFUSED) { say(ctx, 'r211', 'You are refused today. You may try again.'); return 'dayOver'; }
  return yield* runSection(ctx, result);
}

// ---- What happens on the way in (e148 to e154, e158, e159)

const refuse = (ctx: Ctx, section: string, h = court(ctx)) => { memory(ctx.s, h).noAudience = true; say(ctx, section, 'You will never be received here again.'); };

export function* e148(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, each = siteOf(s) === 'castle' ? 10 : 5, { total } = yield* roll(ctx, 1, `How big a bribe? (${each} times the die)`, { section: 'e148' }), n = cost(s, total * each);
  const a = yield* choose(ctx, 'e148', `The seneschal wants ${n} gold.`, [{ id: 'pay', label: `Pay ${n} gold`, ...(prince(s).gold < n ? { disabled: 'You do not have enough gold.' } : {}) }, { id: 'no', label: 'Refuse' }]);
  if (a === 'no') { refuse(ctx, 'e148'); return 'dayOver'; }
  pay(ctx, n, 'e148', 'to the seneschal');
  return yield* seek(ctx, [mod('the seneschal’s help', 10)]);
}
export function* e149(ctx: Ctx): Flow<Outcome> {
  memory(ctx.s).audience = { needs: 'clothes' };
  say(ctx, 'e149', 'You are turned away as unpresentable. Better clothes cost 10 gold in any town, castle or temple, in the evening.');
  return 'dayOver';
}
export function* e150(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  memory(s, court(ctx)).audience = { until: s.day + 2 };
  yield* treasure(ctx, 50, 'e150');
  return 'dayOver';
}
export function* e151(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!elsewhere(ctx)) s.today.guest = true;
  say(ctx, 'e151', 'You find favour. Food and lodging are free tonight, and there will be a gift in the morning.');
  tomorrow(s, { id: 'e151', hex: s.hex });
  return 'dayOver';
}
export function* e152(ctx: Ctx): Flow<Outcome> {
  return finish(ctx, true, 'The lord marches north with you, and you regain your throne.');
}
export function* e153(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, n = cost(s, 10);
  if (prince(s).gold >= n && (yield* confirm(ctx, 'e153', 'The Master of the Household stands in your way.', `Bribe him (${n} gold)`, 'Refuse'))) {
    pay(ctx, n, 'e153', 'to the Master of the Household');
    memory(s).audience = { until: s.day + 1 };
    say(ctx, 'e153', 'You may try again on another day.');
  } else refuse(ctx, 'e153');
  return 'dayOver';
}
export function* e154(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total } = yield* roll(ctx, 1, 'What does the daughter think of you?', { section: 'e154' });
  if (total <= 2) { refuse(ctx, 'e154'); return yield* arrest(ctx); }
  if (total === 3) { say(ctx, 'e154', 'You dally with her, and get nowhere today.'); return 'dayOver'; }
  if (total === 4) return yield* seek(ctx, []);
  if (total === 5) return yield* seek(ctx, [mod('the daughter’s help', 1)]);
  const home = s.hex, o = yield* seek(ctx, [mod('the daughter’s love', 4)]);
  if (s.hex !== home) return o;
  join(ctx, [{ ...make(ctx, 'Lord’s daughter', 'human', 2, 4, 0), love: true }], { type: 'free' }, 'e154');
  s.effects.push({ type: 'elope', untilDay: Infinity, data: home });
  return o;
}
/** The lord's daughter leaves home with you (e154). */
export function* elope(ctx: Ctx): Flow {
  const { s } = ctx;
  s.wanted = true;
  const short = s.party.filter(c => !c.flies && !c.noMount).length - allMounts(s).length;
  for (let i = 0; i < short; i++) s.spareMounts.push(newHorse(s));
  say(ctx, 'e154', 'Your new love brings horses for everyone, and her jewellery. You are accused of kidnapping, and wanted throughout the land.');
  yield* treasure(ctx, 100, 'e154', 2);
}
export function* e158(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, n = cost(s, 20);
  if (prince(s).gold >= n && (yield* confirm(ctx, 'e158', 'Two hostile guards bar your way, while your party waits outside.', `Bribe them (${n} gold)`, 'Refuse'))) {
    pay(ctx, n, 'e158', 'to the guards');
    return yield* seek(ctx, []);
  }
  const from = s.hex;
  yield* battle(ctx, { section: 'e158', foes: makeMany(2, i => make(ctx, `Hostile guard ${i}`, 'human', 5, 6, 7)) }, 'theyFirst', { ours: c => c.id === 'prince' });
  return s.hex === from ? yield* escape(ctx) : 'dayOver';
}
export function* e159(ctx: Ctx): Flow<Outcome> {
  memory(ctx.s).audience = { needs: 'offering' };
  say(ctx, 'e159', 'Make an offering at any temple before you try here again. Your devotion will count for +2.');
  return 'dayOver';
}
/** An offering at a temple settles what stood in the way of an audience (e155, e159). */
export function offered(s: GameState) {
  for (const m of Object.values(s.hexMemory)) if (m.audience?.needs === 'offering') { delete m.audience; m.purified = true; }
  if (memory(s).audience?.needs === 'offeringHere') delete memory(s).audience;
  s.effects = s.effects.filter(e => e.type !== 'offered');
  s.effects.push({ type: 'offered', untilDay: s.day + 3 });
}

// ---- Audiences (e155, e156, e160, e161)

export function* e155(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, h = court(ctx), m = memory(s, h);
  for (;;) {
    const { total } = yield* roll(ctx, 1, 'What does the High Priest say?', { section: 'e155' });
    if (total === 1) return yield* arrest(ctx);
    if (total === 2) { m.audience = { until: s.day + 7 }; say(ctx, 'e155', 'He is unmoved. Do not come back for a week.'); return 'dayOver'; }
    if (total === 3) {
      if (s.effects.some(e => e.type === 'offered')) { say(ctx, 'e155', 'You have made offerings in the last three days. Roll again.'); continue; }
      m.audience = { needs: 'offeringHere' };
      say(ctx, 'e155', 'He suggests that you make an offering here.');
      return 'dayOver';
    }
    if (total === 4) {
      m.audience = { needs: 'offeringHere' };
      s.effects.push({ type: 'offering', untilDay: s.day + 1, data: { hex: h, bonus: 2 } });
      say(ctx, 'e155', 'He will help you with your offerings tomorrow: +2 on the roll.');
      return 'dayOver';
    }
    if (total === 6) yield* gainGold(ctx, 200, 'e155');
    yield* treasure(ctx, 110, 'e155');
    refuse(ctx, 'e155', h);
    return 'dayOver';
  }
}

const castles = allHexes.filter(h => hexInfo(h).site === 'castle'), temples = allHexes.filter(h => hexInfo(h).site === 'temple');
const near = (from: HexId, hs: HexId[]) => hs.reduce((a, b) => (distance(from, b) < distance(from, a) ? b : a));
const called = (h: HexId) => `${hexInfo(h).name ?? hexInfo(h).site} (${h})`;
function letterTo(ctx: Ctx, h: HexId) {
  memory(ctx.s, h).letter = true;
  say(ctx, 'e157', `You have a letter of recommendation to the lord of ${called(h)}: +2 when you next seek an audience there.`);
}
export function* e156(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, h = court(ctx), m = memory(s, h), { total } = yield* roll(ctx, 1, 'What does the mayor say?', { section: 'e156' });
  switch (total) {
    case 1: return yield* arrest(ctx);
    case 2: say(ctx, 'e156', 'He will not or cannot help.'); return 'dayOver';
    case 3: if (elsewhere(ctx)) say(ctx, 'e156', 'He would put you up tonight, if you were there.'); else { s.today.guest = true; say(ctx, 'e156', 'Food and lodging are free tonight.'); } return 'dayOver';
    case 4: m.audience = { until: s.day + 7 }; letterTo(ctx, near(h, castles)); return 'dayOver';
    case 5: { const to = near(h, castles); letterTo(ctx, to); m.audience = { needs: 'used', at: to }; yield* gainGold(ctx, 50, 'e156'); return 'dayOver'; }
  }
  if (!anyOf(s, CLERGY)) { m.audience = { needs: 'clergy' }; say(ctx, 'e156', 'He dismisses you. Come back with a priest or monk.'); return 'dayOver'; }
  const to = yield* choose(ctx, 'e156', 'He will write a letter of recommendation to any castle or temple.', [...castles, ...temples].map(id => ({ id, label: called(id) })));
  letterTo(ctx, to);
  m.audience = { needs: 'assistant', at: to };
  yield* treasure(ctx, 100, 'e156');
  join(ctx, [{ ...make(ctx, 'Mayor’s assistant', 'human', 4, 4, 0), assistantOf: h }], { type: 'free' }, 'e156');
  return 'dayOver';
}

export function* e160(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, m = memory(s, AERAVIR), ask = () => roll(ctx, 1, 'What does Lady Aeravir say?', { section: 'e160' });
  let { total } = yield* ask();
  const blackmail = s.secrets.includes('e145') && (yield* confirm(ctx, 'e145', `She answers with a ${total}. You could use what you know about her, and roll once more for a better answer. You would have to flee, and could never return.`, 'Use her secret', 'Say nothing'));
  if (blackmail) {
    const { total: b } = yield* ask();
    if (b !== total) total = +(yield* choose(ctx, 'e160', 'Which answer do you want?', [total, b].map(n => ({ id: String(n), label: `Result ${n}` }))));
  }
  for (; total === 5; total = (yield* ask()).total) {
    const { total: days } = yield* roll(ctx, 1, 'How many days pass before you come to your senses?', { section: 'e160' });
    const love = trueLove(s);
    if (love) { s.lostLove = { ...love, mount: null, gold: 0 }; s.party = s.party.filter(c => c !== love); s.effects.push({ type: 'spurned', untilDay: Infinity, data: s.hex }); say(ctx, 'e160', `${love.name} leaves you in despair.`); }
    say(ctx, 'e160', days === 1 ? 'A day passes at the castle.' : `${days} days pass at the castle.`);
    passDays(ctx, days);
  }
  switch (total) {
    case 1: refuse(ctx, 'e160', AERAVIR); break;
    case 2: say(ctx, 'e160', 'She seems distracted. You may try again another day.'); break;
    case 3: yield* treasure(ctx, 60, 'e160'); refuse(ctx, 'e160', AERAVIR); break;
    case 4: m.welcome = true; say(ctx, 'e160', 'You and your party may eat and sleep at her castle whenever you wish.'); yield* treasure(ctx, 110, 'e160'); refuse(ctx, 'e160', AERAVIR); break;
    default: {
      const { total: n } = yield* roll(ctx, 1, 'How much gold does she give? (150 times the die)', { section: 'e160' });
      yield* gainGold(ctx, n * 150, 'e160');
      join(ctx, makeMany(3, i => make(ctx, `Knight of Aeravir ${i}`, 'human', 7, 6, 0, true)), { type: 'free' }, 'e160');
      const walking = s.party.filter(c => !c.flies && !c.noMount).length - allMounts(s).length;
      for (let i = 0; i < Math.max(0, walking) + 1; i++) s.spareMounts.push(newHorse(s));
      say(ctx, 'e160', 'She gives you mounts for everyone, and a pack-horse.');
      if (!elsewhere(ctx)) {
        s.today.guest = true;
        for (const c of s.party) c.wounds = c.poison = 0;
        say(ctx, 'e160', 'There is a grand feast tonight, and her healers cure every wound.');
      }
    }
  }
  if (!blackmail) return 'dayOver';
  memory(s, AERAVIR).barred = true;
  return elsewhere(ctx) ? 'dayOver' : yield* escape(ctx);
}

export function* e161(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, m = memory(s, DROGAT);
  const gift = s.possessions.includes('trollskin') && (yield* confirm(ctx, 'e161', 'Give the Count your Trollskin, for +1 on the roll?', 'Give it', 'Keep it'));
  if (gift) loseItem(s, 'trollskin');
  const ask = () => roll(ctx, 1, 'What does the Count say?', { section: 'e161', mods: [mod('Trollskin', gift ? 1 : 0)] });
  let { total } = yield* ask();
  if (s.possessions.includes('foulbane')) {
    loseItem(s, 'foulbane');
    if (yield* confirm(ctx, 'e146', `The Count’s answer is a ${total}. The foulbane lets you ignore it and try once more.`, 'Try again', 'Accept it')) total = (yield* ask()).total;
  }
  switch (Math.min(6, total)) {
    case 1: say(ctx, 'e161', 'His eyes glow like red coals.'); return yield* runSection(ctx, 'e061');
    case 2: say(ctx, 'e161', 'He listens with half an ear. You may try again another day.'); return 'dayOver';
    case 3: m.audience = { needs: 'letter' };
      if (s.hex === DROGAT) s.effects.push({ type: 'sentAway', untilDay: s.day + 1, data: DROGAT });
      say(ctx, 'e161', 'He sends you off with flippant advice. Leave the castle tomorrow, and do not ask again without a letter.'); return 'dayOver';
    case 4: yield* gainGold(ctx, 100, 'e161'); yield* treasure(ctx, 110, 'e161'); return 'dayOver';
    case 5:
      if (s.kills < 5) { m.audience = { needs: 'kills' }; say(ctx, 'e161', `He dismisses you. You have killed ${s.kills} yourself, and he asks for five.`); return 'dayOver'; }
      yield* gainGold(ctx, 500, 'e161');
      yield* treasure(ctx, 110, 'e161');
      s.spareMounts.push(newHorse(s, 'pegasus'), newHorse(s, 'pegasus'));
      say(ctx, 'e161', 'He gives you two pegasus mounts.');
      refuse(ctx, 'e161', DROGAT);
      return 'dayOver';
    default: return finish(ctx, true, 'The Count’s magic carries you, your party and his army to the Northland capital, and you retake your throne.');
  }
}

/** Be received by a lord who is somewhere else (e042, e130). */
export function* before(ctx: Ctx, place: HexId, id: string): Flow<Outcome> {
  ctx.place = place;
  ctx.s.today.elsewhere = place !== ctx.s.hex;
  try { return yield* runSection(ctx, id); } finally { ctx.place = undefined; ctx.s.today.elsewhere = false; }
}

// ---- e130

export function* e130(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, mayor = { name: 'a town mayor', hex: near(s.hex, allHexes.filter(h => hexInfo(h).site === 'town')) };
  const who: { name: string; hex: HexId } = yield* oneOf<{ name: string; hex: HexId }>(ctx, 'e130', 'Who is it?', [
    { name: 'the Baron of Huldra', hex: HULDRA }, { name: 'Count Drogat', hex: DROGAT }, { name: 'Lady Aeravir', hex: AERAVIR }, { name: 'a High Priest', hex: near(s.hex, temples) },
    mayor, mayor]);
  const { total: n } = yield* roll(ctx, 2, 'How many guards?', { section: 'e130', mods: [mod('booklet', 1)] });
  say(ctx, 'e130', `You meet ${who.name}, with ${n} guards.`);
  const castle = hexInfo(who.hex).site === 'castle';
  const audience = function* (): Flow<Outcome> {
    const id = who.hex === DROGAT ? 'e161' : who.hex === AERAVIR ? 'e160' : who.hex === HULDRA ? yield* oneOf(ctx, 'e130', 'What does the Baron say?', ['', '', 'e150', 'e150', 'e151', 'e152']) : hexInfo(who.hex).site === 'temple' ? 'e155' : 'e156';
    if (!id) { say(ctx, 'e130', 'Nothing comes of it.'); return 'done'; }
    ctx.place = who.hex;
    try { return yield* runSection(ctx, id); } finally { ctx.place = undefined; }
  };
  const enc: Encounter = {
    section: 'e130', foes: makeMany(n, i => make(ctx, `Bodyguard ${i}`, 'human', 6, 6, 0)),
    *instead() {
      const bribe = cost(s, 10);
      if (prince(s).gold < bribe || !(yield* confirm(ctx, 'e130', `The guards could be bribed to let you speak with ${who.name}.`, `Pay ${bribe} gold`, 'Go on your way'))) return 'done';
      pay(ctx, bribe, 'e130', 'to the bodyguards');
      return yield* audience();
    },
    *onKilled() {
      const a = yield* choose(ctx, 'e130', `The guards are dead, and ${who.name} is in your hands.`, [{ id: 'talk', label: 'Demand an audience' }, { id: 'rob', label: 'Rob the lord (wealth 100)' }]);
      if (a === 'talk') { yield* audience(); return; }
      if (castle) { memory(s, who.hex).barred = true; say(ctx, 'e130', `You can never go to ${called(who.hex)}.`); }
      yield* treasure(ctx, 100, 'e130');
    },
  };
  return yield* encounter(ctx, enc, { special: audience, *jailed() {
    say(ctx, 'e130', `You are taken to ${called(who.hex)}.`);
    transport(s, who.hex);
    passDays(ctx, 1);
    return yield* arrest(ctx);
  } });
}

// ---- Secrets (e143 to e147, e162)

function* learn(ctx: Ctx, id: string, text: string): Flow<Outcome> {
  const { s } = ctx;
  if (s.secrets.includes(id)) say(ctx, id, 'You knew this secret already.');
  else { s.secrets.push(id); say(ctx, id, text); }
  return 'done';
}
export function* e143(ctx: Ctx): Flow<Outcome> { return yield* learn(ctx, 'e143', 'You learn about the Chaga drug: from now on you can buy it in towns in the evening, for 2 gold.'); }
export function* e144(ctx: Ctx): Flow<Outcome> { return yield* learn(ctx, 'e144', 'You learn that the true heir of Huldra is held in hex 1611.'); }
export function* e145(ctx: Ctx): Flow<Outcome> { return yield* learn(ctx, 'e145', 'You learn a secret about Lady Aeravir, for use when you seek an audience with her.'); }
export function* e146(ctx: Ctx): Flow<Outcome> { return yield* learn(ctx, 'e146', 'You learn that Count Drogat is undead, and fears foulbane, sold at Duffyd Temple (2018) for 1 gold.'); }
export function* e162(ctx: Ctx): Flow<Outcome> {
  return yield* runSection(ctx, yield* oneOf(ctx, 'e162', 'Which secret do you learn?', ['e143', 'e143', 'e144', 'e144', 'e145', 'e146']));
}

export function* heirAction(ctx: Ctx): Flow {
  const { s } = ctx, caster = followers(s).find(c => isA(c, ['magician', 'wizard', 'priest'])), way = (i: string, label: string) => (caster && s.possessions.includes(i) ? [{ id: i, label }] : []);
  const a = yield* choose(ctx, 'e144', `The hill tribe holds the heir. ${caster ? '' : 'With a magician, wizard or priest and the right treasure there would be other ways.'}`, [
    ...way('e186', 'Impress them with the Magic Sword'), ...way('e193', 'Impress them with the Shield of Light'), ...way('e189', 'Walk among them with the Charisma Talisman'), ...way('e190', 'Kill them with the nerve gas bomb'),
    { id: 'fight', label: 'Surprise the guards and fight' }]);
  if (a === 'e190') loseItem(s, a);
  if (a === 'fight') {
    const { total: n } = yield* roll(ctx, 3, 'How many guards?', { section: 'e144', mods: [mod('booklet', 1)] });
    let free = false;
    yield* battle(ctx, { section: 'e144', foes: makeMany(n, i => make(ctx, `Tribesman ${i}`, 'human', 4, 5, 0)), *onKilled() { free = true; } }, 'weSurprise');
    if (!free) return;
  }
  say(ctx, 'e144', 'The true heir of Huldra is free. Take him to Huldra Castle (1212).');
  join(ctx, [{ ...make(ctx, 'Heir of Huldra', 'human', 5, 7, 0), heir: true }], { type: 'free' }, 'e144');
  yield* escape(ctx);
}
export function* coup(ctx: Ctx): Flow {
  let dead = false;
  yield* battle(ctx, { section: 'e144', foes: makeMany(6, i => make(ctx, `Baron’s bodyguard ${i}`, 'human', 6, 6, 0)), *onKilled(ctx) {
    yield* battle(ctx, { section: 'e144', foes: [make(ctx, 'Baron of Huldra', 'human', 6, 8, 0)], *onKilled() { dead = true; } }, 'theyFirst');
  } }, 'weSurprise');
  if (dead && ctx.s.party.some(c => c.heir)) finish(ctx, true, 'The false Baron is dead. The new Baron of Huldra marches north with you, and the throne is yours.');
}
export function* jewels(ctx: Ctx): Flow {
  loseItem(ctx.s, 'foulbane');
  say(ctx, 'e146', 'Protected by the foulbane, you steal the Count’s jewels.');
  yield* treasure(ctx, 110, 'e146');
  memory(ctx.s).barred = true;
  yield* escape(ctx);
}
/** The morning after a night with the elves (e072). */
export function* elvesAction(ctx: Ctx): Flow {
  const e = ctx.s.effects.find(e => e.type === 'elves')!;
  ctx.s.effects = ctx.s.effects.filter(x => x !== e);
  ctx.s.trail = ['e072'];
  yield* byTheElves(ctx, { section: 'e071', foes: makeMany(e.data as number, i => make(ctx, `Elf ${i}`, 'elf', 5, 4, 7)) });
}

// ---- e163

export function* e163(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, p = prince(s), afford = (each: number) => Math.floor(p.gold / cost(s, each));
  let bought = 0;
  const { total: porter } = yield* roll(ctx, 1, 'What does a porter cost?', { section: 'e163' });
  const n = yield* amount(ctx, 'e163', `Buy how many porter slaves, at ${cost(s, porter)} gold each? You have ${p.gold} gold.`, 0, Math.min(50, afford(porter)));
  pay(ctx, n * cost(s, porter), 'e163', `for ${n} porter${n === 1 ? '' : 's'}`);
  join(ctx, makeMany(n, i => make(ctx, `Porter slave ${i}`, 'porter', 1, 2, 0)), { type: 'slave' }, 'e163');
  bought += n;
  const { total: girl } = yield* roll(ctx, 2, 'What does a slave girl cost?', { section: 'e163', mods: [mod('booklet', 2)] });
  const g = yield* amount(ctx, 'e163', `Buy how many slave girls, at ${cost(s, girl)} gold each? Each can later be given away like a Gift of Charm. You have ${p.gold} gold.`, 0, Math.min(10, afford(girl)));
  pay(ctx, g * cost(s, girl), 'e163', `for ${g} slave girl${g === 1 ? '' : 's'}`);
  bought += g;
  for (let i = 1; i <= g; i++) {
    const [c] = join(ctx, [{ ...make(ctx, `Slave girl ${i}`, 'human', 1, 3, 0), charm: true }], { type: 'slave' }, 'e163');
    if (c && (yield* roll(ctx, 2, `Do you fall in love with ${c.name}? 12: yes`, { section: 'e163' })).total === 12) {
      Object.assign(c, { love: true, charm: false, terms: { type: 'free' } });
      say(ctx, 'r228', `You free ${c.name}, and she is your true love.`);
    }
  }
  const { total: price } = yield* roll(ctx, 1, 'What does the old warrior cost?', { section: 'e163', mods: [mod('you bought nobody else', bought ? 0 : 2)] }), w = cost(s, price);
  if (p.gold >= w && (yield* confirm(ctx, 'e163', 'Only you see the hidden worth of an old warrior.', `Buy and free him (${w} gold)`, 'Leave him'))) {
    pay(ctx, w, 'e163', 'for the old warrior');
    const skill = (yield* roll(ctx, 1, 'His combat skill?', { section: 'e163' })).total, endurance = (yield* roll(ctx, 1, 'His endurance?', { section: 'e163' })).total;
    join(ctx, [make(ctx, 'Old warrior', 'human', skill, endurance, 0)], { type: 'free' }, 'e163');
  }
  return 'dayOver';
}

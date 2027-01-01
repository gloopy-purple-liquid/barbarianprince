// Tombs, altars, ruins and treasure (e026 to e047, e131 to e142, e147, e188, e195, r227).
import { allHexes, allSites, nearest, neighbor } from '../board.ts';
import { FIRST, choose, confirm, DayEnds, oneOf, passDays, roll, say, type Ctx } from '../flow.ts';
import { gainItem, gainTeeth, resist } from '../items.ts';
import { find, followers, gainGold, isA, isDead, isUp, newHorse, prince, princeDies, removeFromParty, scatter, settleLoads, strip, wits, wound } from '../party.ts';
import { eventHex, memory, nearestTemple } from '../places.ts';
import { anyItem, anyOf, CLERGY, LEARNED, MAGIC } from '../possessions.ts';
import { battle, runRef } from '../refs.ts';
import { searchRuins } from '../town.ts';
import { escape, landing, moveTo } from '../travel.ts';
import { rollWealth, treasure, type Pegasus } from '../treasure.ts';
import { DIRS, type Flow, type Outcome } from '../types.ts';

import { make, makeMany, mod } from './build.ts';
import { runSection } from './index.ts';
import { before } from './lords.ts';
import { clue, outwits } from './meetings.ts';

/** Six outcomes, some of them nothing. */
function* turnOver(ctx: Ctx, section: string, question: string, six: string[]): Flow<Outcome> {
  const id = yield* oneOf(ctx, section, question, six);
  if (id) return yield* runSection(ctx, id);
  say(ctx, section, 'You find nothing.');
  return 'dayOver';
}
/** Who opens it? They take the risk, and what is inside is theirs (r227). */
function* opener(ctx: Ctx, section: string): Flow<string> {
  const able = ctx.s.party.filter(isUp);
  if (!able.some(c => c.id !== 'prince')) return 'prince';
  return yield* choose(ctx, section, 'Who opens it? Whoever does takes the risk, and keeps what is inside.', able.map(c => ({ id: c.id, label: c.id === 'prince' ? 'You do' : c.name })));
}
/** The contents, for whoever opened it. If the trap killed them, it falls to you (r225). */
function* contents(ctx: Ctx, by: string, section: string, code: number, pegasus?: Pegasus): Flow {
  const { s } = ctx, c = find(s, by);
  if (!c || c.id === 'prince') return yield* treasure(ctx, code, section, pegasus);
  const things = s.possessions.length, mounts = s.spareMounts.length, gold = yield* rollWealth(ctx, code, section, undefined, pegasus);
  (c.items ??= []).push(...s.possessions.splice(things));
  if (!c.mount && s.spareMounts.length > mounts) c.mount = s.spareMounts.pop()!;
  c.gold += gold;
  say(ctx, section, `${c.name} keeps what is inside, with ${gold} gold.`);
}
/** r227, for whoever opens it. */
export function* trap(ctx: Ctx, by = 'prince'): Flow {
  const { s } = ctx, sec = 'r227', { total } = yield* roll(ctx, 1, 'What does the trap do?', { section: sec, reads: FIRST });
  const n = function* (q: string): Flow<number> { return (yield* roll(ctx, 1, q, { section: sec })).total; };
  if (total === 1) yield* wound(ctx, by, 1, sec, true);
  else if (total === 2) yield* wound(ctx, by, yield* n('How many wounds from the acid?'), sec);
  else if (total === 3) yield* wound(ctx, by, yield* n('How many poison wounds from the gas?'), sec, true);
  else if (total === 4) {
    const k = Math.ceil((yield* n('How bad is the plague dust? (half the die, rounded up)')) / 2);
    s.effects.push({ type: 'r227', untilDay: Infinity, data: { by, k } });
    say(ctx, sec, `${by === 'prince' ? 'You' : find(s, by)!.name} will suffer ${k} wound${k === 1 ? '' : 's'} each evening until ${by === 'prince' ? 'you recover' : 'recovery'}.`);
  }
  else if (total === 5) yield* wound(ctx, by, (yield* n('How many wounds from the spikes? (the die plus 3)')) + 3, sec);
  else say(ctx, sec, 'The trap does nothing.');
}

// ---- Hidden treasure

export function* e026(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, m = memory(s), i = m.clues?.indexOf('e026') ?? -1;
  if (i >= 0) m.clues!.splice(i, 1);
  const { total } = yield* roll(ctx, 1, 'What comes of the search?', { section: 'e026', reads: FIRST });
  if (total <= 3) return yield* runSection(ctx, ['e027', 'e028', 'e029'][total - 1]);
  if (total <= 5) { say(ctx, 'e026', 'The information was bogus.'); return 'dayOver'; }
  const h = neighbor(s.hex, DIRS[(yield* roll(ctx, 1, 'The treasure is in a neighbouring hex. In which direction?', { section: 'e026' })).total - 1]) ?? s.hex;
  (memory(s, h).clues ??= []).push('e026');
  say(ctx, 'e026', `Clues point to hex ${h}.`);
  return 'dayOver';
}
export function* e147(ctx: Ctx): Flow<Outcome> { yield* clue(ctx, 'e147', 'e147'); return 'done'; }
export function* digUp(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, m = memory(s);
  m.clues!.splice(m.clues!.indexOf('e147'), 1);
  s.trail = ['r214', 'e147'];
  const { total } = yield* roll(ctx, 2, 'What do you find?', { section: 'e147', reads: FIRST });
  if (total === 8) { yield* treasure(ctx, 110, 'e147'); return 'dayOver'; }
  return yield* runSection(ctx, ['e066', 'e037', 'e038', 'e039', 'e040', 'e030', '', 'e139', 'e140', 'e136', 'e054'][total - 2]);
}
export function* e027(ctx: Ctx): Flow<Outcome> { yield* treasure(ctx, 110, 'e027'); return 'dayOver'; }

// ---- Tombs (e028 to e036)

export function* e028(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e028', 'In a craggy cliff you find the tombs of an ancient race.', 'Go in', 'Leave them alone'))) return 'done';
  yield* runSection(ctx, yield* oneOf(ctx, 'e028', 'What is in the tombs?', ['e030', 'e031', 'e032', 'e033', 'e034', 'e029']));
  return 'dayOver';
}
export function* e029(ctx: Ctx): Flow<Outcome> { return yield* runSection(ctx, yield* oneOf(ctx, 'e029', 'Danger or treasure?', ['e028', 'e032', 'e036', 'e037', 'e038', 'e044'])); }
export function* e030(ctx: Ctx): Flow<Outcome> { yield* gainGold(ctx, 1, 'e030'); return 'dayOver'; }
export function* e031(ctx: Ctx): Flow<Outcome> {
  const w = wits(ctx.s), by = yield* opener(ctx, 'e031');
  if ((yield* roll(ctx, 1, `Do you outwit the trap? Less than ${w}: yes`, { section: 'e031' })).total >= w) yield* trap(ctx, by);
  yield* contents(ctx, by, 'e031', 50);
  if ((yield* roll(ctx, 1, 'Does the Gift of Charm turn to dust? 5 or 6: yes', { section: 'e031' })).total >= 5) say(ctx, 'e031', 'The gift turns to dust.');
  else {
    const c = find(ctx.s, by);
    if (c && by !== 'prince') { (c.items ??= []).push('e182'); say(ctx, 'e031', `${c.name} has a Gift of Charm (e182).`); } else gainItem(ctx, 'e182', 'e031');
  }
  return 'dayOver';
}
export function* e032(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many ghosts?', { section: 'e032', mods: [mod('booklet', 1)] });
  return yield* battle(ctx, { section: 'e032', foes: makeMany(n, i => make(ctx, `Ghost ${i}`, 'ghost', 4, 2, 0)), *onCleared(ctx) {
    if (yield* confirm(ctx, 'e032', 'The ghosts guarded an ancient altar.', 'Investigate it', 'Leave it alone')) yield* turnOver(ctx, 'e032', 'What is at the altar?', ['e037', 'e039', 'e041', 'e042', 'e044', '']);
  } }, 'theySurprise');
}
export function* e033(ctx: Ctx): Flow<Outcome> {
  const n = Math.max(2, (yield* roll(ctx, 1, 'How many wraiths? (a 1 counts as 2)', { section: 'e033' })).total);
  return yield* battle(ctx, { section: 'e033', foes: makeMany(n, i => make(ctx, `Wraith ${i}`, 'wraith', 6, 9, 0)), *onKilled(ctx) {
    yield* treasure(ctx, yield* oneOf(ctx, 'e033', 'How rich is the plunder?', [25, 50, 60, 70, 100, 100]), 'e033');
  } }, 'theyFirst');
}
export function* e034(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e034', 'You sense a Spectre in the inner tomb. Only poison, a magic sword, or a priest, monk or magic user can hurt it. Going on takes the rest of the day.', 'Go on', 'Retreat'))) return 'done';
  yield* runRef(ctx, 'r330', { section: 'e034', foes: [make(ctx, 'Spectre', 'spectre', 7, 3, 0)], fightOptions: { ghostly: true }, *onKilled(ctx) {
    yield* treasure(ctx, yield* oneOf(ctx, 'e034', 'How rich is the treasure?', [5, 12, 25, 25, 60, 110]), 'e034');
  } });
  return 'dayOver';
}
export function* e036(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, party = s.party, spare = s.spareMounts, horse = prince(s).mount, portals = s.portals;
  say(ctx, 'e036', 'You are parted from the others. A golem of living stone stands before you.');
  prince(s).mount = null; s.spareMounts = []; s.party = [prince(s)];
  let killed = false, o: Outcome;
  try {
    o = yield* battle(ctx, { section: 'e036', foes: [make(ctx, 'Golem', 'golem', 6, 8, 0)], *onKilled() { killed = true; } }, 'theyFirst');
    if (killed) yield* runSection(ctx, yield* oneOf(ctx, 'e036', 'What lies beyond the gate?', ['e038', 'e040', 'e043', 'e044', 'e046', 'e027']));
  } catch (e) {
    // Dead, and brought back by the necklace (e192): the others are gone too, but your true love will look for you.
    if (e instanceof DayEnds) { s.party = party; scatter(ctx, 'e036', 'You have lost the rest of your party.'); }
    throw e;
  }
  // Those met on the way stay; the others rejoin you, unless you had to run, or left them in the future (e046).
  s.party = [...party, ...followers(s)];
  if (s.today.escaped || s.portals > portals) { const met = s.party.slice(party.length); s.party = party; scatter(ctx, 'e036', 'You have lost the rest of your party.'); s.party.push(...met); return s.today.escaped ? o : 'dayOver'; }
  prince(s).mount ??= horse;
  s.spareMounts.push(...spare);
  if (party.length > 1) say(ctx, 'e036', 'You rejoin your party.');
  return 'dayOver';
}

// ---- Chests and altars (e037 to e047)

export function* e037(ctx: Ctx): Flow<Outcome> { gainItem(ctx, yield* oneOf(ctx, 'e037', 'What is in the chest?', ['e180', 'e181', 'e182', 'e184', 'e186', 'e189']), 'e037'); return 'dayOver'; }
export function* e038(ctx: Ctx): Flow<Outcome> { gainItem(ctx, yield* oneOf(ctx, 'e038', 'What is in the cache?', ['e180', 'e181', 'e182', 'e185', 'e187', 'e190']), 'e038'); return 'dayOver'; }
export function* e039(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e039', 'You find a locked chest.', 'Open it', 'Leave it'))) return 'dayOver';
  const by = yield* opener(ctx, 'e039');
  if ((yield* roll(ctx, 1, 'Is the lock trapped? 3 or more: yes', { section: 'e039' })).total >= 3) yield* trap(ctx, by);
  if ((yield* roll(ctx, 1, 'Is the chest empty? 6: yes', { section: 'e039' })).total === 6) say(ctx, 'e039', 'The chest is empty.');
  else yield* contents(ctx, by, 'e039', 60, 'lineA');
  return 'dayOver';
}
export function* e040(ctx: Ctx): Flow<Outcome> {
  if (!(yield* confirm(ctx, 'e040', 'You find a treasure chest with a trap on it.', 'Try to open it', 'Leave it'))) return 'dayOver';
  const by = yield* opener(ctx, 'e040');
  if (yield* outwits(ctx, 'e040', 'Do you spring the trap?')) yield* trap(ctx, by);
  yield* contents(ctx, by, 'e040', yield* oneOf(ctx, 'e040', 'How rich is the treasure?', [5, 25, 50, 60, 70, 100]), 'talisman');
  return 'dayOver';
}
export function* e041(ctx: Ctx): Flow<Outcome> { return yield* turnOver(ctx, 'e041', 'What do you see in the stone?', ['e143', 'e144', 'e145', 'e146', 'e147', '']); }
export function* e042(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!anyOf(s, MAGIC)) { say(ctx, 'e042', 'Nobody in your party can read the runes.'); return 'dayOver'; }
  const to = yield* choose(ctx, 'e042', 'The alcove can send you before someone for an audience, once.', [
    { id: 'e155', label: 'A High Priest' }, { id: 'e156', label: 'The mayor of a town' }, { id: 'e160', label: 'Lady Aeravir of Aeravir Castle' }, { id: 'e161', label: 'Count Drogat of Drogat Castle' }, { id: 'none', label: 'Nobody' }]);
  if (to === 'none') return 'dayOver';
  yield* before(ctx, { e155: nearestTemple(s), e156: nearest(s.hex, allSites('town')), e160: '1923', e161: '0323' }[to]!, to);
  return 'dayOver';
}
export function* e043(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, item = yield* oneOf(ctx, 'e043', 'What is on the altar?', ['e186', 'e189', 'e191', 'e192', 'e193', 'e194']);
  const seer = anyOf(s, MAGIC), names = ['shock', 'shock', 'fire', 'fire', 'poison', 'fear'], ask = (q: string) => oneOf(ctx, 'e043', q, names, 1);
  say(ctx, 'e043', `On the altar lies: ${itemTitle(item)}. A spell shimmers around it.`);
  const known = seer ? yield* ask(`What spell is it? ${seer.name} can tell`) : null;
  const warning = { shock: 'Nobody can pass this spell, and trying costs a wound.', fire: 'It is magic fire.', poison: 'It is poison air.', fear: 'It only makes you afraid, and does no harm.' }[known ?? ''] ?? 'Nobody can tell what the spell does.';
  if (!(yield* confirm(ctx, 'e043', warning, 'Reach for the altar', 'Leave it alone'))) return 'dayOver';
  const spell = known ?? (yield* ask('What does the spell do?')), take = () => { gainItem(ctx, item, 'e043'); return 'dayOver' as const; };
  if (spell === 'fear') { say(ctx, 'e043', 'There was nothing to fear.'); return take(); }
  if (yield* resist(ctx, 'e043', 'The spell strikes at you.')) return take();
  if (spell === 'shock') { yield* wound(ctx, 'prince', 1, 'e043', false, true); say(ctx, 'e043', 'You are thrown back.'); return 'dayOver'; }
  const burn = function* (): Flow { yield* wound(ctx, 'prince', (yield* roll(ctx, 1, 'How many wounds do you suffer?', { section: 'e043' })).total, 'e043', spell === 'poison', true); };
  yield* burn();
  if (spell === 'poison') return take();
  if (!isUp(prince(s))) { say(ctx, 'e043', 'You collapse before you reach the altar.'); return 'dayOver'; }
  if (!(yield* confirm(ctx, 'e043', `The fire burns all around you. You have ${prince(s).wounds} of ${prince(s).endurance} wounds.`, 'Brave the fire', 'Turn back'))) return 'dayOver';
  yield* burn();
  return take();
}
const itemTitle = (id: string) => ({ e186: 'a Magic Sword', e189: 'a Charisma Talisman', e191: 'a Resistance Ring', e192: 'a Resurrection Necklace', e193: 'a Shield of Light', e194: 'the Royal Helm of the Northlands' })[id] ?? id;
export function* e044(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, priest = anyOf(s, CLERGY);
  if (!priest) { say(ctx, 'e044', 'Nobody in your party knows the invocations.'); return 'dayOver'; }
  if (!(yield* confirm(ctx, 'e044', `${priest.name} knows the invocations for this high altar.`, 'Ask for an invocation', 'Leave it alone'))) return 'dayOver';
  const { total } = yield* roll(ctx, 1, 'How do the gods answer?', { section: 'e044', reads: FIRST });
  switch (total) {
    case 1: say(ctx, 'e044', 'Godly fires engulf the altar.'); yield* removeFromParty(ctx, priest.id, 'dead', 'e044'); break;
    case 2:
      say(ctx, 'e044', 'Lightning and earthquakes destroy the altar.');
      for (const c of [...s.party].reverse()) if (s.party.includes(c)) yield* wound(ctx, c.id, (yield* roll(ctx, 1, `How many wounds for ${c.name}?`, { section: 'e044' })).total, 'e044');
      break;
    case 3: say(ctx, 'e044', 'It was the altar of the wrong god.'); yield* wound(ctx, priest.id, 1, 'e044'); break;
    case 4: say(ctx, 'e044', 'The gods speak a riddle that none can understand.'); break;
    case 5: yield* runSection(ctx, 'e147'); break;
    default: {
      const p = prince(s);
      s.effects.push({ type: 'e044', untilDay: s.day + 30 });
      p.gold = 0;
      p.endurance--;
      say(ctx, 'e044', `The gods pledge you their support. Return north of the Tragoth by day ${s.day + 30} and you win. You give them all your gold, and your endurance is one lower for good.`);
      if (isDead(p)) princeDies(ctx, 'The power of the gods is too much for your wounded body.');
    }
  }
  return 'dayOver';
}
export function* e045(ctx: Ctx): Flow<Outcome> {
  memory(ctx.s, eventHex(ctx.s)).arch = true;
  say(ctx, 'e045', anyOf(ctx.s, MAGIC)
    ? 'The runes tell of travel to any place. From tomorrow you can choose the arch as your day’s action here.'
    : 'Nobody in your party can read the runes. With a magician, wizard or witch you could use the arch.');
  return 'dayOver';
}
export function* archAction(ctx: Ctx): Flow<'stayed' | void> {
  const { s } = ctx;
  s.trail = ['e045'];
  if (!(yield* confirm(ctx, 'e045', 'The arch can take you to any hex on the map. One to six extra days will pass.', 'Step through', 'Stay here'))) return 'stayed';
  if (!(yield* settleLoads(ctx))) return 'stayed';
  const to = (yield { kind: 'hex', sectionId: 'e045', text: 'Where will you go?', anywhere: true, canStop: false, hexes: allHexes.filter(h => h !== s.hex && !s.hexMemory[h]?.barred).map(id => ({ id, lost: null, event: 0 })) }) as string;
  passDays(ctx, (yield* roll(ctx, 1, 'How many days pass?', { section: 'e045' })).total);
  yield* moveTo(ctx, to, 'e045');
  memory(s).visited = true;
  yield* landing(ctx);
}
export function* e046(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  memory(s, eventHex(s)).portal = true;
  if (!s.portals && !followers(s).some(c => c.south)) { say(ctx, 'e046', 'You see a black portal, and nobody can tell you what it is.'); return 'dayOver'; }
  if (yield* confirm(ctx, 'e046', 'It is a Gateway to Darkness. You can go in only alone, leaving all followers and mounts for good, and must kill what guards it. You would come out in the past.', 'Enter', 'Leave it alone')) yield* portalAction(ctx);
  return 'dayOver';
}
export function* portalAction(ctx: Ctx): Flow {
  const { s } = ctx, n = ++s.portals;
  scatter(ctx, 'e046', 'You leave your followers behind.');
  s.today.escorted = false; // the escort cannot come either (e151)
  s.effects = s.effects.filter(e => e.type !== 'escort');
  s.spareMounts = [];
  prince(s).mount = null;
  yield* battle(ctx, { section: 'e046', foes: makeMany(n, i => make(ctx, n > 1 ? `Guardian ${i}` : 'Guardian', 'guardian', 7, 7, 0)) }, 'theyFirst', { noEscape: true });
  const back = Math.min(s.day - 1, (yield* roll(ctx, 2, 'How many days back do you go?', { section: 'e046' })).total);
  s.day -= back;
  for (const e of s.effects) e.untilDay -= back;
  for (const { audience } of Object.values(s.hexMemory)) if (audience?.until !== undefined) audience.until -= back;
  say(ctx, 'e046', `You come out ${back} days in the past. It is day ${s.day}.`);
}
export function* e047(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, p = prince(s), teeth = s.teeth;
  const twin = { ...make(ctx, 'Mirror image', 'mirror', p.skill, p.endurance, 0), gold: p.gold, items: s.possessions.filter(i => i !== 'e141') };
  const help = followers(s).length > 0 && (yield* confirm(ctx, 'e047', 'Your own image, twisted and evil, leaps from the mirror. Followers who help may strike you by mistake, on a 5 or 6.', 'Call for help', 'Fight it alone'));
  function* onKilled(ctx: Ctx): Flow {
    if (teeth) {
      gainTeeth(s, teeth);
      say(ctx, 'e141', `You take its ${teeth} hydra’s teeth.`);
    }
    s.witsBase++;
    say(ctx, 'e047', 'You understand yourself better: your wit & wiles is one higher for good.');
  }
  return yield* battle(ctx, { section: 'e047', foes: [twin], onKilled }, 'theyFirst', {
    ...(help ? {} : { ours: c => c.id === 'prince' }),
    *misled(ctx, c) { return c.id !== 'prince' && (yield* roll(ctx, 1, `Does ${c.name} strike you by mistake? 5 or 6: yes`, { section: 'e047' })).total >= 5; },
  });
}

// ---- Searching ruins (e131 to e142)

export function* e131(ctx: Ctx): Flow<Outcome> { say(ctx, 'e131', 'You search all day and find nothing.'); return 'dayOver'; }
export function* e132(ctx: Ctx): Flow<Outcome> {
  const n = ctx.s.party.length;
  if (n > 1 && (yield* roll(ctx, 1, `Does it help to be ${n}? Less than ${n}: yes`, { section: 'e132' })).total < n) return yield* searchRuins(ctx);
  say(ctx, 'e132', 'You search all day and find nothing.');
  return 'dayOver';
}
export function* e133(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (!s.today.supper) {
    say(ctx, 'e133', 'Among many skeletons you find things worth 50 gold.');
    yield* gainGold(ctx, 50, 'e133');
    if (!s.today.escaped) s.today.beforeMeal.push('e133'); // the curse is on this place
    return 'dayOver';
  }
  say(ctx, 'e133', 'As you sit down to eat, a plague of madness strikes.');
  const mad = (yield* roll(ctx, 1, 'Do you go mad? 3 or more: yes', { section: 'e133' })).total >= 3;
  if (mad) {
    say(ctx, 'e133', 'Your northern blood saves you. You wake in the morning, hungry and alone, with nothing.');
    scatter(ctx, 'e133', 'Your followers are dead or gone.');
    strip(s);
    prince(s).starvedDays++;
    throw new DayEnds();
  }
  for (const c of followers(s)) if (find(s, c.id) && (yield* roll(ctx, 1, `Does ${c.name} go mad and die? 3 or more: yes`, { section: 'e133' })).total >= 3) yield* removeFromParty(ctx, c.id, 'dead', 'e133');
  return yield* escape(ctx);
}
export function* e134(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  memory(s).unstable = true;
  if (!(yield* confirm(ctx, 'e134', 'The walls are loose. Everyone risks being hurt.', 'Go on searching', 'Give up for today'))) return 'dayOver';
  const hurt = new Set<string>();
  for (const c of [...s.party].reverse()) if (s.party.includes(c) && (yield* roll(ctx, 1, `Is ${c.name} hit by rubble? 6: yes`, { section: 'e134' })).total === 6) {
    hurt.add(c.id);
    yield* wound(ctx, c.id, (yield* roll(ctx, 2, `How many wounds for ${c.name}?`, { section: 'e134' })).total, 'e134');
  }
  if (s.party.some(c => !hurt.has(c.id))) return yield* searchRuins(ctx);
  say(ctx, 'e134', 'Nobody is fit to go on searching.');
  return 'dayOver';
}
export function* e135(ctx: Ctx): Flow<Outcome> {
  if (!anyOf(ctx.s, LEARNED)) { say(ctx, 'e135', 'Nobody in your party can read the inscription.'); return 'dayOver'; }
  return yield* runSection(ctx, yield* oneOf(ctx, 'e135', 'What does the inscription tell of?', ['e042', 'e043', 'e044', 'e045', 'e046', 'e047']));
}
export function* e136(ctx: Ctx): Flow<Outcome> {
  const id = yield* oneOf(ctx, 'e136', 'What is in the treasure room?', ['e037', 'e038', 'e039', 'e044', 'gold', '']);
  if (id === 'gold') yield* gainGold(ctx, 500, 'e136');
  else if (id) return yield* runSection(ctx, id);
  else say(ctx, 'e136', 'The room is empty.');
  return 'dayOver';
}
export function* e137(ctx: Ctx): Flow<Outcome> { return yield* runSection(ctx, yield* oneOf(ctx, 'e137', 'What lives in the ruins?', ['e032', 'e051', 'e052', 'e055', 'e057', 'e082'])); }
export function* e138(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, home = s.hex;
  yield* runSection(ctx, yield* oneOf(ctx, 'e138', 'What horror do you meet?', ['e032', 'e033', 'e034', 'e056', 'e082', 'e098']));
  if (s.hex !== home || s.today.escaped || s.today.hiding || !(yield* confirm(ctx, 'e138', 'You have survived.', 'Go on searching', 'Stop for today'))) return 'dayOver';
  return yield* searchRuins(ctx);
}
export function* e139(ctx: Ctx): Flow<Outcome> {
  const what = yield* oneOf(ctx, 'e139', 'What is the treasure?', ['25', '60', 'e038', 'e039', 'e040', 'e140']);
  if (what.startsWith('e')) return yield* runSection(ctx, what);
  yield* treasure(ctx, +what, 'e139');
  return 'dayOver';
}
export function* e140(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, m = anyOf(s, MAGIC);
  if (m && (yield* confirm(ctx, 'e140', `You find a magic box. ${m.name} can open it.`, 'Open it', 'Keep it shut for now'))) yield* openBox(ctx);
  else gainItem(ctx, 'e140', 'e140');
  return 'dayOver';
}
export function* openBox(ctx: Ctx): Flow {
  const what = yield* oneOf(ctx, 'e140', 'What is in the magic box?', ['e141', 'e142', '60', '110', 'e195', '']);
  if (what === 'e195') yield* anyItem(ctx);
  else if (what.startsWith('e')) yield* runSection(ctx, what);
  else if (what) yield* treasure(ctx, +what, 'e140');
  else say(ctx, 'e140', 'Nothing but rubbish.');
}
export function* e141(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total } = yield* roll(ctx, 2, 'How many hydra’s teeth?', { section: 'e141' });
  gainTeeth(s, total);
  say(ctx, 'e141', `You have ${s.teeth} hydra’s teeth. You can scatter them at any time in a fight.`);
  return 'dayOver';
}
export function* e142(ctx: Ctx): Flow<Outcome> {
  const n = (yield* rollWealth(ctx, 100, 'e142')) + (yield* rollWealth(ctx, 100, 'e142'));
  yield* gainGold(ctx, n, 'e142');
  if (followers(ctx.s).some(c => isA(c, MAGIC))) yield* runSection(ctx, 'e041');
  return 'dayOver';
}
export function* e188(ctx: Ctx): Flow<Outcome> { ctx.s.spareMounts.push(newHorse(ctx.s, 'pegasus')); say(ctx, 'e188', 'You have a pegasus.'); return 'done'; }
export function* e195(ctx: Ctx): Flow<Outcome> { yield* anyItem(ctx); return 'done'; }


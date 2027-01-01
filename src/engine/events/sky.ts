// What happens in the air, and among eagles (e102 to e117).
import { allHexes, distance } from '../board.ts';
import { atLeast, confirm, roll, say, type Ctx } from '../flow.ts';
import { charisma, resist, wearCharisma } from '../items.ts';
import { allMounts, allWinged, followers, gainGold, isA, isUp, join, newHorse, removeFromParty, wits } from '../party.ts';
import { memory } from '../places.ts';
import { anyOf, LEARNED } from '../possessions.ts';
import { battle, encounter, type Encounter } from '../refs.ts';
import { crash, drift, follow, landing, moveTo } from '../travel.ts';
import type { Character, Flow, Outcome } from '../types.ts';
import { tomorrow } from './aftermath.ts';
import { make, makeMany } from './build.ts';

export function* e102(ctx: Ctx): Flow<Outcome> { say(ctx, 'e102', 'Rain and low cloud. You must land for the day.'); return 'dayOver'; }
export function* e103(ctx: Ctx): Flow<Outcome> { ctx.s.today.range = 2; say(ctx, 'e103', 'Headwinds: you can fly no more than two hexes today.'); return 'done'; }
export function* e104(ctx: Ctx): Flow<Outcome> { ctx.s.today.range = Math.max(4, ctx.s.today.range); say(ctx, 'e104', 'Tailwinds: you can fly one extra hex today.'); return 'done'; }
export function* e105(ctx: Ctx): Flow<Outcome> {
  if (!ctx.s.today.moreMoves) { say(ctx, 'e105', 'There are storm clouds ahead, but you were landing anyway.'); return 'done'; }
  ctx.s.today.storm = true;
  say(ctx, 'e105', 'There are storm clouds ahead. Stop here, or fly on and take your chances.');
  return 'done';
}
export function* e106(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  yield* drift(ctx, 'e106', 1);
  for (const c of followers(s)) if (s.party.includes(c) && (yield* atLeast(ctx, 'e106', 6, `Does ${c.name} disappear into the clouds?`))) yield* removeFromParty(ctx, c.id, 'lost', 'e106');
  const free = [...allMounts(s)].slice(s.party.filter(c => !c.flies).length);
  for (const m of free) if (yield* atLeast(ctx, 'e106', 6, `Does an unridden ${m.kind} disappear?`)) s.spareMounts = s.spareMounts.filter(x => x !== m);
  say(ctx, 'e106', 'The overcast forces you to land.');
  return 'dayOver';
}
export function* e107(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (s.food < 1) { say(ctx, 'e107', 'A friendly falcon comes near, but you have no food for it.'); return 'done'; }
  if (!(yield* confirm(ctx, 'e107', 'A friendly falcon comes near.', 'Give it one food', 'Ignore it'))) return 'done';
  s.food--;
  s.today.sure = true;
  s.effects.push({ type: 'falcon', untilDay: s.day });
  say(ctx, 'e107', 'The falcon scouts for you. You cannot get lost today.');
  return 'done';
}
export function* e108(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many hawkmen?', { section: 'e108' });
  return yield* battle(ctx, { section: 'e108', foes: makeMany(n, i => make(ctx, `Hawkman ${i}`, 'hawkman', 7, 5, 7)) }, 'theySurprise', { noEscape: true });
}
export function* e109(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  for (const c of s.party.filter(isUp)) if (yield* atLeast(ctx, 'e109', 5, `Does ${c.id === 'prince' ? 'the Prince' : c.name} catch the wild pegasus?`)) {
    s.spareMounts.push(newHorse(s, 'pegasus'));
    say(ctx, 'e109', 'The pegasus is yours.');
    return 'done';
  }
  say(ctx, 'e109', 'The pegasus gets away.');
  return 'done';
}
export function* e110(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, seer = anyOf(s, LEARNED);
  if (!seer) { say(ctx, 'e110', 'You notice nothing unusual.'); return 'done'; }
  if (!(yield* confirm(ctx, 'e110', `${seer.name} recognises an air spirit.`, 'Talk to it', 'Let it be'))) return 'done';
  const charm = charisma(s), w = wits(s) + charm, { total } = yield* roll(ctx, 1, `Does it understand you? Less than ${w}: yes`, { section: 'e110' });
  if (charm) yield* wearCharisma(ctx);
  if (total >= w) {
    say(ctx, 'e110', 'The confused spirit blows you off course.');
    yield* drift(ctx, 'e110', (yield* roll(ctx, 1, 'How many hexes?', { section: 'e110' })).total);
    return 'done';
  }
  const { total: far } = yield* roll(ctx, 2, 'How many hexes will it carry you?', { section: 'e110' });
  const hexes = allHexes.filter(h => h !== s.hex && distance(s.hex, h) <= far && !s.hexMemory[h]?.barred).map(id => ({ id, lost: null, event: 0 }));
  const to = (yield { kind: 'hex', sectionId: 'e110', text: `The spirit will carry you up to ${far} hexes.`, anywhere: true, canStop: true, hexes }) as string;
  if (to === 'stop') return 'done';
  yield* moveTo(ctx, to, 'e110');
  memory(s).visited = true;
  yield* landing(ctx);
  return 'dayOver';
}
export function* e111(ctx: Ctx): Flow<Outcome> {
  for (const c of followers(ctx.s).filter(c => isA(c, LEARNED) && isUp(c))) if (yield* atLeast(ctx, 'e111', 6, `Does ${c.name} stop the storm demon?`)) { say(ctx, 'e111', 'The demon is driven off.'); return 'done'; }
  if (yield* resist(ctx, 'e111', 'A demon of storms attacks.')) return 'done';
  yield* drift(ctx, 'e111', 1);
  yield* crash(ctx, 'e111');
  return 'dayOver';
}

// ---- Eagles (e112 to e117)

const eagle = (ctx: Ctx, i: number): Character => make(ctx, `Eagle ${i}`, 'eagle', 4, 3, 1);
const PEOPLE = ['prince', 'human', 'elf', 'guide', 'porter', 'priestess', ...LEARNED];
export function* e112(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, { total: n } = yield* roll(ctx, 1, 'How many eagles?', { section: 'e112' });
  const strange = s.party.some(c => !PEOPLE.includes(c.kind)) || allMounts(s).some(m => m.kind !== 'pegasus');
  return yield* encounter(ctx, { section: 'e112', foes: makeMany(n, i => eagle(ctx, i)) }, { without: strange || !allWinged(s) ? ['follow'] : [] });
}
export function* e113(ctx: Ctx): Flow<Outcome> {
  yield* follow(ctx, 'e113');
  const { total: n } = yield* roll(ctx, 1, 'How many more eagles appear?', { section: 'e113' }), band: Encounter = ctx.band ?? { section: 'e113', foes: [] };
  yield* battle(ctx, { section: 'e113', foes: [...band.foes, ...makeMany(n, i => eagle(ctx, band.foes.length + i))] }, 'theySurprise');
  return 'dayOver';
}
export function* e114(ctx: Ctx): Flow<Outcome> {
  ctx.s.today.eagles = true;
  yield* follow(ctx, 'e114');
  tomorrow(ctx.s, { id: 'e114' });
  say(ctx, 'e114', 'The eagles will hunt with you tonight, and you camp on a high crag.');
  return 'dayOver';
}
function* lair(ctx: Ctx, section: string): Flow {
  ctx.s.today.atLair = true;
  yield* follow(ctx, section);
  ctx.s.today.fed = true;
  say(ctx, section, 'The eagles feed you all tonight.');
}
export function* e115(ctx: Ctx): Flow<Outcome> {
  yield* lair(ctx, 'e115');
  memory(ctx.s).lair = true;
  return 'dayOver';
}
const ally = (ctx: Ctx, i: number): Character => ({ ...eagle(ctx, i), wealth: 0, guide: true, flies: true, eats: 0 });
export function* e116(ctx: Ctx): Flow<Outcome> {
  yield* e115(ctx);
  join(ctx, [{ ...ally(ctx, 1), name: 'Eagle guide' }], { type: 'free', leavesForNight: true }, 'e116');
  return 'dayOver';
}
export function* e117(ctx: Ctx): Flow<Outcome> {
  yield* lair(ctx, 'e117');
  yield* gainGold(ctx, 50, 'e117');
  const { total: n } = yield* roll(ctx, 2, 'How many eagles join you?', { section: 'e117' });
  join(ctx, makeMany(n, i => ally(ctx, i)), { type: 'free' }, 'e117');
  return 'dayOver';
}

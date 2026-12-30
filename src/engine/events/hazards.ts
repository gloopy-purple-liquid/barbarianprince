// Wolves, bad going and rain: e075, e078 and e079.
import { settled } from '../places.ts';
import { choose, roll, say, type Ctx } from '../flow.ts';
import { allMounted, allMounts, find, followers, prince, wound } from '../party.ts';
import { runRef } from '../refs.ts';
import type { Character, Flow, GameState, Mount, Outcome } from '../types.ts';
import { make, makeMany } from './build.ts';

function drop(s: GameState, m: Mount) {
  for (const c of s.party) if (c.mount === m) c.mount = null;
  s.spareMounts = s.spareMounts.filter(x => x !== m);
}
/** The mounts you would miss least first: spares, then those of followers, then the prince's. */
const leastMissed = (s: GameState): Mount[] => [...s.spareMounts, ...followers(s).flatMap(c => (c.mount ? [c.mount] : [])), ...(prince(s).mount ? [prince(s).mount!] : [])];
const endEffect = (s: GameState, ...types: string[]) => { s.effects = s.effects.filter(e => !types.includes(e.type)); };

export function* e075(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  if (settled(s)) return 'done';
  if (!s.today.mealOver) {
    s.today.afterMeal.push('e075');
    say(ctx, 'e075', 'You hear wolves. They will come after the evening meal.');
    return 'done';
  }
  const { total } = yield* roll(ctx, 3, 'How many wolves?', { section: 'e075' });
  say(ctx, 'e075', `${total} wolves attack in the night.`);
  return yield* runRef(ctx, 'r309', {
    section: 'e075', foes: makeMany(total, i => make(ctx, `Wolf ${i}`, 'wolf', 3, 3, 0)),
    fightOptions: {
      noEscape: true,
      *afterRound(ctx, foes) {
        const [m] = leastMissed(s);
        if (!foes.length || !m) return;
        drop(s, m);
        say(ctx, 'e075', `The wolves kill a ${m.kind}.`);
      },
    },
  });
}

export function* e078(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, horses = allMounts(s).some(m => m.kind === 'horse');
  if (s.today.action !== 'travel' || !allMounted(s) || !horses || s.today.byRoad || settled(s)) return 'done';
  endEffect(s, 'badGoing');
  if (!s.today.moreMoves) {
    s.effects.push({ type: 'badGoing', untilDay: s.day + 1 });
    say(ctx, 'e078', 'The ground is bad for horses. If you travel tomorrow, you risk losing some.');
    return 'done';
  }
  const a = yield* choose(ctx, 'e078', 'The ground is bad for horses.', [
    { id: 'halt', label: 'Halt for the day and look for a better way' }, { id: 'risk', label: 'Ride on, and lose the roll of a die minus 3 in horses after the next move' }]);
  if (a === 'halt') return 'dayOver';
  s.effects.push({ type: 'badGoing', untilDay: s.day });
  return 'done';
}
export const badGoing = (s: GameState) => allMounted(s) && s.effects.some(e => e.type === 'badGoing');
export function* lameHorses(ctx: Ctx): Flow {
  const { s } = ctx, { total } = yield* roll(ctx, 1, 'How many horses go lame?', { section: 'e078', mods: [{ label: 'booklet', value: -3 }] });
  const lame = leastMissed(s).filter(m => m.kind === 'horse').slice(0, Math.max(0, total));
  lame.forEach(m => drop(s, m));
  say(ctx, 'e078', lame.length ? `You lose ${lame.length} horse${lame.length === 1 ? '' : 's'}.` : 'Your horses come through unharmed.');
  // A new "bad going" met during this very move stays in force.
  s.effects = s.effects.filter(e => e.type !== 'badGoing' || e.untilDay > s.day);
}

function* colds(ctx: Ctx, who: Character[]): Flow {
  for (const c of [...who]) {
    if (!find(ctx.s, c.id)) continue;
    if ((yield* roll(ctx, 1, `Does ${c.name} catch a cold? 5 or 6: yes`, { section: 'e079' })).total < 5) continue;
    c.caughtCold = true;
    if (find(ctx.s, c.id)) yield* wound(ctx, c.id, 1, 'e079');
  }
}
export function* e079(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx;
  say(ctx, 'e079', 'Cold, driving rain stops you for today.');
  endEffect(s, 'rain', 'raining');
  s.effects.push({ type: 'rain', untilDay: s.day + 1 });
  yield* colds(ctx, s.party); // everyone, a cold or not
  return 'dayOver';
}

/** Whatever still lingers from yesterday. */
export function* wakeUp(ctx: Ctx): Flow {
  const { s } = ctx;
  s.effects = s.effects.filter(e => e.untilDay >= s.day);
  if (s.effects.some(e => e.type === 'rain')) {
    s.trail = ['e079'];
    endEffect(s, 'rain');
    if ((yield* roll(ctx, 1, 'Does the rain go on? 4 or more: yes', { section: 'e079' })).total >= 4) {
      s.effects.push({ type: 'raining', untilDay: s.day });
      say(ctx, 'e079', 'It is still raining. Travelling risks colds, and riding risks your mounts.');
      return;
    }
    say(ctx, 'e079', 'The rain has stopped.');
  }
  if (!s.effects.some(e => e.type === 'raining')) for (const c of s.party) if (c.caughtCold) c.caughtCold = false;
}

/** Setting out in the rain. True if a party that could ride chooses to walk. */
export function* rideInRain(ctx: Ctx): Flow<boolean> {
  const { s } = ctx;
  if (!s.effects.some(e => e.type === 'raining')) return false;
  let walk = false;
  if (allMounted(s)) {
    walk = (yield* choose(ctx, 'e079', 'It is still raining.', [
      { id: 'ride', label: 'Ride: each mount dies on a 5 or 6' }, { id: 'walk', label: 'Lead your mounts at walking speed' }])) === 'walk';
    if (!walk) for (const m of allMounts(s)) if ((yield* roll(ctx, 1, `Does a ${m.kind} catch pneumonia? 5 or 6: yes`, { section: 'e079' })).total >= 5) {
      drop(s, m);
      say(ctx, 'e079', `A ${m.kind} falls sick and dies.`);
    }
  }
  yield* colds(ctx, s.party.filter(c => !c.caughtCold));
  return walk;
}

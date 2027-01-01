// What an event leaves for the next morning, and for the end of each day.
import { hexInfo } from '../board.ts';
import { FIRST, amount, atLeast, choose, confirm, roll, say, type Ctx } from '../flow.ts';
import { loseMounts } from '../evening.ts';
import { allMounts, cost, find, followers, gainGold, mayDesert, newHorse, pay, prince, wound } from '../party.ts';
import { landing } from '../travel.ts';
import type { Flow, GameState } from '../types.ts';
import { fined } from './captivity.ts';
import { runSection } from './index.ts';

interface Dawn { id: string; hex?: string; ids?: string[] }
/** Something to settle tomorrow morning. */
export const tomorrow = (s: GameState, data: Dawn) => { s.effects.push({ type: 'dawn', untilDay: s.day + 1, data }); };

export function* sellFood(ctx: Ctx, section: string, perGold: number, stock = Infinity): Flow {
  const { s } = ctx, gold = prince(s).gold, most = Math.min(stock, gold * perGold * (cost(s, 2) === 1 ? 2 : 1));
  const n = yield* amount(ctx, section, `Buy how much food, at 1 gold for ${perGold}? You have ${gold} gold.`, 0, most);
  pay(ctx, cost(s, Math.ceil(n / perGold)), section, `for ${n} food`);
  s.food += n;
}

/** Where you find a town or the like, you can still act as if it were on the map. */
const PLACES = ['e059', 'e064', 'e065', 'e066', 'e068', 'e070', 'e165', 'e166'];
/** Down from the eagles' crag. It takes no action, but what happens there may take the day (e114). */
export function* comeDown(ctx: Ctx): Flow {
  const { s } = ctx, from = s.hex;
  s.today.crag = null;
  const o = yield* landing(ctx);
  s.today.spent = o === 'dayOver' && !(s.hex === from && PLACES.includes(s.trail.at(-1) ?? 'e068'));
}

export function* dawn(ctx: Ctx): Flow {
  const { s } = ctx, due = s.effects.filter(e => e.type === 'dawn' && e.untilDay === s.day).map(e => e.data as Dawn);
  s.effects = s.effects.filter(e => e.type !== 'dawn' || e.untilDay > s.day);
  for (const d of due) {
    s.trail = [d.id];
    switch (d.id) {
      case 'e009':
        if (s.hex === d.hex && (yield* atLeast(ctx, 'e009', 5, 'Does a mob come to avenge the farm?'))) yield* runSection(ctx, 'e017');
        break;
      case 'e010':
        for (const c of followers(s)) yield* mayDesert(ctx, c, atLeast(ctx, 'e010', 3, `Does ${c.name} desert you in disgust?`), 'e010');
        break;
      case 'e011': if (s.hex === d.hex) yield* sellFood(ctx, 'e011', 4); break;
      case 'e060': yield* fined(ctx); break;
      case 'e092':
        if (d.hex !== s.hex) break; // you left the marsh some other way
        if (yield* atLeast(ctx, 'e092', 5, 'Have the waters gone down?')) { say(ctx, 'e092', 'The way is clear again.'); break; }
        s.today.stranded = true;
        say(ctx, 'e092', 'There is still water all around.');
        tomorrow(s, { id: 'e092', hex: s.hex });
        break;
      case 'e107': s.today.scouted = true; break;
      case 'e114': {
        s.today.scouted = true;
        say(ctx, 'e114', 'The eagles leave you, and tell you the way.');
        if ((yield* choose(ctx, 'e114', 'You wake on a high crag.', [{ id: 'fly', label: 'Fly on from here' }, { id: 'land', label: 'Come down into this hex' }])) === 'land') yield* comeDown(ctx);
        else s.today.crag = s.hex;
        break;
      }
      case 'e151': {
        const { total } = yield* roll(ctx, 1, 'How many hundred gold are you given?', { section: 'e151' });
        const here = s.hex === d.hex;
        say(ctx, 'e151', `You are given gold${here ? ', and an escort for the day you leave' : ''}.`);
        if (here) s.effects.push({ type: 'escort', untilDay: Infinity, data: d.hex });
        yield* gainGold(ctx, total * 100, 'e151');
      }
    }
  }
}

/** A day of rest is what new, tired or failing mounts need (e077, e095). Runs once the day's action is chosen. */
export function* mountsAfter(ctx: Ctx, action: string): Flow {
  const { s } = ctx;
  for (const [id, how] of [['e077', 'runs off, half tamed'], ['e095', 'dies of exhaustion']]) {
    const due = s.effects.filter(e => e.type === id && e.untilDay <= s.day); // the arch may have skipped the day itself (e045)
    if (!due.length) continue;
    s.effects = s.effects.filter(e => !due.includes(e));
    const ids = due.flatMap(e => e.data as string[]);
    if (action === 'rest') say(ctx, id, id === 'e077' ? 'A day of rest, and the wild horses are trained.' : 'A day of rest saves your failing mounts.');
    else loseMounts(ctx, m => ids.includes(m.id), id, how);
  }
}

/** Plague dust takes its toll after every day, wherever you spend it (r227). */
export function* plague(ctx: Ctx): Flow {
  const { s } = ctx;
  for (const sickness of s.effects.filter(e => e.type === 'r227')) {
    const { by, k } = sickness.data as { by: string; k: number }, end = () => { s.effects = s.effects.filter(e => e !== sickness); };
    if (find(s, by)) yield* wound(ctx, by, k, 'r227');
    const c = find(s, by);
    if (!c) { end(); continue; }
    if (yield* atLeast(ctx, 'r227', 4, by === 'prince' ? 'Do you recover from the plague dust?' : `Does ${c.name} recover from the plague dust?`)) { end(); say(ctx, 'r227', by === 'prince' ? 'You recover.' : `${c.name} recovers.`); }
  }
}

/** The end of a day in freedom, once everyone has eaten. */
export function* nightfall(ctx: Ctx): Flow {
  const { s } = ctx, dying = s.effects.find(e => e.type === 'e096');
  if (dying) {
    let ids = (dying.data as string[]).filter(id => allMounts(s).some(m => m.id === id));
    for (const id of [...ids]) {
      const kind = allMounts(s).find(m => m.id === id)!.kind;
      const { total } = yield* roll(ctx, 1, `How is the ${kind}?`, { section: 'e096', reads: FIRST });
      if (total === 1 || (total === 2 && s.today.action !== 'travel')) { ids = ids.filter(x => x !== id); say(ctx, 'e096', `The ${kind} recovers.`); }
      else if (total >= 4) { ids = ids.filter(x => x !== id); loseMounts(ctx, m => m.id === id, 'e096', 'dies'); }
      else say(ctx, 'e096', `The ${kind} is still failing.`);
    }
    dying.data = ids;
    if (!ids.length) s.effects = s.effects.filter(e => e !== dying);
  }
  yield* plague(ctx);
  if (s.effects.some(e => e.type === 'falcon' && e.untilDay === s.day)) {
    s.effects = s.effects.filter(e => e.type !== 'falcon');
    if (s.food > 0 && (yield* confirm(ctx, 'e107', 'The falcon is hungry.', 'Give it one food', 'Send it off'))) {
      s.food--;
      if ((yield* roll(ctx, 1, 'Does the falcon stay? 1 to 5: yes', { section: 'e107' })).total < 6) {
        s.effects.push({ type: 'falcon', untilDay: s.day + 1 });
        tomorrow(s, { id: 'e107' });
        say(ctx, 'e107', 'The falcon stays with you, and will guide you tomorrow.');
      } else say(ctx, 'e107', 'The falcon flies away.');
    } else say(ctx, 'e107', 'The falcon flies away.');
  }
  if (s.effects.some(e => e.type === 'e120') && s.today.action === 'rest' && (hexInfo(s.hex).terrain !== 'desert' || hexInfo(s.hex).oasis)) {
    s.effects = s.effects.filter(e => e.type !== 'e120');
    say(ctx, 'e120', 'You and your mounts have recovered from the desert.');
  }
  if (s.lostLove && !s.captive && !s.effects.some(e => e.type === 'spurned' && e.data === s.hex)) yield* reunion(ctx);
}

/** r228: your true love looks for you. */
function* reunion(ctx: Ctx): Flow {
  const { s } = ctx, love = s.lostLove!, { total } = yield* roll(ctx, 2, `Does ${love.name} find you? 10 or 11: yes, 12: bad news`, { section: 'r228' });
  if (total < 10) return;
  s.lostLove = null;
  if (total === 12) { say(ctx, 'r228', `You learn that ${love.name} died trying to find you.`); return; }
  s.party.push({ ...love, wounds: 0, poison: 0, starvedDays: 0, terms: { type: 'free' } });
  say(ctx, 'r228', `${love.name} has found you.`);
  const { total: m } = yield* roll(ctx, 2, 'Does she bring a mount? 9 or more: a horse, 12: a pegasus', { section: 'r228' });
  if (m >= 9) { s.spareMounts.push(newHorse(s, m === 12 ? 'pegasus' : 'horse')); say(ctx, 'r228', `She brings a ${m === 12 ? 'pegasus' : 'horse'}.`); }
}

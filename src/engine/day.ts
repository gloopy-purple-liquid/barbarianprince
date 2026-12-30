import { hexInfo, isNorth, isSettlement } from './board.ts';
import { evening } from './evening.ts';
import { wakeUp } from './events/hazards.ts';
import { runSection } from './events/index.ts';
import { choose, finish, roll, say, type Ctx } from './flow.ts';
import type { StartOptions } from './game.ts';
import { isUp, prince } from './party.ts';
import { manualSection } from './manual.ts';
import { newDay } from './state.ts';
import { audienceAction, cacheAction, hireAction, newsAction, offeringAction, ruinsAction } from './town.ts';
import { travelAction, travelEvent } from './travel.ts';
import { rollWealth } from './treasure.ts';
import type { Answer, Flow, GameState, Option } from './types.ts';

export const LAST_DAY = 70;
const START = ['0101', '0701', '0901', '1301', '1501', '1801'];

/** e001 and r202: who you are and where you begin. */
export function* setUp(ctx: Ctx, opts: StartOptions): Flow {
  const { s } = ctx;
  s.trail = ['e001', 'r202'];
  if (opts.wits) { s.witsBase = opts.wits; say(ctx, 'r202', `Your wit & wiles is ${opts.wits}, carried over from your last game.`); }
  else {
    s.witsBase = Math.max(2, (yield* roll(ctx, 1, 'Your wit & wiles (a 1 counts as 2)', { section: 'r202' })).total);
    say(ctx, 'r202', `Your wit & wiles is ${s.witsBase}.`);
  }
  prince(s).gold = yield* rollWealth(ctx, 2, 'r202', 'Your purse');
  say(ctx, 'r202', `You begin with ${prince(s).gold} gold.`);
  s.trail = ['e001'];
  s.hex = START[(yield* roll(ctx, 1, 'Where does the caravan take you?', { section: 'e001' })).total - 1];
  s.hexMemory[s.hex] = { visited: true };
  say(ctx, 'e001', `You begin in hex ${s.hex}${hexInfo(s.hex).name ? ', ' + hexInfo(s.hex).name : ''}.`);
}

export type Action = Option & { id: 'rest' | 'travel' | 'cache' | 'news' | 'hire' | 'audience' | 'offering' | 'ruins' };
export function legalActions(s: GameState): Action[] {
  const site = hexInfo(s.hex).site, memory = s.hexMemory[s.hex] ?? {};
  const helpless = !s.party.some(isUp) ? { disabled: 'You are unconscious and alone.' } : {};
  const actions: Action[] = [{ id: 'rest', label: 'Rest' }, { id: 'travel', label: 'Travel', ...helpless }, { id: 'cache', label: 'Search for a cache', ...helpless }];
  if (isSettlement(s.hex)) actions.push({ id: 'news', label: 'Seek news and information', ...helpless });
  if (site === 'town' || site === 'castle') actions.push({ id: 'hire', label: 'Seek to hire followers', ...helpless, ...(memory.noHire ? { disabled: 'Nobody here will follow you.' } : {}) });
  if (isSettlement(s.hex)) {
    const cursed = site === 'temple' && s.effects.some(e => e.type === 'markOfCain');
    actions.push({ id: 'audience', label: 'Seek an audience', ...helpless, ...(cursed ? { disabled: 'You bear the mark of Cain.' } : memory.noAudience ? { disabled: 'You have been refused for good.' } : {}) });
  }
  if (site === 'temple') actions.push({ id: 'offering', label: 'Make an offering', ...helpless, ...(memory.abandoned ? { disabled: 'The temple is abandoned.' } : {}) });
  if (site === 'ruins') actions.push({ id: 'ruins', label: 'Search the ruins', ...helpless });
  return actions;
}

function* act(ctx: Ctx, a: string): Flow<'stayed' | void> {
  switch (a) {
    case 'rest': yield* travelEvent(ctx, hexInfo(ctx.s.hex).terrain); return;
    case 'travel': return yield* travelAction(ctx);
    case 'cache': return yield* cacheAction(ctx);
    case 'news': return yield* newsAction(ctx);
    case 'hire': return yield* hireAction(ctx);
    case 'audience': return yield* audienceAction(ctx);
    case 'offering': return yield* offeringAction(ctx);
    case 'ruins': return yield* ruinsAction(ctx);
  }
}

export function* day(ctx: Ctx): Flow {
  const { s } = ctx;
  s.today = newDay(s.hex);
  yield* wakeUp(ctx);
  s.trail = ['r203'];
  let a: string;
  for (;;) {
    a = yield* choose(ctx, 'r203', `Day ${s.day}. What will you do today?`, [...legalActions(s), { id: 'hand', label: 'Use a possession or change something by hand' }]);
    if (a === 'hand') yield* manualSection(ctx, 'e195');
    else {
      s.today.action = a;
      if ((yield* act(ctx, a)) !== 'stayed') break;
      s.today.action = null;
    }
    s.trail = ['r203'];
  }
  if (isNorth(s.hex)) { s.trail = []; yield* runSection(ctx, 'e002'); }
  yield* evening(ctx);
  if (a === 'rest' && !s.today.fought && !s.today.escaped) heal(ctx);
  if (s.day >= LAST_DAY) finish(ctx, false, 'Ten weeks have passed. The usurpers keep your throne.');
  s.day++;
}

function heal(ctx: Ctx) {
  const healed = ctx.s.party.filter(c => c.wounds > c.poison);
  for (const c of healed) c.wounds--;
  if (healed.length) say(ctx, 'r222', `A day of rest heals one wound: ${healed.map(c => (c.id === 'prince' ? 'you' : c.name)).join(', ')}.`);
}

/** Ends the game the moment the Prince stands north of the Tragoth with 500 gold. */
export function* watch(ctx: Ctx, flow: Flow): Flow {
  let a: Answer = null;
  for (;;) {
    const r = flow.next(a);
    if (r.done) return;
    if (isNorth(ctx.s.hex) && ctx.s.possessions.includes('staff')) finish(ctx, true, 'You raise the Staff of Command. The whole Northlands obeys, and the throne is yours.');
    if (isNorth(ctx.s.hex) && prince(ctx.s).gold >= 500) finish(ctx, true, 'You stand north of the Tragoth with 500 gold. You raise your force and take back your throne.');
    a = yield r.value;
  }
}

export function* playGame(ctx: Ctx, opts: StartOptions): Flow {
  yield* setUp(ctx, opts);
  yield* watch(ctx, (function* () { for (;;) yield* day(ctx); })());
}

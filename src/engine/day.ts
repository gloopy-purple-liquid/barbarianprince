import { hexInfo, isNorth } from './board.ts';
import { eaglesLeave, evening } from './evening.ts';
import { wakeUp } from './events/hazards.ts';
import { dawn, mountsAfter, nightfall, plague } from './events/aftermath.ts';
import { heldDay } from './events/captivity.ts';
import { archAction, openBox, portalAction } from './events/delves.ts';
import { audienceAction, barrier, coup, elvesAction, heirAction, jewels } from './events/lords.ts';
import { wearSashes } from './items.ts';
import { settled, siteOf } from './places.ts';
import { anyOf, MAGIC, morningUses, usePossession } from './possessions.ts';
import { raftAction } from './raft.ts';
import { runSection } from './events/index.ts';
import { choose, DayEnds, finish, passDays, roll, say, type Ctx } from './flow.ts';
import type { StartOptions } from './game.ts';
import { followers, isUp, prince } from './party.ts';
import { manualSection } from './manual.ts';
import { newDay } from './state.ts';
import { cacheAction, hireAction, newsAction, offeringAction, ruinsAction } from './town.ts';
import { travelAction, travelEvent } from './travel.ts';
import { rollWealth } from './treasure.ts';
import type { Answer, Flow, GameState, Option } from './types.ts';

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

export type Action = Option & { id: 'rest' | 'travel' | 'cache' | 'news' | 'hire' | 'audience' | 'offering' | 'ruins' | 'raft' | 'arch' | 'portal' | 'elves' | 'heir' | 'coup' | 'jewels' | 'land' };
export function legalActions(s: GameState): Action[] {
  const site = siteOf(s), here = s.hexMemory[s.hex] ?? {}, town = settled(s);
  const helpless = !s.party.some(isUp) ? { disabled: 'You are unconscious and alone.' } : {};
  const actions: Action[] = [{ id: 'rest', label: 'Rest' }, { id: 'travel', label: 'Travel', ...helpless, ...(s.today.stranded ? { disabled: 'There is water all around.' } : {}) }];
  if (here.caches?.length || here.clues?.length) actions.push({ id: 'cache', label: here.clues?.length ? 'Search for hidden treasure' : 'Search for your cache', ...helpless });
  if (town) actions.push({ id: 'news', label: 'Seek news and information', ...helpless, ...(s.hexMemory[s.hex]?.hidden?.id === 'e065' ? { disabled: 'Nobody here knows anything of the world.' } : {}) });
  if (site === 'town' || site === 'castle') actions.push({ id: 'hire', label: 'Seek to hire followers', ...helpless, ...(here.noHire ? { disabled: 'Nobody here will follow you.' } : {}) });
  if (town) {
    // Only the temples on the map mind; a secret one does not (e018).
    const cursed = hexInfo(s.hex).site === 'temple' && s.effects.some(e => e.type === 'markOfCain');
    actions.push({ id: 'audience', label: 'Seek an audience', ...helpless, ...(cursed ? { disabled: 'You bear the mark of Cain.' } : here.noAudience ? { disabled: 'You have been refused for good.' } : barrier(s) ? { disabled: barrier(s)! } : {}) });
  }
  if (site === 'temple') actions.push({ id: 'offering', label: 'Make an offering', ...helpless, ...(here.abandoned ? { disabled: 'The temple is abandoned.' } : {}) });
  if (site === 'ruins') actions.push({ id: 'ruins', label: 'Search the ruins', ...helpless });
  if (s.raft?.includes(s.hex)) actions.push({ id: 'raft', label: 'Travel by raft', ...helpless, ...(s.today.stranded ? { disabled: 'There is water all around.' } : {}) });
  if (here.arch && anyOf(s, MAGIC)) actions.push({ id: 'arch', label: 'Travel through the arch', ...helpless });
  if (here.portal && (s.portals || followers(s).some(c => c.south))) actions.push({ id: 'portal', label: 'Enter the Gateway to Darkness', ...helpless });
  if (s.effects.some(e => e.type === 'elves' && e.untilDay === s.day)) actions.push({ id: 'elves', label: 'Follow the elves', ...helpless });
  if (s.secrets.includes('e144')) {
    if (s.hex === '1611' && !s.party.some(c => c.heir)) actions.push({ id: 'heir', label: 'Free the heir of Huldra', ...helpless });
    if (s.hex === '1212' && s.party.some(c => c.heir)) actions.push({ id: 'coup', label: 'Attack the Baron by night', ...helpless });
  }
  if (s.secrets.includes('e146') && s.hex === '0323' && s.possessions.includes('foulbane')) actions.push({ id: 'jewels', label: 'Steal the Count’s jewels', ...helpless });
  if (s.today.crag === s.hex) {
    for (const x of actions) if (x.id !== 'travel') x.disabled ??= 'You are on the eagles’ crag. Come down first.';
    actions.push({ id: 'land', label: 'Come down into this hex' });
  }
  // The Count wants you gone today (e161). If there is no way to leave, you may stay.
  if (s.effects.some(e => e.type === 'sentAway' && e.untilDay === s.day && e.data === s.hex)) {
    const leaving = (x: Action) => ['travel', 'raft', 'arch', 'portal', 'land'].includes(x.id);
    if (actions.some(x => leaving(x) && !x.disabled)) for (const x of actions) if (!leaving(x)) x.disabled ??= 'You must leave the castle today.';
  }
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
    case 'raft': return yield* raftAction(ctx);
    case 'arch': return yield* archAction(ctx);
    case 'portal': yield* portalAction(ctx); return;
    case 'elves': return yield* elvesAction(ctx);
    case 'heir': return yield* heirAction(ctx);
    case 'coup': return yield* coup(ctx);
    case 'jewels': return yield* jewels(ctx);
  }
}

export function* day(ctx: Ctx): Flow {
  const { s } = ctx;
  s.today = newDay(s.hex);
  if (yield* cutShort(daytime(ctx))) {
    // An event may have cut a fight or a visit short.
    s.party = s.party.filter(c => !c.tooth);
    // It had no evening either, when sunstroke passes (e121).
    for (const c of s.party) delete c.sunstruck;
    yield* eaglesLeave(ctx);
    yield* mountsAfter(ctx, s.today.action ?? 'held');
    ctx.band = undefined;
    yield* cutShort(plague(ctx));
  }
  checkWin(ctx); // the last thing gained today counts too, also on the last day
  passDays(ctx, 1);
}

/** True if something ended the day before its time. */
function* cutShort(flow: Flow): Flow<boolean> {
  try { yield* flow; return false; } catch (e) {
    if (e instanceof DayEnds) return true;
    throw e;
  }
}

function* daytime(ctx: Ctx): Flow {
  const { s } = ctx;
  if (s.captive) {
    const held = yield* heldDay(ctx);
    if (held === 'held') return yield* plague(ctx);
    if (held === 'evening') return yield* night(ctx);
  }
  if (!s.raft?.includes(s.hex)) s.raft = null;
  yield* wakeUp(ctx);
  yield* dawn(ctx);
  s.trail = ['r203'];
  let a = 'dawn';
  if (s.today.escaped) s.raft = null;
  // Running or hiding from what came at dawn takes the rest of the day (r218).
  while (!s.today.escaped && !s.today.hiding) {
    a = yield* choose(ctx, 'r203', `Day ${s.day}. What will you do today?`, [...legalActions(s), ...(morningUses(s).length ? [{ id: 'items', label: 'Use or hide what you carry' }] : []), { id: 'hand', label: 'Fix something by hand' }]);
    if (a === 'hand') {
      // Running from a fight takes the rest of the day (r218).
      if ((yield* manualSection(ctx)) === 'dayOver') { s.raft = null; break; }
    }
    else if (a === 'items') yield* usePossession(ctx, openBox);
    else if (a === 'land') { // takes no action, but there may be an event (e114)
      s.today.crag = null;
      yield* travelEvent(ctx, hexInfo(s.hex).terrain);
    }
    else {
      s.today.action = a;
      const escort = s.effects.find(e => e.type === 'escort' && e.data === s.hex);
      if (escort && a === 'travel') s.today.escorted = s.today.scouted = true;
      // Doing anything else is getting off the raft (r213). One hired today is for tomorrow (e122).
      const raft = s.raft;
      if (a !== 'raft') s.raft = null;
      if ((yield* act(ctx, a)) !== 'stayed') {
        if (escort && a === 'travel') s.effects = s.effects.filter(e => e !== escort);
        break;
      }
      s.raft = raft;
      s.today.action = null;
      s.today.escorted = false;
    }
    s.trail = ['r203'];
  }
  // However you came to be here for the night, by air, by raft or blown by the wind (e054).
  if (s.hexMemory[s.hex]?.keep) yield* runSection(ctx, 'e061');
  yield* mountsAfter(ctx, a);
  if (isNorth(s.hex)) { s.trail = []; yield* runSection(ctx, 'e002'); }
  yield* night(ctx);
  if (a === 'rest' && !s.today.fought && !s.today.escaped) heal(ctx);
}
function* night(ctx: Ctx): Flow {
  yield* evening(ctx);
  yield* nightfall(ctx);
}

function heal(ctx: Ctx) {
  if (ctx.s.effects.some(e => e.type === 'e120')) return; // worn out by the desert
  const healed = ctx.s.party.filter(c => c.wounds > c.poison);
  for (const c of healed) c.wounds--;
  if (healed.length) say(ctx, 'r222', `A day of rest heals one wound: ${healed.map(c => (c.id === 'prince' ? 'you' : c.name)).join(', ')}.`);
}

/** Ends the game if the Prince has what it takes to win where he stands. */
function checkWin(ctx: Ctx) {
  const { s } = ctx, north = isNorth(s.hex);
  if (north && s.effects.some(e => e.type === 'e044' && e.untilDay >= s.day)) finish(ctx, true, 'You return to the Northlands with the gods behind you. The usurpers fall, and the throne is yours.');
  if (['0101', '1501'].includes(s.hex) && s.possessions.includes('e194')) finish(ctx, true, 'You stand in the north with the Royal Helm on your head, and are hailed as the rightful King of the Northlands.');
  if (north && s.possessions.includes('staff')) finish(ctx, true, 'You raise the Staff of Command. The whole Northlands obeys, and the throne is yours.');
  if (north && prince(s).gold >= 500) finish(ctx, true, 'You stand north of the Tragoth with 500 gold. You raise your force and take back your throne.');
}

/** Checks at every prompt whether the game is won. */
export function* watch(ctx: Ctx, flow: Flow): Flow {
  let a: Answer = null;
  for (;;) {
    const r = flow.next(a);
    if (r.done) return;
    wearSashes(ctx.s);
    checkWin(ctx);
    a = yield r.value;
  }
}

export function* playGame(ctx: Ctx, opts: StartOptions): Flow {
  yield* setUp(ctx, opts);
  yield* watch(ctx, (function* () { for (;;) yield* day(ctx); })());
}

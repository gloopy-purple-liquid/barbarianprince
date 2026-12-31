import { crashed, ended as endOf, record, started } from './record.ts';
import { clatter } from './sound.ts';
import { computed, signal, effect } from '@preact/signals';
import { playGame } from '../engine/day.ts';
import { ENGINE_VERSION, EngineError, Game, SaveVersionError, type Save, type StartOptions } from '../engine/game.ts';
import type { Answer, GameState, LogEntry, Prompt } from '../engine/types.ts';
import { sections } from '../engine/sections.ts';
import { pageTables } from './pages.ts';
import { spot, tablePage, type Spot } from './lookup.ts';

const SAVE = 'bp.save', LAST = 'bp.lastResult', AUTO = 'bp.autoRoll', KEY = 'bp.mapKey', SOUND = 'bp.sound';
/** Earlier versions that play exactly like this one: only the page or the words beside a choice have changed. */
const SAME_RULES: string[] = ['5c295a74c779', 'c4479a72432e'];
/** How a game stands, in short. After a change to the rules, a save goes on if playing it again ends up in the same place. */
function standing(g: Game) {
  const { day, hex, food, party, spareMounts, possessions } = g.state, people = party.map(c => [c.name, c.gold, c.wounds, c.endurance, c.skill, !!c.mount]);
  return JSON.stringify([day, hex, food, spareMounts.length, [...possessions].sort(), people, g.prompt.kind, g.prompt.sectionId]);
}
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
/** Shown when the browser refuses to store anything. */
export const cannotSave = signal(false);
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); cannotSave.value = false; } catch { cannotSave.value = true; } };

export const game = signal<Game | null>(null);
/** Goes up with every answer: the game object itself changes in place. */
export const turn = signal(0);
/** The player went back to the title page. The game waits. */
export const atTitle = signal(false);
export const trouble = signal<{ message: string; save: string } | null>(null);
export const autoRoll = signal(read(AUTO) !== 'off');
export const sound = signal(read(SOUND) !== 'off');
export const lastResult = signal<{ won: boolean; wits: number } | null>(parse(read(LAST)));
/** Log lines written since the last thing the player did. */
export const happened = signal<LogEntry[]>([]);
/** The sections opened by the player rather than by the game, in the order they were followed. */
export const path = signal<string[]>([]);
/** The last page of that path, if the player is reading for themselves. */
export const reading = computed(() => path.value.at(-1) ?? null);
/** Open a page. One already on the path is gone back to; the game's own page ends the detour. */
export function open(id: string) {
  const at = path.value.indexOf(id);
  path.value = id === gamePage.value ? [] : at < 0 ? [...path.value, id] : path.value.slice(0, at + 1);
}
/** The choice you are pointing at, whose column the page marks. `show`: pointed at with the mouse, so bring the table into view. */
export const weighing = signal<{ id: string; show: boolean } | null>(null);
/** The destination picked on the map, before setting out. */
export const target = signal<string | null>(null);

/** A page that stays up until the player goes on: a roll just read off a table, or the opening of the story. */
export const review = signal<{ section: string; spot: Spot | null; note?: string } | null>(null);

/** The dice are in the air. */
export const rolling = signal(false);
/** The dice the player last threw. */
export const thrown = signal<number[] | null>(null);

/** The last time a daily action was chosen: how many answers and log lines there were before it. */
let morning: { answers: number; log: number } | null = null;
/** The pages the game has turned to since the morning, the latest last. */
let visited: string[] = [];
/** The page a prompt belongs on: its own, unless the trail has gone on to a reference it is part of. */
const pageOf = (s: Readonly<GameState>, p: Prompt) => (p.kind === 'roll' ? tablePage(p) : sections[p.sectionId] ? p.sectionId : s.trail.at(-1) ?? p.sectionId);
/** Called at every prompt, also those answered by themselves. */
function note(g: Game) {
  const page = pageOf(g.state, g.prompt);
  if (g.prompt.kind === 'choose' && page === 'r203') {
    morning = { answers: g.save().answers.length, log: g.state.log.length };
    visited = [];
  }
  visited = [...new Set([...visited, ...g.state.trail, g.prompt.sectionId])].filter(id => id !== page && sections[id]).concat(page);
}

export const now = computed(() => { turn.value; const g = game.value; return g && { state: g.state, prompt: g.prompt, promptNo: g.promptNo, failed: g.failed, review: g.failed ? null : review.value, visited,
  // Everything that happens is logged, dice included, so an unchanged log means nothing has been given away.
  canTakeBack: !g.failed && !!morning && g.save().answers.length > morning.answers && g.state.log.length === morning.log }; });

/** The page the game is on. */
export const gamePage = computed(() => {
  const n = now.value;
  if (!n) return null;
  return n.review ? n.review.section : pageOf(n.state, n.prompt);
});

/** The page the marked result sends you to, if that is where the game goes next. */
export const leadsOn = computed(() => {
  const n = now.value, at = n?.review?.spot;
  if (!n || at?.row === undefined) return null;
  const next = toShow[0]?.section ?? pageOf(n.state, n.prompt), row = pageTables(n.review!.section)[at.table].rows[at.row], said = at.col === undefined ? row.slice(1).join(' ') : row[at.col];
  return next !== n.review!.section && said?.includes(next) ? next : null;
});

function parse<T>(text: string | null): T | null { try { return text ? JSON.parse(text) as T : null; } catch { return null; } }

/** A fight that has just ended stays on the table until the player goes on. */
const fought = signal<GameState['fight']>(null);
/** The player put the fight aside to read. */
export const battleShut = signal(false);
export const battle = computed(() => {
  const n = now.value, f = fought.value ?? (n?.state.result ? null : n?.state.fight);
  return n && !n.failed && f ? { ...f, done: !!fought.value } : null;
});

/** The player has seen the skull or the crown, and wants to look at the table again. */
export const mourned = signal(false);
export const ended = computed(() => { const n = now.value; return n && !n.failed && !battle.value && !mourned.value && (!n.state.result?.won || !n.review) ? n.state.result : null; });

function settled(g: Game, from: number) {
  mourned.value = false;
  note(g);
  // Bookkeeping rolls need no decision, so they can run by themselves.
  while (autoRoll.value && g.prompt.kind === 'roll' && g.prompt.bookkeeping) { g.answer(g.promptNo, null); note(g); }
  happened.value = g.state.log.slice(from);
  path.value = [];
  target.value = null;
  fought.value = null;
  if (!g.state.fight) battleShut.value = false;
  review.value = null;
  toShow = [];
  thrown.value = null;
  turn.value++;
  write(SAVE, JSON.stringify({ ...g.save(), standing: standing(g) }));
  if (g.state.result) {
    lastResult.value = { won: g.state.result.won, wits: g.state.witsBase };
    write(LAST, JSON.stringify(lastResult.value));
    record(endOf(g));
  }
}

const failed = (e: unknown) => {
  if (!(e instanceof EngineError)) throw e;
  console.error(e.cause);
  record(crashed(e, { ...e.save, answers: [...e.save.answers, e.attempted] }));
  turn.value++;
  trouble.value = { message: `${e.message}. Your game is saved up to the step before. Please send the save file along with a note of what you were doing.`, save: JSON.stringify({ ...e.save, attempted: e.attempted }) };
};

/** The story opens on e001, before anything is rolled. Not part of the save, so a reload does this too. */
function openStory() {
  review.value = { section: 'e001', spot: null, note: 'First, find your starting attributes (r202). Then you come back here for the story.' };
}

export function newGame(opts: StartOptions = {}) {
  const asked = new URLSearchParams(location.search).get('seed');
  const seed = asked !== null && /^\d+$/.test(asked) ? +asked : crypto.getRandomValues(new Uint32Array(1))[0];
  trouble.value = null;
  atTitle.value = false;
  morning = null;
  visited = [];
  try {
    const g = Game.start(seed, opts, playGame);
    game.value = g;
    settled(g, 0);
    record(started(g.save()));
    openStory();
  } catch (e) { failed(e); }
}

const verdict = (lost: boolean, made: boolean, total: number, need: number) =>
  `${lost ? (made ? 'You lose your way' : 'You keep your way') : made ? 'Something happens' : 'Nothing happens'}: ${total} is ${made ? `${need} or more` : `less than ${need}`}.`;

/** Pages still to be shown before the game goes on. */
let toShow: { section: string; spot: null; note: string }[] = [];
/** Events that came and went without asking anything. They get their page too, or they would be only a line in the list. */
function passedBy(g: Game, from: number, seen: string[]) {
  const here = pageOf(g.state, g.prompt), said = new Map<string, string[]>();
  for (const l of g.state.log.slice(from)) {
    // From e180 on they are possessions, and those are in the party sheet.
    if (!/^e(0|1[0-7])/.test(l.section) || l.section === here || seen.includes(l.section) || l.section === 'e001') continue;
    said.set(l.section, [...(said.get(l.section) ?? []), ...(l.roll ? [] : [l.text])]);
  }
  return [...said].filter(([, texts]) => texts.length).map(([section, texts]) => ({ section, spot: null, note: texts.join(' ') }));
}
/** What getting lost means for today (r205). The rules page itself comes up the first time in a game. */
function gotLost(g: Game, from: number): { note: string; first: boolean } | null {
  const is = (l: { section: string; text: string }) => l.section === 'r205' && /^You (are lost|find no way over the river)\./.test(l.text);
  const e = g.state.log.slice(from).find(is);
  if (!e) return null;
  const note = e.text.includes('river') ? 'You go no further today, and there is no event.'
    : g.state.today.flew ? 'You land, and you may drift off course first.' : 'You go no further today. But something may still happen, as if you had reached the hex you were heading for.';
  return { note, first: g.state.log.filter(is).length === 1 };
}

let last = -Infinity;
/** The second half of a double click. A submit event does not say whether it came from one, so there only the time counts. */
function tooSoon(event?: Event): boolean {
  const at = performance.now();
  if (event && !(event instanceof MouseEvent && event.detail < 2) && at - last < 300) return true;
  last = at;
  return false;
}
/**
 * Answer a prompt. The number says which prompt was on screen, so a late click cannot answer the next one;
 * the second half of a double click is dropped for the same reason.
 */
export function act(promptNo: number, a: Answer, event?: Event) {
  const g = game.value;
  if (!g || promptNo !== g.promptNo) return;
  if (tooSoon(event)) return;
  const fight = g.state.fight, seen = visited, from = g.state.log.length, p = g.prompt, before = structuredClone({ hex: g.state.hex, hexMemory: g.state.hexMemory });
  try {
    g.answer(promptNo, a);
    settled(g, from);
    // Show where the roll landed before anything else. Strikes are the exception: a fight has too many to stop for each.
    const e = g.state.log[from];
    if (p.kind === 'roll' && e?.roll) thrown.value = e.roll.dice;
    const at = p.kind === 'roll' && p.sectionId !== 'r220' && e?.roll ? spot(e.section, e.text, before, e.roll.total, p.line) : null;
    if (at) review.value = { section: tablePage(p as Prompt & { kind: 'roll' }), spot: at, ...(at.need === undefined ? {} : { note: verdict(!!(p as Prompt & { kind: 'roll' }).line, at.made!, e.roll!.total, at.need) }) };
    // The caravan stops: time to look at the map and read on.
    if (p.kind === 'roll' && p.sectionId === 'e001') review.value = { section: 'e001', spot: null, ...(e.roll!.total === 3 ? { note: 'The booklet says 0801, but the map draws the ruins in 0901. You are at the ruins.' } : {}) };
    const lost = gotLost(g, from);
    if (lost && review.value) review.value = { ...review.value, note: `${review.value.note ?? ''} ${lost.note}`.trim() };
    toShow = [...(lost?.first ? [{ section: 'r205', spot: null, note: `You are lost. ${lost.note}` }] : []), ...(g.state.result ? [] : passedBy(g, from, seen))];
    // An event that left no trace at all is still what the table sent you to.
    if (at?.row !== undefined && !g.state.result) {
      const row = pageTables(tablePage(p as Prompt & { kind: 'roll' }))[at.table].rows[at.row], id = (at.col === undefined ? row.at(-1) : row[at.col])!.trim();
      if (/^e\d{3}$/.test(id) && !visited.includes(id) && !g.state.log.slice(from).some(l => l.section === id)) toShow.unshift({ section: id, spot: null, note: 'This changes nothing for you here.' });
    }
    if (!review.value) review.value = toShow.shift() ?? null;
    if (fight && !battleShut.value && (g.state.fight !== fight || g.state.result)) fought.value = fight;
  } catch (e) { failed(e); }
}

/** Let the dice tumble for a moment, then roll. */
export function throwDice(promptNo: number, event: Event) {
  if (rolling.value || tooSoon(event)) return;
  const p = now.value!.prompt, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (sound.value && p.kind === 'roll') clatter(p.dice, still ? .4 : 1);
  if (still) return act(promptNo, null);
  const g = game.value;
  rolling.value = true;
  setTimeout(() => { rolling.value = false; if (game.value === g) act(promptNo, null); }, 700);
}

const turnPage = () => { review.value = toShow.shift() ?? null; thrown.value = null; };
export function goOn(event: Event) { if (!tooSoon(event)) turnPage(); }
export function leaveField(event: Event) { if (tooSoon(event)) return; fought.value = null; if (!review.value) thrown.value = null; }
/** The roll sends you to another section, and there is nothing more to read here: after a look at the result, the page turns by itself. */
export const turning = computed(() => (leadsOn.value && !now.value!.review!.note ? leadsOn.value : null));
effect(() => {
  // It waits while the player is reading something else.
  if (!turning.value || reading.value || atTitle.value || fought.value) return;
  const t = setTimeout(turnPage, 1600);
  return () => clearTimeout(t);
});

/** Back to r203, by replaying the game up to the choice. */
export function takeBack() {
  const g = game.value;
  if (!g || !morning || !now.value!.canTakeBack) return;
  const save = g.save(), before = Game.load({ ...save, answers: save.answers.slice(0, morning.answers) }, playGame);
  game.value = before;
  settled(before, before.state.log.length);
}

export function setSound(on: boolean) { sound.value = on; write(SOUND, on ? 'on' : 'off'); }
export function setAutoRoll(on: boolean) { autoRoll.value = on; write(AUTO, on ? 'on' : 'off'); }

export const keyOpen = signal(read(KEY) === 'open');
export function showKey(on: boolean) { keyOpen.value = on; write(KEY, on ? 'open' : 'shut'); }

export function resume() {
  visited = [];
  morning = null;
  toShow = [];
  path.value = [];
  target.value = review.value = fought.value = thrown.value = trouble.value = null;
  rolling.value = false;
  const text = read(SAVE);
  if (!text) return;
  try {
    const save = JSON.parse(text) as Save & { standing?: string }, older = save.version !== ENGINE_VERSION && !SAME_RULES.includes(save.version) && !!save.standing;
    if (older || SAME_RULES.includes(save.version)) save.version = ENGINE_VERSION;
    const g = Game.load({ ...save, answers: Array.isArray(save.answers) ? [] : save.answers }, playGame);
    try { for (const a of save.answers) { note(g); g.answer(g.promptNo, a); } } catch (e) { throw older ? new SaveVersionError('The rules have changed.', { cause: e }) : e; }
    if (older && standing(g) !== save.standing) throw new SaveVersionError('The rules have changed.');
    note(g);
    game.value = g;
    happened.value = g.state.log.slice(-3);
    if (!save.answers.length) openStory();
    turn.value++;
  } catch (e) {
    const playing = !!game.value;
    game.value = null; // or the next click would save this older game over the one that cannot be opened
    trouble.value = {
      message: playing ? 'This game was played on in another tab, by another version of this page. Load this page again to go on.'
        : e instanceof SaveVersionError ? 'Your saved game was made with an earlier version of the rules, so it cannot continue here.'
        : 'Your saved game could not be read.',
      save: text,
    };
  }
}

/** Errors on the page itself. Those of browser extensions are not ours. */
export const pageBroke = (e: unknown) => record(crashed(e, game.value?.save() ?? null));
addEventListener('error', e => { if (e.filename?.startsWith(location.origin)) pageBroke(e.error ?? e.message); });
addEventListener('unhandledrejection', e => { if (e.reason instanceof Error && e.reason.stack?.includes(location.origin)) pageBroke(e.reason); });

/** The game was played on in another tab: this one follows, or it would overwrite that with an older game. */
addEventListener('storage', e => {
  if (e.key === SAVE && e.newValue) resume();
  if (e.key === LAST) lastResult.value = parse(e.newValue);
});

export function download(text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = 'barbarian-prince-save.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

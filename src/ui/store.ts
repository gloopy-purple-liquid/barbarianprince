import { computed, signal } from '@preact/signals';
import { playGame } from '../engine/day.ts';
import { EngineError, Game, SaveVersionError, type Save, type StartOptions } from '../engine/game.ts';
import type { Answer, LogEntry } from '../engine/types.ts';

const SAVE = 'bp.save', LAST = 'bp.lastResult', AUTO = 'bp.autoRoll';
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
/** Shown when the browser refuses to store anything. */
export const cannotSave = signal(false);
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); cannotSave.value = false; } catch { cannotSave.value = true; } };

export const game = signal<Game | null>(null);
/** Goes up with every answer: the game object itself changes in place. */
export const turn = signal(0);
export const trouble = signal<{ message: string; save: string } | null>(null);
export const autoRoll = signal(read(AUTO) !== 'off');
export const lastResult = signal<{ won: boolean; wits: number } | null>(parse(read(LAST)));
/** Log lines written since the last thing the player did. */
export const happened = signal<LogEntry[]>([]);
/** A section opened by the player rather than by the game. */
export const reading = signal<string | null>(null);
/** The destination picked on the map, before setting out. */
export const target = signal<string | null>(null);

export const now = computed(() => { turn.value; const g = game.value; return g && { state: g.state, prompt: g.prompt, promptNo: g.promptNo, failed: g.failed }; });

function parse<T>(text: string | null): T | null { try { return text ? JSON.parse(text) as T : null; } catch { return null; } }

function settled(g: Game, from: number) {
  // Bookkeeping rolls need no decision, so they can run by themselves.
  while (autoRoll.value && g.prompt.kind === 'roll' && g.prompt.bookkeeping) g.answer(g.promptNo, null);
  happened.value = g.state.log.slice(from);
  reading.value = null;
  target.value = null;
  turn.value++;
  write(SAVE, JSON.stringify(g.save()));
  if (g.state.result) {
    lastResult.value = { won: g.state.result.won, wits: g.state.witsBase };
    write(LAST, JSON.stringify(lastResult.value));
  }
}

const failed = (e: unknown) => {
  if (!(e instanceof EngineError)) throw e;
  console.error(e.cause);
  turn.value++;
  trouble.value = { message: `${e.message}. Your game is saved up to the step before. Please send the save file along with a note of what you were doing.`, save: JSON.stringify({ ...e.save, attempted: e.attempted }) };
};

export function newGame(opts: StartOptions = {}) {
  const asked = new URLSearchParams(location.search).get('seed');
  const seed = asked !== null && /^\d+$/.test(asked) ? +asked : crypto.getRandomValues(new Uint32Array(1))[0];
  trouble.value = null;
  try {
    const g = Game.start(seed, opts, playGame);
    game.value = g;
    settled(g, 0);
  } catch (e) { failed(e); }
}

let last = -Infinity;
/**
 * Answer a prompt. The number says which prompt was on screen, so a late click cannot answer the next one;
 * the second half of a double click is dropped for the same reason.
 */
export function act(promptNo: number, a: Answer, event?: Event) {
  const g = game.value, at = performance.now();
  if (!g || promptNo !== g.promptNo) return;
  // A submit event does not say whether it came from a double click, so there only the time counts.
  if (event && !(event instanceof MouseEvent && event.detail < 2) && at - last < 300) return;
  last = at;
  const from = g.state.log.length;
  try { g.answer(promptNo, a); settled(g, from); } catch (e) { failed(e); }
}

export function setAutoRoll(on: boolean) { autoRoll.value = on; write(AUTO, on ? 'on' : 'off'); }

export function resume() {
  const text = read(SAVE);
  if (!text) return;
  try {
    const save = JSON.parse(text) as Save;
    const g = Game.load(save, playGame);
    game.value = g;
    happened.value = g.state.log.slice(-3);
    turn.value++;
  } catch (e) {
    trouble.value = {
      message: e instanceof SaveVersionError ? 'Your saved game was made with an earlier version of the rules, so it cannot continue here.' : 'Your saved game could not be read.',
      save: text,
    };
  }
}

export function download(text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = 'barbarian-prince-save.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

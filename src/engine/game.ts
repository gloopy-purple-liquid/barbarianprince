import { GameOver, type Ctx } from './flow.ts';
import { seededRng } from './rng.ts';
import { newState } from './state.ts';
import type { Answer, Flow, GameState, ManualEdit, Prompt } from './types.ts';
import { allHexes } from './board.ts';
import { tables } from './tables.ts';

declare const __ENGINE_VERSION__: string;
export const ENGINE_VERSION = typeof __ENGINE_VERSION__ === 'undefined' ? 'dev' : __ENGINE_VERSION__;

export interface StartOptions { wits?: number }
export interface Save { version: string; seed: number; opts: StartOptions; answers: Answer[] }
export type Root = (ctx: Ctx, opts: StartOptions) => Flow;

export class SaveVersionError extends Error {}
export class EngineError extends Error {
  readonly save: Save;
  readonly attempted: Answer;
  constructor(cause: unknown, save: Save, attempted: Answer) {
    super('The game hit a bug: ' + (cause instanceof Error ? cause.message : String(cause)), { cause });
    this.save = save;
    this.attempted = attempted;
  }
}

/**
 * Runs the rules as one long generator that stops at each prompt.
 * A save is the seed and the answers; loading plays them again.
 */
export class Game {
  prompt!: Prompt;
  promptNo = 0;
  /** Set by a bug in the rules. The flow is dead, so no more answers are taken. */
  failed = false;
  private readonly ctx: Ctx;
  private readonly flow: Flow;
  private readonly answers: Answer[] = [];
  private readonly seed: number;
  private readonly opts: StartOptions;

  private constructor(seed: number, opts: StartOptions, root: Root) {
    this.seed = seed;
    this.opts = opts;
    this.ctx = { s: newState(), rng: seededRng(seed) };
    this.flow = root(this.ctx, opts);
    this.step(null);
  }

  static start(seed: number, opts: StartOptions, root: Root): Game {
    return new Game(seed, opts, root);
  }

  static load(save: Save, root: Root): Game {
    if (save?.version !== ENGINE_VERSION || !Array.isArray(save.answers)) throw new SaveVersionError('This game was saved by a different version.');
    const g = new Game(save.seed, save.opts, root);
    for (const a of save.answers) g.answer(g.promptNo, a);
    return g;
  }

  get state(): Readonly<GameState> { return this.ctx.s; }

  save(): Save {
    return { version: ENGINE_VERSION, seed: this.seed, opts: this.opts, answers: [...this.answers] };
  }

  /** Answers for a prompt that has already gone by (a double click) are ignored. */
  answer(promptNo: number, a: Answer) {
    if (this.failed || promptNo !== this.promptNo) return;
    const problem = invalid(this.prompt, a, this.ctx.s);
    if (problem) throw new Error(`${JSON.stringify(a)} is not a valid answer: ${problem}`);
    this.step(a);
    this.answers.push(a);
  }

  private step(a: Answer) {
    try {
      const r = this.flow.next(a);
      this.prompt = r.done ? { kind: 'over', sectionId: 'e001' } : r.value;
    } catch (e) {
      if (!(e instanceof GameOver)) {
        this.failed = true;
        throw new EngineError(e, this.save(), a);
      }
      this.prompt = { kind: 'over', sectionId: 'e001' };
    }
    this.promptNo++;
  }
}

/** Says what is wrong with an answer, or null. */
export function invalid(p: Prompt, a: Answer, s: Readonly<GameState>): string | null {
  switch (p.kind) {
    case 'over': return 'the game has ended';
    case 'roll': return a === null ? null : 'rolls take no answer';
    case 'choose': {
      const o = p.options.find(o => o.id === a);
      return !o ? 'no such option' : o.disabled ?? null;
    }
    case 'amount':
      return typeof a === 'number' && Number.isInteger(a) && a >= p.min && a <= p.max ? null : `needs a whole number from ${p.min} to ${p.max}`;
    case 'hex': return p.hexes.some(h => h.id === a) || (a === 'stop' && p.canStop) ? null : 'you cannot go there';
    case 'match': return a === 'escape' ? (p.canEscape ? null : 'you cannot escape') : invalidMatch(p, a);
    case 'manual': return invalidEdit(a, s);
  }
}

/** r220b: everyone faces someone, and you strike at someone you are facing. */
export function invalidMatch(p: Extract<Prompt, { kind: 'match' }>, a: Answer): string | null {
  if (typeof a !== 'object' || a === null) return 'needs a target for everyone';
  const m = a as Record<string, string>, ours = p.ours.map(c => c.id), theirs = p.theirs.map(c => c.id);
  if (!ours.every(id => theirs.includes(m[id])) || !theirs.every(id => ours.includes(m[id]))) return 'needs a target for everyone';
  if (theirs.length >= ours.length) {
    if (!ours.every(id => theirs.some(t => m[t] === id))) return 'each of your characters must face an enemy';
    if (!ours.every(id => m[m[id]] === id)) return 'you can only strike at an enemy you are facing';
  } else {
    if (!theirs.every(t => ours.some(id => m[id] === t))) return 'each enemy must face one of your characters';
    if (!theirs.every(t => m[m[t]] === t)) return 'enemies strike at someone who is facing them';
  }
  return null;
}

function invalidEdit(a: Answer, s: Readonly<GameState>): string | null {
  if (typeof a !== 'object' || a === null) return 'needs a list of changes';
  const e = a as ManualEdit;
  const whole = (n: unknown, min: number, max = 9999) => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
  if (e.gold !== undefined && (!whole(e.gold, -9999) || s.party[0].gold + e.gold < 0)) return 'gold cannot go below zero';
  if (e.food !== undefined && (!whole(e.food, -9999) || s.food + e.food < 0)) return 'food cannot go below zero';
  if (e.day !== undefined && !whole(e.day, s.day, 70)) return `the day must be from ${s.day} to 70`;
  if (e.hex !== undefined && !allHexes.includes(e.hex)) return 'no such hex';
  if (e.addMounts !== undefined && !whole(e.addMounts, 0, 50)) return 'mounts must be 0 to 50';
  const ids = s.party.map(c => c.id);
  if (e.remove?.some(id => id === 'prince' || !ids.includes(id))) return 'no such follower';
  if (Object.entries(e.wounds ?? {}).some(([id, n]) => { const c = s.party.find(c => c.id === id); return !c || !whole(n, -c.wounds); })) return 'wounds cannot go below zero';
  if (e.possessionsRemove?.some(id => !s.possessions.includes(id))) return 'you do not have that possession';
  if (e.add?.some(c => !c.name || !whole(c.skill, 0, 12) || !whole(c.endurance, 1, 20) || !(c.wage === undefined || whole(c.wage, 0, 20)))) return 'a new follower needs a name, combat skill and endurance';
  const f = e.fight;
  if (f && (!f.name || !whole(f.count, 1, 30) || !whole(f.skill, 0, 12) || !whole(f.endurance, 1, 20) || !(String(f.wealth) in tables.treasure)
    || !['weSurprise', 'weFirst', 'theyFirst', 'theySurprise'].includes(f.start))) return 'the fight needs a name, 1 to 30 enemies, combat skill and endurance';
  return null;
}

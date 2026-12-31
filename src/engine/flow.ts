// The building blocks every rule is written with.
import type { Encounter } from './refs.ts';
import type { Flow, GameState, HexId, Mod, Option, Reads, Strike } from './types.ts';

export interface Rng { die(): number }
export interface Ctx {
  s: GameState;
  rng: Rng;
  /** Who an event is about, when it sends you on to another section (e053, e072). */
  band?: Encounter;
  /** Before which lord an audience takes place, if not here (e042, e130). */
  place?: HexId;
  /** Days it takes to bring you to their jail, if they arrest you (e130). */
  march?: number;
  /** What counts on every roll of today's attempt to get an audience (r211). */
  standing?: Mod[];
  /** You came to this house to raid it (e009). */
  raid?: boolean;
}

/** Thrown to stop every rule in progress once the game is decided. */
export class GameOver extends Error {}

/** Thrown when nothing more can happen today: you are locked up, enslaved, out of your mind, or lying dead for now. */
export class DayEnds extends Error {}

export function finish(ctx: Ctx, won: boolean, reason: string): never {
  ctx.s.result = { won, reason };
  say(ctx, won ? 'r203' : 'r221', reason);
  throw new GameOver(reason);
}

export const LAST_DAY = 70;
/** Days that go by at one stroke. */
export function passDays(ctx: Ctx, n: number) {
  if (ctx.s.day + n > LAST_DAY) { ctx.s.day = LAST_DAY; finish(ctx, false, 'Ten weeks have passed. The usurpers keep your throne.'); }
  ctx.s.day += n;
}

export function say(ctx: Ctx, section: string, text: string) {
  ctx.s.log.push({ day: ctx.s.day, section, text });
}

export interface RollOptions { section: string; mods?: Mod[]; bookkeeping?: boolean; reads?: Reads; strike?: Strike }
/** The die picks a row of the first table on the page. */
export const FIRST: Reads = { table: 0 };
export interface Rolled { dice: number[]; total: number }

export function* roll(ctx: Ctx, dice: 1 | 2 | 3, purpose: string, o: RollOptions): Flow<Rolled> {
  const mods = (o.mods ?? []).filter(m => m.value !== 0), about = { ...(o.reads ? { reads: o.reads } : {}), ...(o.strike ? { strike: o.strike } : {}) };
  yield { kind: 'roll', sectionId: o.section, dice, purpose, bookkeeping: o.bookkeeping ?? false, mods, ...about };
  const d = Array.from({ length: dice }, () => ctx.rng.die());
  const total = [...d, ...mods.map(m => m.value)].reduce((a, b) => a + b, 0);
  ctx.s.log.push({ day: ctx.s.day, section: o.section, text: purpose, roll: { dice: d, mods, total, ...about } });
  return { dice: d, total };
}

export function* choose(_ctx: Ctx, section: string, text: string, options: Option[]): Flow<string> {
  return (yield { kind: 'choose', sectionId: section, text, options }) as string;
}

export const confirm = function* (ctx: Ctx, section: string, text: string, yes: string, no: string): Flow<boolean> {
  return (yield* choose(ctx, section, text, [{ id: 'yes', label: yes }, { id: 'no', label: no }])) === 'yes';
};

export function* amount(_ctx: Ctx, section: string, text: string, min: number, max: number, suggested?: number): Flow<number> {
  if (max <= min) return min;
  return (yield { kind: 'amount', sectionId: section, text, min, max, ...(suggested === undefined ? {} : { suggested: Math.min(max, Math.max(min, suggested)) }) }) as number;
}

/** One die against a number to reach. */
export function* atLeast(ctx: Ctx, section: string, n: number, question: string, mods: Mod[] = []): Flow<boolean> {
  const words = n >= 6 ? '6' : n === 5 ? '5 or 6' : `${n} or more`;
  return (yield* roll(ctx, 1, `${question} ${words}: yes`, { section, mods })).total >= n;
}
/** One die to pick from six outcomes, read off the first table of the page unless another is given, or none (null). */
export function* oneOf<T>(ctx: Ctx, section: string, question: string, six: T[], table: number | null = 0): Flow<T> {
  return six[(yield* roll(ctx, 1, question, { section, ...(table === null ? {} : { reads: { table } }) })).total - 1];
}

/** Follow a reference: the UI shows the trail and turns to the last section. */
export function turnTo(ctx: Ctx, section: string) {
  if (ctx.s.trail.at(-1) !== section) ctx.s.trail.push(section);
}

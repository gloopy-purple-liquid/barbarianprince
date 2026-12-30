// The building blocks every rule is written with.
import type { Flow, GameState, Mod, Option } from './types.ts';

export interface Rng { die(): number }
export interface Ctx { s: GameState; rng: Rng }

/** Thrown to stop every rule in progress once the game is decided. */
export class GameOver extends Error {}

export function finish(ctx: Ctx, won: boolean, reason: string): never {
  ctx.s.result = { won, reason };
  say(ctx, won ? 'r203' : 'r221', reason);
  throw new GameOver(reason);
}

export function say(ctx: Ctx, section: string, text: string) {
  ctx.s.log.push({ day: ctx.s.day, section, text });
}

export interface RollOptions { section: string; mods?: Mod[]; bookkeeping?: boolean; line?: string }
export interface Rolled { dice: number[]; total: number }

export function* roll(ctx: Ctx, dice: 1 | 2 | 3, purpose: string, o: RollOptions): Flow<Rolled> {
  const mods = (o.mods ?? []).filter(m => m.value !== 0);
  yield { kind: 'roll', sectionId: o.section, dice, purpose, bookkeeping: o.bookkeeping ?? false, mods, ...(o.line ? { line: o.line } : {}) };
  const d = Array.from({ length: dice }, () => ctx.rng.die());
  const total = [...d, ...mods.map(m => m.value)].reduce((a, b) => a + b, 0);
  ctx.s.log.push({ day: ctx.s.day, section: o.section, text: purpose, roll: { dice: d, mods, total } });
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

/** Follow a reference: the UI shows the trail and turns to the last section. */
export function turnTo(ctx: Ctx, section: string) {
  if (ctx.s.trail.at(-1) !== section) ctx.s.trail.push(section);
}

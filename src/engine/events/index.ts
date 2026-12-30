import { roll, turnTo, type Ctx } from '../flow.ts';
import { manualSection } from '../manual.ts';
import { theft } from '../town.ts';
import { tables } from '../tables.ts';
import type { Flow, Outcome } from '../types.ts';
import { e002 } from './encounters.ts';

/** Sections that are automated. Everything else opens the by-hand panel. */
export const handlers: Record<string, (ctx: Ctx) => Flow<Outcome>> = { e002, r209: theft };

export function* runSection(ctx: Ctx, id: string): Flow<Outcome> {
  turnTo(ctx, id);
  const six = tables.refs[id];
  if (six) {
    const { total } = yield* roll(ctx, 1, `Which event? (${id})`, { section: 'r231' });
    return yield* runSection(ctx, six[total - 1]);
  }
  return yield* (handlers[id] ?? ((c: Ctx) => manualSection(c, id)))(ctx);
}

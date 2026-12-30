import { roll, turnTo, type Ctx } from '../flow.ts';
import { manualSection } from '../manual.ts';
import { theft } from '../town.ts';
import { tables } from '../tables.ts';
import type { Flow, Outcome } from '../types.ts';
import { e002, e003, e004, e005, e006, e007, e008, e018, e022, e050, e051, e052, e128 } from './encounters.ts';
import { e075, e078, e079 } from './hazards.ts';

/** Sections that are automated. Everything else opens the by-hand panel. */
export const handlers: Record<string, (ctx: Ctx) => Flow<Outcome>> = {
  e002, e003, e004, e005, e006, e007, e008, e018, e022, e050, e051, e052, e075, e078, e079, e128, r209: theft,
};

export function* runSection(ctx: Ctx, id: string): Flow<Outcome> {
  turnTo(ctx, id);
  const six = tables.refs[id];
  if (six) {
    const { total } = yield* roll(ctx, 1, `Which event? (${id})`, { section: 'r231' });
    return yield* runSection(ctx, six[total - 1]);
  }
  return yield* (handlers[id] ?? ((c: Ctx) => manualSection(c, id)))(ctx);
}

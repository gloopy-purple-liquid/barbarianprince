import type { Ctx } from './flow.ts';
import { manualSection } from './manual.ts';
import type { Flow } from './types.ts';

export function* hireAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r210'); }
export function* newsAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r209'); }
export function* audienceAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r211'); }
export function* offeringAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r212'); }
export function* ruinsAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r208'); }
export function* cacheAction(ctx: Ctx): Flow { yield* manualSection(ctx, 'r214'); }

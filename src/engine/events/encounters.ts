// Events about meeting people: e002 to e008, e018, e022, e050 to e052 and e128.
import { say, roll, type Ctx } from '../flow.ts';
import { allMounted } from '../party.ts';
import { encounter } from '../refs.ts';
import type { Flow, Outcome } from '../types.ts';
import { make, makeMany, mod } from './build.ts';

export function* e002(ctx: Ctx): Flow<Outcome> {
  const { s } = ctx, border = s.hex === '0101' || s.hex === '1501';
  const { total } = yield* roll(ctx, 1, 'Do the royal guardsmen find you? 1 or more: yes', { section: 'e002', mods: [mod('booklet', -3), mod('Ogon or Weshor', border ? 1 : 0)] });
  if (total < 1) return 'done';
  return yield* guardsmen(ctx);
}
/** The guardsmen themselves, once it is certain that they come. */
export function* guardsmen(ctx: Ctx): Flow<Outcome> {
  const { total: n } = yield* roll(ctx, 1, 'How many guardsmen?', { section: 'e002' });
  say(ctx, 'e002', `${n} royal guardsm${n === 1 ? 'an rides' : 'en ride'} toward you.`);
  const foes = makeMany(n, i => make(ctx, `Guardsman ${i}`, 'human', 5, 4, 4, true));
  return yield* encounter(ctx, { section: 'e002', foes }, { dieMods: o => (o === 'evade' ? [mod('all mounted', allMounted(ctx.s) ? 1 : 0)] : []) });
}

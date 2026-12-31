import { hexInfo } from '../board.ts';
import { eventHex } from '../places.ts';
import { roll, turnTo, type Ctx } from '../flow.ts';
import { theft } from '../town.ts';
import { tables } from '../tables.ts';
import type { Flow, Outcome } from '../types.ts';
import { e002, e003, e004, e005, e006, e007, e008, e018, e022, e050, e051, e052, e128 } from './encounters.ts';
import { e075, e078, e079 } from './hazards.ts';
import { e024, e035, e060, e061, e062, e063 } from './captivity.ts';
import {
  e009, e010, e011, e012, e013, e014, e015, e016, e017, e019, e020, e021, e023, e025, e048, e049, e053, e054, e055, e056,
  e057, e058, e069, e071, e072, e073, e074, e076, e077, e080, e081, e082, e083, e084, e094, e098, e099, e100, e101, e118,
  e129, e164,
} from './meetings.ts';
import { e059, e064, e065, e066, e067, e068, e070, e165, e166 } from './places.ts';
import {
  e026, e027, e028, e029, e030, e031, e032, e033, e034, e036, e037, e038, e039, e040, e041, e042, e043, e044, e045, e046,
  e047, e131, e132, e133, e134, e135, e136, e137, e138, e139, e140, e141, e142, e147, e188, e195,
} from './delves.ts';
import { e102, e103, e104, e105, e106, e107, e108, e109, e110, e111, e112, e113, e114, e115, e116, e117 } from './sky.ts';
import { e085, e086, e087, e088, e089, e090, e091, e092, e093, e095, e096, e097, e119, e120, e121, e122, e123, e124, e125, e126, e127, r230 } from './perils.ts';
import { e130, e143, e144, e145, e146, e148, e149, e150, e151, e152, e153, e154, e155, e156, e158, e159, e160, e161, e162, e163 } from './lords.ts';

/** Every section that can happen to you. */
export const handlers: Record<string, (ctx: Ctx) => Flow<Outcome>> = {
  e002, e003, e004, e005, e006, e007, e008, e009, e010, e011, e012, e013, e014, e015, e016, e017,
  e018, e019, e020, e021, e022, e023, e024, e025, e026, e027, e028, e029, e030, e031, e032, e033,
  e034, e035, e036, e037, e038, e039, e040, e041, e042, e043, e044, e045, e046, e047, e048, e049,
  e050, e051, e052, e053, e054, e055, e056, e057, e058, e059, e060, e061, e062, e063, e064, e065,
  e066, e067, e068, e069, e070, e071, e072, e073, e074, e075, e076, e077, e078, e079, e080, e081,
  e082, e083, e084, e085, e086, e087, e088, e089, e090, e091, e092, e093, e094, e095, e096, e097,
  e098, e099, e100, e101, e102, e103, e104, e105, e106, e107, e108, e109, e110, e111, e112, e113,
  e114, e115, e116, e117, e118, e119, e120, e121, e122, e123, e124, e125, e126, e127, e128, e129,
  e130, e131, e132, e133, e134, e135, e136, e137, e138, e139, e140, e141, e142, e143, e144, e145,
  e146, e147, e148, e149, e150, e151, e152, e153, e154, e155, e156, e158, e159, e160, e161, e162,
  e163, e164, e165, e166, e188, e195, r230,
  r209: theft,
  r281: ctx => travelLine(ctx),
};
/** r281: another event for the terrain you are in. */
function* travelLine(ctx: Ctx): Flow<Outcome> {
  const { terrain } = hexInfo(eventHex(ctx.s)), { total } = yield* roll(ctx, 1, `Which event? (${terrain})`, { section: 'r207', reads: { row: terrain } });
  return yield* runSection(ctx, tables.travel[terrain].refs[total - 1]);
}

export function* runSection(ctx: Ctx, id: string): Flow<Outcome> {
  turnTo(ctx, id);
  const six = tables.refs[id];
  if (six) {
    const { total } = yield* roll(ctx, 1, `Which event? (${id})`, { section: 'r231', reads: { row: id } });
    return yield* runSection(ctx, six[total - 1]);
  }
  if (!handlers[id]) throw new Error(`no event ${id}`);
  return yield* handlers[id](ctx);
}

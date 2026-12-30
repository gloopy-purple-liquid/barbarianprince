// Which town, castle, temple or ruin is here, printed on the map or found on the way.
import { hexInfo } from './board.ts';
import type { GameState, HexId, Hidden, HexMemory, Site } from './types.ts';

export const memory = (s: GameState, h: HexId = s.hex): HexMemory => (s.hexMemory[h] ??= {});
/** Something found here that is not on the printed map. */
export const hiddenAt = (s: GameState, h: HexId = s.hex): Hidden | undefined => s.hexMemory[h]?.hidden;
export function siteOf(s: GameState, h: HexId = s.hex): Site | undefined {
  const hidden = hiddenAt(s, h);
  return hexInfo(h).site ?? (hidden?.open ? hidden.site : undefined);
}
/** In a town, castle or temple. */
export const settled = (s: GameState, h: HexId = s.hex) => ['town', 'castle', 'temple'].includes(siteOf(s, h) ?? '');

/** Taken somewhere by others, not by travelling. */
export function transport(s: GameState, to: HexId) {
  Object.assign(s, { hex: to, acrossRiver: null, blocked: null, raft: null, cameFrom: s.hex === to ? s.cameFrom : null });
  memory(s, to).visited = true;
}

/** Where an event takes place: lost on the edge of a hex, you count as being in it (r205). */
export const eventHex = (s: GameState): HexId => s.today.lost ?? s.hex;

// Which town, castle, temple or ruin is here, printed on the map or found on the way.
import { hexInfo } from './board.ts';
import type { GameState, HexId, Hidden, HexMemory, Site } from './types.ts';

export const memory = (s: GameState, h: HexId = s.hex): HexMemory => (s.hexMemory[h] ??= {});
/** Something found here that is not on the printed map. */
export const hiddenAt = (s: GameState, h: HexId = s.hex): Hidden | undefined => s.hexMemory[h]?.hidden;
export function siteOf(s: GameState, h: HexId = s.hex): Site | undefined {
  const hidden = hiddenAt(s, h);
  if (s.hexMemory[h]?.abandoned) return undefined; // no longer a temple (r212)
  return hexInfo(h).site ?? (hidden?.open ? hidden.site : undefined);
}
/** In a town, castle or temple. */
export const settled = (s: GameState, h: HexId = s.hex) => ['town', 'castle', 'temple'].includes(siteOf(s, h) ?? '');

/** Halflings remember bloodshed, and whoever ran from their town (e070). */
export const disliked = (s: GameState) => hiddenAt(s)?.id === 'e070' && !!memory(s).shunned;

/** Taken somewhere by others, not by travelling. */
export function transport(s: GameState, to: HexId) {
  leaveBehind(s, to);
  Object.assign(s, { hex: to, acrossRiver: null, blocked: null, raft: null, cameFrom: s.hex === to ? s.cameFrom : null });
  memory(s, to).visited = true;
}

/** What holds only for the hex you were in: the flood around you (e092), and the hex you failed to enter (r205). */
export function leaveBehind(s: GameState, to: HexId) {
  if (to !== s.hex) Object.assign(s.today, { stranded: false, lost: null });
}

/** Why you cannot travel, escape or follow, for an option in a list (e092). */
export const flooded = (s: GameState) => (s.today.stranded ? { disabled: 'There is water all around.' } : {});

/** Where an event takes place: lost on the edge of a hex, you count as being in it (r205). */
export const eventHex = (s: GameState): HexId => s.today.lost ?? s.hex;

import { itemName, sections } from '../engine/sections.ts';
import type { GameState, Hidden, HexId } from '../engine/types.ts';

/** The models that can stand on the map, as files in public/minis, and what the map key calls them. */
export const PIECES = {
  chest: 'Your cache', treasure: 'Treasure to look for', mines: 'Mines', town: 'Hidden town', 'elf-town': 'Elven town', 'halfling-town': 'Halfling town', 'elf-castle': 'Elven castle',
  'wizard-tower': 'Wizard’s tower', temple: 'Secret temple', ruins: 'Hidden ruins', 'goblin-keep': 'Goblin keep', arch: 'Arch of Travel', gateway: 'Gateway to Darkness', 'eagle-lair': 'Eagle lair', barred: 'No way back', raft: 'Your raft',
};
export type Piece = keyof typeof PIECES;
const FOUND: Record<string, Piece> = { e059: 'mines', e064: 'ruins', e065: 'town', e066: 'temple', e068: 'wizard-tower', e070: 'halfling-town', e165: 'elf-town', e166: 'elf-castle' };
const SITES: Record<Hidden['site'], Piece> = { town: 'town', castle: 'elf-castle', temple: 'temple', ruins: 'ruins' };
export interface Mark { hex: HexId; pieces: Piece[]; notes: string[]; /** Gold hidden here. */ gold: number }

/** e166 is headed "Elven Fortress", but its text and e072 say castle, and so does the map key.
 *  What stands on your map: caches, treasure you heard of, places you found, and where you cannot go back. */
export function marks(s: Readonly<Pick<GameState, 'hexMemory'>>): Mark[] {
  const out: Mark[] = [];
  for (const [hex, m] of Object.entries(s.hexMemory)) {
    const found: [Piece, string][] = [];
    for (const c of m.caches ?? []) found.push(['chest', `your cache: ${[...(c.gold ? [`${c.gold} gold`] : []), ...c.items.map(itemName)].join(', ')}`]);
    if (m.hidden) found.push([FOUND[m.hidden.id] ?? SITES[m.hidden.site], `${m.hidden.id === 'e166' ? PIECES['elf-castle'] : sections[m.hidden.id].title}${m.hidden.open ? '' : ', guarded'}`]);
    if (m.keep) found.push(['goblin-keep', 'the Goblin King’s keep']);
    if (m.arch) found.push(['arch', sections.e045.title]);
    if (m.portal) found.push(['gateway', sections.e046.title]);
    if (m.lair) found.push(['eagle-lair', 'an eagle lair']);
    if (m.secret) found.push(m.secret === 'mines' ? ['mines', 'the ancient mines you were told of'] : ['halfling-town', 'the halfling village you were told of']);
    for (const c of m.clues ?? []) found.push(['treasure', `a treasure to search for (${c})`]);
    if (m.barred) found.push(['barred', 'you may not come back here']);
    if (found.length) out.push({ hex, pieces: [...new Set(found.map(f => f[0]))], notes: found.map(f => f[1]), gold: (m.caches ?? []).reduce((n, c) => n + c.gold, 0) });
  }
  return out;
}

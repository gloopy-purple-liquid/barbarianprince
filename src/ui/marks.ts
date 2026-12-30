import { itemName, sections } from '../engine/sections.ts';
import type { GameState, HexId } from '../engine/types.ts';

export type Sign = 'cache' | 'clue' | 'place' | 'barred';
export interface Mark { hex: HexId; sign: Sign; notes: string[]; /** Gold hidden here. */ gold: number }

/** What you would pencil on your map: caches, treasure you heard of, places you found, and where you cannot go back. */
export function marks(s: Readonly<Pick<GameState, 'hexMemory'>>): Mark[] {
  const out: Mark[] = [];
  for (const [hex, m] of Object.entries(s.hexMemory)) {
    const found: [Sign, string][] = [];
    for (const c of m.caches ?? []) found.push(['cache', `your cache: ${[...(c.gold ? [`${c.gold} gold`] : []), ...c.items.map(itemName)].join(', ')}`]);
    for (const c of m.clues ?? []) found.push(['clue', `a treasure to search for (${c})`]);
    if (m.secret) found.push(['clue', m.secret === 'mines' ? 'the ancient mines you were told of' : 'the halfling village you were told of']);
    if (m.hidden) found.push(['place', `${sections[m.hidden.id].title}${m.hidden.open ? '' : ', guarded'}`]);
    if (m.keep) found.push(['place', 'the Goblin King’s keep']);
    if (m.arch) found.push(['place', sections.e045.title]);
    if (m.portal) found.push(['place', sections.e046.title]);
    if (m.lair) found.push(['place', 'an eagle lair']);
    if (m.barred) found.push(['barred', 'you may not come back here']);
    if (found.length) out.push({ hex, sign: found[0][0], notes: found.map(f => f[1]), gold: (m.caches ?? []).reduce((n, c) => n + c.gold, 0) });
  }
  return out;
}

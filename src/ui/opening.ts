import type { GameState, Prompt } from '../engine/types.ts';

/** Where the caravan took you: the die, or undefined while you are still on the way. */
export const caravan = (s: Readonly<GameState>) => s.log.find(l => l.section === 'e001' && l.roll)?.roll!.total;

/** e001 is told in three parts: before your character, before the caravan roll, and after it. */
export const paragraphsTold = (s: Readonly<GameState>, p: Prompt) => (caravan(s) !== undefined ? Infinity : p.sectionId === 'e001' ? 2 : 1);

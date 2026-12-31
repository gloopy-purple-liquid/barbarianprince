import type { Ctx } from '../flow.ts';
import { newHorse, newId } from '../party.ts';
import { newCharacter } from '../state.ts';
import type { Character, Mod } from '../types.ts';

/** Create a character met in an event. */
export function make(ctx: Ctx, name: string, kind: string, skill: number, endurance: number, wealth: number, mounted = false): Character {
  return newCharacter(newId(ctx.s, 'c'), name, kind, skill, endurance, { wealth, mount: mounted ? newHorse(ctx.s) : null });
}
export const makeMany = (n: number, f: (i: number) => Character) => Array.from({ length: n }, (_, i) => f(i + 1));
export const mod = (label: string, value: number): Mod => ({ label, value });

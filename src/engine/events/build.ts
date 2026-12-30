import type { Ctx } from '../flow.ts';
import { newHorse, newId } from '../party.ts';
import type { Character, Mod } from '../types.ts';

/** Create a character met in an event. */
export function make(ctx: Ctx, name: string, kind: string, skill: number, endurance: number, wealth: number, mounted = false): Character {
  return {
    id: newId(ctx.s, 'c'), name, kind, skill, endurance, wounds: 0, poison: 0, wealth, gold: 0, mount: mounted ? newHorse(ctx.s) : null,
    starvedDays: 0, terms: { type: 'free' }, guide: false,
  };
}
export const makeMany = (n: number, f: (i: number) => Character) => Array.from({ length: n }, (_, i) => f(i + 1));
export const mod = (label: string, value: number): Mod => ({ label, value });

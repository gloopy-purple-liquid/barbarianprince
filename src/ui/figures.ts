import type { Character } from '../engine/types.ts';

/** Kinds with a figure under another name. Every other kind is the name of its figure. */
const KINDS: Record<string, string> = { hobgoblin: 'orc', magician: 'wizard', priestess: 'priest', spectre: 'ghost', wraith: 'ghost', golem: 'guardian', undead: 'guardian', roc: 'eagle', mirror: 'prince' };
const PEOPLE: [RegExp, string][] = [
  [/amazon|swordswoman|lady|daughter/i, 'swordswoman'], [/reaver/i, 'reaver'], [/peasant|farmer|mob|assistant|minstrel|slave|porter/i, 'peasant'],
  [/guard|constable|retainer|soldier|trooper|patrol|knight|protector|baron|count|mayor/i, 'guard'],
];
/** The miniature for someone in a fight, as a file in public/minis. Your side looks to the right. */
export function figureOf(c: Pick<Character, 'kind' | 'name'>, ours: boolean): string {
  let f = c.kind !== 'human' ? KINDS[c.kind] ?? c.kind : PEOPLE.find(([is]) => is.test(c.name))?.[1] ?? 'bandit';
  if (ours && ['guard', 'reaver'].includes(f)) f = 'bandit'; // your own men do not wear the usurpers' colours
  return `minis/${f}${ours ? '-friend' : ''}.webp`;
}
/** Big ones stand taller. */
export const stature = (c: Pick<Character, 'kind'>) => ({ giant: 1.25, troll: 1.2, dragon: 1.5, roc: 1.5, griffon: 1.25, bear: 1.1, spider: 1.1 } as Record<string, number>)[c.kind] ?? 1;

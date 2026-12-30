// Naming the people met, so that a question says "the magician" and not "they".
import type { Character } from './types.ts';

export interface Who {
  /** "The magician", "The goblins", or "They" for a mixed company. */
  They: string;
  /** The same after a verb: "the magician", "the goblins", "them". */
  them: string;
  /** Opens a question: "Does the magician", "Do they". */
  Do: string;
  /** Verb ending: "look" + s. */
  s: string;
  one: boolean;
}

const plural = (name: string): string => {
  const [head, tail] = name.split(/(?= of )/);
  return head.replace(/(man|wolf|elf|dwarf|[^y]|y)$/, m => ({ man: 'men', wolf: 'wolves', elf: 'elves', dwarf: 'dwarves', y: 'ies' })[m] ?? m + 's') + (tail ?? '');
};

export function who(foes: Character[]): Who {
  const names = new Set(foes.map(f => f.name.replace(/ \d+$/, ''))), one = foes.length === 1, [name] = names;
  if (names.size !== 1 || name.includes(' and ')) return { They: 'They', them: 'them', Do: 'Do they', s: '', one: false };
  const n = name[0].toLowerCase() + name.slice(1), them = `the ${one ? n : plural(n)}`;
  return { They: 'T' + them.slice(1), them, Do: `${one ? 'Does' : 'Do'} ${them}`, s: one ? 's' : '', one };
}

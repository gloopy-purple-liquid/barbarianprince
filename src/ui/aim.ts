import type { Prompt } from '../engine/types.ts';

type Match = Extract<Prompt, { kind: 'match' }>;

/** Point one of yours at an enemy, and move the others as little as r220b allows: nobody may be left without someone to face. */
export function aim(p: Pick<Match, 'ours' | 'theirs'>, now: Record<string, string>, who: string, foe: string): Record<string, string> {
  const m = { ...now }, ours = p.ours.map(c => c.id), theirs = p.theirs.map(c => c.id);
  /** The larger side chooses whom to face; the smaller side strikes one of those facing it. */
  const [few, many] = theirs.length >= ours.length ? [ours, theirs] : [theirs, ours], [one, face] = theirs.length >= ours.length ? [foe, who] : [who, foe];
  const left = m[one];
  m[one] = face;
  if (left !== face && !many.some(c => m[c] === left)) m[many.find(c => c !== one && m[c] === face)!] = left;
  m[face] = one;
  for (const f of few) if (m[m[f]] !== f) m[f] = many.find(c => m[c] === f)!;
  return m;
}

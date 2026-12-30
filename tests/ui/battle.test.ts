import { existsSync, globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { suggest } from '../../src/engine/combat.ts';
import { invalidMatch } from '../../src/engine/game.ts';
import type { Prompt } from '../../src/engine/types.ts';
import { aim } from '../../src/ui/aim.ts';
import { figureOf } from '../../src/ui/figures.ts';
import { mk } from '../engine/script.ts';

test('any of yours can be pointed at any enemy, and the matching stays within r220b', () => {
  for (let ours = 1; ours <= 5; ours++) for (let theirs = 1; theirs <= 5; theirs++) {
    const side = (n: number, id: string) => Array.from({ length: n }, (_, i) => mk({ id: id + i })), a = side(ours, 'o'), b = side(theirs, 't');
    const p = { kind: 'match', sectionId: 'r220', ours: a, theirs: b, suggested: suggest(a, b), canEscape: true } as Extract<Prompt, { kind: 'match' }>;
    let m = p.suggested;
    for (let k = 0; k < 60; k++) {
      const who = a[(k * 7) % ours].id, foe = b[(k * 3 + (k >> 2)) % theirs].id;
      m = aim(p, m, who, foe);
      expect(m[who]).toBe(foe);
      expect(invalidMatch(p, m)).toBeNull();
    }
  }
});

test('every kind of character in the game has a figure for the side it can be on', () => {
  const kinds = new Set(globSync('src/engine/**/*.ts').flatMap(f => [...readFileSync(f, 'utf8').matchAll(/kind: '([a-z]+)', (?:name|skill)|(?:foe|person|npc)\([^)]*?'([a-z]+)'/g)].map(m => m[1] ?? m[2])).filter(Boolean));
  for (const kind of ['human', 'wolf', 'spectre', 'ghost', 'dwarf', 'troll', 'spider', 'crocodile', 'elf', 'goblin', 'wraith', 'cat', 'monk', 'giant', 'roc', 'griffon', 'eagle', 'boar', 'wizard', 'dragon', 'magician', 'bear', 'harpy', 'halfling', 'lizard', 'priest', 'hobgoblin', 'golem', 'guardian', 'orc', 'witch', 'hawkman', 'mirror', ...kinds]) expect(existsSync('public/' + figureOf({ kind, name: 'x' }, false)) || kind === 'prince', kind).toBe(true);
  for (const kind of ['prince', 'human', 'dwarf', 'elf', 'monk', 'magician', 'wizard', 'eagle', 'priest', 'giant', 'witch', 'harpy', 'griffon', 'priestess', 'undead']) expect(existsSync('public/' + figureOf({ kind, name: 'x' }, true)), kind).toBe(true);
  expect(figureOf({ kind: 'human', name: 'Guardsman 2' }, false)).toBe('minis/guard.webp');
});

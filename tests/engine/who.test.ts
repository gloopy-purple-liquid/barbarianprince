import { expect, test } from 'vitest';
import { make, makeMany } from '../../src/engine/events/build.ts';
import { runRef } from '../../src/engine/refs.ts';
import { who } from '../../src/engine/who.ts';
import { mkCtx, run } from './script.ts';

const c = mkCtx([]);
const many = (name: string) => who(makeMany(2, i => make(c, `${name} ${i}`, 'human', 1, 1, 0))).them;

test('one, several, and a mixed company', () => {
  expect(who([make(c, 'Magician', 'magician', 3, 5, 0)])).toMatchObject({ They: 'The magician', Do: 'Does the magician', s: 's' });
  expect(['Goblin', 'Elf', 'Dwarf', 'Wolf', 'Guardsman', 'Dwarf friend', 'Knight of Aeravir', 'Enemy'].map(many)).toEqual(['the goblins', 'the elves', 'the dwarves', 'the wolves', 'the guardsmen', 'the dwarf friends', 'the knights of Aeravir', 'the enemies']);
  expect(who([make(c, 'Mob leader', 'human', 3, 2, 2), make(c, 'Peasant 1', 'human', 2, 2, 0)])).toMatchObject({ They: 'They', them: 'them', Do: 'Do they' });
});

test('r340 says that it is the magician who wants money', () => {
  const x = mkCtx([1]);
  const { prompts } = run(x, runRef(x, 'r340', { section: 'e016', foes: [make(x, 'Magician', 'magician', 3, 5, 0)] }), ['yes']);
  expect(prompts[0]).toMatchObject({ text: 'The magician looks in need of money. As a follower, the magician would want an equal share of any gold you gain.' });
  expect(prompts[1]).toMatchObject({ purpose: expect.stringMatching(/^Does the magician join you\?/) });
});

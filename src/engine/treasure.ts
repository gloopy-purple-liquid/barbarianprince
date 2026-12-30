import { roll, say, type Ctx } from './flow.ts';
import { gainItem } from './items.ts';
import { gainGold, newHorse } from './party.ts';
import { tables } from './tables.ts';
import type { Character, Flow } from './types.ts';
import { itemName, sections } from './sections.ts';

/** What a pegasus in the treasure really is: in a chest it cannot be a living mount (e039, e040). */
type Pegasus = 'mount' | 'lineA' | 'talisman';

/** Roll on the Treasure Table (r226). Returns gold; special possessions go straight to the party. */
export function* rollWealth(ctx: Ctx, code: number, section: string, whose = 'Treasure', pegasus: Pegasus = 'mount'): Flow<number> {
  const line = tables.treasure[code];
  if (!line) throw new Error(`no wealth code ${code}`);
  if (code === 0) return 0;
  const { total } = yield* roll(ctx, 1, `${whose}: wealth ${code}`, { section: 'r226' });
  const [gold, letter] = line[total - 1].split('+');
  if (letter) yield* rollItem(ctx, letter, section, pegasus);
  return +gold;
}

export function* rollItem(ctx: Ctx, letter: string, section: string, pegasus: Pegasus = 'mount'): Flow {
  const { total } = yield* roll(ctx, 1, `Special possession, line ${letter}`, { section: 'r226' });
  const item = tables.treasure[letter][total - 1];
  if (item === 'e188' && pegasus === 'lineA') {
    say(ctx, section, 'It bears a pegasus emblem. Roll again for what it is.');
    return yield* rollItem(ctx, 'A', section);
  }
  if (item === 'e188' && pegasus === 'talisman') return gainItem(ctx, 'pegasusTalisman', section);
  if (item === 'e188') {
    ctx.s.spareMounts.push(newHorse(ctx.s, 'pegasus'));
    say(ctx, section, 'You find a pegasus, a winged horse (e188).');
    return;
  }
  ctx.s.possessions.push(item);
  say(ctx, section, `You find a special possession: ${sections[item].title} (${item}).`);
}

/** Take the wealth and mounts of the dead (r225). */
export function* loot(ctx: Ctx, dead: Character[], section: string): Flow {
  let gold = 0;
  for (const f of dead) {
    gold += (yield* rollWealth(ctx, f.wealth, section, f.name)) + f.gold;
    for (const item of f.items ?? []) { ctx.s.possessions.push(item); say(ctx, section, `You take ${f.name}'s ${itemName(item)}.`); }
    if (f.mount) { ctx.s.spareMounts.push(f.mount); say(ctx, section, `You take ${f.name}'s ${f.mount.kind}.`); }
  }
  yield* gainGold(ctx, gold, section);
}

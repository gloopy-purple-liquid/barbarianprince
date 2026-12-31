import { roll, say, type Ctx } from './flow.ts';
import { gainItem } from './items.ts';
import { gainGold, newHorse } from './party.ts';
import { tables } from './tables.ts';
import type { Character, Flow } from './types.ts';
import { itemName, sections } from './sections.ts';

/** What a pegasus in the treasure really is: in a chest it cannot be a living mount (e039, e040). */
export type Pegasus = 'mount' | 'lineA' | 'talisman';

/** Why you are rolling on the Treasure Table, by the section that sends you there. */
const REASON: Record<string, string> = {
  e027: 'The ancient treasure', e031: 'What is left in the tomb', e033: 'The wraiths’ plunder', e034: 'The Spectre’s treasure', e039: 'What is in the chest', e040: 'What is in the chest',
  e130: 'What you take from the lord', e139: 'The treasure in the ruins', e140: 'What is in the magic box', e142: 'The gems in the box', e146: 'The Count’s jewels', e147: 'The treasure you searched for',
  e150: 'A purse from your host', e154: 'Her jewellery', e155: 'The High Priest’s gift', e156: 'The mayor’s gift', e160: 'Lady Aeravir’s gift', e161: 'The Count’s gift',
};

/** Roll on the Treasure Table (r226). Returns gold; special possessions go straight to the party. */
export function* rollWealth(ctx: Ctx, code: number, section: string, whose = REASON[section] ?? 'Treasure', pegasus: Pegasus = 'mount'): Flow<number> {
  const line = tables.treasure[code];
  if (!line) throw new Error(`no wealth code ${code}`);
  if (code === 0) return 0;
  const { total } = yield* roll(ctx, 1, `${whose}: wealth ${code}`, { section: 'r226', reads: { row: String(code) } });
  const [gold, letter] = line[total - 1].split('+');
  if (letter) yield* rollItem(ctx, letter, section, `${gold} gold, and a special possession with it`, pegasus);
  return +gold;
}

/** The same, with the gold going to the party too. */
export function* treasure(ctx: Ctx, code: number, section: string, pegasus?: Pegasus): Flow {
  yield* gainGold(ctx, yield* rollWealth(ctx, code, section, undefined, pegasus), section);
}

export function* rollItem(ctx: Ctx, letter: string, section: string, what: string, pegasus: Pegasus = 'mount'): Flow {
  const { total } = yield* roll(ctx, 1, `${what}: line ${letter}`, { section: 'r226', reads: { row: letter } });
  const item = tables.treasure[letter][total - 1];
  if (item === 'e188' && pegasus === 'lineA') {
    say(ctx, section, 'It bears a pegasus emblem. Roll again for what it is.');
    return yield* rollItem(ctx, 'A', section, 'What bears the pegasus emblem');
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

/** Take the wealth of the dead (r225). Their mounts are not yours to take. */
export function* loot(ctx: Ctx, dead: Character[], section: string): Flow {
  let gold = 0;
  for (const f of dead) {
    gold += (yield* rollWealth(ctx, f.wealth, section, f.name)) + f.gold;
    for (const item of f.items ?? []) { ctx.s.possessions.push(item); say(ctx, section, `You take ${f.name}'s ${itemName(item)}.`); }
  }
  yield* gainGold(ctx, gold, section);
}

import { fight } from './combat.ts';
import { finish, say, turnTo, type Ctx } from './flow.ts';
import { find, join, newHorse, newId, prince, removeFromParty, wound } from './party.ts';
import { itemName, sections } from './sections.ts';
import { newCharacter } from './state.ts';
import { escape, moveTo } from './travel.ts';
import type { Flow, ManualEdit, Outcome } from './types.ts';

/** Resolve a section by hand: the player reads it and records what happened. */
export function* manualSection(ctx: Ctx, id: string): Flow<Outcome> {
  turnTo(ctx, id);
  say(ctx, id, `${sections[id]?.title ?? id}: resolved by hand.`);
  for (;;) {
    const e = (yield { kind: 'manual', sectionId: id }) as ManualEdit;
    yield* apply(ctx, id, e);
    if (e.fight) {
      const { name, count, skill, endurance, wealth, start } = e.fight;
      const foes = Array.from({ length: count }, (_, i) => newCharacter(newId(ctx.s, 'foe'), count > 1 ? `${name} ${i + 1}` : name, 'human', skill, endurance, { wealth }));
      if ((yield* fight(ctx, { section: id, foes, start })) === 'escaped') return yield* escape(ctx);
      continue; // the section usually says what follows a fight
    }
    return e.endDay ? 'dayOver' : 'done';
  }
}

function* apply(ctx: Ctx, id: string, e: ManualEdit): Flow {
  const { s } = ctx, note = (t: string) => say(ctx, id, `By hand: ${t}`);
  const signed = (n: number) => (n > 0 ? '+' : '') + n;
  if (e.note) note(e.note);
  if (e.gold) { prince(s).gold += e.gold; note(`${signed(e.gold)} gold.`); }
  if (e.food) { s.food += e.food; note(`${signed(e.food)} food.`); }
  if (e.addMounts) { for (let i = 0; i < e.addMounts; i++) s.spareMounts.push(newHorse(s)); note(`${e.addMounts} new mount${e.addMounts > 1 ? 's' : ''}.`); }
  for (const p of e.possessionsAdd ?? []) { s.possessions.push(p); note(`gained ${itemName(p)}.`); }
  for (const p of e.possessionsRemove ?? []) { s.possessions.splice(s.possessions.indexOf(p), 1); note(`lost ${itemName(p)}.`); }
  for (const c of e.add ?? []) {
    const joined = newCharacter(newId(s, 'c'), c.name, c.kind || 'human', c.skill, c.endurance, { mount: c.mounted ? newHorse(s) : null, guide: c.kind === 'guide' });
    note(`${c.name} is offered a place.`);
    join(ctx, [joined], c.wage ? { type: 'wage', wage: c.wage, paidThroughDay: s.day } : { type: 'free' }, id);
  }
  for (const r of e.remove ?? []) { if (find(s, r)) { note(`${find(s, r)!.name} is gone.`); yield* removeFromParty(ctx, r, 'dismissed', id); } }
  if (e.hex) { note(`moved to ${e.hex}.`); yield* moveTo(ctx, e.hex, id); (s.hexMemory[e.hex] ??= {}).visited = true; }
  if (e.day !== undefined && e.day !== s.day) { s.day = e.day; note(`the time track moves to day ${e.day}.`); }
  for (const [who, n] of Object.entries(e.wounds ?? {})) {
    const c = find(s, who);
    if (!c || !n) continue;
    note(`${c.name}: ${signed(n)} wounds.`);
    if (n > 0) yield* wound(ctx, who, n, id);
    else { c.wounds += n; c.poison = Math.min(c.poison, c.wounds); }
  }
  if (e.win) finish(ctx, true, `You have won: ${sections[id]?.title ?? id}.`);
}

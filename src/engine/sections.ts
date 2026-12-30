import events from '../../data/sections/events.json' with { type: 'json' };
import rules from '../../data/sections/rules.json' with { type: 'json' };
import type { Section } from '../../tools/import-text.ts';

export type { Section };
/** Possessions that have no section of their own. */
export const ITEMS: Record<string, string> = { staff: 'Staff of Command', dragonsEye: 'Dragon’s Eye', rocsBeak: 'Roc’s Beak', griffonsClaw: 'Griffon’s Claw' };
export const itemName = (id: string) => ITEMS[id] ?? sections[id]?.title ?? id;

export const sections = { ...rules, ...events } as unknown as Record<string, Section>;

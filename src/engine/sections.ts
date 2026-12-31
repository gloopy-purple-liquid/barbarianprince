import events from '../../data/sections/events.json' with { type: 'json' };
import rules from '../../data/sections/rules.json' with { type: 'json' };

export type Block = { p: string } | { table: { head: string[]; rows: string[][] } };
export interface Section { id: string; title: string; body: Block[]; source: 'retyped' | 'photo'; erratum?: string }
/** Possessions that have no section of their own. */
export const ITEMS: Record<string, string> = { staff: 'Staff of Command', dragonsEye: 'Dragon’s Eye', rocsBeak: 'Roc’s Beak', griffonsClaw: 'Griffon’s Claw',
  trollskin: 'Trollskin', pegasusTalisman: 'Pegasus talisman', chaga: 'Chaga drug', foulbane: 'Foulbane',
};
/** Where a possession without a section of its own is described. */
export const ITEM_SECTION: Record<string, string> = { staff: 'r212', dragonsEye: 'e098', rocsBeak: 'e099', griffonsClaw: 'e100', trollskin: 'e057', pegasusTalisman: 'e040', chaga: 'e143', foulbane: 'e146' };
/** Possessions heavy enough to count as a load (e098, e099, e190). */
export const HEAVY = ['dragonsEye', 'rocsBeak', 'e190'];
export const itemName = (id: string) => ITEMS[id] ?? sections[id]?.title ?? id;

export const sections = { ...rules, ...events } as unknown as Record<string, Section>;

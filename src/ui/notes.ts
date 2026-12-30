import rulings from '../../data/rulings.json';
import { handlers } from '../engine/events/index.ts';

/** Rulings that only correct a wrong number in print. Listed here because changing rulings.json would end every saved game. */
export const MISPRINTS = ['start-0901', 'r230-e226', 'r211-e250', 'e005-r119', 'e341', 'r212-r229', 'e076-r343', 'e112-r219', 'r221-r206', 'e006-r332', 'travel-photo', 'attack-attacked', 'map-0820'];

/** Sections the player works through alone, following their references. */
const byHand = (id: string) => id === 'r230' || (id.startsWith('e') && id !== 'e001' && !handlers[id]);

/** Rulings to show under a section. A misprint matters only to someone who has to look the reference up. */
export const notesFor = (id: string) => rulings.filter(r => r.sections.includes(id) && (!MISPRINTS.includes(r.id) || byHand(id)));

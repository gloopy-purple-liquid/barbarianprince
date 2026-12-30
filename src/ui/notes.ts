import rulings from '../../data/rulings.json';

/** Rulings that only correct a wrong number in print. */
export const MISPRINTS = ['start-0901', 'r230-e226', 'r211-e250', 'e005-r119', 'e341', 'r212-r229', 'e076-r343', 'e112-r219', 'r221-r206', 'e006-r332', 'travel-photo', 'attack-attacked', 'map-0820'];

/** Rulings to show under a section. The game follows a misprinted reference to the right page by itself. */
export const notesFor = (id: string) => rulings.filter(r => r.sections.includes(id) && !MISPRINTS.includes(r.id));

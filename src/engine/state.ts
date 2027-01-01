import type { Character, GameState, Today } from './types.ts';

export const newDay = (startHex: string): Today => ({
  startHex, action: null, fought: false, escaped: false, hiding: false, afterMeal: [], mealOver: false, peopleServed: false, mountsServed: false, pursued: false, guest: false,
  bill: 0, byRoad: false, moreMoves: false, fed: false, asTown: false, noHunt: false, eagles: false, atLair: false, loyal: false, noCache: false,
  crag: null, spent: false, stranded: false, scouted: false, sure: false, lost: null, crossing: null, storm: false, flew: false, escorted: false, beforeMeal: [],
  supper: false, flying: false, range: 3, elsewhere: false,
});

/** Someone hale and unattached, except for what `rest` says. */
export const newCharacter = (id: string, name: string, kind: string, skill: number, endurance: number, rest: Partial<Character> = {}): Character => ({
  id, name, kind, skill, endurance, wounds: 0, poison: 0, wealth: 0, gold: 0, mount: null, starvedDays: 0, terms: { type: 'free' }, guide: false, ...rest,
});
export const newPrince = () => newCharacter('prince', 'Cal Arath', 'prince', 8, 9, { wealth: 2, terms: { type: 'prince' } });

export function newState(): GameState {
  return {
    day: 1, hex: '0101', acrossRiver: null, witsBase: 2, party: [newPrince()], spareMounts: [], food: 0, possessions: [],
    hexMemory: {}, effects: [], today: newDay('0101'), trail: [], log: [], result: null, nextId: 1,
    cameFrom: null, blocked: null, captive: null, lostLove: null, kills: 0, teeth: 0, portals: 0, secrets: [], ghoulish: false, wanted: false, raft: null,
  };
}

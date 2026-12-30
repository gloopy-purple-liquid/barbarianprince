import type { Character, GameState, Today } from './types.ts';

export const newDay = (startHex: string): Today => ({ startHex, action: null, fought: false, escaped: false, hiding: false, afterMeal: [], mealOver: false, pursued: false, guest: false, bill: 0, byRoad: false, moreMoves: false,
  fed: false, asTown: false, noHunt: false, eagles: false, loyal: false, noCache: false, stranded: false, scouted: false, sure: false, lost: false, crossing: null, storm: false, flew: false, escorted: false, beforeMeal: [], supper: false, flying: false, range: 3, elsewhere: false,
});

export function newPrince(): Character {
  return {
    id: 'prince', name: 'Cal Arath', kind: 'prince', skill: 8, endurance: 9, wounds: 0, poison: 0, wealth: 2, gold: 0,
    mount: null, starvedDays: 0, terms: { type: 'prince' }, guide: false,
  };
}

export function newState(): GameState {
  return {
    day: 1, hex: '0101', acrossRiver: null, witsBase: 2, party: [newPrince()], spareMounts: [], food: 0, possessions: [],
    hexMemory: {}, effects: [], today: newDay('0101'), trail: [], log: [], result: null, nextId: 1,
    cameFrom: null, blocked: null, captive: null, lostLove: null, kills: 0, teeth: 0, portals: 0, secrets: [], ghoulish: false, wanted: false, raft: null,
  };
}

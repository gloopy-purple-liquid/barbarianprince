import { allMounted, anyMount, canRide } from '../engine/party.ts';
import { sections } from '../engine/sections.ts';
import type { GameState, Odds } from '../engine/types.ts';

const FIRST = 'a fight, and a roll decides who strikes first';
/** What each reference comes down to, for someone who does not know the booklet by heart. */
const WORDS: Record<string, string> = {
  r300: 'you surprise them', r301: 'you surprise them, or at least strike first', r302: 'you surprise them, or at least strike first', r303: 'you surprise them, or at least strike first',
  r304: 'a fight, and you strike first', r305: FIRST, r306: FIRST, r307: 'a fight, and they strike first',
  r308: 'they strike first, or even surprise you', r309: 'they strike first, or even surprise you', r310: 'they surprise you',
  r311: 'you get away', r313: 'you fly away, if you can',
  r314: 'you try to slip away, or else choose again', r315: 'you try to slip away, or else choose again', r316: 'you hide',
  r317: 'you try to hide, or else choose again', r318: 'you try to hide, or else choose again', r319: 'you try to hide, or else choose again', r320: 'you try to hide, or else choose again',
  r325: 'they let you go', r326: 'you try to talk your way past, or else fight', r327: 'you try to talk your way past, or else fight', r328: 'you try to talk your way past, or else fight', r329: 'you try to talk your way past, or else fight',
  r330: 'a fight, and the dice decide who has the upper hand',
  r333: 'they want work, for 2 gold a day each', r334: 'they join you', r335: 'they offer to join you, until the next settlement',
  r336: 'they may join you, or else they leave', r337: 'they may join you, but it can go wrong', r338: 'they may work for you, for pay', r339: 'they may work for you, for pay',
  r340: 'they may join you, for a share of the gold', r341: 'a long talk that takes the rest of the day and can end in many ways', r342: 'you ask what they want, which can end in many ways',
};
const BRIBES = ['r321', 'r322', 'r323', 'r324'];
function words(s: Readonly<GameState>, { ref, label, amount }: Odds): string {
  if (ref === 'r331') return `they join you, for ${amount} gold`;
  if (ref === 'r332') return `they work for you, for ${amount} gold now and 2 gold a day each`;
  if (ref === 'r312') return allMounted(s) ? 'you ride away' : canRide(s) ? 'only those with a mount can ride away, or fight' : `a fight, because ${anyMount(s) ? 'nobody can ride in this state' : 'you have no mounts to flee on'}`;
  return WORDS[ref] ?? (sections[ref] ? `${sections[ref].title} (${ref})` : label);
}

/** The possible results of an option in plain words, with results that come to the same thing put together. */
export function outlook(s: Readonly<GameState>, odds: Odds[]): { chance: string; text: string }[] {
  const out = new Map<string, number>();
  const asked = [...new Set(odds.filter(o => BRIBES.includes(o.ref)).map(o => o.amount))].join(' or ');
  for (const o of odds) {
    const text = BRIBES.includes(o.ref) ? `you pay ${asked} gold to pass, or else fight` : words(s, o);
    out.set(text, (out.get(text) ?? 0) + o.faces);
  }
  return [...out].map(([text, n]) => ({ text, chance: n === odds[0].of ? 'Always' : `${n} in ${odds[0].of}` }));
}

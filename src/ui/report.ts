import type { Save } from '../engine/game.ts';

const ISSUES = 'https://github.com/gloopy-purple-liquid/barbarianprince/issues/new';
/** Longer addresses are refused by GitHub. */
const MOST = 7500;
/** The address of a new problem report, with the saved game in it if that fits. The save holds the dice, the choices, and whatever was typed in the by-hand panel. The player sees all of it before sending. */
export function reportUrl(save: Save, where: string): { url: string; enclosed: boolean } {
  const url = (game: string) => `${ISSUES}?${new URLSearchParams({ title: `Problem at ${where}`, body: `What happened, and what did you expect?\n\n\n\n---\n${game}` })}`;
  const full = url(`Saved game:\n\n\`\`\`json\n${JSON.stringify(save)}\n\`\`\``);
  return full.length <= MOST ? { url: full, enclosed: true } : { url: url('Please drag the file barbarian-prince-save.json into this box. It has just been downloaded.'), enclosed: false };
}

import type { Game, Save } from '../engine/game.ts';

/** What is sent to worker/index.ts. The title page tells the player about it, so change both together. */
interface Entry { kind: 'start' | 'end' | 'crash'; version?: string; seed?: number; day?: number; won?: boolean; gold?: number; reason?: string; where?: string; by?: string; stack?: string; choices?: string }

const MOST_CHOICES = 9000, MOST_CRASHES = 5;
/** The by-hand panel is the only place where a player types words. */
const typed = (save: Save) => save.answers.some(a => !!a && typeof a === 'object' && ['add', 'fight', 'note'].some(k => k in a));

export const started = ({ version, seed }: Save): Entry => ({ kind: 'start', version, seed });

/** Whose blow brought the Prince down, without the number: "Guardsman 5" is a Guardsman. Empty if his last wounds came from something else. */
function killer(log: Game['state']['log']): string {
  const last = log.findLast(l => (l.roll?.strike?.at === 'prince' && l.roll.strike.wounds > 0) || /^You suffer \d+ .*wound/.test(l.text));
  return last?.roll?.strike!.name.replace(/ \d+$/, '') ?? '';
}

export function ended(g: Game): Entry {
  const { state: s } = g, save = g.save(), result = s.result!;
  return { kind: 'end', version: save.version, seed: save.seed, day: s.day, won: result.won, gold: s.party[0]?.gold ?? 0, reason: result.reason,
    where: s.log.findLast(l => /^e(0|1[0-7])/.test(l.section))?.section ?? '', by: /is dead/.test(result.reason) && !typed(save) ? killer(s.log) : '' };
}

/** With the seed and the choices the game can be played again up to the error. */
export function crashed(e: unknown, save: Save | null): Entry {
  const cause = e instanceof Error && e.cause instanceof Error ? e.cause : e, own = !!save && typed(save);
  const reason = cause instanceof Error ? cause.message : String(cause);
  const stack = cause instanceof Error ? (cause.stack ?? '').split('\n').filter(l => /:\d+:\d+/.test(l)).join('\n') : '';
  const choices = save && !own ? JSON.stringify({ opts: save.opts, answers: save.answers }) : '';
  return { kind: 'crash', ...(save ? { version: save.version, seed: save.seed } : {}), reason: own ? 'Left out: words were typed in this game.' : reason, stack: own ? '' : stack.slice(0, 3000),
    ...(choices && choices.length <= MOST_CHOICES ? { choices } : {}) };
}

/** Only on the real site, and not for those who ask their browser not to be tracked. */
const wanted = () => location.protocol === 'https:' && !(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl && navigator.doNotTrack !== '1';

const seen = new Set<string>();
export function record(entry: Entry) {
  try {
    if (!wanted()) return;
    if (entry.kind === 'crash') {
      if (seen.has(entry.reason!) || seen.size >= MOST_CRASHES) return;
      seen.add(entry.reason!);
    }
    // Whatever becomes of it, the game goes on.
    void fetch('/api/record', { method: 'POST', body: JSON.stringify(entry), headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
  } catch { /* the same */ }
}

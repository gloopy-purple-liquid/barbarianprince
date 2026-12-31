import { expect, test } from 'vitest';
import type { Save } from '../../src/engine/game.ts';
import { reportUrl } from '../../src/ui/report.ts';

const save = (n: number) => ({ version: 'x', seed: 1, opts: {}, answers: Array(n).fill('travel') }) as Save;
test('a problem report carries the saved game, unless that would make the address too long', () => {
  const short = reportUrl(save(5), 'r204, day 3'), long = reportUrl(save(2000), 'r204, day 3');
  expect(short.enclosed).toBe(true);
  expect(new URL(short.url).searchParams.get('body')).toContain(JSON.stringify(save(5)));
  expect(new URL(short.url).searchParams.get('title')).toBe('Problem at r204, day 3');
  expect(long.enclosed).toBe(false);
  expect(long.url.length).toBeLessThan(1000);
  expect(new URL(long.url).searchParams.get('body')).toContain('barbarian-prince-save.json');
});

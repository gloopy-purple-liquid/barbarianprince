import { expect, test } from 'vitest';
import { clatterWave } from '../../src/ui/sound.ts';

test('dice clatter loudly at first, come to rest, and never distort', () => {
  for (const dice of [1, 2, 3]) {
    const wave = clatterWave(dice, 1, 44100), loudest = (from: number, to: number) => Math.max(...[...wave.slice(from * 44100, to * 44100)].map(Math.abs));
    expect(wave.every(v => Number.isFinite(v) && Math.abs(v) <= .5001)).toBe(true);
    expect(loudest(0, .3)).toBeGreaterThan(loudest(.8, 1));
    expect(loudest(1.09, 1.1)).toBeLessThan(.02);
  }
});

import { expect, it } from 'vitest';
import { soundLevel } from './soundLevel';

const tone = (size: number) => Float32Array.from({ length: 1600 }, (_, i) => size * Math.sin(i / 5));

it('stays at zero for silence and room noise, and rises with louder sound', () => {
  expect(soundLevel(new Float32Array(0))).toBe(0);
  expect(soundLevel(new Float32Array(1600))).toBe(0);
  expect(soundLevel(tone(0.003))).toBe(0);
  expect(soundLevel(tone(0.05))).toBeGreaterThan(0);
  expect(soundLevel(tone(0.2))).toBeGreaterThan(soundLevel(tone(0.05)));
  expect(soundLevel(tone(1))).toBe(1);
});

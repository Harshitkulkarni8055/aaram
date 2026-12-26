import { describe, expect, it } from 'vitest';
import { toWav } from './wav';

const sound = (values: number[], sampleRate = 16_000, channels = 1) => ({ samples: new Float32Array(values), sampleRate, channels });
const read = (wav: Uint8Array) => {
  const view = new DataView(wav.buffer);
  const text = (at: number) => String.fromCharCode(...wav.slice(at, at + 4));
  return {
    marks: [text(0), text(8), text(12), text(36)], rate: view.getUint32(24, true), size: view.getUint32(40, true),
    samples: Array.from({ length: (wav.length - 44) / 2 }, (_, i) => view.getInt16(44 + i * 2, true)),
  };
};

describe('toWav', () => {
  it('joins the slices in order and keeps loud samples in range', () => {
    const wav = read(toWav([sound([0, 1]), sound([-1, 2])])!);
    expect(wav).toEqual({ marks: ['RIFF', 'WAVE', 'fmt ', 'data'], rate: 16_000, size: 8, samples: [0, 32767, -32767, 32767] });
  });

  it('lowers a high rate and mixes two channels, so 30 seconds fit in 2 MB', () => {
    expect(read(toWav([sound([1, 0, 0.5, 0.5, 0, 1], 48_000, 1)])!)).toMatchObject({ rate: 16_000, samples: [16383, 16383] });
    expect(read(toWav([sound([1, 0, 0, 0], 16_000, 2)])!).samples).toEqual([16383, 0]);
    for (const rate of [16_000, 44_100, 48_000]) {
      expect(toWav([{ samples: new Float32Array(rate * 30), sampleRate: rate, channels: 1 }])!.length).toBeLessThan(2 * 1024 * 1024);
    }
  });

  it('gives nothing when the microphone gave nothing', () => {
    expect(toWav([])).toBeNull();
    expect(toWav([sound([])])).toBeNull();
  });
});

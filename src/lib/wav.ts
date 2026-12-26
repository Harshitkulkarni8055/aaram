export type Sound = { samples: Float32Array; sampleRate: number; channels: number };

const ENOUGH = 16_000; // speech recognition needs no more, and it keeps 30 seconds under 1.4 MB

// Joins slices of microphone sound into one WAV file in memory: one channel, 16 bits.
export function toWav(sounds: Sound[]): Uint8Array<ArrayBuffer> | null {
  const first = sounds[0];
  if (!first) return null;
  const { sampleRate, channels } = first;
  const every = Math.max(1, Math.floor(sampleRate / ENOUGH));
  const group = every * channels; // this many samples become one: their average
  const lengths = sounds.map((s) => Math.floor(s.samples.length / group));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  const file = new Uint8Array(44 + total * 2);
  const view = new DataView(file.buffer);
  const rate = Math.round(sampleRate / every);
  const word = (at: number, text: string) => { for (let i = 0; i < 4; i++) view.setUint8(at + i, text.charCodeAt(i)); };
  word(0, 'RIFF'); view.setUint32(4, 36 + total * 2, true); word(8, 'WAVE');
  word(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  word(36, 'data'); view.setUint32(40, total * 2, true);

  let at = 44;
  sounds.forEach(({ samples }, s) => {
    for (let i = 0; i < lengths[s]; i++) {
      let sum = 0;
      for (let j = 0; j < group; j++) sum += samples[i * group + j];
      view.setInt16(at, Math.max(-1, Math.min(1, sum / group)) * 32767, true);
      at += 2;
    }
  });
  return file;
}

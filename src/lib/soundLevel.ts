const QUIET = -45; // dB. Room noise stays under this, so the waves stay still.
const LOUD = -15;

// How loud a slice of sound is, from 0 (quiet) to 1 (loud). Samples run from -1 to 1.
export function soundLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s * s;
  const db = 10 * Math.log10(sum / samples.length);
  return Math.min(1, Math.max(0, (db - QUIET) / (LOUD - QUIET)));
}

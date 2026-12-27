/** Decides from frame times whether this device struggles with the animations. */
export const SAMPLE_FRAMES = 40;
/** Under about 25 frames per second. */
const SLOW_MS = 40;
/** A longer gap means the tab was asleep, which says nothing about speed. */
const ASLEEP_MS = 500;

export function isSlow(frameTimes: readonly number[]): boolean {
  const awake = frameTimes.filter((time) => time < ASLEEP_MS).sort((a, b) => a - b);
  if (awake.length < SAMPLE_FRAMES / 2) return false;
  return awake[Math.floor(awake.length / 2)]! > SLOW_MS;
}

// Small helpers for the machine animation. No React here, so Vitest can test them easily.

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

// The value between start and end: share 0 = start, 0.5 = the middle, 1 = end
export function lerp(start: number, end: number, share: number): number {
  return start + (end - start) * share;
}

// Turns an even movement into one that starts and stops softly, like a real machine.
export function ease(value: number): number {
  const share = clamp(value);
  return share * share * (3 - 2 * share);
}

// Where a machine is in its movement
export interface Motion {
  progress: number; // position in the work cycle: 0 = start, 1 = end, then it begins again
  time: number; // running time in seconds, for movements that never repeat (chips, coolant)
  rate: number; // current speed: 0 = stands still, 1 = ideal speed
}

export const START_MOTION: Motion = { progress: 0, time: 0, rate: 0 };

const EASE_PER_SECOND = 2.5; // how fast the speed follows its target
const STANDSTILL = 0.002; // below this, nobody can see the movement any more

// Moves a machine forward by a few milliseconds. The speed comes closer to its target
// in every step, so a machine brakes and starts softly instead of jumping.
export function advanceMotion(
  motion: Motion,
  targetRate: number,
  cycleSeconds: number, // length of one work cycle at ideal speed
  seconds: number, // time since the last step
): Motion {
  const rate = lerp(motion.rate, targetRate, Math.min(1, seconds * EASE_PER_SECOND));
  if (targetRate === 0 && rate < STANDSTILL) return { ...motion, rate: 0 };

  return {
    progress: (motion.progress + (seconds * rate) / cycleSeconds) % 1,
    time: motion.time + seconds * rate,
    rate,
  };
}

// A metal chip that flies away from the tool
export interface Chip {
  delay: number; // 0 to 1, so the chips do not all start together
  angle: number; // direction in radians, always upwards
  speed: number;
}

export function createChips(count: number): Chip[] {
  return Array.from({ length: count }, (_, index) => ({
    delay: index / count,
    angle: lerp(-2.6, -0.5, Math.random()),
    speed: lerp(30, 70, Math.random()),
  }));
}

// Position of a chip, measured from the tool. The part with age * age is gravity:
// it grows faster and faster, so the chip flies in an arc.
export function getChipPosition(chip: Chip, time: number) {
  const age = (time * 1.3 + chip.delay) % 1; // 0 = just cut off, 1 = gone
  return {
    x: Math.cos(chip.angle) * chip.speed * age,
    y: Math.sin(chip.angle) * chip.speed * age + 90 * age * age,
    rotation: age * 500,
    opacity: 1 - age,
  };
}

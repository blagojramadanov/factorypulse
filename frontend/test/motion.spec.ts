import { describe, expect, it } from 'vitest';
import {
  advanceMotion,
  clamp,
  createChips,
  ease,
  getChipPosition,
  lerp,
  START_MOTION,
} from '../src/lib/motion';
import type { Motion } from '../src/lib/motion';

const FRAME = 1 / 60;
const CYCLE = 6;

// Runs the animation for some seconds, with 60 steps per second like a browser
function run(start: Motion, targetRate: number, seconds: number): Motion {
  let motion = start;
  for (let frame = 0; frame < seconds * 60; frame++) {
    motion = advanceMotion(motion, targetRate, CYCLE, FRAME);
  }
  return motion;
}

describe('clamp, lerp and ease', () => {
  it('keep values in range and calculate the values in between', () => {
    expect(clamp(-1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect([ease(-1), ease(0), ease(0.5), ease(1), ease(2)]).toEqual([0, 0, 0.5, 1, 1]);
  });
});

describe('advanceMotion', () => {
  it('reaches the target speed softly', () => {
    const firstFrame = advanceMotion(START_MOTION, 1, CYCLE, FRAME);
    expect(firstFrame.rate).toBeGreaterThan(0);
    expect(firstFrame.rate).toBeLessThan(0.1);
    expect(run(START_MOTION, 0.9, 5).rate).toBeCloseTo(0.9, 3);
  });

  it('moves twice as fast at twice the speed', () => {
    const slow = advanceMotion({ progress: 0, time: 0, rate: 0.5 }, 0.5, CYCLE, FRAME);
    const fast = advanceMotion({ progress: 0, time: 0, rate: 1 }, 1, CYCLE, FRAME);
    expect(fast.progress).toBeCloseTo(slow.progress * 2);
  });

  it('starts the cycle again after 1', () => {
    const motion = advanceMotion({ progress: 0.999, time: 9, rate: 1 }, 1, CYCLE, FRAME);
    expect(motion.progress).toBeLessThan(0.01);
    expect(motion.time).toBeGreaterThan(9);
  });

  it('brakes softly and then stands completely still', () => {
    const running: Motion = { progress: 0.3, time: 2, rate: 1 };
    expect(advanceMotion(running, 0, CYCLE, FRAME).rate).toBeGreaterThan(0.9);

    const stopped = run(running, 0, 5);
    expect(stopped.rate).toBe(0);
    expect(run(stopped, 0, 60)).toEqual(stopped);
  });
});

describe('getChipPosition', () => {
  it('starts at the tool, fades out and falls down in the end', () => {
    const chip = { delay: 0, angle: -Math.PI / 2, speed: 50 }; // straight up
    expect(getChipPosition(chip, 0)).toMatchObject({ y: 0, rotation: 0, opacity: 1 });
    expect(getChipPosition(chip, 0.2).y).toBeLessThan(0); // SVG: negative y = above the tool
    expect(getChipPosition(chip, 0.75).y).toBeGreaterThan(0);
  });

  it('gives every chip its own start time', () => {
    expect(createChips(4).map((chip) => chip.delay)).toEqual([0, 0.25, 0.5, 0.75]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  getArmAngles,
  getArmPoints,
  getArmPose,
  getGrip,
  getVisibleCaps,
  SHOULDER,
} from '../src/lib/robot-arm';

describe('getArmAngles', () => {
  it('brings the wrist exactly to the target, with the elbow on either side', () => {
    for (const target of [
      { x: 64, y: 276 },
      { x: 256, y: 240 },
      { x: 160, y: 180 },
    ]) {
      for (const side of [-1, 1] as const) {
        const { wrist } = getArmPoints(getArmAngles(target, side));
        expect(wrist.x).toBeCloseTo(target.x);
        expect(wrist.y).toBeCloseTo(target.y);
      }
    }
  });

  it('puts the elbow on the chosen side', () => {
    const above = { x: SHOULDER.x, y: 180 };
    expect(getArmPoints(getArmAngles(above, -1)).elbow.x).toBeLessThan(SHOULDER.x);
    expect(getArmPoints(getArmAngles(above, 1)).elbow.x).toBeGreaterThan(SHOULDER.x);
  });

  it('stretches towards a target that is too far away', () => {
    const { wrist } = getArmPoints(getArmAngles({ x: SHOULDER.x, y: -1000 }, 1));
    expect(wrist.x).toBeCloseTo(SHOULDER.x);
    expect(wrist.y).toBeCloseTo(SHOULDER.y - 195, 1);
  });
});

describe('getArmPose', () => {
  it('goes down to the cap on the left and to the housing on the right', () => {
    const atPick = getArmPoints(getArmPose(0.16)).wrist;
    expect(atPick.x).toBeCloseTo(64);
    expect(atPick.y).toBeCloseTo(276);

    const atPlace = getArmPoints(getArmPose(0.66)).wrist;
    expect(atPlace.x).toBeCloseTo(256);
    expect(atPlace.y).toBeCloseTo(276);
  });

  it('never jumps, also not from the end of a cycle to the next one', () => {
    const steps = 1000;
    for (let step = 0; step < steps; step++) {
      const before = getArmPoints(getArmPose(step / steps)).wrist;
      const after = getArmPoints(getArmPose(((step + 1) % steps) / steps)).wrist;
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(3);
    }
  });
});

describe('gripper and caps', () => {
  it('is closed exactly while it carries the cap', () => {
    expect(getGrip(0)).toBe(0);
    expect(getGrip(0.4)).toBe(1);
    expect(getGrip(0.9)).toBe(0);
  });

  it('shows the cap first on the left, then in the gripper, then on the housing', () => {
    expect(getVisibleCaps(0)).toEqual({ waiting: true, held: false, placed: false });
    expect(getVisibleCaps(0.4)).toEqual({ waiting: false, held: true, placed: false });
    expect(getVisibleCaps(0.7)).toEqual({ waiting: false, held: false, placed: true });
    expect(getVisibleCaps(0.9)).toEqual({ waiting: true, held: false, placed: true });
  });
});

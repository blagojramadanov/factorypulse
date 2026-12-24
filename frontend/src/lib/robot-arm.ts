import { ease, lerp } from './motion';

// Movement of the assembly robot. No React here, so Vitest can test it easily.
// We only decide where the gripper should be. The angles of the two joints follow from that.
// Positions are in the coordinates of the drawing: y grows downwards.

export interface Point {
  x: number;
  y: number;
}

// Angles in radians: 0 = straight up, positive = clockwise
export interface ArmAngles {
  upper: number;
  lower: number;
}

export const SHOULDER: Point = { x: 160, y: 322 }; // first joint, fixed on the base
const UPPER_LENGTH = 100; // from the shoulder to the elbow
const LOWER_LENGTH = 95; // from the elbow to the wrist

// Stops of the wrist: above the cap on the left and above the housing on the right
const PICK_X = 64;
const PLACE_X = 256;
const HIGH_Y = 240;
const LOW_Y = 276;

// Angles that bring the wrist to the target. Shoulder, elbow and wrist form a triangle with
// three known sides, so the law of cosines gives its angles.
// side = on which side of the straight line to the target the elbow is, seen from the shoulder:
// -1 = left, 1 = right. Both reach the target.
export function getArmAngles(target: Point, side: -1 | 1): ArmAngles {
  const x = target.x - SHOULDER.x;
  const y = target.y - SHOULDER.y;
  // A target that is too far away counts as just within reach. Otherwise acos() gives NaN.
  const distance = Math.min(UPPER_LENGTH + LOWER_LENGTH - 0.01, Math.hypot(x, y));

  const direction = Math.atan2(x, -y); // from the shoulder straight to the target
  const atShoulder = getTriangleAngle(UPPER_LENGTH, distance, LOWER_LENGTH);
  const atElbow = getTriangleAngle(UPPER_LENGTH, LOWER_LENGTH, distance);

  // The upper arm leans to the chosen side, the lower arm bends back to the target.
  const upper = direction + side * atShoulder;
  return { upper, lower: upper - side * (Math.PI - atElbow) };
}

// Law of cosines: the angle between the sides a and b, opposite to the third side
function getTriangleAngle(a: number, b: number, opposite: number): number {
  return Math.acos((a * a + b * b - opposite * opposite) / (2 * a * b));
}

// The way back: where the elbow and the wrist are with these angles
export function getArmPoints({ upper, lower }: ArmAngles): { elbow: Point; wrist: Point } {
  const elbow = movePoint(SHOULDER, upper, UPPER_LENGTH);
  return { elbow, wrist: movePoint(elbow, lower, LOWER_LENGTH) };
}

function movePoint(start: Point, angle: number, length: number): Point {
  return { x: start.x + length * Math.sin(angle), y: start.y - length * Math.cos(angle) };
}

// The elbow is always on the upper side: right of the line on the left, left of it on the right.
const ABOVE_PICK = getArmAngles({ x: PICK_X, y: HIGH_Y }, 1);
const ABOVE_PLACE = getArmAngles({ x: PLACE_X, y: HIGH_Y }, -1);

// Angles during one work cycle (progress 0 to 1): pick up the cap on the left, swing over,
// put it on the housing on the right, swing back.
export function getArmPose(progress: number): ArmAngles {
  if (progress < 0.3) {
    const down = ease(progress / 0.12) - ease((progress - 0.2) / 0.1);
    return getArmAngles({ x: PICK_X, y: lerp(HIGH_Y, LOW_Y, down) }, 1);
  }
  if (progress < 0.52) return swing(ABOVE_PICK, ABOVE_PLACE, (progress - 0.3) / 0.22);
  if (progress < 0.78) {
    const down = ease((progress - 0.52) / 0.1) - ease((progress - 0.7) / 0.08);
    return getArmAngles({ x: PLACE_X, y: lerp(HIGH_Y, LOW_Y, down) }, -1);
  }
  return swing(ABOVE_PLACE, ABOVE_PICK, (progress - 0.78) / 0.22);
}

// Between the two sides the joints turn evenly, so the arm swings over the top in an arc.
function swing(from: ArmAngles, to: ArmAngles, share: number): ArmAngles {
  const eased = ease(share);
  return {
    upper: lerp(from.upper, to.upper, eased),
    lower: lerp(from.lower, to.lower, eased),
  };
}

// How far the gripper is closed: 0 = open, 1 = it holds the cap
export function getGrip(progress: number): number {
  return ease((progress - 0.12) / 0.05) - ease((progress - 0.64) / 0.05);
}

// Which of the three drawn caps are visible. A new cap is already waiting on the left while
// the finished housing on the right is still there.
export function getVisibleCaps(progress: number) {
  return {
    waiting: progress < 0.16 || progress > 0.86,
    held: progress >= 0.16 && progress < 0.66,
    placed: progress >= 0.66 && progress < 0.96,
  };
}

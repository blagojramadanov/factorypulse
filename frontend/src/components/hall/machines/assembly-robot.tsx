import { useEffect, useRef } from 'react';
import type { Motion } from '@/lib/motion';
import { getArmPoints, getArmPose, getGrip, getVisibleCaps, SHOULDER } from '@/lib/robot-arm';
import type { Point } from '@/lib/robot-arm';
import type { DrawingProps } from '../machine-drawing';
import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';

const CYCLE_SECONDS = 4.2;

// Moves a part of the arm to its joint and turns it. SVG needs degrees instead of radians.
function place(element: SVGGElement | null, { x, y }: Point, angle: number): void {
  const degrees = (angle * 180) / Math.PI;
  element?.setAttribute('transform', `translate(${x} ${y}) rotate(${degrees})`);
}

function show(element: SVGElement | null, isVisible: boolean): void {
  element?.setAttribute('opacity', isVisible ? '1' : '0');
}

// Assembly robot: it picks up the orange cap on the left and puts it on the housing on the
// right. Where the arm is at which time is calculated in lib/robot-arm.ts.
export function AssemblyRobot({ machineId, registerDraw }: DrawingProps) {
  const upperArmRef = useRef<SVGGElement>(null);
  const lowerArmRef = useRef<SVGGElement>(null);
  const gripperRef = useRef<SVGGElement>(null);
  const leftFingerRef = useRef<SVGPathElement>(null);
  const rightFingerRef = useRef<SVGPathElement>(null);
  // Three drawings of the same cap. Only their visibility changes.
  const waitingCapRef = useRef<SVGRectElement>(null);
  const heldCapRef = useRef<SVGRectElement>(null);
  const placedCapRef = useRef<SVGRectElement>(null);

  useEffect(() => {
    function draw({ progress }: Motion): void {
      const angles = getArmPose(progress);
      const { elbow, wrist } = getArmPoints(angles);
      place(upperArmRef.current, SHOULDER, angles.upper);
      place(lowerArmRef.current, elbow, angles.lower);
      place(gripperRef.current, wrist, 0); // the gripper always points straight down

      // Open: each finger is 2 to the outside. Closed: 1 to the inside.
      const finger = getGrip(progress) * 3 - 2;
      leftFingerRef.current?.setAttribute('transform', `translate(${finger})`);
      rightFingerRef.current?.setAttribute('transform', `translate(${-finger})`);

      const caps = getVisibleCaps(progress);
      show(waitingCapRef.current, caps.waiting);
      show(heldCapRef.current, caps.held);
      show(placedCapRef.current, caps.placed);
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    <>
      {/* Light from the ceiling lamp, safety fence with yellow posts, signal tower */}
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <g stroke="#5b8791" strokeWidth="2" opacity="0.55">
        <path d="M22 210h276M22 250h276M22 290h276M22 330h276M22 370h276" />
        <path d="M50 210v190M80 210v190M110 210v190M140 210v190M170 210v190M200 210v190M230 210v190M260 210v190" />
      </g>
      <path className="paint-yellow" d="M16 200h7v200h-7zM297 200h7v200h-7z" />
      <SignalTower x={290} y={134} />

      {/* Two tables: the cap waits on the left, the housing stands on the right */}
      <path className="paint-body" d="M28 340h72v60H28zM220 340h72v60h-72z" />
      <path className="paint-trim" d="M24 332h80v10H24zM216 332h80v10h-80z" />
      <rect className="paint-dark" x="44" y="318" width="40" height="14" rx="3" />
      <rect
        ref={waitingCapRef}
        className="paint-orange"
        x="54"
        y="305"
        width="20"
        height="13"
        rx="3"
      />
      <rect className="paint-teal" x="240" y="310" width="32" height="22" rx="5" />
      <rect x="246" y="315" width="20" height="8" rx="2" fill="#177f86" />
      <rect
        ref={placedCapRef}
        className="paint-orange"
        x="246"
        y="304"
        width="20"
        height="13"
        rx="3"
        opacity="0"
      />

      {/* Base, then the arm. Each part is drawn around its own joint at 0 0. */}
      <path className="paint-dark" d="M112 386h96v14h-96z" />
      <path className="paint-orange-dark" d="M124 386l10-52h52l10 52z" />
      <g ref={upperArmRef}>
        <path className="paint-orange" d="M-22 0a22 22 0 0 0 44 0L15-100h-30z" />
        <path className="paint-orange-dark" d="M6 0L5-100h10L22 0z" />
        <circle className="paint-dark" r="13" />
        <circle className="paint-steel" r="6" />
      </g>
      <g ref={lowerArmRef}>
        <path className="paint-orange" d="M-18 0a18 18 0 0 0 36 0L10-95h-20z" />
        <path className="paint-orange-dark" d="M5 0L3-95h7L18 0z" />
        <circle className="paint-dark" r="11" />
        <circle className="paint-steel" r="5" />
      </g>
      <g ref={gripperRef}>
        <circle className="paint-dark" r="10" />
        <rect className="paint-steel" x="-5" y="4" width="10" height="12" />
        <rect className="paint-dark" x="-15" y="15" width="30" height="6" rx="2" />
        <path ref={leftFingerRef} className="paint-trim" d="M-15 20h5v14h-5z" />
        <path ref={rightFingerRef} className="paint-trim" d="M10 20h5v14h-5z" />
        <rect
          ref={heldCapRef}
          className="paint-orange"
          x="-10"
          y="21"
          width="20"
          height="13"
          rx="3"
          opacity="0"
        />
      </g>
      <Smoke y={40} />
    </>
  );
}

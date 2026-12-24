import { useEffect, useRef } from 'react';
import type { Motion } from '@/lib/motion';
import { ease, lerp } from '@/lib/motion';
import type { DrawingProps } from '../machine-drawing';
import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';

const CYCLE_SECONDS = 3.2;
const BOXES = [0, 1]; // the box in work and the next one, which already moves in
const FLAP_LENGTH = 25;
const FLAP_OPEN = -2.2; // angle in radians, 0 = closed

// Moves one box. closed: 0 = both flaps are open, 1 = closed.
function drawBox(box: Element | undefined, x: number, closed: number): void {
  if (!box) return;
  const [leftFlap, rightFlap, , tape] = box.children; // same order as in the JSX below
  box.setAttribute('transform', `translate(${x} 332)`);

  const angle = lerp(FLAP_OPEN, 0, closed);
  const flapX = FLAP_LENGTH * Math.cos(angle);
  const flapY = FLAP_LENGTH * Math.sin(angle);
  leftFlap?.setAttribute('d', `M-25-45l${flapX} ${flapY}`);
  rightFlap?.setAttribute('d', `M25-45l${-flapX} ${flapY}`);
  tape?.setAttribute('opacity', closed > 0.95 ? '1' : '0');
}

// Packaging machine: a box moves in, its flaps close, the press comes down and the closed box
// moves out.
export function Packager({ machineId, registerDraw }: DrawingProps) {
  const pressRef = useRef<SVGGElement>(null);
  const boxesRef = useRef<SVGGElement>(null);
  const beltRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    function draw({ progress }: Motion): void {
      const movedIn = ease(progress / 0.32);
      const movedOut = ease((progress - 0.7) / 0.3);
      const closed = ease((progress - 0.32) / 0.14);
      const pressed = ease((progress - 0.34) / 0.14) - ease((progress - 0.52) / 0.14);

      // At the end of the cycle, the second box stands where the first one starts again.
      // So nobody sees that they swap.
      const boxX = lerp(lerp(30, 160, movedIn), 300, movedOut);
      drawBox(boxesRef.current?.children[0], boxX, closed);
      drawBox(boxesRef.current?.children[1], lerp(-110, 30, movedOut), 0);

      pressRef.current?.setAttribute('transform', `translate(0 ${pressed * 68})`);
      // The belt moves as far as the boxes: 130 in and 140 out.
      const beltWay = movedIn * 130 + movedOut * 140;
      beltRef.current?.setAttribute('stroke-dashoffset', String(-beltWay));
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    <>
      {/* Light from the ceiling lamp, signal tower and the dark inside */}
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <SignalTower x={252} y={84} />
      <rect className="paint-window" x="60" y="170" width="200" height="164" />
      <rect className="light-inside" x="60" y="170" width="200" height="164" />

      {/* Press and boxes. The clip path hides what is outside of the machine. */}
      <clipPath id="packager-window">
        <rect x="66" y="150" width="188" height="190" />
      </clipPath>
      <g clipPath="url(#packager-window)">
        <g ref={pressRef}>
          <rect className="paint-steel" x="150" y="100" width="20" height="96" />
          <rect className="paint-trim" x="128" y="194" width="64" height="16" rx="3" />
          <rect className="paint-yellow" x="134" y="210" width="52" height="5" />
        </g>
        <g ref={boxesRef}>
          {BOXES.map((box) => (
            // The order matters for drawBox: left flap, right flap, box, tape, print
            <g key={box}>
              <path stroke="#c18b49" strokeWidth="5" strokeLinecap="round" />
              <path stroke="#c18b49" strokeWidth="5" strokeLinecap="round" />
              <path d="M-26-44h52V0h-52z" fill="#d9a566" />
              <path d="M-5-46H5v20H-5z" fill="#f0d3a4" opacity="0" />
              <path d="M8-14h10M8-9h10" stroke="#a87437" strokeWidth="2" />
            </g>
          ))}
        </g>
      </g>

      {/* Housing around the opening */}
      <rect className="paint-body" x="36" y="144" width="248" height="34" rx="8" />
      <rect className="paint-teal" x="36" y="164" width="248" height="7" />
      <rect className="paint-body" x="40" y="170" width="28" height="230" rx="4" />
      <rect className="paint-trim" x="252" y="170" width="28" height="230" rx="4" />

      {/* Base with the small belt under the boxes */}
      <rect className="paint-body" x="40" y="342" width="240" height="58" rx="6" />
      <rect className="paint-dark" x="52" y="332" width="216" height="11" rx="5" />
      <path
        ref={beltRef}
        d="M56 337.5h208"
        stroke="#5b8791"
        strokeWidth="3"
        strokeDasharray="10 8"
      />
      <path className="paint-trim" d="M40 372h240v22a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z" />

      {/* Screen and emergency stop */}
      <rect className="paint-window" x="46" y="190" width="16" height="30" rx="2" />
      <path className="screen" d="M49 196h10v4H49zM49 204h7v4h-7z" />
      <circle cx="54" cy="236" r="6" fill="#e03a2c" />
      <Smoke y={24} />
    </>
  );
}

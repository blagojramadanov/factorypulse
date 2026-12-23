import { useEffect, useRef } from 'react';
import type { Motion } from '@/lib/motion';
import { clamp, createChips, ease, lerp } from '@/lib/motion';
import type { DrawingProps } from '../machine-drawing';
import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';
import { drawChips } from './draw-chips';

const CYCLE_SECONDS = 6;
const CHIPS = createChips(12);
const QUARTERS = [0, 1, 2, 3]; // four jaws and four lines, a quarter turn apart

// Lathe: here the workpiece turns and the tool stands. The tool moves along the part
// from right to left and makes it thinner.
export function Lathe({ machineId, registerDraw }: DrawingProps) {
  const jawsRef = useRef<SVGGElement>(null);
  const rawPartRef = useRef<SVGRectElement>(null);
  const finishedPartRef = useRef<SVGRectElement>(null);
  const linesRef = useRef<SVGGElement>(null);
  const toolRef = useRef<SVGGElement>(null);
  const chipsRef = useRef<SVGGElement>(null);
  const screenRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    function draw({ progress, time, rate }: Motion): void {
      const toolX = lerp(196, 122, ease((progress - 0.1) / 0.7));
      // 0 = the tool touches the part, 1 = it has moved away (at the start and at the end)
      const away = 1 - ease(progress / 0.1) + ease((progress - 0.82) / 0.14);

      // We look at the chuck from the side. So a jaw that turns seems to go up and down,
      // and it is hidden while it is on the back (cos < 0).
      QUARTERS.forEach((quarter) => {
        const angle = time * 9 + quarter * 1.571; // 1.571 = a quarter turn in radians
        const height = Math.sin(angle);
        const isInFront = Math.cos(angle) > 0;

        const jaw = jawsRef.current?.children[quarter];
        jaw?.setAttribute('y', String(258.5 + height * 30));
        jaw?.setAttribute('opacity', isInFront ? '1' : '0');

        // Lines on the part turn with it. They are closer together where it is thin.
        const line = linesRef.current?.children[quarter];
        const thickLine = `M100 ${263 + height * 20}H${toolX}`;
        line?.setAttribute('d', `${thickLine}M${toolX} ${263 + height * 13}H200`);
        line?.setAttribute('opacity', isInFront ? '0.7' : '0');
      });

      // Left of the tool the part is still thick, right of it the part is finished.
      // At the end of the cycle, a new thick part appears.
      const isNewPart = progress > 0.97;
      rawPartRef.current?.setAttribute('width', String((isNewPart ? 200 : toolX) - 100));
      finishedPartRef.current?.setAttribute('x', String(toolX));
      finishedPartRef.current?.setAttribute('width', String(isNewPart ? 0 : 200 - toolX));

      toolRef.current?.setAttribute('transform', `translate(${toolX} ${278 + away * 22})`);
      const visibility = (1 - clamp(away)) * rate;
      drawChips(chipsRef.current, CHIPS, { x: toolX, y: 276 }, time, visibility);

      // Wave on the screen: flat while the machine stands still
      const waveHeight = 8 * (0.25 + rate * 0.75);
      const wave = Array.from({ length: 11 }, (_, index) => {
        return `${256 + index * 3} ${227 + Math.sin(time * 4 + index * 0.9) * waveHeight}`;
      });
      screenRef.current?.setAttribute('d', `M${wave.join('L')}`);
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    <>
      {/* Light from the ceiling lamp, signal tower, housing and window */}
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <SignalTower x={256} y={114} />
      <path className="paint-trim" d="M42 178h238l18 18H22z" />
      <path className="paint-body" d="M20 194h280v196a10 10 0 0 1-10 10H30a10 10 0 0 1-10-10z" />
      <rect className="paint-trim" x="20" y="350" width="280" height="50" rx="8" />
      <rect className="paint-teal" x="20" y="336" width="280" height="8" />
      <rect className="paint-steel-dark" x="36" y="206" width="206" height="122" rx="12" />
      <rect className="paint-window" x="42" y="212" width="194" height="110" rx="8" />

      {/* Everything behind the window. The clip path hides what is outside of it. */}
      <clipPath id="lathe-window">
        <rect x="42" y="212" width="194" height="110" rx="8" />
      </clipPath>
      <g clipPath="url(#lathe-window)">
        <rect className="light-inside" x="42" y="212" width="194" height="110" />
        <path className="paint-dark" d="M42 302h194v20H42z" />
        {/* Chuck: it holds the part on the left */}
        <rect className="paint-trim" x="40" y="222" width="30" height="82" rx="3" />
        <rect className="paint-steel-dark" x="70" y="226" width="30" height="74" rx="4" />
        <g ref={jawsRef} className="paint-trim">
          {QUARTERS.map((quarter) => (
            <rect key={quarter} x="96" width="12" height="9" rx="2" />
          ))}
        </g>
        <rect ref={rawPartRef} x="100" y="243" width="50" height="40" fill="#b9c7ca" />
        <rect ref={finishedPartRef} x="150" y="250" width="50" height="26" fill="#dbe4e6" />
        <g ref={linesRef} stroke="#7f969b" strokeWidth="2">
          {QUARTERS.map((quarter) => (
            <path key={quarter} />
          ))}
        </g>
        {/* Tailstock: its tip supports the part on the right */}
        <path className="paint-steel-dark" d="M200 263l16-11v22z" />
        <rect className="paint-trim" x="214" y="248" width="26" height="30" rx="3" />
        <g ref={toolRef}>
          <path className="paint-yellow" d="M-5 3l5-5 6 5v12H-5z" />
          <rect className="paint-steel" x="-9" y="14" width="20" height="16" />
          <rect className="paint-trim" x="-24" y="28" width="50" height="16" rx="3" />
        </g>
        <g ref={chipsRef} fill="#ffd873">
          {CHIPS.map((chip) => (
            <rect key={chip.delay} width="5" height="2.5" rx="1" />
          ))}
        </g>
      </g>

      {/* Reflection on the glass, control panel and air slots */}
      <path d="M66 216h30l-38 102H46v-46z" fill="#fff" opacity="0.07" />
      <rect className="paint-dark" x="250" y="206" width="42" height="92" rx="6" />
      <rect className="paint-window" x="254" y="211" width="34" height="32" rx="3" />
      <path ref={screenRef} className="screen screen-line" />
      <circle className="paint-steel" cx="262" cy="254" r="4" />
      <circle className="paint-steel" cx="280" cy="254" r="4" />
      <circle cx="271" cy="276" r="9" fill="#ffc83d" />
      <circle cx="271" cy="276" r="6" fill="#e03a2c" />
      <path d="M36 364h60M36 372h60M36 380h60" stroke="#93a7ab" strokeWidth="3" />
      <Smoke y={50} />
    </>
  );
}

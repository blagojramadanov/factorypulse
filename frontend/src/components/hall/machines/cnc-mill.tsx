import { useEffect, useRef } from 'react';
import type { Motion } from '@/lib/motion';
import { createChips, ease, getChipPosition, lerp } from '@/lib/motion';
import type { DrawingProps } from '../machine-drawing';
import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';
import { CncMillPanel } from './cnc-mill-panel';

const CYCLE_SECONDS = 6.5;
const CHIPS = createChips(14);

// CNC mill: the tool goes down, cuts a pocket into the workpiece and goes up again.
export function CncMill({ machineId, registerDraw }: DrawingProps) {
  const tableRef = useRef<SVGGElement>(null);
  const pocketRef = useRef<SVGRectElement>(null);
  const spindleRef = useRef<SVGGElement>(null);
  const fluteRef = useRef<SVGPathElement>(null);
  const coolantRef = useRef<SVGPathElement>(null);
  const chipsRef = useRef<SVGGElement>(null);
  const screenRef = useRef<SVGGElement>(null);

  useEffect(() => {
    function draw({ progress, time, rate }: Motion): void {
      const cut = ease((progress - 0.12) / 0.7); // 0 = left end of the pocket, 1 = right end
      const down = ease(progress / 0.12) - ease((progress - 0.86) / 0.12); // 1 = tool is down
      const toolX = lerp(-20, 20, cut);

      const toolY = lerp(-26, 6, down);
      spindleRef.current?.setAttribute('transform', `translate(${toolX} ${toolY})`);
      const tableX = Math.sin(progress * 2 * Math.PI) * 5;
      tableRef.current?.setAttribute('transform', `translate(${tableX})`);

      // The pocket grows behind the tool. At the end of the cycle, a new workpiece appears.
      pocketRef.current?.setAttribute('width', String(48 * cut));
      pocketRef.current?.setAttribute('opacity', progress > 0.95 ? '0' : '1');

      // Three short lines run down the tool, which looks as if it were turning.
      const flutes = [0, 9, 18].map((start) => `M128 ${237 + ((start + time * 40) % 27)}l8-5`);
      fluteRef.current?.setAttribute('d', flutes.join(''));

      // Coolant and chips only appear while the tool is cutting.
      coolantRef.current?.setAttribute('stroke-dashoffset', String(-time * 60));
      coolantRef.current?.setAttribute('opacity', String(down * rate * 0.8));
      CHIPS.forEach((chip, index) => {
        const { x, y, rotation, opacity } = getChipPosition(chip, time);
        const element = chipsRef.current?.children[index];
        const position = `translate(${132 + toolX + x} ${268 + y}) rotate(${rotation})`;
        element?.setAttribute('transform', position);
        element?.setAttribute('opacity', String(opacity * down * rate));
      });

      // Bars on the screen of the control panel
      [...(screenRef.current?.children ?? [])].forEach((bar, index) => {
        const height = 8 + 8 * (1 + Math.sin(time * 2 + index * 1.7));
        bar.setAttribute('height', String(height));
        bar.setAttribute('y', String(206 - height));
      });
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    <>
      {/* Light from the ceiling lamp, signal tower, housing and window */}
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <SignalTower x={246} y={66} />
      <path className="paint-trim" d="M56 130h212l14 14H42z" />
      <rect className="paint-body" x="28" y="142" width="264" height="258" rx="10" />
      <rect className="paint-trim" x="28" y="346" width="264" height="54" rx="8" />
      <rect className="paint-teal" x="28" y="332" width="264" height="8" />
      <rect className="paint-steel-dark" x="42" y="160" width="180" height="164" rx="12" />
      <rect className="paint-window" x="48" y="166" width="168" height="152" rx="8" />

      {/* Everything behind the window. The clip path hides what is outside of it. */}
      <clipPath id="cnc-mill-window">
        <rect x="48" y="166" width="168" height="152" rx="8" />
      </clipPath>
      <g clipPath="url(#cnc-mill-window)">
        <rect className="light-inside" x="48" y="166" width="168" height="152" />
        <path d="M66 166v152M198 166v152" stroke="#24505b" strokeWidth="6" />
        <g ref={tableRef}>
          <rect className="paint-steel-dark" x="66" y="294" width="132" height="12" rx="2" />
          <path className="paint-dark" d="M80 306h104v14H80z" />
          <path className="paint-steel" d="M88 274h12v20H88zM164 274h12v20h-12z" />
          <rect x="100" y="262" width="64" height="32" fill="#b9c7ca" />
          <rect x="100" y="262" width="64" height="5" fill="#e2eaeb" />
          <rect ref={pocketRef} className="paint-window" x="108" y="262" width="0" height="9" />
        </g>
        <g ref={spindleRef}>
          <rect className="paint-trim" x="108" y="120" width="48" height="88" rx="4" />
          <path className="paint-dark" d="M108 178h48v6h-48z" />
          <path className="paint-steel-dark" d="M114 208h36l-8 16h-20z" />
          <rect className="paint-steel" x="124" y="224" width="16" height="9" />
          <rect x="128" y="233" width="8" height="28" fill="#e2eaeb" />
          <path ref={fluteRef} stroke="#6f878d" strokeWidth="2" />
          <path
            ref={coolantRef}
            d="M152 206l-14 52"
            stroke="#8fe6ea"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="5 5"
          />
        </g>
        <g ref={chipsRef} fill="#ffd873">
          {CHIPS.map((chip) => (
            <rect key={chip.delay} width="5" height="2.5" rx="1" />
          ))}
        </g>
      </g>

      {/* Reflection on the glass, and the door handle */}
      <path d="M66 170h34l-46 144h-4V214z" fill="#fff" opacity="0.07" />
      <rect className="paint-steel" x="206" y="226" width="6" height="40" rx="3" />
      <CncMillPanel screenRef={screenRef} />
      <path d="M44 360h60M44 368h60M44 376h60" stroke="#93a7ab" strokeWidth="3" />
      <Smoke />
    </>
  );
}

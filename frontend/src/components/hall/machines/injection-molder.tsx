import { useEffect, useRef } from 'react';
import type { Motion } from '@/lib/motion';
import { clamp, ease, lerp } from '@/lib/motion';
import type { DrawingProps } from '../machine-drawing';
import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';

const CYCLE_SECONDS = 5;
const GRANULES = [0, 1, 2, 3, 4, 5, 6];

// Injection moulding machine: the mould closes, hot plastic flows in and cools down,
// the mould opens and the finished part drops out.
export function InjectionMolder({ machineId, registerDraw }: DrawingProps) {
  const pistonRef = useRef<SVGRectElement>(null);
  const movingMouldRef = useRef<SVGGElement>(null);
  const meltRef = useRef<SVGRectElement>(null);
  const partRef = useRef<SVGRectElement>(null);
  const heatersRef = useRef<SVGGElement>(null);
  const granulesRef = useRef<SVGGElement>(null);
  const screenRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    function draw({ progress, time, rate }: Motion): void {
      // 0 = mould open, 1 = mould closed. The piston pushes the left half.
      const closed = ease(progress / 0.18) - ease((progress - 0.66) / 0.16);
      const mouldX = lerp(0, 20, closed);
      movingMouldRef.current?.setAttribute('transform', `translate(${mouldX})`);
      pistonRef.current?.setAttribute('width', String(20 + mouldX));

      // 1 = the mould is full of hot plastic. The heater bands glow brightest then.
      const filled = ease((progress - 0.2) / 0.15) - ease((progress - 0.45) / 0.2);
      meltRef.current?.setAttribute('opacity', String(filled * 0.9));
      const glow = 0.35 + 0.65 * filled * rate + 0.15 * Math.sin(time * 3) * rate;
      heatersRef.current?.setAttribute('opacity', String(glow));

      // The finished part falls faster and faster (fall * fall) and turns a little.
      const fall = clamp((progress - 0.8) / 0.18);
      const partPosition = `translate(105 ${265 + fall * fall * 78}) rotate(${fall * 50})`;
      partRef.current?.setAttribute('transform', partPosition);
      partRef.current?.setAttribute('opacity', progress > 0.78 && progress < 0.99 ? '1' : '0');

      // Plastic granules trickle into the funnel again and again.
      GRANULES.forEach((granule) => {
        const element = granulesRef.current?.children[granule];
        const way = (time * 0.7 + granule / GRANULES.length) % 1; // 0 = top, 1 = bottom
        const x = 212 + ((granule * 37) % 30); // spreads them over the width of the funnel
        element?.setAttribute('transform', `translate(${x} ${182 + way * 22})`);
        element?.setAttribute('opacity', String(rate));
      });

      // Pressure curve on the screen, it moves along with the cycle
      const curve = Array.from({ length: 9 }, (_, index) => {
        const position = (progress + index / 8) % 1;
        const pressure = ease(position / 0.25) - ease((position - 0.45) / 0.25);
        return `L${272 + index * 3.5} ${214 - 22 * pressure}`;
      });
      screenRef.current?.setAttribute('d', `M272 214${curve.join('')}`);
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    <>
      {/* Light from the ceiling lamp, signal tower, control cabinet and base */}
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <SignalTower x={276} y={112} />
      <rect className="paint-body" x="262" y="176" width="48" height="160" rx="6" />
      <rect className="paint-window" x="268" y="186" width="36" height="34" rx="3" />
      <path ref={screenRef} className="screen screen-line" />
      <path className="paint-steel" d="M274 232h24v4h-24zM274 241h24v4h-24z" />
      <rect className="paint-body" x="10" y="332" width="300" height="68" rx="8" />
      <rect className="paint-teal" x="10" y="342" width="300" height="8" />
      <rect className="paint-trim" x="10" y="366" width="300" height="34" rx="8" />

      {/* Window with the mould: piston and left half move, the right half stands still */}
      <rect className="paint-window" x="16" y="196" width="142" height="136" rx="6" />
      <rect className="light-inside" x="16" y="196" width="142" height="136" />
      <path className="paint-steel" d="M30 222h122v7H30zM30 300h122v7H30z" />
      <rect className="paint-trim" x="22" y="208" width="16" height="114" rx="2" />
      <rect ref={pistonRef} className="paint-steel" x="38" y="254" width="20" height="20" />
      <g ref={movingMouldRef}>
        <rect className="paint-trim" x="58" y="212" width="14" height="106" rx="2" />
        <rect className="paint-steel-dark" x="72" y="232" width="22" height="66" />
        <path className="paint-dark" d="M88 252h6v26h-6z" />
      </g>
      <rect className="paint-trim" x="136" y="208" width="16" height="114" rx="2" />
      <rect className="paint-steel-dark" x="114" y="232" width="22" height="66" />
      <rect
        ref={meltRef}
        x="108"
        y="252"
        width="28"
        height="26"
        rx="4"
        fill="#ff9a3d"
        opacity="0"
      />
      <rect
        ref={partRef}
        className="paint-teal"
        x="-13"
        y="-11"
        width="26"
        height="22"
        rx="4"
        opacity="0"
      />
      <path d="M44 200h30l-34 128H20v-40z" fill="#fff" opacity="0.07" />

      {/* Nozzle and heated barrel, which melts the plastic */}
      <path className="paint-steel-dark" d="M152 260l10-8h6v26h-6l-10-8z" />
      <rect className="paint-trim" x="166" y="250" width="98" height="30" rx="4" />
      <g ref={heatersRef} fill="#ff8a2a">
        <rect x="174" y="247" width="11" height="36" rx="2" />
        <rect x="191" y="247" width="11" height="36" rx="2" />
        <rect x="208" y="247" width="11" height="36" rx="2" />
      </g>
      <path className="paint-steel" d="M172 280h14v52h-14zM240 280h14v52h-14z" />

      {/* Funnel with plastic granules */}
      <path d="M196 178h62l-18 58v14h-26v-14z" fill="#cfe9ea" opacity="0.35" />
      <path className="paint-teal" d="M203 200h48l-11 36v14h-26v-14z" />
      <path className="paint-trim" d="M192 172h70v8h-70z" />
      <g ref={granulesRef} fill="#8fe6ea">
        {GRANULES.map((granule) => (
          <circle key={granule} r="2.5" />
        ))}
      </g>
      <Smoke x={50} y={56} />
    </>
  );
}

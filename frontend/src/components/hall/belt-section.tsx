import { useEffect, useRef } from 'react';
import type { RegisterDraw } from '@/hooks/use-machine-animation';
import { MACHINE_WIDTH } from '@/lib/hall';
import type { Motion } from '@/lib/motion';
import { BeltItem } from './belt-item';

const ITEMS = [0, 1, 2, 3];
const ITEM_DISTANCE = MACHINE_WIDTH / ITEMS.length;
// Time until each part is where the next one was. Then the picture looks the same as at the
// start, so the movement can begin again and nobody sees it.
const CYCLE_SECONDS = 1.74;
// The dashes repeat every 26 (14 + 12). A cycle must move them by a multiple of this.
const DASHES_PER_CYCLE = 4 * 26;

interface BeltSectionProps {
  machineId: string; // the machine that sets the speed
  index: number; // 0 = before the first machine, 1 = after it, and so on
  registerDraw: RegisterDraw;
}

// One section of the conveyor belt with the parts on it
export function BeltSection({ machineId, index, registerDraw }: BeltSectionProps) {
  const itemsRef = useRef<SVGGElement>(null);
  const dashesRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    function draw({ progress }: Motion): void {
      itemsRef.current?.setAttribute('transform', `translate(${progress * ITEM_DISTANCE})`);
      dashesRef.current?.setAttribute('stroke-dashoffset', String(-progress * DASHES_PER_CYCLE));
    }

    return registerDraw(machineId, CYCLE_SECONDS, draw);
  }, [machineId, registerDraw]);

  return (
    // Each section starts in the middle of a machine, behind its gate.
    <g transform={`translate(${(index - 0.5) * MACHINE_WIDTH} 448)`}>
      <path
        ref={dashesRef}
        d={`M0 3h${MACHINE_WIDTH}`}
        stroke="#5b8791"
        strokeWidth="3"
        strokeDasharray="14 12"
      />
      <g ref={itemsRef}>
        {ITEMS.map((item) => (
          <g key={item} transform={`translate(${item * ITEM_DISTANCE})`}>
            <BeltItem stage={index} />
          </g>
        ))}
      </g>
    </g>
  );
}

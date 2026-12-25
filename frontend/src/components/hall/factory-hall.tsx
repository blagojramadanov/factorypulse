import { useRef } from 'react';
import { useMachineAnimation } from '@/hooks/use-machine-animation';
import { MACHINE_WIDTH } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';
import { ConveyorBelt } from './conveyor-belt';
import { HallBackground } from './hall-background';
import { MachineDrawing } from './machine-drawing';
import { MachinePlate } from './machine-plate';

interface FactoryHallProps {
  machines: MachineWithState[];
  hotMachineIds: Set<string>;
  isCurrent: boolean; // the live values are up to date
  selectedId: string | undefined;
  onSelect?: (machineId: string) => void; // missing = nothing can be selected yet
  closeUp: SVGSVGElement | null; // copies a drawing, so the hall also moves while it is visible
}

// The production hall: one SVG with all machines, and one plate below each machine.
// Below 1080 px both scroll sideways together, so the page itself never does.
export function FactoryHall({
  machines,
  hotMachineIds,
  isCurrent,
  selectedId,
  onSelect,
  closeUp,
}: FactoryHallProps) {
  const hallRef = useRef<SVGSVGElement>(null);
  const registerDraw = useMachineAnimation(machines, isCurrent, hallRef, closeUp);

  return (
    // The colours of the scrollbar fit the dark hall in light mode, too.
    <div
      role="group"
      aria-label="Produktionslinie"
      className="overflow-x-auto [scrollbar-color:#3d6f7b_transparent]"
    >
      <div className="mx-auto max-w-[1700px] min-w-[1080px]">
        {/* role="img": screen readers read the label. The plates say everything in text. */}
        <svg
          ref={hallRef}
          role="img"
          aria-label={`Animierte Produktionshalle mit ${machines.length} Plätzen`}
          viewBox={`0 40 ${machines.length * MACHINE_WIDTH} 470`}
          className="block h-auto w-full"
        >
          <HallBackground machineCount={machines.length} />
          {machines.map((machine, index) => (
            <MachineDrawing
              key={machine.id}
              machine={machine}
              position={index}
              isHot={hotMachineIds.has(machine.id)}
              isCurrent={isCurrent}
              registerDraw={registerDraw}
              onSelect={onSelect}
            />
          ))}
          <ConveyorBelt
            machines={machines}
            hotMachineIds={hotMachineIds}
            isCurrent={isCurrent}
            registerDraw={registerDraw}
          />
        </svg>

        {/* The number of columns comes from the data, so Tailwind cannot know it in advance. */}
        <div
          className="grid bg-floor"
          style={{ gridTemplateColumns: `repeat(${machines.length}, 1fr)` }}
        >
          {machines.map((machine) => (
            <MachinePlate
              key={machine.id}
              machine={machine}
              isHot={hotMachineIds.has(machine.id)}
              isCurrent={isCurrent}
              isSelected={machine.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

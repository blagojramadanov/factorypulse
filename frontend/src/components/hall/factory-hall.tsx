import type { MachineWithState } from '@/lib/types';
import { MachinePlate } from './machine-plate';

interface FactoryHallProps {
  machines: MachineWithState[];
  hotMachineIds: Set<string>;
  isCurrent: boolean; // the live values are up to date
  selectedId: string | undefined;
  onSelect: (machineId: string) => void;
}

// The production line, one plate per machine. Below 1080 px it scrolls sideways on its own,
// so the page itself never does.
export function FactoryHall({
  machines,
  hotMachineIds,
  isCurrent,
  selectedId,
  onSelect,
}: FactoryHallProps) {
  return (
    <div role="group" aria-label="Maschinen" className="overflow-x-auto bg-floor">
      {/* The number of columns comes from the data, so Tailwind cannot know it in advance. */}
      <div
        className="mx-auto grid max-w-[1700px] min-w-[1080px]"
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
  );
}

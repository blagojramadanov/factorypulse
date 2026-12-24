import type { RegisterDraw } from '@/hooks/use-machine-animation';
import { getDrawingClass, MACHINE_WIDTH } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';
import { BeltGate } from './belt-gate';
import { BeltSection } from './belt-section';

const ROLLER_STEP = 40; // distance between two rollers

interface ConveyorBeltProps {
  machines: MachineWithState[];
  hotMachineIds: Set<string>;
  isCurrent: boolean; // the live values are up to date
  registerDraw: RegisterDraw;
}

// The conveyor belt in front of the machines. It has one section per machine, from the gate of
// this machine to the next gate. Each section moves as fast as its machine works. The parts on
// it are only decoration, the real numbers are in the text of the page.
export function ConveyorBelt({
  machines,
  hotMachineIds,
  isCurrent,
  registerDraw,
}: ConveyorBeltProps) {
  const width = machines.length * MACHINE_WIDTH;
  const rollerCount = width / ROLLER_STEP + 1;

  return (
    <g>
      <rect y="448" width={width} height="16" fill="#28525e" />
      {Array.from({ length: rollerCount }, (_, index) => (
        <circle key={index} cx={index * ROLLER_STEP} cy="465" r="6" fill="#5b8791" />
      ))}
      <path d={`M0 474h${width}`} stroke="#3d6f7b" strokeWidth="5" />

      {/* The raw material on the way to the first machine. The first machine pulls it in. */}
      {machines[0] && (
        <BeltSection machineId={machines[0].id} index={0} registerDraw={registerDraw} />
      )}
      {machines.map((machine, position) => (
        <BeltSection
          key={machine.id}
          machineId={machine.id}
          index={position + 1}
          registerDraw={registerDraw}
        />
      ))}

      {/* Drawn last: the parts change their shape while they are hidden behind a gate. */}
      {machines.map((machine, position) => (
        <g
          key={machine.id}
          className={getDrawingClass(machine.live, hotMachineIds.has(machine.id), isCurrent)}
          transform={`translate(${position * MACHINE_WIDTH + 118} 404)`}
        >
          <BeltGate />
        </g>
      ))}
    </g>
  );
}

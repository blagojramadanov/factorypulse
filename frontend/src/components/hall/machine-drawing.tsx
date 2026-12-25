import type { ComponentType } from 'react';
import type { RegisterDraw } from '@/hooks/use-machine-animation';
import { getDrawingClass, getDrawingId, MACHINE_WIDTH } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';
import { AssemblyRobot } from './machines/assembly-robot';
import { CncMill } from './machines/cnc-mill';
import { InjectionMolder } from './machines/injection-molder';
import { Lathe } from './machines/lathe';
import { Packager } from './machines/packager';
import { UnknownMachine } from './machines/unknown-machine';

export interface DrawingProps {
  machineId: string;
  registerDraw: RegisterDraw;
}

// Which drawing belongs to which machine
const DRAWINGS: Partial<Record<string, ComponentType<DrawingProps>>> = {
  'M-01': CncMill,
  'M-02': Lathe,
  'M-03': InjectionMolder,
  'M-04': AssemblyRobot,
  'M-05': Packager,
};

interface MachineDrawingProps {
  machine: MachineWithState;
  position: number; // place in the hall: 0 = first from the left
  isHot: boolean; // has an alarm that is not cleared yet
  isCurrent: boolean; // the live values are up to date
  registerDraw: RegisterDraw;
  onSelect?: (machineId: string) => void; // missing = cannot be selected
}

// Puts the right drawing in its place and gives it the CSS classes for its state.
export function MachineDrawing({
  machine,
  position,
  isHot,
  isCurrent,
  registerDraw,
  onSelect,
}: MachineDrawingProps) {
  const Drawing = DRAWINGS[machine.id] ?? UnknownMachine;

  return (
    // The click is an extra for the mouse. With the keyboard, the plate below does the same.
    <g
      id={getDrawingId(machine.id)}
      className={`${onSelect ? 'cursor-pointer' : ''} ${getDrawingClass(machine.live, isHot, isCurrent)}`}
      transform={`translate(${position * MACHINE_WIDTH})`}
      onClick={() => onSelect?.(machine.id)}
    >
      <Drawing machineId={machine.id} registerDraw={registerDraw} />
    </g>
  );
}

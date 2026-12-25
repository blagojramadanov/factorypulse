import type { Ref } from 'react';
import { getMachineCondition } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';
import { HistoryCharts } from '../charts/history-charts';
import { getPeriodLabel, PeriodSelect } from '../period-select';
import type { PeriodMinutes } from '../period-select';
import { StatusDot } from '../status-dot';
import type { OeeResult } from '../use-oee';
import { MachineCloseUp } from './machine-close-up';
import { OeeSection } from './oee-section';

interface MachineDetailProps {
  machine: MachineWithState; // the selected one
  position: number; // place in the hall: 0 = first from the left
  isHot: boolean; // has an alarm that is not cleared yet
  isCurrent: boolean; // the live values are up to date
  now: Date;
  oee: OeeResult;
  period: PeriodMinutes;
  onPeriodChange: (minutes: PeriodMinutes) => void;
  pictureRef: Ref<SVGSVGElement>;
}

// Everything about the machine that is selected in the hall
export function MachineDetail({
  machine,
  position,
  isHot,
  isCurrent,
  now,
  oee,
  period,
  onPeriodChange,
  pictureRef,
}: MachineDetailProps) {
  const condition = getMachineCondition(machine.live, isHot, isCurrent);

  return (
    <section aria-labelledby="machine-detail-title">
      <div className="mb-5 flex flex-wrap items-center gap-x-4.5 gap-y-2.5">
        <h2
          id="machine-detail-title"
          className="font-heading text-[32px] leading-[1.1] font-semibold"
        >
          {machine.name}
        </h2>
        <p className="flex items-center gap-2 font-medium">
          <StatusDot tone={condition.tone} />
          {condition.label}
        </p>
        <div className="min-[901px]:ml-auto">
          <PeriodSelect value={period} onChange={onPeriodChange} />
        </div>
      </div>

      <div className="grid gap-9 min-[901px]:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <div className="min-w-0">
          <MachineCloseUp machine={machine} position={position} now={now} pictureRef={pictureRef} />
          <OeeSection machineId={machine.id} oee={oee} periodLabel={getPeriodLabel(period)} />
        </div>
        <div className="min-w-0">
          {/* key: a new machine starts with fresh chart state */}
          <HistoryCharts
            key={machine.id}
            machineId={machine.id}
            maxTemperature={machine.maxTemperature}
            idealRatePerMin={machine.idealRatePerMin}
            minutes={period}
          />
        </div>
      </div>
    </section>
  );
}

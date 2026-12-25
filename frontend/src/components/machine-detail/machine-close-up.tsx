import type { Ref } from 'react';
import { formatNumber, formatTemperature, formatUpdatedAt } from '@/lib/format';
import { getDrawingId, MACHINE_WIDTH } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';

interface MachineCloseUpProps {
  machine: MachineWithState;
  position: number; // place in the hall: 0 = first from the left
  now: Date; // used to decide whether the date of the last update is shown
  pictureRef: Ref<SVGSVGElement>; // the animation also runs while this picture is visible
}

// The selected machine in large, with its current values
export function MachineCloseUp({ machine, position, now, pictureRef }: MachineCloseUpProps) {
  const { live, maxTemperature, idealRatePerMin } = machine;

  return (
    <div className="overflow-hidden rounded-[14px] bg-hall text-on-hall">
      {/* <use> shows the drawing from the hall a second time. It copies every movement, so
          nothing has to be drawn twice. The viewBox cuts out the place of this machine.
          pointer-events-none: only the drawing in the hall can be clicked. */}
      <svg
        ref={pictureRef}
        aria-hidden="true"
        viewBox={`${position * MACHINE_WIDTH} 56 ${MACHINE_WIDTH} 348`}
        className="pointer-events-none block h-auto max-h-[380px] w-full"
      >
        <use href={`#${getDrawingId(machine.id)}`} />
      </svg>

      <div className="bg-floor px-5 pt-3.5 pb-4">
        <dl className="grid grid-cols-2 gap-x-5">
          <div>
            <dt className="text-[15px] text-on-hall-mute">Temperatur</dt>
            <dd className="font-heading text-[34px] leading-[1.1] font-semibold tabular-nums">
              {live ? formatTemperature(live.temperature) : '–'}
            </dd>
            <dd className="mt-1 text-sm text-on-hall-mute">
              Grenze {formatTemperature(maxTemperature)}
            </dd>
          </div>
          <div>
            <dt className="text-[15px] text-on-hall-mute">Geschwindigkeit</dt>
            <dd className="font-heading text-[34px] leading-[1.1] font-semibold tabular-nums">
              {live ? formatNumber(live.speed) : '–'}
            </dd>
            <dd className="mt-1 text-sm text-on-hall-mute">
              Teile/min, ideal {formatNumber(idealRatePerMin)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-on-hall-mute tabular-nums">
          {live
            ? `Aktualisiert: ${formatUpdatedAt(live.updatedAt, now)}`
            : 'Seit dem Start des Backends wurden noch keine Daten empfangen.'}
        </p>
      </div>
    </div>
  );
}

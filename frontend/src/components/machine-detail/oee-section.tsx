import { formatCount, formatDuration, formatPercent } from '@/lib/format';
import type { OeeResult } from '../use-oee';
import { OeeFactor } from './oee-factor';

interface OeeSectionProps {
  machineId: string;
  oee: OeeResult; // all machines
  periodLabel: string; // for example "8 h"
}

// OEE of the selected machine: the result, its three factors and how much data is behind it.
// The numbers come from the backend. Nothing is calculated here.
export function OeeSection({ machineId, oee, periodLabel }: OeeSectionProps) {
  const entry = oee.byMachine?.get(machineId);
  const data = entry && entry.oee !== null ? entry : null; // null = no numbers to show

  // Text instead of numbers
  let note = 'Keine Daten im Zeitraum';
  if (!oee.byMachine) note = oee.failed ? 'nicht verfügbar' : 'lädt …';

  return (
    // @container: the layout depends on the width of this column, not of the window. Below
    // 480 px, the bars would be too short next to the number, so they move below it.
    <section aria-label={`OEE (${periodLabel})`} className="@container mt-5.5">
      <div className="grid items-center gap-x-6.5 gap-y-3 @min-[480px]:grid-cols-[auto_1fr]">
        <div>
          <h3 className="text-[15px] text-mute">OEE ({periodLabel})</h3>
          {data ? (
            <p className="font-heading text-[54px] leading-[1.1] font-semibold tabular-nums">
              {formatPercent(data.oee)}
            </p>
          ) : (
            <p className="mt-1">{note}</p>
          )}
        </div>
        {data && (
          <dl className="grid gap-2.25">
            <OeeFactor label="Verfügbarkeit" share={data.availability} />
            <OeeFactor label="Leistung" share={data.performance} />
            <OeeFactor label="Qualität" share={data.quality} />
          </dl>
        )}
      </div>

      {data && (
        // Shows when "1 h" is really based on only a few minutes of data
        <p className="mt-3 text-[15px] text-mute">
          Datenbasis: {formatDuration(data.recordedSeconds)}. {formatCount(data.totalParts)} Teile,
          davon {formatCount(data.scrapParts)} Ausschuss
        </p>
      )}
      {oee.failed && (
        <p className="mt-3 text-[15px] text-warn">
          OEE konnte nicht geladen werden. Nächster Versuch in 10 Sekunden.
        </p>
      )}
    </section>
  );
}

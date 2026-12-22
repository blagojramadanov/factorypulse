import { formatNumber } from '@/lib/format';

interface ProductionSummaryProps {
  headline: string;
  partsPerMinute: number | null; // null = not known, shown as "–"
  openAlarmCount: number | null;
}

// The most important facts about the line at a glance
export function ProductionSummary({
  headline,
  partsPerMinute,
  openAlarmCount,
}: ProductionSummaryProps) {
  return (
    <div className="flex flex-wrap items-end gap-x-11 gap-y-4 pt-3.5 pb-1.5">
      {/* clamp: grows with the window, but stays between 32 and 50 px */}
      <h1 className="mr-auto max-w-[28ch] font-heading text-[clamp(32px,4.4vw,50px)] leading-[1.1] font-semibold text-balance">
        {headline}
      </h1>
      <dl className="flex gap-9">
        <div>
          <dt className="text-sm text-on-hall-mute">Teile pro Minute</dt>
          <dd className="font-heading text-3xl leading-[1.1] font-semibold tabular-nums">
            {partsPerMinute === null ? '–' : formatNumber(partsPerMinute)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-on-hall-mute">Offene Alarme</dt>
          <dd className="font-heading text-3xl leading-[1.1] font-semibold tabular-nums">
            {openAlarmCount ?? '–'}
          </dd>
        </div>
      </dl>
    </div>
  );
}

// Periods for the OEE and the charts. 8 h = a typical shift (rolling: always the last 8 hours, no fixed shift).
const PERIODS = [
  { minutes: 60, label: '1 h' },
  { minutes: 480, label: '8 h' },
  { minutes: 1440, label: '24 h' },
] as const;

export type PeriodMinutes = (typeof PERIODS)[number]['minutes']; // 60 | 480 | 1440

export const DEFAULT_PERIOD: PeriodMinutes = 480;

export function getPeriodLabel(minutes: PeriodMinutes): string {
  return PERIODS.find((period) => period.minutes === minutes)?.label ?? `${minutes} min`;
}

interface PeriodSelectProps {
  value: PeriodMinutes;
  onChange: (minutes: PeriodMinutes) => void;
}

export function PeriodSelect({ value, onChange }: PeriodSelectProps) {
  return (
    // role="group" + aria-label: screen readers say what the buttons belong to.
    <div
      role="group"
      aria-label="Zeitraum für OEE und Diagramme"
      className="inline-flex rounded-lg border border-line"
    >
      {PERIODS.map((period) => {
        const isSelected = period.minutes === value;
        return (
          <button
            key={period.minutes}
            type="button"
            // aria-pressed tells screen readers which button is selected.
            aria-pressed={isSelected}
            onClick={() => onChange(period.minutes)}
            // focus-visible:z-10: the focus ring lies above the neighbour button
            className={`relative h-11 cursor-pointer px-4.5 first:rounded-l-[7px] last:rounded-r-[7px] focus-visible:z-10 ${isSelected ? 'bg-ink text-bg' : 'hover:bg-soft'}`}
          >
            {period.label}
          </button>
        );
      })}
    </div>
  );
}

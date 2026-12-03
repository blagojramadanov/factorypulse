// Periods for the OEE. 8 h = a typical shift (rolling: always the last 8 hours, no fixed shift).
export const PERIODS = [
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
    <div role="group" aria-label="Zeitraum für die OEE" className="flex items-center gap-2 text-sm">
      <span className="text-slate-600">OEE-Zeitraum:</span>
      <div className="inline-flex overflow-hidden rounded-md border border-slate-300">
        {PERIODS.map((period) => {
          const isSelected = period.minutes === value;
          return (
            <button
              key={period.minutes}
              type="button"
              // aria-pressed tells screen readers which button is selected.
              aria-pressed={isSelected}
              onClick={() => onChange(period.minutes)}
              className={`px-3 py-1 font-medium ${
                isSelected
                  ? 'bg-slate-800 text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {period.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

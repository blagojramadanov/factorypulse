import { formatTemperature } from '@/lib/format';
import { getMachineCondition, getTemperatureShare } from '@/lib/hall';
import type { MachineCondition } from '@/lib/hall';
import type { MachineWithState } from '@/lib/types';

const DOT_STYLES: Record<MachineCondition['tone'], string> = {
  running: 'bg-dot-running',
  idle: 'bg-dot-idle',
  error: 'bg-dot-error',
  none: 'bg-dot-none',
};

interface MachinePlateProps {
  machine: MachineWithState;
  isHot: boolean; // has an alarm that is not cleared yet
  isCurrent: boolean; // the live values are up to date
  isSelected: boolean;
  onSelect?: (machineId: string) => void; // missing = cannot be selected
}

// Name plate below a machine. It is a real button, so it also works with the keyboard.
export function MachinePlate({
  machine,
  isHot,
  isCurrent,
  isSelected,
  onSelect,
}: MachinePlateProps) {
  const { live, maxTemperature } = machine;
  const condition = getMachineCondition(live, isHot, isCurrent);
  const barShare = live ? getTemperatureShare(live.temperature, maxTemperature) : 0;

  return (
    <button
      type="button"
      disabled={!onSelect} // a disabled button gets no click and no keyboard focus
      // aria-pressed tells screen readers which machine is selected.
      aria-pressed={isSelected}
      onClick={() => onSelect?.(machine.id)}
      // The focus ring is inside the button, because the scroll area would cut it off outside.
      // The selected plate has the page colour, so it needs the ring colour of the page.
      className={`flex flex-col gap-0.5 px-4.5 pt-3.5 pb-4.5 text-left transition-[color,background-color] -outline-offset-4 enabled:cursor-pointer ${
        isSelected ? 'bg-bg text-ink [--focus-ring:var(--ink)]' : 'enabled:hover:bg-white/10'
      }`}
    >
      <span className="font-heading text-lg leading-tight font-semibold">{machine.name}</span>
      <span
        className={`flex items-center gap-1.5 text-sm ${isSelected ? 'text-mute' : 'text-on-hall-mute'}`}
      >
        <span
          aria-hidden="true"
          className={`size-2.25 shrink-0 rounded-full ${DOT_STYLES[condition.tone]}`}
        />
        {condition.label}
      </span>
      {/* mt-auto: if a name needs two lines, the temperatures still stand on one line */}
      <span className="mt-auto pt-1 font-heading text-[28px] leading-[1.1] font-semibold tabular-nums">
        {live ? formatTemperature(live.temperature) : '–'}
      </span>
      {/* Bar up to the alarm limit. Only decoration, the number above says the same. */}
      <span
        aria-hidden="true"
        className="mt-1.5 block h-1.25 overflow-hidden rounded-full bg-dot-none/30"
      >
        <span
          className={`block h-full origin-left transition-transform duration-900 ease-linear ${
            condition.tone === 'error' && isHot ? 'bg-dot-error' : 'bg-current'
          }`}
          style={{ transform: `scaleX(${barShare})` }}
        />
      </span>
    </button>
  );
}

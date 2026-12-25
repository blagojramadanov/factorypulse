import type { MachineCondition } from '@/lib/hall';

const DOT_STYLES: Record<MachineCondition['tone'], string> = {
  running: 'bg-dot-running',
  idle: 'bg-dot-idle',
  error: 'bg-dot-error',
  none: 'bg-dot-none',
};

interface StatusDotProps {
  tone: MachineCondition['tone'];
}

// Coloured dot for the state of a machine. The text always stands next to it.
export function StatusDot({ tone }: StatusDotProps) {
  return (
    <span aria-hidden="true" className={`size-2.25 shrink-0 rounded-full ${DOT_STYLES[tone]}`} />
  );
}

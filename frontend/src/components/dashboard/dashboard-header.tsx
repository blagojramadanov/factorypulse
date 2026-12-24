import type { ConnectionState } from '@/lib/load-state';
import { ConnectionStatus } from '../connection-status';
import { Clock } from './clock';

const PULSE_LINE = 'M2 14h8l4-10 7 19 5-13 2 4h8';

interface DashboardHeaderProps {
  connection: ConnectionState | null; // null = show no status (see getShownConnection)
}

// Top line of the page: logo, connection status and clock
export function DashboardHeader({ connection }: DashboardHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 py-4">
      <p className="mr-auto flex items-center gap-2.5 font-heading text-[22px] leading-[1.2] font-semibold">
        <svg
          aria-hidden="true"
          width="38"
          height="26"
          viewBox="0 0 38 26"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-on-hall-warn"
        >
          {/* The pale line is always visible, the bright one is drawn over it. */}
          <path d={PULSE_LINE} opacity="0.35" />
          {/* pathLength: the line counts as 60 long, which the CSS animation uses. */}
          <path d={PULSE_LINE} pathLength="60" className="logo-pulse" />
        </svg>
        FactoryPulse
      </p>
      {connection && (
        // On a phone the status gets its own second line, because its longest text needs it.
        // So the clock always stays next to the logo.
        <div className="max-[600px]:order-last max-[600px]:w-full">
          <ConnectionStatus state={connection} />
        </div>
      )}
      <Clock />
    </div>
  );
}

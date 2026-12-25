import type { ChartPoint } from '@/lib/chart-data';
import { formatNumber, formatUpdatedAt } from '@/lib/format';

interface MetricsTableProps {
  points: ChartPoint[]; // without the empty points that mark the gaps
  now: Date; // used to decide whether a date is shown
}

const formatValue = (value: number | null) => (value === null ? '–' : formatNumber(value));

// The values of both charts as a table: for screen readers, and for anyone who needs exact
// numbers. Closed by default, newest minute first.
export function MetricsTable({ points, now }: MetricsTableProps) {
  return (
    <details>
      <summary className="w-fit cursor-pointer py-2.5 font-medium">
        Werte als Tabelle anzeigen
      </summary>
      {/* tabIndex: the area scrolls, so it must also be reachable with the keyboard.
          The focus ring is inside, because it is easier to see around a scroll area. */}
      <div
        role="region"
        aria-label="Minutenwerte"
        tabIndex={0}
        className="mt-1 max-h-72 overflow-auto rounded-lg border border-line -outline-offset-3"
      >
        <table className="w-full text-sm tabular-nums max-[600px]:text-[13px]">
          <thead className="sticky top-0 bg-soft text-mute">
            <tr>
              <th className="px-3 py-2 text-left font-medium max-[600px]:px-2">Minute</th>
              <th className="px-3 py-2 text-right font-medium max-[600px]:px-2">Ø °C</th>
              <th className="px-3 py-2 text-right font-medium max-[600px]:px-2">Max. °C</th>
              <th className="px-3 py-2 text-right font-medium max-[600px]:px-2">Ø Teile/min</th>
            </tr>
          </thead>
          <tbody>
            {points.toReversed().map((point) => (
              <tr key={point.time} className="border-t border-line">
                <td className="px-3 py-1.5 max-[600px]:px-2">
                  {formatUpdatedAt(new Date(point.time).toISOString(), now)}
                </td>
                <td className="px-3 py-1.5 text-right max-[600px]:px-2">
                  {formatValue(point.avgTemperature)}
                </td>
                <td className="px-3 py-1.5 text-right max-[600px]:px-2">
                  {formatValue(point.maxTemperature)}
                </td>
                <td className="px-3 py-1.5 text-right max-[600px]:px-2">
                  {formatValue(point.avgSpeed)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

import { memo, useCallback, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getMetrics } from '@/lib/api';
import { getTimeRange, getTimeTicks, toChartPoints } from '@/lib/chart-data';
import type { ChartPoint, TimeRange } from '@/lib/chart-data';
import { formatClock, formatSpeed, formatTemperature, formatUpdatedAt } from '@/lib/format';
import type { MachineWithState } from '@/lib/types';
import { usePeriodicLoad } from './use-periodic-load';

// Colours from a palette that was checked for colour blindness (blue and orange can be
// told apart by everyone). Orange has low contrast on white, so the lines also have
// a legend with text, and all values are available as a table.
const COLORS = {
  avg: '#257de0', // blue: average
  max: '#f47230', // orange: maximum
  limit: '#dc3c3d', // red: alarm limit (dashed, because it is a threshold, not data)
  ideal: '#666666', // grey: ideal rate (dashed)
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  text: '#666666',
  textStrong: '#191919',
};

const CHART_HEIGHT = 260; // includes the axis labels, so nothing is cut off
const wholeNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

interface ChartData {
  points: ChartPoint[];
  range: TimeRange; // the x-axis always shows the whole period
}

// Loads the minute values of one machine at once and then every minute.
function useMetrics(machineId: string, minutes: number) {
  // useCallback: the function only changes with the machine or the period.
  const load = useCallback(async (): Promise<ChartData> => {
    const points = await getMetrics(machineId, minutes);
    return { points: toChartPoints(points), range: getTimeRange(new Date(), minutes) };
  }, [machineId, minutes]);

  return usePeriodicLoad(`${machineId}|${minutes}`, load);
}

interface MachineChartsProps {
  machines: MachineWithState[]; // at least one machine
  minutes: number;
  periodLabel: string;
}

// Chart section below the cards: one machine at a time, chosen in a list.
export function MachineCharts({ machines, minutes, periodLabel }: MachineChartsProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Without a choice (or if the chosen machine no longer exists): the first machine
  const machine = machines.find((entry) => entry.id === selectedId) ?? machines[0];
  if (!machine) return null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Verlauf ({periodLabel})</h2>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Maschine:
          <select
            value={machine.id}
            onChange={(event) => setSelectedId(event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-900"
          >
            {machines.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.id} – {entry.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* key: a new machine starts with fresh chart state */}
      <HistoryCharts
        key={machine.id}
        machineId={machine.id}
        maxTemperature={machine.maxTemperature}
        idealRatePerMin={machine.idealRatePerMin}
        minutes={minutes}
      />
    </section>
  );
}

interface HistoryChartsProps {
  machineId: string;
  maxTemperature: number; // alarm limit
  idealRatePerMin: number;
  minutes: number;
}

// memo: the live data changes the machine list every second, but the charts only need
// these four simple values. With memo, React skips drawing the charts again
// (up to 1 440 points each) as long as these values and the loaded data stay the same.
const HistoryCharts = memo(function HistoryCharts({
  machineId,
  maxTemperature,
  idealRatePerMin,
  minutes,
}: HistoryChartsProps) {
  const { data, failed } = useMetrics(machineId, minutes);

  if (!data) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-slate-500">
        {failed
          ? 'Der Verlauf konnte nicht geladen werden. Nächster Versuch in einer Minute.'
          : 'lädt …'}
      </p>
    );
  }

  const values = data.points.filter((point) => point.avgTemperature !== null);
  if (values.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-slate-500">
        Im Zeitraum wurden keine Minutenwerte gespeichert.
      </p>
    );
  }

  const ticks = getTimeTicks(data.range);

  // Settings that both charts share
  const xAxis = (
    <XAxis
      dataKey="time"
      type="number"
      scale="time"
      domain={[data.range.start, data.range.end]}
      ticks={ticks}
      tickFormatter={(time: number) => formatClock(time)}
      stroke={COLORS.axis}
      tick={{ fill: COLORS.text, fontSize: 12 }}
    />
  );
  const grid = <CartesianGrid stroke={COLORS.grid} vertical={false} />;
  // Tooltip text in normal text colour (orange text on white would be hard to read)
  const tooltipStyle = {
    separator: ': ',
    itemStyle: { color: COLORS.textStrong },
    labelFormatter: (label: unknown) =>
      typeof label === 'number' ? `${formatClock(label)} Uhr` : '',
  };

  return (
    <div className="mt-4 space-y-6">
      {failed && (
        <p className="text-sm text-amber-800">
          Aktualisierung fehlgeschlagen. Es werden die zuletzt geladenen Werte angezeigt.
        </p>
      )}

      <figure>
        <figcaption className="mb-2 text-sm font-medium text-slate-700">
          Temperatur (°C) pro Minute
        </figcaption>
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={data.points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            {grid}
            {xAxis}
            <YAxis
              width={40}
              domain={['auto', 'auto']}
              tickFormatter={(value: number) => wholeNumber.format(value)}
              stroke={COLORS.axis}
              tick={{ fill: COLORS.text, fontSize: 12 }}
            />
            <Tooltip
              {...tooltipStyle}
              formatter={(value) => (typeof value === 'number' ? formatTemperature(value) : '–')}
            />
            {/* Legend text in normal text colour; the line next to it shows the colour */}
            <Legend formatter={(name) => <span className="text-sm text-slate-700">{name}</span>} />
            {/* extendDomain: the axis always reaches the limit, even if all values are far below */}
            <ReferenceLine
              y={maxTemperature}
              stroke={COLORS.limit}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
              label={{
                value: `Grenze ${formatTemperature(maxTemperature)}`,
                position: 'insideTopRight',
                fill: COLORS.text,
                fontSize: 12,
              }}
            />
            <Line
              dataKey="avgTemperature"
              name="Ø Temperatur"
              stroke={COLORS.avg}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="maxTemperature"
              name="Max. Temperatur"
              stroke={COLORS.max}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </figure>

      <figure>
        <figcaption className="mb-2 text-sm font-medium text-slate-700">
          Ø Geschwindigkeit (Teile/min) pro Minute
        </figcaption>
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={data.points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            {grid}
            {xAxis}
            <YAxis
              width={40}
              domain={[0, 'auto']}
              tickFormatter={(value: number) => wholeNumber.format(value)}
              stroke={COLORS.axis}
              tick={{ fill: COLORS.text, fontSize: 12 }}
            />
            <Tooltip
              {...tooltipStyle}
              formatter={(value) => (typeof value === 'number' ? formatSpeed(value) : '–')}
            />
            {/* One line only, so no legend: the title says what it shows. */}
            <ReferenceLine
              y={idealRatePerMin}
              stroke={COLORS.ideal}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
              label={{
                value: `Ideal ${formatSpeed(idealRatePerMin)}`,
                // below the line: above it, the label would be cut off at the top edge
                position: 'insideTopRight',
                fill: COLORS.text,
                fontSize: 12,
              }}
            />
            <Line
              dataKey="avgSpeed"
              name="Ø Geschwindigkeit"
              stroke={COLORS.avg}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </figure>

      <ValueTable points={values} now={new Date(data.range.end)} />
    </div>
  );
});

// The same values as a table: for screen readers, and for anyone who needs exact numbers.
// Closed by default, newest minute first.
function ValueTable({ points, now }: { points: ChartPoint[]; now: Date }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-700">Werte als Tabelle anzeigen</summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-md border border-slate-200">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-1.5 font-medium">Minute</th>
              <th className="px-3 py-1.5 text-right font-medium">Ø Temperatur</th>
              <th className="px-3 py-1.5 text-right font-medium">Max. Temperatur</th>
              <th className="px-3 py-1.5 text-right font-medium">Ø Geschwindigkeit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {points.toReversed().map((point) => (
              <tr key={point.time}>
                <td className="px-3 py-1">
                  {formatUpdatedAt(new Date(point.time).toISOString(), now)}
                </td>
                <td className="px-3 py-1 text-right">
                  {point.avgTemperature === null ? '–' : formatTemperature(point.avgTemperature)}
                </td>
                <td className="px-3 py-1 text-right">
                  {point.maxTemperature === null ? '–' : formatTemperature(point.maxTemperature)}
                </td>
                <td className="px-3 py-1 text-right">
                  {point.avgSpeed === null ? '–' : formatSpeed(point.avgSpeed)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

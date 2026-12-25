import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAxisTicks, getTimeTicks } from '@/lib/chart-data';
import type { ChartPoint, TimeRange } from '@/lib/chart-data';
import { formatTemperature, formatUpdatedAt } from '@/lib/format';
import { ChartLegend } from './chart-legend';
import {
  CHART_HEIGHT,
  CHART_MARGIN,
  LIMIT_LINE,
  LINE,
  TIME_AXIS,
  TOOLTIP,
  VALUE_AXIS,
} from './chart-style';

const TICK_STEP = 20; // °C

interface TemperatureChartProps {
  points: ChartPoint[];
  range: TimeRange;
  maxTemperature: number; // alarm limit
}

// Average and highest temperature of every minute, with the alarm limit
export function TemperatureChart({ points, range, maxTemperature }: TemperatureChartProps) {
  // The axis starts at 20 °C (room temperature) and always reaches the limit, even if all
  // values are far below it. Values outside of this make it longer.
  const lowest = Math.min(20, ...points.map((point) => point.avgTemperature ?? 20));
  const highest = Math.max(maxTemperature + 1, ...points.map((point) => point.maxTemperature ?? 0));
  const latest = points.at(-1); // never an empty point, see toChartPoints
  const ticks = getAxisTicks(lowest, highest, TICK_STEP);

  return (
    <figure>
      <figcaption>
        <h3 className="font-heading text-xl leading-[1.1] font-semibold">Temperatur in °C</h3>
      </figcaption>
      <ChartLegend
        entries={[
          { line: 'average', label: 'Durchschnitt' },
          { line: 'maximum', label: 'Maximum' },
          { line: 'limit', label: `Alarmgrenze ${formatTemperature(maxTemperature)}` },
        ]}
      />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <ComposedChart data={points} margin={CHART_MARGIN} title="Temperaturverlauf">
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis {...TIME_AXIS} domain={[range.start, range.end]} ticks={getTimeTicks(range)} />
          <YAxis {...VALUE_AXIS} domain={[ticks[0], ticks.at(-1) ?? 'auto']} ticks={ticks} />
          <Tooltip
            {...TOOLTIP}
            formatter={(value) => (typeof value === 'number' ? formatTemperature(value) : '–')}
          />
          <ReferenceLine {...LIMIT_LINE} y={maxTemperature} stroke="var(--bad)" />
          <Line {...LINE} dataKey="maxTemperature" name="Maximum" stroke="var(--max)" />
          <Area
            {...LINE}
            dataKey="avgTemperature"
            name="Durchschnitt"
            stroke="var(--curve)"
            fill="var(--curve)"
            fillOpacity={0.1}
          />
        </ComposedChart>
      </ResponsiveContainer>
      {latest && latest.avgTemperature !== null && latest.maxTemperature !== null && (
        <p className="mt-1 font-heading text-sm font-semibold tabular-nums">
          Zuletzt {formatUpdatedAt(new Date(latest.time).toISOString(), new Date(range.end))}: Ø{' '}
          {formatTemperature(latest.avgTemperature)}, Maximum{' '}
          {formatTemperature(latest.maxTemperature)}
        </p>
      )}
    </figure>
  );
}

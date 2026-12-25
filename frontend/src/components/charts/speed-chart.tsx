import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAxisTicks, getTimeTicks } from '@/lib/chart-data';
import type { ChartPoint, TimeRange } from '@/lib/chart-data';
import { formatNumber, formatSpeed, formatUpdatedAt } from '@/lib/format';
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

interface SpeedChartProps {
  points: ChartPoint[];
  range: TimeRange;
  idealRatePerMin: number;
}

// Average speed of every minute, with the ideal rate
export function SpeedChart({ points, range, idealRatePerMin }: SpeedChartProps) {
  // + 1: the ideal rate never lies on the upper edge of the chart
  const highest = Math.max(idealRatePerMin + 1, ...points.map((point) => point.avgSpeed ?? 0));
  const latest = points.at(-1); // never an empty point, see toChartPoints
  const ticks = getAxisTicks(0, highest, highest > 25 ? 10 : 5);

  return (
    <figure>
      <figcaption>
        <h3 className="font-heading text-xl leading-[1.1] font-semibold">
          Geschwindigkeit in Teilen pro Minute
        </h3>
      </figcaption>
      <ChartLegend
        entries={[
          { line: 'average', label: 'Durchschnitt' },
          { line: 'ideal', label: `Idealrate ${formatNumber(idealRatePerMin)}` },
        ]}
      />
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <ComposedChart data={points} margin={CHART_MARGIN} title="Geschwindigkeitsverlauf">
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis {...TIME_AXIS} domain={[range.start, range.end]} ticks={getTimeTicks(range)} />
          <YAxis {...VALUE_AXIS} domain={[0, ticks.at(-1) ?? 'auto']} ticks={ticks} />
          <Tooltip
            {...TOOLTIP}
            formatter={(value) => (typeof value === 'number' ? formatSpeed(value) : '–')}
          />
          <ReferenceLine {...LIMIT_LINE} y={idealRatePerMin} stroke="var(--mute)" />
          <Area
            {...LINE}
            dataKey="avgSpeed"
            name="Durchschnitt"
            stroke="var(--curve)"
            fill="var(--curve)"
            fillOpacity={0.1}
          />
        </ComposedChart>
      </ResponsiveContainer>
      {latest && latest.avgSpeed !== null && (
        <p className="mt-1 font-heading text-sm font-semibold tabular-nums">
          Zuletzt {formatUpdatedAt(new Date(latest.time).toISOString(), new Date(range.end))}:{' '}
          {formatSpeed(latest.avgSpeed)}
        </p>
      )}
    </figure>
  );
}

import { memo, useCallback } from 'react';
import { getMetrics } from '@/lib/api';
import { getTimeRange, toChartPoints } from '@/lib/chart-data';
import type { ChartPoint, TimeRange } from '@/lib/chart-data';
import { usePeriodicLoad } from '../use-periodic-load';
import { MetricsTable } from './metrics-table';
import { SpeedChart } from './speed-chart';
import { TemperatureChart } from './temperature-chart';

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

interface HistoryChartsProps {
  machineId: string;
  maxTemperature: number; // alarm limit
  idealRatePerMin: number;
  minutes: number;
}

// The charts of the selected machine, or a text while there is nothing to draw.
// memo: the live data changes the page every second, but the charts only need these four
// simple values. With memo, React skips drawing the charts again (up to 1 440 points each)
// as long as these values and the loaded data stay the same.
export const HistoryCharts = memo(function HistoryCharts({
  machineId,
  maxTemperature,
  idealRatePerMin,
  minutes,
}: HistoryChartsProps) {
  const { data, failed } = useMetrics(machineId, minutes);
  const values = data?.points.filter((point) => point.avgTemperature !== null) ?? [];

  if (!data || values.length === 0) {
    let text = 'Im Zeitraum wurden keine Minutenwerte gespeichert.';
    if (!data) {
      text = failed
        ? 'Der Verlauf konnte nicht geladen werden. Nächster Versuch in 10 Sekunden.'
        : 'Verlauf wird geladen …';
    }
    return (
      // min-h: about as high as the charts, so the page does not jump when they appear
      <p className="flex min-h-[620px] items-center justify-center text-center text-mute">{text}</p>
    );
  }

  return (
    <div className="grid content-start gap-5.5">
      {failed && (
        <p className="text-[15px] text-warn">
          Aktualisierung fehlgeschlagen. Es werden die zuletzt geladenen Werte angezeigt.
        </p>
      )}
      <TemperatureChart points={data.points} range={data.range} maxTemperature={maxTemperature} />
      <SpeedChart points={data.points} range={data.range} idealRatePerMin={idealRatePerMin} />
      <MetricsTable points={values} now={new Date(data.range.end)} />
    </div>
  );
});

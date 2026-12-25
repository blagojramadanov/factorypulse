import { formatClock } from '@/lib/format';

// Settings that both charts share. The colours are the CSS variables from globals.css,
// so the charts follow light and dark mode like the rest of the page.

export const CHART_HEIGHT = 240; // includes the axis labels, so nothing is cut off

export const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };

const wholeNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

const AXIS_TEXT = { fill: 'var(--mute)', fontSize: 13 };

export const TIME_AXIS = {
  dataKey: 'time',
  type: 'number',
  scale: 'time',
  tickFormatter: (time: number) => formatClock(time),
  stroke: 'var(--line)',
  tickLine: false,
  tick: AXIS_TEXT,
  height: 24,
  minTickGap: 14, // on a narrow screen, times that would touch each other are left out
} as const;

export const VALUE_AXIS = {
  width: 34,
  interval: 0, // show every tick
  tickFormatter: (value: number) => wholeNumber.format(value),
  axisLine: false,
  tickLine: false,
  tick: AXIS_TEXT,
} as const;

export const LINE = {
  strokeWidth: 2,
  dot: false,
  connectNulls: false, // missing minutes stay visible as a gap
  isAnimationActive: false,
} as const;

export const LIMIT_LINE = { strokeWidth: 2, strokeDasharray: '7 5' } as const;

// Text in the normal text colour, because coloured text would be harder to read
export const TOOLTIP = {
  separator: ': ',
  contentStyle: {
    background: 'var(--bg)',
    borderColor: 'var(--line)',
    borderRadius: 8,
    fontSize: 14,
  },
  itemStyle: { color: 'var(--ink)' },
  cursor: { stroke: 'var(--ink)' },
  isAnimationActive: false,
  labelFormatter: (label: unknown) =>
    typeof label === 'number' ? `${formatClock(label)} Uhr` : '',
} as const;

import type { LiveState } from './types';

// German number format: 62.3 becomes "62,3"
const oneDecimal = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const wholeNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

// For numbers whose unit is written elsewhere, for example in a label
export function formatNumber(value: number): string {
  return oneDecimal.format(value);
}

// For counted things, always whole numbers: 12500 becomes "12.500"
export function formatCount(value: number): string {
  return wholeNumber.format(value);
}

// Always one decimal place, so the text does not jump around when values change.
export function formatTemperature(value: number): string {
  return `${oneDecimal.format(value)} °C`;
}

export function formatSpeed(value: number): string {
  return `${oneDecimal.format(value)} Teile/min`;
}

// 0.724 becomes "72,4 %". null (cannot be calculated) becomes "–", but 0 stays "0,0 %":
// a real 0 is a result and must be visible.
// Values above 100 % are shown as they are (performance is not limited in the backend).
export function formatPercent(fraction: number | null): string {
  return fraction === null ? '–' : `${oneDecimal.format(fraction * 100)} %`;
}

// 28 680 seconds becomes "7 h 58 min". Only full minutes are shown.
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.floor(seconds / 60);
  if (seconds > 0 && totalMinutes === 0) return 'unter 1 min';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

// Time for chart axes: "14:30". timeZone: undefined = time zone of the browser
export function formatClock(time: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone }).format(
    time,
  );
}

// The text is always shown, so the status does not depend on the colour alone.
export const STATUS_LABELS = {
  running: 'Läuft',
  idle: 'Leerlauf',
  error: 'Störung',
  none: 'Keine Daten',
} as const;

export type StatusKey = keyof typeof STATUS_LABELS;

// No live data yet (for example right after a restart of the backend) = "none"
export function getStatusKey(live: LiveState | null): StatusKey {
  return live?.status ?? 'none';
}

// Shows only the time for today, and also the date for older data.
// So an old value is not mistaken for a current one.
// timeZone: undefined = time zone of the browser (tests set a fixed one)
export function formatUpdatedAt(isoTime: string, now: Date, timeZone?: string): string {
  const time = new Date(isoTime);
  const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone });
  const timeFormat = new Intl.DateTimeFormat('de-DE', { timeStyle: 'medium', timeZone });

  const date = dateFormat.format(time);
  const isToday = date === dateFormat.format(now);
  return isToday ? timeFormat.format(time) : `${date}, ${timeFormat.format(time)}`;
}

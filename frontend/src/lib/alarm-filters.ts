// The filters of the alarm list. They live in the address of the page (URL), so a filtered
// list survives a reload and can be shared as a link. No React here, so Vitest can test it.

export const STATUS_OPTIONS = [
  { value: 'closed', label: 'Geschlossen' },
  { value: 'open', label: 'Alle offenen' },
  { value: 'unacknowledged', label: 'Nicht quittiert' },
  { value: 'acknowledged', label: 'Quittiert, noch zu heiß' },
  { value: 'all', label: 'Alle' },
] as const;

export const LEVEL_OPTIONS = [
  { value: '', label: 'Alle' },
  { value: '1', label: 'Stufe 1' },
  { value: '2', label: 'Stufe 2' },
  { value: '3', label: 'Stufe 3' },
] as const;

export type StatusFilter = (typeof STATUS_OPTIONS)[number]['value'];
export type LevelFilter = (typeof LEVEL_OPTIONS)[number]['value'];

// '' = no filter
export interface AlarmFilters {
  q: string; // free text
  machineId: string;
  level: LevelFilter;
  status: StatusFilter;
  from: string; // first day, for example "2026-12-01"
  to: string; // last day, this day is included
}

export interface AlarmView {
  filters: AlarmFilters;
  page: number; // starts at 1
}

export const DEFAULT_FILTERS: AlarmFilters = {
  q: '',
  machineId: '',
  level: '',
  status: 'closed', // the open alarms already have their own section
  from: '',
  to: '',
};

export const ALARMS_PER_PAGE = 10;
export const MAX_SEARCH_LENGTH = 50; // same limit as in the backend

// Everyone can type anything into the address. Values we do not know are ignored.
export function parseAlarmView(params: URLSearchParams): AlarmView {
  const status = params.get('status');
  const level = params.get('level');
  const page = Number(params.get('page'));

  return {
    filters: {
      q: (params.get('q') ?? '').slice(0, MAX_SEARCH_LENGTH),
      machineId: (params.get('machine') ?? '').slice(0, 20),
      level: LEVEL_OPTIONS.find((option) => option.value === level)?.value ?? '',
      status: STATUS_OPTIONS.find((option) => option.value === status)?.value ?? 'closed',
      from: parseDay(params.get('from')),
      to: parseDay(params.get('to')),
    },
    page: Number.isInteger(page) && page >= 1 && page <= 100_000 ? page : 1,
  };
}

// The part after "?" in the address. Default values are left out, so the address stays short.
export function toUrlParams({ filters, page }: AlarmView): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.machineId) params.set('machine', filters.machineId);
  if (filters.level) params.set('level', filters.level);
  if (filters.status !== DEFAULT_FILTERS.status) params.set('status', filters.status);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (page > 1) params.set('page', String(page));
  return params;
}

// The query for GET /api/alarms. The user means days in their own time zone, so the days
// become exact times here. The backend does not include "to", so it gets the next midnight.
export function toApiParams({ filters, page }: AlarmView): URLSearchParams {
  const params = new URLSearchParams({ page: String(page), pageSize: String(ALARMS_PER_PAGE) });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.machineId) params.set('machineId', filters.machineId);
  if (filters.level) params.set('level', filters.level);
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.from) params.set('from', getMidnight(filters.from, 0).toISOString());
  if (filters.to) params.set('to', getMidnight(filters.to, 1).toISOString());
  return params;
}

// Other filters give other pages, so a changed filter always starts at page 1.
export function changeFilters(view: AlarmView, changes: Partial<AlarmFilters>): AlarmView {
  return { filters: { ...view.filters, ...changes }, page: 1 };
}

export function hasFilters(filters: AlarmFilters): boolean {
  return toUrlParams({ filters, page: 1 }).size > 0;
}

function parseDay(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  // "2026-02-30" would become March 2, so the text must stay the same.
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : '';
}

// Midnight in the time zone of the browser. Date also handles the end of a month
// and days with 23 or 25 hours (clock change).
function getMidnight(day: string, addDays: number): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date + addDays);
}

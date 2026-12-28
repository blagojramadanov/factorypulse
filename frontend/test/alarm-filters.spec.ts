import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeFilters,
  DEFAULT_FILTERS,
  hasFilters,
  parseAlarmView,
  toApiParams,
  toUrlParams,
} from '../src/lib/alarm-filters';
import type { AlarmView } from '../src/lib/alarm-filters';
import { getPageCount } from '../src/lib/pagination';

const parse = (query: string) => parseAlarmView(new URLSearchParams(query));

const FULL_VIEW: AlarmView = {
  filters: {
    q: 'Fräse & Co',
    machineId: 'M-01',
    level: '3',
    status: 'all',
    from: '2026-12-01',
    to: '2026-12-24',
  },
  page: 4,
};

describe('filters in the address', () => {
  it('uses the default values for an empty address', () => {
    expect(parse('')).toEqual({ filters: DEFAULT_FILTERS, page: 1 });
    expect(toUrlParams({ filters: DEFAULT_FILTERS, page: 1 }).toString()).toBe('');
  });

  it('reads exactly what it has written', () => {
    expect(parse(toUrlParams(FULL_VIEW).toString())).toEqual(FULL_VIEW);
  });

  it.each([
    'status=unknown',
    'level=4',
    'from=yesterday',
    'to=2026-02-30',
    'page=0',
    'page=-1',
    'page=1.5',
    'page=abc',
    'page=99999999',
    'other=1',
  ])('ignores "%s"', (query) => {
    expect(parse(query)).toEqual({ filters: DEFAULT_FILTERS, page: 1 });
  });

  it('shortens a search text that the backend would reject', () => {
    expect(parse(`q=${'x'.repeat(80)}`).filters.q).toHaveLength(50);
  });
});

describe('changeFilters', () => {
  it('goes back to page 1 and keeps the other filters', () => {
    const view = changeFilters(FULL_VIEW, { level: '2' });
    expect(view).toEqual({ filters: { ...FULL_VIEW.filters, level: '2' }, page: 1 });
  });
});

describe('hasFilters', () => {
  it('compares with the default values', () => {
    expect(hasFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasFilters({ ...DEFAULT_FILTERS, status: 'open' })).toBe(true);
    expect(hasFilters({ ...DEFAULT_FILTERS, q: 'a' })).toBe(true);
  });
});

describe('toApiParams', () => {
  beforeEach(() => vi.stubEnv('TZ', 'Europe/Berlin'));
  afterEach(() => vi.unstubAllEnvs());

  it('asks only for closed alarms by default', () => {
    const params = toApiParams({ filters: DEFAULT_FILTERS, page: 1 });
    expect(Object.fromEntries(params)).toEqual({ page: '1', pageSize: '10', status: 'closed' });
  });

  it('sends whole days in the time zone of the user', () => {
    expect(Object.fromEntries(toApiParams(FULL_VIEW))).toEqual({
      page: '4',
      pageSize: '10',
      q: 'Fräse & Co',
      machineId: 'M-01',
      level: '3', // status "all" is left out
      from: '2026-11-30T23:00:00.000Z',
      to: '2026-12-24T23:00:00.000Z', // the last day is included
    });
  });

  it('handles the end of a month', () => {
    const filters = { ...DEFAULT_FILTERS, to: '2026-12-31' };
    expect(toApiParams({ filters, page: 1 }).get('to')).toBe('2026-12-31T23:00:00.000Z');
  });
});

describe('getPageCount', () => {
  it.each([
    [0, 1],
    [10, 1],
    [11, 2],
    [100, 10],
  ])('%i alarms need %i page(s)', (total, pages) => {
    expect(getPageCount(total, 10)).toBe(pages);
  });
});

import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/lib/api';
import { ConfigError } from '../src/lib/config';
import { shouldWaitForWakeUp, WAKE_UP_LIMIT_MS } from '../src/lib/wake-up';

const start = Date.parse('2026-12-14T10:00:00Z');
const unavailable = new ApiError('Das Backend ist nicht erreichbar.', true);

describe('shouldWaitForWakeUp', () => {
  it('waits while the backend does not answer and the time limit is not over', () => {
    expect(shouldWaitForWakeUp(unavailable, start, start)).toBe(true);
    expect(shouldWaitForWakeUp(unavailable, start, start + WAKE_UP_LIMIT_MS - 1)).toBe(true);
  });

  it('stops waiting when the time limit is over', () => {
    expect(shouldWaitForWakeUp(unavailable, start, start + WAKE_UP_LIMIT_MS)).toBe(false);
  });

  it('does not wait after a real error answer of the backend', () => {
    const error = new ApiError('Das Backend hat einen Fehler gemeldet (HTTP 500).');
    expect(shouldWaitForWakeUp(error, start, start)).toBe(false);
  });

  it('does not wait if the backend address is missing', () => {
    expect(shouldWaitForWakeUp(new ConfigError('fehlt'), start, start)).toBe(false);
  });
});

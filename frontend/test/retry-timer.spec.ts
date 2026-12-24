import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRetryTimer } from '../src/lib/retry-timer';

describe('createRetryTimer', () => {
  // Fake timers: the test moves the clock itself and does not really wait.
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries once, after the delay', () => {
    const retry = vi.fn();
    const timer = createRetryTimer();
    timer.start(retry, 5_000);

    vi.advanceTimersByTime(4_999);
    expect(retry).not.toHaveBeenCalled();
    expect(timer.isWaiting()).toBe(true);

    vi.advanceTimersByTime(1);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(timer.isWaiting()).toBe(false);

    vi.advanceTimersByTime(60_000);
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('ignores a second start while it is waiting', () => {
    const first = vi.fn();
    const second = vi.fn();
    const timer = createRetryTimer();
    timer.start(first, 5_000);
    vi.advanceTimersByTime(3_000);
    timer.start(second, 5_000);

    vi.advanceTimersByTime(2_000); // the first start still decides the time
    expect(first).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(second).not.toHaveBeenCalled();
  });

  it('does not retry after cancel, but can be started again', () => {
    const retry = vi.fn();
    const timer = createRetryTimer();
    timer.start(retry, 5_000);
    timer.cancel();
    expect(timer.isWaiting()).toBe(false);

    vi.advanceTimersByTime(60_000);
    expect(retry).not.toHaveBeenCalled();

    timer.start(retry, 5_000);
    vi.advanceTimersByTime(5_000);
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('can be started again by the retry itself, for example after the next failure', () => {
    const timer = createRetryTimer();
    const retry = vi.fn(() => timer.start(retry, 5_000));
    timer.start(retry, 5_000);

    vi.advanceTimersByTime(15_000);
    expect(retry).toHaveBeenCalledTimes(3);
  });
});

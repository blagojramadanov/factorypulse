import { ApiError } from './api';

// The free backend on Render sleeps after 15 minutes without visitors.
// Waking it up takes about one minute. During this time the dashboard shows
// "Backend startet …" and tries again, instead of showing an error at once.
export const SLOW_ANSWER_MS = 3_000; // no answer after this: show "Backend startet …"
export const WAKE_UP_LIMIT_MS = 2 * 60_000; // after this, it is a real error
export const WAKE_UP_RETRY_MS = 5_000; // pause between two tries

// Should the dashboard keep waiting after this error?
// Only if the backend gave no answer of its own (it may be starting)
// and the time limit since the first try is not over yet.
export function shouldWaitForWakeUp(error: unknown, waitingSince: number, now: number): boolean {
  return (
    error instanceof ApiError && error.backendUnavailable && now - waitingSince < WAKE_UP_LIMIT_MS
  );
}

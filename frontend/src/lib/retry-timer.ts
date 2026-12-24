// A timer for "try again later" that can only wait once. Several requests can fail at almost
// the same time, but they must not start several retries.
export interface RetryTimer {
  start: (retry: () => void, delayMs: number) => void; // does nothing if it is already waiting
  cancel: () => void;
  isWaiting: () => boolean;
}

export function createRetryTimer(): RetryTimer {
  let timer: ReturnType<typeof setTimeout> | undefined; // undefined = not waiting

  return {
    start(retry, delayMs) {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined; // first, so that retry() can start the timer again
        retry();
      }, delayMs);
    },
    cancel() {
      clearTimeout(timer);
      timer = undefined;
    },
    isWaiting: () => timer !== undefined,
  };
}

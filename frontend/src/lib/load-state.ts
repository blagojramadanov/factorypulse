import { keepNewerLive } from './live';
import type { MachineWithState } from './types';

// Rules for the state of the page while data is loading. No React here, so Vitest can test
// them easily.

// Exactly one of these states applies at any time.
// starting = the backend does not answer yet, probably because it is waking up.
// receivedAt = when the browser last received data (REST or live).
export type LoadState =
  | { kind: 'loading' }
  | { kind: 'starting' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; machines: MachineWithState[]; receivedAt: Date };

// Result of one REST request
export type LoadResult = Exclude<LoadState, { kind: 'loading' }>;

// State of the Socket.IO connection.
// paused = closed on purpose because the tab is in the background (see useLiveData)
export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'paused';

// Decides how a REST result changes the shown state.
// - Success: take the new list, but keep live values that are newer (see keepNewerLive).
// - Error or "starting": only shown if there is no data yet. A failed reload must not
//   hide machines that are already shown; the connection status already says that
//   something is wrong.
export function withLoadResult(current: LoadState, result: LoadResult): LoadState {
  if (result.kind !== 'ready') {
    return current.kind === 'ready' ? current : result;
  }
  const machines =
    current.kind === 'ready' ? keepNewerLive(result.machines, current.machines) : result.machines;
  return { ...result, machines };
}

// The first answer takes long (see SLOW_ANSWER_MS): the backend is probably waking up.
// Only "loading" changes. Data or an error that is already shown must stay.
export function withSlowAnswer(current: LoadState): LoadState {
  return current.kind === 'loading' ? { kind: 'starting' } : current;
}

// Which connection status the header shows. null = none.
export function getShownConnection(
  kind: LoadState['kind'],
  connection: ConnectionState,
): ConnectionState | null {
  switch (kind) {
    case 'loading':
    case 'starting':
      // Before the first data, a failed try is normal: the backend may still be waking up.
      return connection === 'disconnected' ? 'connecting' : connection;
    case 'error':
      // Now it is a real problem. Any other status would not fit next to the error box.
      return connection === 'disconnected' ? connection : null;
    case 'ready':
      return connection;
  }
}

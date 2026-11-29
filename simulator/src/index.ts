import { setTimeout as sleep } from 'node:timers/promises';
import { MACHINES, readBackendConfig, readOverheatMachineId } from './config.ts';
import type { BackendConfig } from './config.ts';
import { Machine } from './machine.ts';
import type { Reading } from './machine.ts';

const INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 5000;

let lastSendResult = '';

async function main(): Promise<void> {
  const isDryRun = process.argv.includes('--dry-run');
  const backend = isDryRun ? null : readBackendConfig();
  const overheatMachineId = readOverheatMachineId();
  const machines = MACHINES.map(
    (config) => new Machine(config, config.id === overheatMachineId),
  );

  console.log(
    backend
      ? `Simulator started. Sending data to ${backend.telemetryUrl}`
      : 'Simulator started in dry-run mode. No data is sent.',
  );

  let nextTick = performance.now();

  while (true) {
    const readings = machines.map((machine) => machine.tick());

    if (backend) {
      await sendReadings(backend, readings);
    } else {
      console.table(readings);
    }

    // Planning from the previous start time stops small delays from adding up.
    // After a longer delay, we continue from now instead of rushing to catch up.
    nextTick = Math.max(nextTick + INTERVAL_MS, performance.now());
    await sleep(nextTick - performance.now());
  }
}

// If sending fails, these readings are lost, but the simulator keeps running.
// We do not resend them: after a timeout, we cannot know whether the backend
// already saved them, and sending them again could count parts twice.
async function sendReadings(backend: BackendConfig, readings: Reading[]): Promise<void> {
  try {
    const response = await fetch(backend.telemetryUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': backend.apiKey,
      },
      body: JSON.stringify({ readings }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    await response.body?.cancel(); // we only need the status code

    logSendResult(
      response.ok
        ? 'Backend is receiving data.'
        : `Backend rejected the data (HTTP ${response.status}).`,
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logSendResult(`Could not send data: ${reason}`);
  }
}

// Only logs changes. Otherwise, the same message would appear every second.
function logSendResult(result: string): void {
  if (result === lastSendResult) return;
  lastSendResult = result;
  console.log(`[${new Date().toISOString()}] ${result}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

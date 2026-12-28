// Start command on Render: node deploy/render-start.mjs (see deploy/README.md)
//
// Render's free plan includes 750 hours per month. That is enough for exactly one
// service running all the time, so backend and simulator share one service.
// This script starts both as separate processes, like on a normal server:
// - The simulator sends its data to the backend on the same machine (127.0.0.1),
//   so the API key never leaves the server.
// - If one process stops, the script stops the other one and exits with an error.
//   Render then restarts the whole service (instead of running a backend without data).
// - On SIGTERM (Render stops or redeploys the service), both processes get the signal,
//   so the backend can still save the running minute.
//
// Settings come from Render's environment variables. There is no .env file on Render.

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)); // repository folder
const port = process.env.PORT || '3001'; // Render sets PORT itself

const processes = [
  start('backend', ['dist/main.js'], new URL('../backend/', import.meta.url), {
    // Render's traffic comes through Cloudflare, which writes the address of the visitor
    // into this header and overwrites a faked value. The rate limit needs it.
    CLIENT_IP_HEADER: 'cf-connecting-ip',
  }),
  start('simulator', ['src/index.ts'], new URL('../simulator/', import.meta.url), {
    // The backend listens on all addresses, so 127.0.0.1 reaches it on the same machine.
    BACKEND_URL: `http://127.0.0.1:${port}`,
  }),
];

let stopping = false;
let exitCode = 0;

function start(name, args, folder, extraEnv) {
  const child = spawn(process.execPath, args, {
    cwd: fileURLToPath(folder),
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit', // the logs of both processes appear in Render's log
    // Own process group (Linux only): if Render sends SIGTERM to the whole group,
    // the backend still gets it only once, from this script. A second SIGTERM
    // would end the backend before it has saved the running minute.
    detached: process.platform !== 'win32',
  });

  child.on('exit', (code, signal) => {
    console.log(`[render-start] ${name} stopped (${signal ?? `exit code ${code}`}).`);
    if (!stopping) {
      // Not planned: stop the other process too, and report an error to Render.
      exitCode = 1;
      stopAll('SIGTERM');
    }
    if (processes.every((other) => other.exitCode !== null || other.signalCode !== null)) {
      process.exit(exitCode);
    }
  });

  return child;
}

function stopAll(signal) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) {
    if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  }
}

// Planned stop (Render, or Ctrl + C when testing locally): exit code 0.
process.on('SIGTERM', () => stopAll('SIGTERM'));
process.on('SIGINT', () => stopAll('SIGINT'));

console.log(`[render-start] Started backend and simulator from ${root} (port ${port}).`);

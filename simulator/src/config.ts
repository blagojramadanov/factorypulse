export interface MachineConfig {
  id: string;
  name: string;
  idealRatePerMin: number; // best possible speed in parts per minute
  speedFactor: number; // average share of the ideal speed (0.9 = 90 %)
  scrapRate: number; // probability that a part is scrap (0.02 = 2 %)
  normalTemperature: number; // °C during normal production
  maxTemperature: number; // alarm limit in °C
}

// IDs, names, ideal rates and temperature limits must match the machines
// table in the database. The other values are only used by the simulator.
export const MACHINES: MachineConfig[] = [
  { id: 'M-01', name: 'CNC-Fräse 1', idealRatePerMin: 12, speedFactor: 0.93, scrapRate: 0.02, normalTemperature: 62, maxTemperature: 80 },
  { id: 'M-02', name: 'Drehmaschine 1', idealRatePerMin: 15, speedFactor: 0.9, scrapRate: 0.03, normalTemperature: 60, maxTemperature: 80 },
  { id: 'M-03', name: 'Spritzgussmaschine 1', idealRatePerMin: 30, speedFactor: 0.88, scrapRate: 0.05, normalTemperature: 55, maxTemperature: 70 },
  { id: 'M-04', name: 'Montageroboter 1', idealRatePerMin: 24, speedFactor: 0.95, scrapRate: 0.01, normalTemperature: 45, maxTemperature: 65 },
  { id: 'M-05', name: 'Verpackungsmaschine 1', idealRatePerMin: 40, speedFactor: 0.92, scrapRate: 0.02, normalTemperature: 40, maxTemperature: 60 },
];

export interface BackendConfig {
  telemetryUrl: string;
  apiKey: string;
}

// Only called in normal mode, so the dry run works without these settings.
export function readBackendConfig(): BackendConfig {
  const backendUrl = process.env.BACKEND_URL;
  const apiKey = process.env.TELEMETRY_API_KEY;

  if (!backendUrl || !apiKey) {
    throw new Error(
      'BACKEND_URL and TELEMETRY_API_KEY are required. Set them in simulator/.env or use "npm run dry-run".',
    );
  }

  return {
    telemetryUrl: new URL('/api/telemetry', backendUrl).toString(),
    apiKey,
  };
}

// Optional: this machine overheats right after the start (for tests and demos).
export function readOverheatMachineId(): string | undefined {
  const machineId = process.env.OVERHEAT_MACHINE || undefined;

  if (machineId && !MACHINES.some((machine) => machine.id === machineId)) {
    throw new Error(`OVERHEAT_MACHINE is unknown: ${machineId}`);
  }

  return machineId;
}

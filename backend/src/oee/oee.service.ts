import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Machine } from '../machines/machine.entity.js';
import { MachineMetric } from '../telemetry/machine-metric.entity.js';
import { getLastCompleteMinutes } from '../telemetry/minute-summary.js';
import { calculateOee } from './calculate-oee.js';
import type { OeeResult, OeeTotals } from './calculate-oee.js';

// The other values show how much data the OEE is based on.
export interface MachineOee extends OeeResult {
  machineId: string;
  recordedSeconds: number;
  runningSeconds: number;
  totalParts: number;
  scrapParts: number;
}

// One row of the SQL result. PostgreSQL returns these sums as "bigint",
// and the database driver passes "bigint" values on as text.
type TotalsRow = { machineId: string } & Record<keyof OeeTotals, string>;

// Used for machines without data, because the SQL result has no row for them
const NO_DATA: OeeTotals = {
  runningSeconds: 0,
  idleSeconds: 0,
  errorSeconds: 0,
  totalParts: 0,
  scrapParts: 0,
};

// Loads the totals from the database. The formula is in calculate-oee.ts.
@Injectable()
export class OeeService {
  constructor(
    @InjectRepository(MachineMetric)
    private readonly metricRepository: Repository<MachineMetric>,
  ) {}

  // Works for one machine or several machines, always with one query.
  async getOee(machines: Machine[], minutes: number): Promise<MachineOee[]> {
    if (machines.length === 0) return [];

    const totalsByMachine = await this.loadTotals(
      machines.map((machine) => machine.id),
      minutes,
    );

    return machines.map((machine) => {
      const totals = totalsByMachine.get(machine.id) ?? NO_DATA;
      return {
        machineId: machine.id,
        ...calculateOee(totals, machine.idealRatePerMin),
        recordedSeconds: totals.runningSeconds + totals.idleSeconds + totals.errorSeconds,
        runningSeconds: totals.runningSeconds,
        totalParts: totals.totalParts,
        scrapParts: totals.scrapParts,
      };
    });
  }

  // Returns the totals of each machine (key = machine ID).
  // Two rows for the same minute (after a restart) are simply added up.
  private async loadTotals(machineIds: string[], minutes: number): Promise<Map<string, OeeTotals>> {
    const { start, end } = getLastCompleteMinutes(new Date(), minutes);

    // Filtering by machine and time lets PostgreSQL use idx_metrics_machine_time.
    const rows = await this.metricRepository
      .createQueryBuilder('metric')
      .select('metric.machineId', 'machineId')
      .addSelect('SUM(metric.runningSeconds)', 'runningSeconds')
      .addSelect('SUM(metric.idleSeconds)', 'idleSeconds')
      .addSelect('SUM(metric.errorSeconds)', 'errorSeconds')
      .addSelect('SUM(metric.totalParts)', 'totalParts')
      .addSelect('SUM(metric.scrapParts)', 'scrapParts')
      .where('metric.machineId IN (:...machineIds)', { machineIds })
      .andWhere('metric.bucketStart >= :start', { start })
      .andWhere('metric.bucketStart < :end', { end })
      .groupBy('metric.machineId')
      .getRawMany<TotalsRow>();

    return new Map(rows.map((row) => [row.machineId, toTotals(row)]));
  }
}

// Without Number(), "60" + "30" would give "6030" instead of 90.
function toTotals(row: TotalsRow): OeeTotals {
  return {
    runningSeconds: Number(row.runningSeconds),
    idleSeconds: Number(row.idleSeconds),
    errorSeconds: Number(row.errorSeconds),
    totalParts: Number(row.totalParts),
    scrapParts: Number(row.scrapParts),
  };
}

import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Describes the existing "machine_metrics" table to TypeORM.
// Each row is a summary of one machine for one minute.
@Entity('machine_metrics')
export class MachineMetric {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ name: 'summary_id', type: 'uuid', unique: true })
  summaryId: string;

  @Column({ name: 'machine_id', type: 'text' })
  machineId: string;

  @Column({ name: 'bucket_start', type: 'timestamptz' })
  bucketStart: Date;

  @Column({ name: 'avg_temperature', type: 'double precision' })
  avgTemperature: number;

  @Column({ name: 'max_temperature', type: 'double precision' })
  maxTemperature: number; // highest measured value, not the limit

  @Column({ name: 'avg_speed', type: 'double precision' })
  avgSpeed: number;

  @Column({ name: 'running_seconds', type: 'integer' })
  runningSeconds: number;

  @Column({ name: 'idle_seconds', type: 'integer' })
  idleSeconds: number;

  @Column({ name: 'error_seconds', type: 'integer' })
  errorSeconds: number;

  @Column({ name: 'total_parts', type: 'integer' })
  totalParts: number;

  @Column({ name: 'scrap_parts', type: 'integer' })
  scrapParts: number;
}

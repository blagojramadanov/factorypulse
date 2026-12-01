import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { AlarmEvent } from './alarm-event.entity.js';
import type { AlarmState } from './alarm-rules.js';

// Describes the existing "alarms" table to TypeORM.
@Entity('alarms')
export class Alarm implements AlarmState {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ name: 'machine_id', type: 'text' })
  machineId: string;

  @Column({ type: 'text' })
  type: 'TEMPERATURE_HIGH';

  @Column({ name: 'trigger_value', type: 'double precision' })
  triggerValue: number; // measured value that raised the alarm

  @Column({ type: 'double precision' })
  threshold: number; // limit when the alarm was raised

  @Column({ name: 'escalation_level', type: 'smallint' })
  escalationLevel: number;

  @Column({ name: 'raised_at', type: 'timestamptz' })
  raisedAt: Date;

  @Column({ name: 'next_escalation_at', type: 'timestamptz', nullable: true })
  nextEscalationAt: Date | null;

  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true })
  acknowledgedAt: Date | null;

  @Column({ name: 'cleared_at', type: 'timestamptz', nullable: true })
  clearedAt: Date | null;

  // The history of this alarm. It is only loaded when we ask for it.
  @OneToMany(() => AlarmEvent, (event) => event.alarm)
  events: AlarmEvent[];
}

import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { AlarmEventType } from './alarm-rules.js';

// Describes the existing "alarm_events" table to TypeORM.
// Rows are only added, never changed, so they show everything that happened.
// One alarm can have hundreds of them, so they are always loaded page by page.
@Entity('alarm_events')
export class AlarmEvent {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ name: 'alarm_id', type: 'integer' })
  alarmId: number;

  @Column({ name: 'event_type', type: 'text' })
  eventType: AlarmEventType;

  @Column({ name: 'escalation_level', type: 'smallint' })
  escalationLevel: number; // level after this event

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

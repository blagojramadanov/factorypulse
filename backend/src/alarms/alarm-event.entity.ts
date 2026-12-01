import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Alarm } from './alarm.entity.js';
import type { AlarmEventType } from './alarm-rules.js';

// Describes the existing "alarm_events" table to TypeORM.
// Rows are only added, never changed, so they show everything that happened.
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

  // Both entity files import each other. Relation<> prevents an error at startup.
  @ManyToOne(() => Alarm, (alarm) => alarm.events)
  @JoinColumn({ name: 'alarm_id' })
  alarm: Relation<Alarm>;
}

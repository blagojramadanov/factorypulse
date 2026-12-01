import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import type { EntityManager, FindOptionsWhere } from 'typeorm';
import { LiveGateway } from '../live/live.gateway.js';
import { MachinesService } from '../machines/machines.service.js';
import type { ReadingDto } from '../telemetry/telemetry.dto.js';
import { AlarmEvent } from './alarm-event.entity.js';
import {
  acknowledge,
  checkTemperature,
  clear,
  createAlarmState,
  escalate,
  reactivate,
} from './alarm-rules.js';
import type { AlarmEventType } from './alarm-rules.js';
import { Alarm } from './alarm.entity.js';

const ESCALATION_CHECK_MS = 5_000;

export interface AlarmLists {
  open: Alarm[];
  closed: Alarm[];
}

// Saves alarm changes and sends them to the dashboard.
// The rules for these changes are in alarm-rules.ts.
@Injectable()
export class AlarmsService implements OnModuleInit {
  private readonly logger = new Logger(AlarmsService.name);

  // Machines with an alarm that is not cleared yet (machine IDs).
  // This way, we do not need a database query for every reading.
  private readonly hotMachines = new Set<string>();

  // Machines whose alarm is being saved right now (machine IDs)
  private readonly busyMachines = new Set<string>();

  private isEscalating = false;

  constructor(
    @InjectRepository(Alarm)
    private readonly alarmRepository: Repository<Alarm>,
    private readonly machinesService: MachinesService,
    private readonly liveGateway: LiveGateway,
  ) {}

  // Runs before the server accepts requests, so a restart creates no duplicate alarms.
  async onModuleInit(): Promise<void> {
    const alarms = await this.alarmRepository.find({ where: { clearedAt: IsNull() } });
    for (const alarm of alarms) {
      this.hotMachines.add(alarm.machineId);
    }
  }

  // Starts the alarm checks, but does not wait for the database.
  // So a problem with alarms cannot block or reject telemetry.
  checkReadings(readings: ReadingDto[], receivedAt: Date): void {
    for (const reading of readings) {
      void this.checkReading(reading, receivedAt);
    }
  }

  async findAll(closedLimit: number): Promise<AlarmLists> {
    const [open, closed] = await Promise.all([
      this.alarmRepository.find({
        where: [{ acknowledgedAt: IsNull() }, { clearedAt: IsNull() }], // one is enough (OR)
        relations: { events: true },
        order: { id: 'DESC' }, // newest first
      }),
      this.alarmRepository.find({
        where: { acknowledgedAt: Not(IsNull()), clearedAt: Not(IsNull()) }, // both (AND)
        relations: { events: true },
        order: { id: 'DESC' },
        take: closedLimit,
      }),
    ]);

    for (const alarm of [...open, ...closed]) {
      alarm.events.sort((a, b) => a.id - b.id); // oldest event first
    }
    return { open, closed };
  }

  async acknowledge(id: number): Promise<Alarm> {
    const now = new Date();
    const alarm = await this.changeAlarm({ id }, (current) => acknowledge(current, now), now);
    if (!alarm) {
      throw new NotFoundException('Alarm not found');
    }
    return alarm;
  }

  // The due time is in the database, so escalation continues after a restart.
  @Interval(ESCALATION_CHECK_MS)
  async escalateDueAlarms(): Promise<void> {
    if (this.isEscalating) return; // the previous check is still running
    this.isEscalating = true;

    try {
      const now = new Date();
      const dueAlarms = await this.alarmRepository.find({
        where: { nextEscalationAt: LessThanOrEqual(now) },
      });

      // An alarm may have changed since this query. That is why changeAlarm()
      // loads it again with a lock, and escalate() checks all conditions again.
      for (const { id } of dueAlarms) {
        await this.changeAlarm({ id }, (current) => escalate(current, now), now);
      }
    } catch (error) {
      this.logError('Could not escalate alarms', error); // the next check tries again
    } finally {
      this.isEscalating = false;
    }
  }

  // This method handles its own errors, so it is safe not to wait for it.
  private async checkReading(reading: ReadingDto, now: Date): Promise<void> {
    const { machineId, temperature } = reading;
    const machine = this.machinesService.findById(machineId);
    if (!machine || this.busyMachines.has(machineId)) return;

    const limit = machine.maxTemperature;
    const action = checkTemperature(temperature, limit, this.hotMachines.has(machineId));
    if (!action) return; // the normal case: no database access

    this.busyMachines.add(machineId);
    try {
      // We only update hotMachines after the change has been saved.
      // After an error, it stays the same, so the next reading tries again.
      if (action === 'START') {
        await this.startAlarm(machineId, temperature, limit, now);
        this.hotMachines.add(machineId);
      } else {
        await this.changeAlarm(
          { machineId, clearedAt: IsNull() },
          (current) => clear(current, now),
          now,
        );
        this.hotMachines.delete(machineId);
      }
    } catch (error) {
      this.logError(`Could not update the alarm of ${machineId}`, error);
    } finally {
      this.busyMachines.delete(machineId);
    }
  }

  // Uses the open alarm of this machine. If there is none, it creates a new one.
  private async startAlarm(
    machineId: string,
    temperature: number,
    limit: number,
    now: Date,
  ): Promise<void> {
    const openAlarm = await this.changeAlarm(
      [
        { machineId, acknowledgedAt: IsNull() },
        { machineId, clearedAt: IsNull() },
      ],
      reactivate,
      now,
    );

    if (!openAlarm) {
      await this.createAlarm(machineId, temperature, limit, now);
    }
  }

  // If another open alarm already exists, the unique index uq_open_alarm
  // rejects the new one. The transaction then saves nothing.
  private async createAlarm(
    machineId: string,
    temperature: number,
    limit: number,
    now: Date,
  ): Promise<void> {
    const alarm = await this.alarmRepository.manager.transaction(async (manager) => {
      const newAlarm = manager.create(Alarm, {
        machineId,
        type: 'TEMPERATURE_HIGH',
        triggerValue: temperature,
        threshold: limit,
        raisedAt: now,
        ...createAlarmState(now),
      });
      return this.saveWithEvent(manager, newAlarm, 'RAISED', now);
    });

    this.liveGateway.sendAlarmCreated(alarm); // only after the commit
  }

  // Every change to an existing alarm goes through this method.
  // It returns the alarm, or null if no alarm was found.
  private async changeAlarm(
    where: FindOptionsWhere<Alarm> | FindOptionsWhere<Alarm>[],
    applyRule: (alarm: Alarm) => AlarmEventType | null,
    now: Date,
  ): Promise<Alarm | null> {
    // Transaction = all or nothing. If anything fails, the database undoes
    // all changes (rollback). If everything works, it saves them (commit).
    const result = await this.alarmRepository.manager.transaction(async (manager) => {
      // 1. Load and lock the alarm. pessimistic_write = SELECT ... FOR UPDATE.
      //    If another transaction has locked it, we wait until that one ends.
      //    Then we get the newest values. Our lock also ends with our transaction.
      const alarm = await manager.findOne(Alarm, {
        where,
        lock: { mode: 'pessimistic_write' },
      });
      if (!alarm) return null;

      // 2. Apply the rule to these values. While we hold the lock,
      //    no other transaction can change this alarm.
      const eventType = applyRule(alarm);

      // 3. Save the alarm and its event together, or just load the events.
      if (eventType) {
        await this.saveWithEvent(manager, alarm, eventType, now);
      } else {
        await this.loadEvents(manager, alarm);
      }
      return { alarm, changed: eventType !== null };
    });

    // 4. The transaction is committed, so the dashboard may now see the change.
    if (result?.changed) {
      this.liveGateway.sendAlarmUpdated(result.alarm);
    }
    return result?.alarm ?? null;
  }

  // Must run inside a transaction, so the alarm and its history always match.
  private async saveWithEvent(
    manager: EntityManager,
    alarm: Alarm,
    eventType: AlarmEventType,
    now: Date,
  ): Promise<Alarm> {
    await manager.save(Alarm, alarm);
    await manager.insert(AlarmEvent, {
      alarmId: alarm.id,
      eventType,
      escalationLevel: alarm.escalationLevel,
      createdAt: now,
    });
    await this.loadEvents(manager, alarm);
    return alarm;
  }

  private async loadEvents(manager: EntityManager, alarm: Alarm): Promise<void> {
    alarm.events = await manager.find(AlarmEvent, {
      where: { alarmId: alarm.id },
      order: { id: 'ASC' }, // oldest first
    });
  }

  private logError(message: string, error: unknown): void {
    this.logger.error(message, error instanceof Error ? error.stack : String(error));
  }
}

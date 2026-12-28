import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type { SelectQueryBuilder } from 'typeorm';
import { getOffset } from '../config/page.js';
import type { Page } from '../config/page.js';
import { MachinesService } from '../machines/machines.service.js';
import { addEventCounts } from './alarm-counts.js';
import type { AlarmWithCounts } from './alarm-counts.js';
import { AlarmEvent } from './alarm-event.entity.js';
import type { AlarmEventType } from './alarm-rules.js';
import { Alarm } from './alarm.entity.js';
import type {
  AlarmEventKind,
  AlarmEventsQueryDto,
  AlarmsQueryDto,
  AlarmStatus,
} from './alarms.dto.js';

// SQL condition for each status (see the table in alarm-rules.ts)
const STATUS_CONDITIONS: Record<AlarmStatus, string> = {
  unacknowledged: 'alarm.acknowledgedAt IS NULL',
  acknowledged: 'alarm.acknowledgedAt IS NOT NULL AND alarm.clearedAt IS NULL',
  open: '(alarm.acknowledgedAt IS NULL OR alarm.clearedAt IS NULL)',
  closed: 'alarm.acknowledgedAt IS NOT NULL AND alarm.clearedAt IS NOT NULL',
};

// An alarm has at most a few main events, but can have hundreds of repeats: the machine
// cools down and gets too hot again while nobody acknowledges the alarm.
// So the dashboard shows the main events and loads the repeats only on demand.
const EVENT_TYPES: Record<AlarmEventKind, AlarmEventType[]> = {
  main: ['RAISED', 'ESCALATED', 'ACKNOWLEDGED'],
  repeats: ['CLEARED', 'REACTIVATED'],
};

const MAX_INTEGER = 2_147_483_647; // largest "integer" in PostgreSQL

// Reads alarms for the dashboard. Changes are in alarms.service.ts.
@Injectable()
export class AlarmQueriesService {
  constructor(
    @InjectRepository(Alarm)
    private readonly alarmRepository: Repository<Alarm>,
    @InjectRepository(AlarmEvent)
    private readonly eventRepository: Repository<AlarmEvent>,
    private readonly machinesService: MachinesService,
  ) {}

  // No pages needed: there is at most one open alarm per machine (uq_open_alarm).
  async findOpen(): Promise<AlarmWithCounts[]> {
    const alarms = await this.alarmRepository.find({
      where: [{ acknowledgedAt: IsNull() }, { clearedAt: IsNull() }], // one is enough (OR)
      order: { id: 'DESC' }, // newest first
    });
    return addEventCounts(this.alarmRepository.manager, alarms);
  }

  async findPage(query: AlarmsQueryDto): Promise<Page<AlarmWithCounts>> {
    const builder = this.alarmRepository.createQueryBuilder('alarm');
    this.addFilters(builder, query);

    const [alarms, total] = await builder
      .orderBy('alarm.raisedAt', 'DESC')
      .addOrderBy('alarm.id', 'DESC') // clear order for equal times, so no alarm is on two pages
      .skip(getOffset(query))
      .take(query.pageSize)
      .getManyAndCount();

    const items = await addEventCounts(this.alarmRepository.manager, alarms);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }

  async findEvents(alarmId: number, query: AlarmEventsQueryDto): Promise<Page<AlarmEvent>> {
    if (!(await this.alarmRepository.existsBy({ id: alarmId }))) {
      throw new NotFoundException('Alarm not found');
    }

    // Main events read like a story (oldest first). For repeats, the newest are interesting.
    const direction = query.kind === 'main' ? 'ASC' : 'DESC';
    const [items, total] = await this.eventRepository.findAndCount({
      where: { alarmId, eventType: In(EVENT_TYPES[query.kind]) },
      order: { createdAt: direction, id: direction },
      skip: getOffset(query),
      take: query.pageSize,
    });
    return { items, page: query.page, pageSize: query.pageSize, total };
  }

  // All filters are combined with AND. The values are passed as parameters (:name) and are
  // never part of the SQL text, so an input cannot change the query (SQL injection).
  private addFilters(builder: SelectQueryBuilder<Alarm>, query: AlarmsQueryDto): void {
    const { q, machineId, level, status, from, to } = query;

    if (q) this.addTextFilter(builder, q);
    if (machineId) builder.andWhere('alarm.machineId = :machineId', { machineId });
    if (level) builder.andWhere('alarm.escalationLevel = :level', { level });
    if (status) builder.andWhere(STATUS_CONDITIONS[status]);
    if (from) builder.andWhere('alarm.raisedAt >= :from', { from: new Date(from) });
    if (to) builder.andWhere('alarm.raisedAt < :to', { to: new Date(to) });
  }

  // Searches the name and ID of the machine and the number of the alarm ("30" or "#30").
  // The machines are already in memory, so the text search needs no slow LIKE in the database.
  private addTextFilter(builder: SelectQueryBuilder<Alarm>, q: string): void {
    const text = q.toLowerCase();
    const machineIds = this.machinesService
      .findAll()
      .filter(({ id, name }) => `${id} ${name}`.toLowerCase().includes(text))
      .map((machine) => machine.id);

    const number = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
    const alarmId = number !== null && number <= MAX_INTEGER ? number : null;

    // "= ANY" also works with an empty list. Then nothing matches.
    builder.andWhere('(alarm.machineId = ANY(:machineIds) OR alarm.id = :alarmId)', {
      machineIds,
      alarmId,
    });
  }
}

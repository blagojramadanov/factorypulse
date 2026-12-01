import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Machine } from './machine.entity.js';

// Machine data rarely changes, so it is loaded once at startup.
// This avoids a database query for every reading.
// After changing a machine in the database, the backend must be restarted.
@Injectable()
export class MachinesService implements OnModuleInit {
  private readonly logger = new Logger(MachinesService.name);
  private machines = new Map<string, Machine>();

  constructor(
    @InjectRepository(Machine)
    private readonly machineRepository: Repository<Machine>,
  ) {}

  async onModuleInit(): Promise<void> {
    const machines = await this.machineRepository.find({ order: { id: 'ASC' } });
    this.machines = new Map(machines.map((machine) => [machine.id, machine]));

    if (machines.length === 0) {
      this.logger.warn('No machines found. Please run database/seed.sql.');
    } else {
      this.logger.log(`${machines.length} machines loaded`);
    }
  }

  findAll(): Machine[] {
    return [...this.machines.values()];
  }

  findById(id: string): Machine | undefined {
    return this.machines.get(id);
  }
}

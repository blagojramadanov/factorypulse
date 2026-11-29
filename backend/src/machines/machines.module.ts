import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Machine } from './machine.entity.js';
import { MachinesService } from './machines.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Machine])],
  providers: [MachinesService],
  exports: [MachinesService], // other modules may use this service
})
export class MachinesModule {}

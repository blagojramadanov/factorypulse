import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { MachinesService } from '../machines/machines.service.js';
import { OeeQueryDto } from './oee-query.dto.js';
import { OeeService } from './oee.service.js';
import type { MachineOee } from './oee.service.js';

// The two addresses start differently, so each method contains its full address.
@Controller()
export class OeeController {
  constructor(
    private readonly machinesService: MachinesService,
    private readonly oeeService: OeeService,
  ) {}

  // GET /api/oee?minutes=480 (all machines)
  @Get('oee')
  findAll(@Query() query: OeeQueryDto): Promise<MachineOee[]> {
    return this.oeeService.getOee(this.machinesService.findAll(), query.minutes);
  }

  // GET /api/machines/M-01/oee?minutes=480 (one machine)
  @Get('machines/:id/oee')
  async findOne(
    @Param('id') id: string,
    @Query() query: OeeQueryDto,
  ): Promise<MachineOee | undefined> {
    const machine = this.machinesService.findById(id);
    if (!machine) {
      throw new NotFoundException('Machine not found');
    }

    // One machine in, so there is exactly one result.
    const [result] = await this.oeeService.getOee([machine], query.minutes);
    return result;
  }
}

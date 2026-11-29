import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const MACHINE_STATUSES = ['running', 'idle', 'error'] as const;
export type MachineStatus = (typeof MACHINE_STATUSES)[number];

// DTO = Data Transfer Object: describes what incoming data must look like.
// One reading contains the values of one machine for one second.
export class ReadingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  machineId: string;

  @IsIn(MACHINE_STATUSES)
  status: MachineStatus;

  @IsNumber()
  @Min(-50)
  @Max(500)
  temperature: number; // °C

  @IsNumber()
  @Min(0)
  @Max(1000)
  speed: number; // parts per minute

  @IsInt()
  @Min(0)
  @Max(100)
  partsProduced: number; // all new parts in this second, including scrap

  @IsInt()
  @Min(0)
  @Max(100)
  scrapParts: number; // how many of these new parts are scrap
}

export class TelemetryDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  // Each machine may only appear once per request.
  @ArrayUnique((reading: ReadingDto | null) => reading?.machineId)
  @ValidateNested({ each: true })
  @Type(() => ReadingDto)
  readings: ReadingDto[];
}

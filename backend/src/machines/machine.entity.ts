import { Column, Entity, PrimaryColumn } from 'typeorm';

// Describes the existing "machines" table to TypeORM.
@Entity('machines')
export class Machine {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'ideal_rate_per_min', type: 'double precision' })
  idealRatePerMin: number;

  @Column({ name: 'max_temperature', type: 'double precision' })
  maxTemperature: number; // alarm limit in °C
}

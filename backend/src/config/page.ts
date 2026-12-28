import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 50;

// One page of a longer list. total = number of entries on all pages together.
export interface Page<T> {
  items: T[];
  page: number; // starts at 1
  pageSize: number;
  total: number;
}

// The query fields that every list with pages has: ?page=2&pageSize=20
// The limit protects the backend: nobody can request the whole table at once.
export class PageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize: number = 10;
}

// How many entries come before this page
export function getOffset({ page, pageSize }: PageQueryDto): number {
  return (page - 1) * pageSize;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { EMPLOYEE_STATUSES } from '../employee-status';
import type { EmployeeStatus } from '../employee-status';

export const EMPLOYEE_SORT_FIELDS = [
  'name',
  'email',
  'employeeCode',
  'joiningDate',
  'createdAt',
] as const;

export class ListEmployeesQueryDto {
  @ApiPropertyOptional({ description: 'Searches name, email and employee code' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  departmentId?: number;

  @ApiPropertyOptional({ example: 'Developer' })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional({ enum: EMPLOYEE_STATUSES })
  @IsOptional()
  @IsIn(EMPLOYEE_STATUSES)
  status?: EmployeeStatus;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({ enum: EMPLOYEE_SORT_FIELDS, default: 'name' })
  @IsOptional()
  @IsIn(EMPLOYEE_SORT_FIELDS)
  sortBy: (typeof EMPLOYEE_SORT_FIELDS)[number] = 'name';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], default: 'ASC' })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder: 'ASC' | 'DESC' = 'ASC';
}
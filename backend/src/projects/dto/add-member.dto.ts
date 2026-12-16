import { ApiProperty } from '@nestjs/swagger';
import { IsInt } from 'class-validator';

export class AddMemberDto {
  @ApiProperty({ example: 2, description: 'Employee id to add' })
  @IsInt()
  employeeId: number;
}
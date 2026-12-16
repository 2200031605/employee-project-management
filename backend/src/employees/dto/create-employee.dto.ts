import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateEmployeeDto {
  @ApiProperty({ example: 'E001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  employeeCode: string;

  @ApiProperty({ example: 'Asha Kumar' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '+91 9876543210' })
  @IsOptional()
  @Matches(/^[0-9+\-\s]{7,15}$/, { message: 'phone must be a valid phone number' })
  phone?: string;

  @ApiPropertyOptional({ example: 'uploads/asha.png' })
  @IsOptional()
  @IsString()
  profileImage?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  departmentId?: number;

  @ApiPropertyOptional({ example: 'Developer' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  designation?: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsDateString()
  joiningDate?: string;

  @ApiPropertyOptional({ example: 2, description: 'Employee id of the reporting manager' })
  @IsOptional()
  @IsInt()
  reportingManagerId?: number;

  // Login account created together with the employee
  @ApiProperty({ example: 'Welcome@123' })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ example: 3, description: 'Role id. Defaults to the Employee role' })
  @IsOptional()
  @IsInt()
  roleId?: number;
}
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@ApiTags('Departments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Post()
  @RequirePermission('departments', 'create')
  @ApiOperation({ summary: 'Create a department' })
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }

  @Get()
  @RequirePermission('departments', 'read')
  @ApiOperation({ summary: 'List departments with employee counts' })
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @RequirePermission('departments', 'read')
  @ApiOperation({ summary: 'Get a department with its manager and employees' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.departmentsService.findOne(id);
  }

  @Patch(':id')
  @RequirePermission('departments', 'update')
  @ApiOperation({ summary: 'Update name or manager' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.departmentsService.update(id, dto);
  }

  @Patch(':id/deactivate')
  @RequirePermission('departments', 'delete')
  @ApiOperation({ summary: 'Deactivate a department' })
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.departmentsService.deactivate(id);
  }
}
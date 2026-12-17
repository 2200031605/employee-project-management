import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('kanban')
  @ApiQuery({ name: 'projectId', required: false, type: Number })
  @RequirePermission('tasks', 'read')
  kanban(
    @CurrentUser() user: AuthUser,
    @Query('projectId', new ParseIntPipe({ optional: true })) projectId?: number,
  ) {
    return this.dashboardService.kanban(user, projectId);
  }

  @Get('summary')
  @RequirePermission('tasks', 'read')
  summary(@CurrentUser() user: AuthUser) {
    return this.dashboardService.summary(user);
  }

  @Get('my-tasks')
  @RequirePermission('tasks', 'read')
  myTasks(@CurrentUser() user: AuthUser) {
    return this.dashboardService.myTasks(user);
  }
}
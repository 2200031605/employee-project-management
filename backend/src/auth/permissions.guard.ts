import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesService } from '../roles/roles.service';
import type { AuthUser } from './current-user.decorator';
import { PERMISSION_KEY } from './require-permission.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rolesService: RolesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. What permission does this route need?
    const required = this.reflector.getAllAndOverride<{
      module: string;
      action: string;
    }>(PERMISSION_KEY, [context.getHandler(), context.getClass()]);

    // No @RequirePermission on the route: nothing extra to check
    if (!required) {
      return true;
    }

    // 2. Who is the user? (set by JwtAuthGuard, so it must run first)
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: AuthUser }>();
    if (!user) {
      throw new ForbiddenException();
    }

    // 3. Does the user's role have that permission in the database?
    const allowed = await this.rolesService.hasPermission(
      user.roleId,
      required.module,
      required.action,
    );
    if (!allowed) {
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }
    return true;
  }
}
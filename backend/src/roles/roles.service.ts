import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { CreateRoleDto } from './dto/create-role.dto';
import { Permission } from './entities/permission.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Role } from './entities/role.entity';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepo: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepo: Repository<RolePermission>,
    private readonly dataSource: DataSource,
  ) {}

  findAll() {
    return this.roleRepo.find({ order: { id: 'ASC' } });
  }

  findAllPermissions() {
    return this.permissionRepo.find({
      order: { module: 'ASC', action: 'ASC' },
    });
  }

  async create(dto: CreateRoleDto) {
    const exists = await this.roleRepo.findOne({ where: { name: dto.name } });
    if (exists) {
      throw new ConflictException('A role with this name already exists');
    }
    return this.roleRepo.save(this.roleRepo.create(dto));
  }

  // Replaces all permissions of a role
  async setPermissions(roleId: number, permissionIds: number[]) {
    const role = await this.roleRepo.findOne({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    // Stops the admin from locking themselves out
    if (role.name === 'Admin') {
      throw new ForbiddenException('Admin permissions cannot be changed');
    }

    if (permissionIds.length > 0) {
      const found = await this.permissionRepo.findBy({ id: In(permissionIds) });
      if (found.length !== permissionIds.length) {
        throw new BadRequestException('One or more permission ids are invalid');
      }
    }

    // Delete + insert must succeed or fail together
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(RolePermission, { roleId });
      if (permissionIds.length > 0) {
        await manager.insert(
          RolePermission,
          permissionIds.map((permissionId) => ({ roleId, permissionId })),
        );
      }
    });

    return {
      roleId,
      permissions: await this.getPermissionsForRole(roleId),
    };
  }

  // Returns e.g. ['departments:read', 'tasks:create']
  async getPermissionsForRole(roleId: number): Promise<string[]> {
    const rows = await this.rolePermissionRepo.find({
      where: { roleId },
      relations: { permission: true },
    });
    return rows.map((rp) => `${rp.permission.module}:${rp.permission.action}`);
  }

  // Used by the guard: does this role have module + action?
  hasPermission(roleId: number, module: string, action: string) {
    return this.rolePermissionRepo.exists({
      where: { roleId, permission: { module, action } },
    });
  }
}
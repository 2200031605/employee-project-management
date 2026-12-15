import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AppModule } from '../app.module';
import { Permission } from '../roles/entities/permission.entity';
import { RolePermission } from '../roles/entities/role-permission.entity';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';

const MODULES = [
  'departments',
  'employees',
  'projects',
  'tasks',
  'roles',
  'reports',
  'audit_logs',
];
const ACTIONS = ['create', 'read', 'update', 'delete'];

// role -> module -> allowed actions
const ROLE_PERMISSIONS: Record<string, Record<string, string[]>> = {
  Admin: Object.fromEntries(MODULES.map((m) => [m, ACTIONS])),
  Manager: {
    departments: ['read'],
    employees: ['read'],
    projects: ['create', 'read', 'update'],
    tasks: ['create', 'read', 'update', 'delete'],
    reports: ['read'],
  },
  Employee: {
    projects: ['read'],
    tasks: ['read', 'update'],
  },
};

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  const roleRepo = app.get<Repository<Role>>(getRepositoryToken(Role));
  const permRepo = app.get<Repository<Permission>>(
    getRepositoryToken(Permission),
  );
  const rpRepo = app.get<Repository<RolePermission>>(
    getRepositoryToken(RolePermission),
  );
  const userRepo = app.get<Repository<User>>(getRepositoryToken(User));

  // 1. Roles
  for (const name of Object.keys(ROLE_PERMISSIONS)) {
    const exists = await roleRepo.findOne({ where: { name } });
    if (!exists) {
      await roleRepo.save(roleRepo.create({ name, description: `${name} role` }));
      console.log(`Created role: ${name}`);
    }
  }

  // 2. Permissions (every module x action)
  for (const module of MODULES) {
    for (const action of ACTIONS) {
      const exists = await permRepo.findOne({ where: { module, action } });
      if (!exists) {
        await permRepo.save(permRepo.create({ module, action }));
      }
    }
  }

  // 3. Link roles to permissions
  for (const [roleName, modules] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await roleRepo.findOneByOrFail({ name: roleName });
    for (const [module, actions] of Object.entries(modules)) {
      for (const action of actions) {
        const permission = await permRepo.findOneByOrFail({ module, action });
        const exists = await rpRepo.findOne({
          where: { roleId: role.id, permissionId: permission.id },
        });
        if (!exists) {
          await rpRepo.save(
            rpRepo.create({ roleId: role.id, permissionId: permission.id }),
          );
        }
      }
    }
  }

  // 4. Users (skipped if they already exist)
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@123';
  const testPassword = process.env.SEED_TEST_PASSWORD ?? 'Test@1234';
  const users = [
    { email: process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com', password: adminPassword, role: 'Admin' },
    { email: 'manager@example.com', password: testPassword, role: 'Manager' },
    { email: 'employee@example.com', password: testPassword, role: 'Employee' },
  ];

  for (const u of users) {
    const exists = await userRepo.findOne({ where: { email: u.email } });
    if (exists) continue;
    const role = await roleRepo.findOneByOrFail({ name: u.role });
    await userRepo.save(
      userRepo.create({
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
        roleId: role.id,
        isActive: true,
      }),
    );
    console.log(`Created ${u.role} user: ${u.email}`);
  }

  await app.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
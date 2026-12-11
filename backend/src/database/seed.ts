    import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AppModule } from '../app.module';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  const roleRepo = app.get<Repository<Role>>(getRepositoryToken(Role));
  const userRepo = app.get<Repository<User>>(getRepositoryToken(User));

  // 1. Default roles (skip if already present)
  for (const name of ['Admin', 'Manager', 'Employee']) {
    const exists = await roleRepo.findOne({ where: { name } });
    if (!exists) {
      await roleRepo.save(roleRepo.create({ name, description: `${name} role` }));
      console.log(`Created role: ${name}`);
    }
  }

  // 2. Admin user (skip if already present)
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@123';
  const adminRole = await roleRepo.findOneByOrFail({ name: 'Admin' });

  const existing = await userRepo.findOne({ where: { email } });
  if (!existing) {
    await userRepo.save(
      userRepo.create({
        email,
        passwordHash: await bcrypt.hash(password, 10),
        roleId: adminRole.id,
        isActive: true,
      }),
    );
    console.log(`Created admin user: ${email}`);
  } else {
    console.log('Admin user already exists');
  }

  await app.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
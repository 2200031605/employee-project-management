import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Department } from '../departments/entities/department.entity';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { ListEmployeesQueryDto } from './dto/list-employees-query.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { Employee } from './entities/employee.entity';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
    private readonly dataSource: DataSource,
  ) {}

  // Creates the login user and the employee record together
  create(dto: CreateEmployeeDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.assertUnique(manager, {
        employeeCode: dto.employeeCode,
        email: dto.email,
      });
      await this.assertDepartment(manager, dto.departmentId);
      await this.assertEmployee(manager, dto.reportingManagerId);

      const role = dto.roleId
        ? await manager.findOne(Role, { where: { id: dto.roleId } })
        : await manager.findOne(Role, { where: { name: 'Employee' } });
      if (!role) {
        throw new BadRequestException('Role not found');
      }

      const user = await manager.save(
        User,
        manager.create(User, {
          email: dto.email,
          passwordHash: await bcrypt.hash(dto.password, 10),
          roleId: role.id,
          isActive: true,
        }),
      );

      return manager.save(
        Employee,
        manager.create(Employee, {
          employeeCode: dto.employeeCode,
          name: dto.name,
          email: dto.email,
          phone: dto.phone ?? null,
          profileImage: dto.profileImage ?? null,
          departmentId: dto.departmentId ?? null,
          designation: dto.designation ?? null,
          joiningDate: dto.joiningDate ?? null,
          reportingManagerId: dto.reportingManagerId ?? null,
          userId: user.id,
        }),
      );
    });
  }

  // Search, filter, sort and paginate on the server
  async findAll(query: ListEmployeesQueryDto) {
    const { search, departmentId, designation, status, page, limit } = query;

    const qb = this.employeeRepo
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.department', 'department');

    if (search) {
      // Escape LIKE wildcards typed by the user
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        '(e.name ILIKE :term OR e.email ILIKE :term OR e.employeeCode ILIKE :term)',
        { term },
      );
    }
    if (departmentId) {
      qb.andWhere('e.departmentId = :departmentId', { departmentId });
    }
    if (designation) {
      qb.andWhere('LOWER(e.designation) = LOWER(:designation)', { designation });
    }
    if (status) {
      qb.andWhere('e.status = :status', { status });
    }

    // sortBy is whitelisted in the DTO; id keeps page order stable
    qb.orderBy(`e.${query.sortBy}`, query.sortOrder)
      .addOrderBy('e.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const employee = await this.employeeRepo.findOne({
      where: { id },
      relations: { department: true, reportingManager: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }
    return employee;
  }

  update(id: number, dto: UpdateEmployeeDto) {
    return this.dataSource.transaction(async (manager) => {
      const employee = await manager.findOne(Employee, { where: { id } });
      if (!employee) {
        throw new NotFoundException('Employee not found');
      }

      await this.assertUnique(manager, {
        employeeCode: dto.employeeCode,
        email: dto.email,
        excludeEmployeeId: id,
        excludeUserId: employee.userId ?? undefined,
      });
      if (dto.departmentId !== undefined) {
        await this.assertDepartment(manager, dto.departmentId);
      }
      if (dto.reportingManagerId !== undefined) {
        if (dto.reportingManagerId === id) {
          throw new BadRequestException('An employee cannot report to themselves');
        }
        await this.assertEmployee(manager, dto.reportingManagerId);
      }

      Object.assign(employee, dto);
      const saved = await manager.save(employee);

      // Keep the login email in sync with the employee email
      if (dto.email && employee.userId) {
        await manager.update(User, employee.userId, { email: dto.email });
      }
      return saved;
    });
  }

  // Deactivate the employee and block their login
  deactivate(id: number) {
    return this.dataSource.transaction(async (manager) => {
      const employee = await manager.findOne(Employee, { where: { id } });
      if (!employee) {
        throw new NotFoundException('Employee not found');
      }
      if (employee.status === 'inactive') {
        throw new BadRequestException('Employee is already deactivated');
      }

      employee.status = 'inactive';
      await manager.save(employee);

      if (employee.userId) {
        await manager.update(User, employee.userId, {
          isActive: false,
          refreshTokenHash: null,
        });
      }
      return employee;
    });
  }

  // ---- helpers ----

  private async assertUnique(
    manager: EntityManager,
    opts: {
      employeeCode?: string;
      email?: string;
      excludeEmployeeId?: number;
      excludeUserId?: number;
    },
  ) {
    if (opts.employeeCode) {
      const qb = manager
        .createQueryBuilder(Employee, 'e')
        .where('LOWER(e.employeeCode) = LOWER(:code)', {
          code: opts.employeeCode,
        });
      if (opts.excludeEmployeeId) {
        qb.andWhere('e.id != :exId', { exId: opts.excludeEmployeeId });
      }
      if (await qb.getExists()) {
        throw new ConflictException('Employee code already exists');
      }
    }

    if (opts.email) {
      const empQb = manager
        .createQueryBuilder(Employee, 'e')
        .where('LOWER(e.email) = LOWER(:email)', { email: opts.email });
      if (opts.excludeEmployeeId) {
        empQb.andWhere('e.id != :exId', { exId: opts.excludeEmployeeId });
      }
      const userQb = manager
        .createQueryBuilder(User, 'u')
        .where('LOWER(u.email) = LOWER(:email)', { email: opts.email });
      if (opts.excludeUserId) {
        userQb.andWhere('u.id != :exUserId', { exUserId: opts.excludeUserId });
      }
      if ((await empQb.getExists()) || (await userQb.getExists())) {
        throw new ConflictException('Email already exists');
      }
    }
  }

  private async assertDepartment(manager: EntityManager, id?: number) {
    if (id === undefined) return;
    const department = await manager.findOne(Department, { where: { id } });
    if (!department) {
      throw new BadRequestException('Department not found');
    }
    if (!department.isActive) {
      throw new BadRequestException('Department is deactivated');
    }
  }

  private async assertEmployee(manager: EntityManager, id?: number) {
    if (id === undefined) return;
    const exists = await manager.exists(Employee, { where: { id } });
    if (!exists) {
      throw new BadRequestException('Reporting manager not found');
    }
  }
}
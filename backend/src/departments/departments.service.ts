import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { Department } from './entities/department.entity';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(Department)
    private readonly departmentRepo: Repository<Department>,
    @InjectRepository(Employee)
    private readonly employeeRepo: Repository<Employee>,
  ) {}

  async create(dto: CreateDepartmentDto) {
    await this.assertNameAvailable(dto.name);
    if (dto.managerId) {
      await this.assertEmployeeExists(dto.managerId);
    }
    return this.departmentRepo.save(this.departmentRepo.create(dto));
  }

    async findAll() {
    const departments = await this.departmentRepo.find({
      relations: { manager: true },
      order: { name: 'ASC' },
    });

    // employees per department
    const counts = await this.employeeRepo
      .createQueryBuilder('e')
      .innerJoin('e.department', 'd')
      .select('d.id', 'departmentId')
      .addSelect('COUNT(e.id)', 'count')
      .groupBy('d.id')
      .getRawMany<{ departmentId: number; count: string }>();

    const countByDepartment = new Map(
      counts.map((c) => [Number(c.departmentId), Number(c.count)]),
    );

    return departments.map((d) => ({
      ...d,
      employeeCount: countByDepartment.get(d.id) ?? 0,
    }));
  }

  async findOne(id: number) {
    const department = await this.departmentRepo.findOne({
      where: { id },
      relations: { manager: true, employees: true },
    });
    if (!department) {
      throw new NotFoundException('Department not found');
    }
    return department;
  }

  async update(id: number, dto: UpdateDepartmentDto) {
    const department = await this.findOne(id);

    if (dto.name && dto.name.toLowerCase() !== department.name.toLowerCase()) {
      await this.assertNameAvailable(dto.name);
    }
    if (dto.managerId) {
      await this.assertEmployeeExists(dto.managerId);
    }

    Object.assign(department, dto);
    return this.departmentRepo.save(department);
  }

  async deactivate(id: number) {
    const department = await this.findOne(id);
    if (!department.isActive) {
      throw new BadRequestException('Department is already deactivated');
    }

    const activeEmployees = await this.employeeRepo.count({
      where: { department: { id }, status: 'active' },
    });
    if (activeEmployees > 0) {
      throw new BadRequestException(
        `Reassign the ${activeEmployees} active employee(s) before deactivating this department`,
      );
    }

    department.isActive = false;
    return this.departmentRepo.save(department);
  }

  // Case-insensitive duplicate check
  private async assertNameAvailable(name: string) {
    const exists = await this.departmentRepo
      .createQueryBuilder('d')
      .where('LOWER(d.name) = LOWER(:name)', { name })
      .getExists();
    if (exists) {
      throw new ConflictException('A department with this name already exists');
    }
  }

  private async assertEmployeeExists(id: number) {
    const exists = await this.employeeRepo.exists({ where: { id } });
    if (!exists) {
      throw new BadRequestException('Manager employee not found');
    }
  }
}
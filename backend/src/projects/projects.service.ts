import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { Project } from './entities/project.entity';
import { ProjectMember } from './entities/project-member.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects-query.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly memberRepo: Repository<ProjectMember>,
    @InjectRepository(Employee) private readonly employeeRepo: Repository<Employee>,
  ) {}

  async create(dto: CreateProjectDto) {
    await this.assertCodeUnique(dto.code);
    if (dto.managerId) await this.assertEmployee(dto.managerId, 'Manager');
    this.assertDates(dto.startDate, dto.endDate);

    const project = await this.projectRepo.save(
      this.projectRepo.create({
        ...dto,
        status: dto.status ?? 'planning',
        priority: dto.priority ?? 'medium',
      }),
    );
    return this.findOne(project.id);
  }

  async findAll(query: ListProjectsQueryDto) {
    const { search, status, priority, page, limit, sortBy, sortOrder } = query;
    const qb = this.projectRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.manager', 'm');

    if (search) {
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(p.name ILIKE :term OR p.code ILIKE :term)', { term });
    }
    if (status) qb.andWhere('p.status = :status', { status });
    if (priority) qb.andWhere('p.priority = :priority', { priority });

    qb.orderBy(`p.${sortBy}`, sortOrder)
      .addOrderBy('p.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const project = await this.projectRepo.findOne({
      where: { id },
      relations: { manager: true, members: { employee: true } },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(id: number, dto: UpdateProjectDto) {
    const project = await this.findOne(id);
    if (dto.code && dto.code !== project.code) {
      await this.assertCodeUnique(dto.code);
    }
    if (dto.managerId) await this.assertEmployee(dto.managerId, 'Manager');
    this.assertDates(
      dto.startDate ?? project.startDate ?? undefined,
      dto.endDate ?? project.endDate ?? undefined,
    );

    const { members, manager, ...rest } = project;
    await this.projectRepo.save({ ...rest, ...dto, id });
    return this.findOne(id);
  }

  async addMember(projectId: number, employeeId: number) {
    await this.findOne(projectId);
    const employee = await this.assertEmployee(employeeId, 'Employee');
    if (employee.status !== 'active') {
      throw new BadRequestException('Employee is not active');
    }
    const exists = await this.memberRepo.findOne({
      where: { projectId, employeeId },
    });
    if (exists) throw new ConflictException('Employee is already a member');

    await this.memberRepo.save(this.memberRepo.create({ projectId, employeeId }));
    return this.findOne(projectId);
  }

  async removeMember(projectId: number, employeeId: number) {
    const member = await this.memberRepo.findOne({
      where: { projectId, employeeId },
    });
    if (!member) throw new NotFoundException('Member not found in project');
    await this.memberRepo.remove(member);
    return this.findOne(projectId);
  }

  // ---------- helpers ----------
  private async assertCodeUnique(code: string) {
    const exists = await this.projectRepo
      .createQueryBuilder('p')
      .where('LOWER(p.code) = LOWER(:code)', { code })
      .getExists();
    if (exists) throw new ConflictException('Project code already exists');
  }

  private async assertEmployee(id: number, label: string) {
    const emp = await this.employeeRepo.findOne({ where: { id } });
    if (!emp) throw new BadRequestException(`${label} employee not found`);
    return emp;
  }

  private assertDates(start?: string, end?: string) {
    if (start && end && new Date(end) < new Date(start)) {
      throw new BadRequestException('End date cannot be before start date');
    }
  }
}
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../auth/current-user.decorator';
import { Employee } from '../employees/entities/employee.entity';
import { Project } from '../projects/entities/project.entity';
import { ProjectMember } from '../projects/entities/project-member.entity';
import { Task } from './entities/task.entity';
import { TaskComment } from './entities/task-comment.entity';
import { TaskStatusHistory } from './entities/task-status-history.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { ChangeStatusDto } from './dto/change-status.dto';
import { AddCommentDto } from './dto/add-comment.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly taskRepo: Repository<Task>,
    @InjectRepository(TaskComment)
    private readonly commentRepo: Repository<TaskComment>,
    @InjectRepository(TaskStatusHistory)
    private readonly historyRepo: Repository<TaskStatusHistory>,
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    @InjectRepository(ProjectMember)
    private readonly memberRepo: Repository<ProjectMember>,
    @InjectRepository(Employee) private readonly employeeRepo: Repository<Employee>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateTaskDto, user: AuthUser) {
    const project = await this.projectRepo.findOne({ where: { id: dto.projectId } });
    if (!project) throw new BadRequestException('Project not found');
    if (dto.assigneeId) await this.assertAssignee(dto.projectId, dto.assigneeId);
    this.assertDates(dto.startDate, dto.dueDate);

    const status = dto.status ?? 'todo';
    const taskId = await this.dataSource.transaction(async (manager) => {
      const task = await manager.save(
        Task,
        manager.create(Task, {
          ...dto,
          status,
          priority: dto.priority ?? 'medium',
          createdById: user.id,
        }),
      );
      await manager.save(
        TaskStatusHistory,
        manager.create(TaskStatusHistory, {
          taskId: task.id,
          fromStatus: null,
          toStatus: status,
          changedById: user.id,
        }),
      );
      return task.id;
    });
    return this.findOne(taskId, user);
  }

  async findAll(query: ListTasksQueryDto, user: AuthUser) {
    const { search, projectId, assigneeId, status, priority, page, limit, sortBy, sortOrder } =
      query;
    const qb = this.taskRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.assignee', 'a')
      .leftJoinAndSelect('t.project', 'p');

    // Employees see only the tasks assigned to them
    if (user.role === 'Employee') qb.andWhere('a.userId = :uid', { uid: user.id });

    if (search) {
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('t.title ILIKE :term', { term });
    }
    if (projectId) qb.andWhere('t.projectId = :projectId', { projectId });
    if (assigneeId) qb.andWhere('t.assigneeId = :assigneeId', { assigneeId });
    if (status) qb.andWhere('t.status = :status', { status });
    if (priority) qb.andWhere('t.priority = :priority', { priority });

    qb.orderBy(`t.${sortBy}`, sortOrder)
      .addOrderBy('t.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number, user: AuthUser) {
    const task = await this.taskRepo.findOne({
      where: { id },
      relations: { assignee: true, project: true },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (user.role === 'Employee' && task.assignee?.userId !== user.id) {
      throw new ForbiddenException('You can access only your own tasks');
    }
    return task;
  }

  async update(id: number, dto: UpdateTaskDto, user: AuthUser) {
    if (user.role === 'Employee') {
      throw new ForbiddenException('Employees can only change the status of their tasks');
    }
    const task = await this.findOne(id, user);
    if (dto.assigneeId) await this.assertAssignee(task.projectId, dto.assigneeId);
    this.assertDates(
      dto.startDate ?? task.startDate ?? undefined,
      dto.dueDate ?? task.dueDate ?? undefined,
    );
    const { assignee, project, ...rest } = task;
    await this.taskRepo.save({ ...rest, ...dto, id });
    return this.findOne(id, user);
  }

  async changeStatus(id: number, dto: ChangeStatusDto, user: AuthUser) {
    const task = await this.findOne(id, user);
    if (task.status === dto.status) {
      throw new BadRequestException('Task already has this status');
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.update(Task, id, { status: dto.status });
      await manager.save(
        TaskStatusHistory,
        manager.create(TaskStatusHistory, {
          taskId: id,
          fromStatus: task.status,
          toStatus: dto.status,
          changedById: user.id,
        }),
      );
    });
    return this.findOne(id, user);
  }

  async remove(id: number, user: AuthUser) {
    const task = await this.findOne(id, user);
    await this.taskRepo.remove(task);
    return { message: 'Task deleted' };
  }

  async addComment(taskId: number, dto: AddCommentDto, user: AuthUser) {
    await this.findOne(taskId, user);
    return this.commentRepo.save(
      this.commentRepo.create({ taskId, userId: user.id, comment: dto.comment }),
    );
  }

  async listComments(taskId: number, user: AuthUser) {
    await this.findOne(taskId, user);
    return this.commentRepo.find({
      where: { taskId },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
  }

  async history(taskId: number, user: AuthUser) {
    await this.findOne(taskId, user);
    return this.historyRepo.find({
      where: { taskId },
      relations: { changedBy: true },
      order: { changedAt: 'ASC' },
    });
  }

  // ---------- helpers ----------
  private async assertAssignee(projectId: number, employeeId: number) {
    const employee = await this.employeeRepo.findOne({ where: { id: employeeId } });
    if (!employee) throw new BadRequestException('Assignee employee not found');
    if (employee.status !== 'active') {
      throw new BadRequestException('Assignee is not active');
    }
    const member = await this.memberRepo.findOne({ where: { projectId, employeeId } });
    if (!member) {
      throw new BadRequestException('Assignee is not a member of this project');
    }
  }

  private assertDates(start?: string, due?: string) {
    if (start && due && new Date(due) < new Date(start)) {
      throw new BadRequestException('Due date cannot be before start date');
    }
  }
}
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/current-user.decorator';
import { Task } from '../tasks/entities/task.entity';
import { Project } from '../projects/entities/project.entity';
import { Employee } from '../employees/entities/employee.entity';
import { TASK_STATUSES } from '../tasks/task.constants';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Task) private readonly taskRepo: Repository<Task>,
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    @InjectRepository(Employee) private readonly employeeRepo: Repository<Employee>,
  ) {}

  // Tasks visible to this user (Employee sees only own tasks)
  private baseTasks(user: AuthUser, projectId?: number) {
    const qb = this.taskRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.assignee', 'a')
      .leftJoinAndSelect('t.project', 'p');
    if (user.role === 'Employee') qb.andWhere('a.userId = :uid', { uid: user.id });
    if (projectId) qb.andWhere('t.projectId = :projectId', { projectId });
    return qb;
  }

  async kanban(user: AuthUser, projectId?: number) {
    const tasks = await this.baseTasks(user, projectId)
      .orderBy('t.dueDate', 'ASC', 'NULLS LAST')
      .addOrderBy('t.id', 'ASC')
      .getMany();

    const columns: Record<string, Task[]> = {};
    for (const status of TASK_STATUSES) columns[status] = [];
    for (const task of tasks) columns[task.status]?.push(task);

    return TASK_STATUSES.map((status) => ({
      status,
      count: columns[status].length,
      tasks: columns[status],
    }));
  }

  async summary(user: AuthUser) {
    const tasks = await this.baseTasks(user).getMany();
    const today = new Date().toISOString().slice(0, 10);

    const byStatus: Record<string, number> = {};
    for (const status of TASK_STATUSES) byStatus[status] = 0;
    let overdue = 0;
    for (const t of tasks) {
      byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
      if (t.dueDate && t.dueDate < today && t.status !== 'done') overdue++;
    }

    const result: Record<string, unknown> = {
      totalTasks: tasks.length,
      tasksByStatus: byStatus,
      overdueTasks: overdue,
    };

    if (user.role !== 'Employee') {
      result.totalProjects = await this.projectRepo.count();
      result.activeProjects = await this.projectRepo.count({
        where: { status: 'active' },
      });
      result.activeEmployees = await this.employeeRepo.count({
        where: { status: 'active' },
      });
    }
    return result;
  }

  async myTasks(user: AuthUser) {
    return this.taskRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.project', 'p')
      .innerJoin('t.assignee', 'a')
      .where('a.userId = :uid', { uid: user.id })
      .andWhere("t.status <> 'done'")
      .orderBy('t.dueDate', 'ASC', 'NULLS LAST')
      .getMany();
  }
}
export interface Summary {
  totalTasks: number;
  tasksByStatus: Record<string, number>;
  overdueTasks: number;
  totalProjects?: number;
  activeProjects?: number;
  activeEmployees?: number;
}

export interface TaskCard {
  id: number;
  title: string;
  priority: string;
  dueDate: string | null;
  assignee: { name: string } | null;
  project?: { code: string; name: string };
}

export interface KanbanColumn {
  status: string;
  count: number;
  tasks: TaskCard[];
}
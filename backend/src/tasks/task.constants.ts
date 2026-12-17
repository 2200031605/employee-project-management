export const TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export const TASK_SORT_FIELDS = [
  'title',
  'dueDate',
  'priority',
  'status',
  'createdAt',
] as const;
export const PROJECT_STATUSES = [
  'planning',
  'active',
  'on_hold',
  'completed',
  'cancelled',
] as const;

export const PROJECT_PRIORITIES = ['low', 'medium', 'high'] as const;

export const PROJECT_SORT_FIELDS = [
  'name',
  'code',
  'startDate',
  'endDate',
  'createdAt',
] as const;
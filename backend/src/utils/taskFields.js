export const DEFAULT_TASK_PAGE = 1;
export const DEFAULT_TASK_LIMIT = 10;
export const MAX_TASK_LIMIT = 100;
export const MAX_TASK_SEARCH_LENGTH = 100;

export const editableTaskFields = Object.freeze([
  'title',
  'description',
  'status',
  'priority',
  'dueDate',
  'workspace',
  'project',
  'assignee',
  'labels',
  'parentTask',
  'dependencies',
  'reminderAt'
]);

export const sortableTaskFields = Object.freeze([
  'createdAt',
  'updatedAt',
  'dueDate',
  'priority',
  'status',
  'title'
]);

export const pickEditableTaskFields = (value) => Object.fromEntries(
  Object.entries(value).filter(([field]) => editableTaskFields.includes(field))
);

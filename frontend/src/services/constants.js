// Must match the values in backend/app/models.py
export const CATEGORIES = ['Hardware', 'Software', 'Network', 'Account/Login', 'Other'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
export const ROLES = ['employee', 'agent', 'admin'];

export const ROLE_LABELS = { employee: 'Employee', agent: 'Support Agent', admin: 'Admin' };

// Chart colors (kept in sync with the badge colors in index.css)
export const STATUS_COLORS = {
  Open: '#f59e0b',
  'In Progress': '#2f6fed',
  Resolved: '#16a34a',
  Closed: '#94a3b8',
};
export const CATEGORY_COLORS = ['#2f6fed', '#16a34a', '#f59e0b', '#ef4444', '#8b5cf6'];

const slug = (value = '') => value.toLowerCase().replace(/[^a-z]+/g, '-');

/** Colored pill for a ticket status: Open, In Progress, Resolved, Closed. */
export default function StatusBadge({ status }) {
  return <span className={`badge status-${slug(status)}`}>{status}</span>;
}

/** Colored pill for a priority: Low, Medium, High, Critical. */
export function PriorityBadge({ priority }) {
  return <span className={`badge priority-${slug(priority)}`}>{priority}</span>;
}

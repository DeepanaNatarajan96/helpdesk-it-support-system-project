import { Link, useNavigate } from 'react-router-dom';
import StatusBadge, { PriorityBadge } from './StatusBadge';
import TicketCard from './TicketCard';
import { formatDate } from '../services/format';

/**
 * Ticket list: a table on wide screens and cards on phones.
 * `columns` lets pages show extra info (owner / assignee) for support staff.
 */
export default function TicketTable({ tickets, showOwner = false, showAssignee = false }) {
  const navigate = useNavigate();
  return (
    <>
      <div className="table-wrap hide-mobile">
        <table className="table">
          <thead>
            <tr>
              <th>Ticket ID</th>
              <th>Title</th>
              {showOwner && <th>Requester</th>}
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              {showAssignee && <th>Assigned To</th>}
              <th>Created</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id} className="clickable" onClick={() => navigate(`/tickets/${t.id}`)}>
                <td className="ticket-number">{t.ticket_number}</td>
                <td className="cell-title">{t.title}</td>
                {showOwner && <td>{t.created_by?.name}</td>}
                <td>{t.category}</td>
                <td><PriorityBadge priority={t.priority} /></td>
                <td><StatusBadge status={t.status} /></td>
                {showAssignee && <td>{t.assigned_to?.name || <span className="muted">Unassigned</span>}</td>}
                <td className="nowrap">{formatDate(t.created_at)}</td>
                <td className="text-right">
                  <Link className="btn btn-primary btn-xs" to={`/tickets/${t.id}`} onClick={(e) => e.stopPropagation()}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-list show-mobile">
        {tickets.map((t) => <TicketCard key={t.id} ticket={t} />)}
      </div>
    </>
  );
}

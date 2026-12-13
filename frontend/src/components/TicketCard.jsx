import { Link } from 'react-router-dom';
import StatusBadge, { PriorityBadge } from './StatusBadge';
import { timeAgo } from '../services/format';

/** Compact ticket summary, used instead of table rows on small screens. */
export default function TicketCard({ ticket }) {
  return (
    <Link to={`/tickets/${ticket.id}`} className="ticket-card">
      <div className="ticket-card-top">
        <span className="ticket-number">{ticket.ticket_number}</span>
        <span className="muted small">{timeAgo(ticket.created_at)}</span>
      </div>
      <div className="ticket-card-title">{ticket.title}</div>
      <div className="ticket-card-badges">
        <StatusBadge status={ticket.status} />
        <PriorityBadge priority={ticket.priority} />
        <span className="muted small">{ticket.category}</span>
      </div>
    </Link>
  );
}

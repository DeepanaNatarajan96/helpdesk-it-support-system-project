import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatusBadge, { PriorityBadge } from '../components/StatusBadge';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, ticketsApi, usersApi } from '../services/api';
import { formatDate } from '../services/format';
import useApi from '../services/useApi';

/** Admin queue of unassigned, unresolved tickets, highest priority first. */
export default function AssignTickets() {
  const toast = useToast();
  const tickets = useApi(() => ticketsApi.list({ assigned: 'unassigned', sort: 'priority', order: 'desc' }), []);
  const agents = useApi(() => usersApi.agents(), []);
  const [choice, setChoice] = useState({});
  const [busyId, setBusyId] = useState(null);

  if (tickets.loading || agents.loading) return <Loader />;
  if (tickets.error || agents.error) {
    return <ErrorState message={tickets.error || agents.error} onRetry={() => { tickets.reload(); agents.reload(); }} />;
  }

  const queue = tickets.data.tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress');

  const assign = async (ticket) => {
    const agentId = choice[ticket.id];
    if (!agentId) { toast.error('Choose an agent first.'); return; }
    setBusyId(ticket.id);
    try {
      await ticketsApi.update(ticket.id, { assigned_to: Number(agentId) });
      const agent = agents.data.agents.find((a) => a.id === Number(agentId));
      toast.success(`${ticket.ticket_number} assigned to ${agent?.name}.`);
      tickets.reload();
      agents.reload(); // refresh workload numbers
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader title="Assign Tickets" subtitle="Unassigned tickets waiting for a support agent" />
      <div className="card">
        {queue.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="All caught up" message="Every open ticket has been assigned." />
        ) : agents.data.agents.length === 0 ? (
          <EmptyState title="No support agents" message="Create an agent account first."
            action={<Link to="/users" className="btn btn-primary">Manage users</Link>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ticket ID</th><th>Title</th><th>Requester</th><th>Priority</th><th>Status</th><th>Created</th>
                  <th>Assign to</th><th />
                </tr>
              </thead>
              <tbody>
                {queue.map((t) => (
                  <tr key={t.id}>
                    <td><Link className="ticket-number" to={`/tickets/${t.id}`}>{t.ticket_number}</Link></td>
                    <td className="cell-title">{t.title}</td>
                    <td>{t.created_by?.name}</td>
                    <td><PriorityBadge priority={t.priority} /></td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="nowrap">{formatDate(t.created_at)}</td>
                    <td>
                      <select value={choice[t.id] || ''} onChange={(e) => setChoice({ ...choice, [t.id]: e.target.value })}
                        aria-label={`Agent for ${t.ticket_number}`}>
                        <option value="">Select agent</option>
                        {agents.data.agents.map((a) => (
                          <option key={a.id} value={a.id}>{a.name} ({a.open_tickets} open)</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button className="btn btn-primary btn-xs" disabled={busyId === t.id} onClick={() => assign(t)}>
                        {busyId === t.id ? 'Assigning…' : 'Assign'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

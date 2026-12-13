import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Headset, Hourglass, Ticket } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { dashboardApi } from '../services/api';
import useApi from '../services/useApi';
import { timeAgo } from '../services/format';

/** Employee dashboard: my ticket counts, recent tickets and a "Need help?" call-to-action. */
export default function Dashboard() {
  const { data, loading, error, reload } = useApi(() => dashboardApi.stats(), []);

  if (loading) return <Loader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, recent_tickets: recent } = data;
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of your support requests" />

      <div className="stat-grid">
        <StatCard icon={Ticket} label="Total Tickets" value={totals.total} tone="blue" />
        <StatCard icon={Clock} label="Open Tickets" value={totals.open} tone="sky" />
        <StatCard icon={CheckCircle2} label="Resolved" value={totals.resolved} tone="green" />
        <StatCard icon={Hourglass} label="In Progress" value={totals.in_progress} tone="orange" />
      </div>

      <div className="grid-2-1">
        <div className="card">
          <div className="card-header">
            <h3>Recent Tickets</h3>
            <Link to="/tickets" className="link-sm">View All →</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No tickets yet" message="When you report a problem it will show up here."
              action={<Link to="/tickets/new" className="btn btn-primary">Create your first ticket</Link>} />
          ) : (
            <ul className="recent-list">
              {recent.map((t) => (
                <li key={t.id}>
                  <Link to={`/tickets/${t.id}`}>
                    <span className="ticket-number">{t.ticket_number}</span>
                    <span className="recent-title">{t.title}</span>
                    <StatusBadge status={t.status} />
                    <span className="muted small nowrap">{timeAgo(t.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card help-card">
          <div>
            <h3>Need Help?</h3>
            <p>Create a new support request and our team will assist you.</p>
            <Link to="/tickets/new" className="btn btn-primary">Create Ticket</Link>
          </div>
          <Headset className="help-card-icon" size={96} strokeWidth={1.4} />
        </div>
      </div>
    </>
  );
}

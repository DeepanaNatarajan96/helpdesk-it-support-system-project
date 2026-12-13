import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Ticket } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge, { PriorityBadge } from '../components/StatusBadge';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../services/api';
import { CATEGORY_COLORS } from '../services/constants';
import useApi from '../services/useApi';

/** Support dashboard for agents (their assigned tickets) and admins (all tickets). */
export default function AdminDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi(() => dashboardApi.stats(), []);

  if (loading) return <Loader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, by_category: byCategory, recent_tickets: recent } = data;
  const categoryTotal = byCategory.reduce((sum, c) => sum + c.value, 0);
  const isAdmin = user.role === 'admin';

  return (
    <>
      <PageHeader
        title="Support Dashboard"
        subtitle={isAdmin ? 'Manage all support tickets' : 'Tickets assigned to you'}
        actions={isAdmin && totals.unassigned > 0 && (
          <Link to="/assign" className="btn btn-primary">{totals.unassigned} unassigned — assign now</Link>
        )}
      />

      <div className="stat-grid">
        <StatCard icon={Ticket} label="Total Tickets" value={totals.total} tone="blue" />
        <StatCard icon={Clock} label="Open Tickets" value={totals.open} tone="orange" />
        <StatCard icon={CheckCircle2} label="Resolved" value={totals.resolved} tone="green" />
        <StatCard icon={AlertCircle} label="High Priority" value={totals.high_priority} tone="red" />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header"><h3>Tickets by Category</h3></div>
          {categoryTotal === 0 ? (
            <EmptyState title="No data yet" message="Charts appear once tickets exist." />
          ) : (
            <div className="pie-wrap">
              <div className="pie-chart">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={0} outerRadius={90} stroke="#fff">
                      {byCategory.map((c, i) => <Cell key={c.name} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="legend">
                {byCategory.map((c, i) => (
                  <li key={c.name}>
                    <span className="legend-dot" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                    <span>{c.name}</span>
                    <span className="legend-value">{Math.round((c.value / categoryTotal) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Recent Tickets</h3>
            <Link to="/tickets" className="link-sm">View All →</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No tickets" message={isAdmin ? 'No tickets have been created yet.' : 'No tickets are assigned to you yet.'} />
          ) : (
            <ul className="recent-list">
              {recent.map((t) => (
                <li key={t.id}>
                  <Link to={`/tickets/${t.id}`}>
                    <span className="ticket-number">{t.ticket_number}</span>
                    <span className="recent-title">{t.title}</span>
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

import { AlertCircle, CheckCircle2, Clock, Ticket } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../services/api';
import { CATEGORY_COLORS, STATUS_COLORS } from '../services/constants';
import useApi from '../services/useApi';

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Reports & analytics. Every number comes from GET /api/dashboard/stats (real database data). */
export default function Reports() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi(() => dashboardApi.stats(), []);

  if (loading) return <Loader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, by_status: byStatus, by_category: byCategory, by_priority: byPriority, trend } = data;

  return (
    <>
      <PageHeader title="Reports & Analytics"
        subtitle={user.role === 'admin' ? 'Ticket statistics and insights' : 'Statistics for tickets assigned to you'} />

      <div className="stat-grid">
        <StatCard icon={Ticket} label="Total Tickets" value={totals.total} tone="blue" />
        <StatCard icon={CheckCircle2} label="Resolved" value={totals.resolved} tone="green" />
        <StatCard icon={Clock} label="Open" value={totals.open} tone="orange" />
        <StatCard icon={AlertCircle} label="High Priority" value={totals.high_priority} tone="red" />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header"><h3>Tickets by Status</h3></div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byStatus} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5eaf2" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#f1f5fb' }} />
              <Bar dataKey="value" name="Tickets" radius={[4, 4, 0, 0]} maxBarSize={56}>
                {byStatus.map((s) => <Cell key={s.name} fill={STATUS_COLORS[s.name]} />)}
                <LabelList dataKey="value" position="top" fontSize={12} fontWeight={600} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header"><h3>Tickets Trend (Last 30 Days)</h3></div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ top: 20, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5eaf2" />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 12 }} minTickGap={24} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip labelFormatter={shortDate} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="linear" dataKey="created" name="Created" stroke="#2f6fed" strokeWidth={2} dot={false} />
              <Line type="linear" dataKey="resolved" name="Resolved" stroke="#16a34a" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header"><h3>Tickets by Category</h3></div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byCategory} layout="vertical" margin={{ top: 0, right: 30, left: 30, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5eaf2" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={90} />
              <Tooltip cursor={{ fill: '#f1f5fb' }} />
              <Bar dataKey="value" name="Tickets" radius={[0, 4, 4, 0]} maxBarSize={28}>
                {byCategory.map((c, i) => <Cell key={c.name} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
                <LabelList dataKey="value" position="right" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header"><h3>Tickets by Priority</h3></div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byPriority} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5eaf2" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#f1f5fb' }} />
              <Bar dataKey="value" name="Tickets" fill="#2f6fed" radius={[4, 4, 0, 0]} maxBarSize={56}>
                <LabelList dataKey="value" position="top" fontSize={12} fontWeight={600} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, X } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import TicketTable from '../components/TicketTable';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { ticketsApi } from '../services/api';
import { CATEGORIES, PRIORITIES, STATUSES } from '../services/constants';
import useApi from '../services/useApi';

const SORTS = {
  newest: { sort: 'created_at', order: 'desc', label: 'Newest first' },
  oldest: { sort: 'created_at', order: 'asc', label: 'Oldest first' },
  updated: { sort: 'updated_at', order: 'desc', label: 'Recently updated' },
  priority: { sort: 'priority', order: 'desc', label: 'Highest priority' },
  status: { sort: 'status', order: 'asc', label: 'Status' },
};

const TITLES = {
  employee: ['My Tickets', 'Track the status of your support requests'],
  agent: ['Assigned Tickets', 'Tickets assigned to you'],
  admin: ['All Tickets', 'Every ticket in the system'],
};

/** Ticket list for every role. Filters are kept in the URL so they survive refresh and can be linked to. */
export default function MyTickets() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');

  const filters = {
    q: params.get('q') || '',
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    category: params.get('category') || '',
    assigned: params.get('assigned') || '',
    sortKey: params.get('sort') in SORTS ? params.get('sort') : 'newest',
  };

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  // Wait 300 ms after typing stops before searching (avoids one request per keystroke).
  useEffect(() => {
    const id = setTimeout(() => { if (search.trim() !== filters.q) setFilter('q', search.trim()); }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query = useMemo(() => {
    const { sort, order } = SORTS[filters.sortKey];
    const q = { sort, order };
    ['q', 'status', 'priority', 'category'].forEach((k) => { if (filters[k]) q[k] = filters[k]; });
    if (isAdmin && filters.assigned) q.assigned = filters.assigned;
    return q;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString(), isAdmin]);

  const { data, loading, error, reload } = useApi(() => ticketsApi.list(query), [query]);
  const hasFilters = ['q', 'status', 'priority', 'category', 'assigned'].some((k) => filters[k]);
  const [title, subtitle] = TITLES[user.role];

  const clearFilters = () => { setSearch(''); setParams({}, { replace: true }); };

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}
        actions={user.role !== 'agent' && (
          <Link to="/tickets/new" className="btn btn-primary"><Plus size={16} /> New Ticket</Link>
        )} />

      <div className="card">
        <div className="filters">
          <label className="search-box">
            <Search size={16} />
            <input placeholder="Search tickets…" value={search} onChange={(e) => setSearch(e.target.value)}
              aria-label="Search tickets" />
          </label>
          <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status">
            <option value="">All Status</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Filter by priority">
            <option value="">All Priority</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select value={filters.category} onChange={(e) => setFilter('category', e.target.value)} aria-label="Filter by category">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          {isAdmin && (
            <select value={filters.assigned} onChange={(e) => setFilter('assigned', e.target.value)} aria-label="Filter by assignment">
              <option value="">Any Assignment</option>
              <option value="unassigned">Unassigned</option>
              <option value="assigned">Assigned</option>
            </select>
          )}
          <select value={filters.sortKey} onChange={(e) => setFilter('sort', e.target.value === 'newest' ? '' : e.target.value)} aria-label="Sort tickets">
            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
          {hasFilters && (
            <button className="btn btn-ghost" onClick={clearFilters}><X size={16} /> Clear</button>
          )}
        </div>

        {loading ? <Loader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.tickets.length === 0 ? (
          hasFilters
            ? <EmptyState title="No matching tickets" message="Try changing or clearing the filters."
                action={<button className="btn btn-secondary" onClick={clearFilters}>Clear filters</button>} />
            : <EmptyState title="No tickets yet"
                message={user.role === 'agent' ? 'No tickets are assigned to you right now.' : 'Tickets you create will appear here.'}
                action={user.role !== 'agent' && <Link to="/tickets/new" className="btn btn-primary">Create Ticket</Link>} />
        ) : (
          <>
            <TicketTable tickets={data.tickets} showOwner={user.role !== 'employee'} showAssignee={user.role !== 'agent'} />
            <div className="table-footer muted small">{data.count} ticket{data.count === 1 ? '' : 's'}</div>
          </>
        )}
      </div>
    </>
  );
}

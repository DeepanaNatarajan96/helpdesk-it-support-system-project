import { useState } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import FormField from '../components/FormField';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors, usersApi } from '../services/api';
import { ROLE_LABELS, ROLES } from '../services/constants';
import { formatDate, initials } from '../services/format';
import useApi from '../services/useApi';

const NEW_USER = { name: '', email: '', password: '', role: 'agent' };

/** Admin user management: list, create (e.g. support agents), change role, activate/deactivate. */
export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const { data, loading, error, reload } = useApi(
    () => usersApi.list(roleFilter ? { role: roleFilter } : {}), [roleFilter]
  );
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(NEW_USER);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = async (u, changes, successMsg) => {
    try {
      await usersApi.update(u.id, changes);
      toast.success(successMsg);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await usersApi.create({ ...form, name: form.name.trim(), email: form.email.trim() });
      toast.success(`${ROLE_LABELS[form.role]} account created.`);
      setForm(NEW_USER);
      setErrors({});
      setShowForm(false);
      reload();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const term = search.trim().toLowerCase();
  const users = (data?.users || []).filter(
    (u) => !term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)
  );

  return (
    <>
      <PageHeader title="Users" subtitle="Manage employees, support agents and admins"
        actions={
          <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? <><X size={16} /> Close</> : <><UserPlus size={16} /> Add User</>}
          </button>
        } />

      {showForm && (
        <form className="card form-card" onSubmit={create} noValidate>
          <div className="card-header"><h3>New User</h3></div>
          <div className="form-grid">
            <FormField label="Name" required error={errors.name} htmlFor="u-name">
              <input id="u-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="Email" required error={errors.email} htmlFor="u-email">
              <input id="u-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </FormField>
            <FormField label="Temporary password" required error={errors.password} htmlFor="u-pass"
              hint="At least 8 characters with letters and numbers. Ask the user to change it in Profile.">
              <input id="u-pass" type="password" autoComplete="new-password" value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </FormField>
            <FormField label="Role" required error={errors.role} htmlFor="u-role">
              <select id="u-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </FormField>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create User'}</button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="filters">
          <label className="search-box">
            <Search size={16} />
            <input placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)}
              aria-label="Search users" />
          </label>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
            <option value="">All Roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </div>

        {loading ? <Loader /> : error ? <ErrorState message={error} onRetry={reload} /> : users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th><th>Role</th><th>Tickets created</th><th>Open assigned</th><th>Joined</th><th>Status</th><th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isMe = u.id === me.id;
                  return (
                    <tr key={u.id} className={u.is_active ? '' : 'row-muted'}>
                      <td>
                        <div className="user-cell">
                          <span className="avatar avatar-sm">{initials(u.name)}</span>
                          <div><strong>{u.name}{isMe && ' (you)'}</strong><div className="muted small">{u.email}</div></div>
                        </div>
                      </td>
                      <td>
                        <select value={u.role} disabled={isMe} aria-label={`Role for ${u.name}`}
                          onChange={(e) => update(u, { role: e.target.value }, `${u.name} is now ${ROLE_LABELS[e.target.value]}.`)}>
                          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                        </select>
                      </td>
                      <td>{u.tickets_created}</td>
                      <td>{u.open_assigned}</td>
                      <td className="nowrap">{formatDate(u.created_at)}</td>
                      <td>
                        <span className={`badge ${u.is_active ? 'status-resolved' : 'status-closed'}`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="text-right">
                        {!isMe && (
                          <button className="btn btn-secondary btn-xs"
                            onClick={() => update(u, { is_active: !u.is_active }, `${u.name} ${u.is_active ? 'deactivated' : 'reactivated'}.`)}>
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

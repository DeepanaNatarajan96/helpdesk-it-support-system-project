import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, History, MessageSquare, Pencil, Save, Send } from 'lucide-react';
import StatusBadge, { PriorityBadge } from '../components/StatusBadge';
import FormField from '../components/FormField';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors, ticketsApi, usersApi } from '../services/api';
import { CATEGORIES, PRIORITIES, ROLE_LABELS, STATUSES } from '../services/constants';
import { formatDateTime, initials, timeAgo } from '../services/format';
import useApi from '../services/useApi';

export default function TicketDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload, setData } = useApi(() => ticketsApi.get(id), [id]);

  if (loading && !data) return <Loader />;
  if (error) {
    return <ErrorState title="Ticket unavailable" message={error} onRetry={reload} />;
  }

  const { ticket, comments, history } = data;
  const isStaff = user.role === 'agent' || user.role === 'admin';
  const canEditText = user.role === 'admin' || (user.role === 'employee' && ticket.status === 'Open');

  return (
    <>
      <Link to="/tickets" className="back-link"><ArrowLeft size={16} /> Back to tickets</Link>

      <div className="ticket-head">
        <div>
          <span className="ticket-number">{ticket.ticket_number}</span>
          <h1>{ticket.title}</h1>
          <div className="ticket-card-badges">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span className="muted small">Updated {timeAgo(ticket.updated_at)}</span>
          </div>
        </div>
      </div>

      <div className="grid-2-1 align-start">
        <div className="stack">
          <TicketBody ticket={ticket} canEdit={canEditText} onSaved={reload} />
          {ticket.resolution_note && (
            <div className="card resolution-card">
              <h3>Resolution</h3>
              <p className="pre-wrap">{ticket.resolution_note}</p>
            </div>
          )}
          <Comments ticketId={ticket.id} comments={comments}
            onAdded={(c) => setData({ ...data, comments: [...comments, c] })} />
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-header"><h3>Details</h3></div>
            <dl className="details-list">
              <dt>Status</dt><dd><StatusBadge status={ticket.status} /></dd>
              <dt>Priority</dt><dd><PriorityBadge priority={ticket.priority} /></dd>
              <dt>Category</dt><dd>{ticket.category}</dd>
              <dt>Requester</dt><dd>{ticket.created_by?.name}<br /><span className="muted small">{ticket.created_by?.email}</span></dd>
              <dt>Assigned to</dt><dd>{ticket.assigned_to?.name || <span className="muted">Not assigned yet</span>}</dd>
              <dt>Created</dt><dd>{formatDateTime(ticket.created_at)}</dd>
              <dt>Last update</dt><dd>{formatDateTime(ticket.updated_at)}</dd>
            </dl>
          </div>
          {isStaff && <ManageTicket ticket={ticket} isAdmin={user.role === 'admin'} onSaved={reload} />}
          <Timeline history={history} />
        </div>
      </div>
    </>
  );
}

/** Description, with an edit mode for the owner (while Open) and admins. */
function TicketBody({ ticket, canEdit, onSaved }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setForm({ title: ticket.title, description: ticket.description, category: ticket.category });
    setErrors({});
    setEditing(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await ticketsApi.update(ticket.id, form);
      toast.success('Ticket updated.');
      setEditing(false);
      onSaved();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <form className="card" onSubmit={save} noValidate>
        <div className="card-header"><h3>Edit Ticket</h3></div>
        <FormField label="Title" required error={errors.title} htmlFor="edit-title">
          <input id="edit-title" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </FormField>
        <FormField label="Category" required error={errors.category} htmlFor="edit-category">
          <select id="edit-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </FormField>
        <FormField label="Description" required error={errors.description} htmlFor="edit-description">
          <textarea id="edit-description" rows={6} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </FormField>
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
          <button className="btn btn-primary" disabled={saving}><Save size={16} /> {saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3>Description</h3>
        {canEdit && <button className="btn btn-ghost btn-sm" onClick={startEdit}><Pencil size={14} /> Edit</button>}
      </div>
      <p className="pre-wrap">{ticket.description}</p>
    </div>
  );
}

/** Status / priority / assignment / resolution controls for agents and admins. */
function ManageTicket({ ticket, isAdmin, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { data: agentData } = useApi(
    () => (isAdmin ? usersApi.agents() : Promise.resolve({ data: { agents: [] } })), [isAdmin]
  );

  // Reset the form whenever the ticket is reloaded.
  useEffect(() => {
    setForm({
      status: ticket.status,
      priority: ticket.priority,
      assigned_to: ticket.assigned_to?.id ?? '',
      resolution_note: ticket.resolution_note || '',
    });
    setErrors({});
  }, [ticket]);

  const save = async (e) => {
    e.preventDefault();
    // Only send what actually changed (agents are not allowed to send assigned_to at all).
    const changes = {};
    if (form.status !== ticket.status) changes.status = form.status;
    if (form.priority !== ticket.priority) changes.priority = form.priority;
    if (form.resolution_note !== (ticket.resolution_note || '')) changes.resolution_note = form.resolution_note;
    if (isAdmin && String(form.assigned_to) !== String(ticket.assigned_to?.id ?? '')) {
      changes.assigned_to = form.assigned_to === '' ? null : Number(form.assigned_to);
    }
    if (!Object.keys(changes).length) {
      toast.error('Nothing changed.');
      return;
    }
    setSaving(true);
    try {
      await ticketsApi.update(ticket.id, changes);
      toast.success('Ticket updated.');
      onSaved();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const needsNote = form.status === 'Resolved' && ticket.status !== 'Resolved';

  return (
    <form className="card" onSubmit={save} noValidate>
      <div className="card-header"><h3>Manage Ticket</h3></div>
      <FormField label="Status" error={errors.status} htmlFor="m-status">
        <select id="m-status" value={form.status || ''} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </FormField>
      <FormField label="Priority" error={errors.priority} htmlFor="m-priority">
        <select id="m-priority" value={form.priority || ''} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
      </FormField>
      {isAdmin && (
        <FormField label="Assign to" error={errors.assigned_to} htmlFor="m-assign">
          <select id="m-assign" value={form.assigned_to ?? ''} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
            <option value="">Unassigned</option>
            {(agentData?.agents || []).map((a) => (
              <option key={a.id} value={a.id}>{a.name} ({ROLE_LABELS[a.role]}, {a.open_tickets} open)</option>
            ))}
          </select>
        </FormField>
      )}
      <FormField label="Resolution note" required={needsNote} error={errors.resolution_note} htmlFor="m-note"
        hint={needsNote ? 'Required when resolving: explain how the issue was fixed.' : undefined}>
        <textarea id="m-note" rows={3} value={form.resolution_note || ''}
          placeholder="How was the issue fixed?" onChange={(e) => setForm({ ...form, resolution_note: e.target.value })} />
      </FormField>
      <button className="btn btn-primary btn-block" disabled={saving}>
        <Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}
      </button>
    </form>
  );
}

function Comments({ ticketId, comments, onAdded }) {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      const res = await ticketsApi.addComment(ticketId, message.trim());
      onAdded(res.data.comment);
      setMessage('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header"><h3><MessageSquare size={18} /> Comments ({comments.length})</h3></div>
      {comments.length === 0 ? (
        <p className="muted">No comments yet. Add one to ask a question or share an update.</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <span className="avatar avatar-sm">{initials(c.author?.name)}</span>
              <div>
                <div className="comment-meta">
                  <strong>{c.author?.name}</strong>
                  {c.author && c.author.role !== 'employee' && <span className="role-tag">{ROLE_LABELS[c.author.role]}</span>}
                  <span className="muted small" title={formatDateTime(c.created_at)}>{timeAgo(c.created_at)}</span>
                </div>
                <p className="pre-wrap">{c.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="comment-form" onSubmit={submit}>
        <textarea rows={3} placeholder="Write a comment…" value={message} maxLength={2000}
          onChange={(e) => setMessage(e.target.value)} aria-label="New comment" />
        <button className="btn btn-primary" disabled={sending || !message.trim()}>
          <Send size={16} /> {sending ? 'Sending…' : 'Add Comment'}
        </button>
      </form>
    </div>
  );
}

function Timeline({ history }) {
  return (
    <div className="card">
      <div className="card-header"><h3><History size={18} /> History</h3></div>
      <ol className="timeline">
        {[...history].reverse().map((h) => (
          <li key={h.id}>
            <div className="timeline-dot" />
            <div>
              <div>
                {h.old_status && h.old_status !== h.new_status
                  ? <>Status: <strong>{h.old_status}</strong> → <strong>{h.new_status}</strong></>
                  : h.note || `Status: ${h.new_status}`}
              </div>
              {h.old_status && h.old_status !== h.new_status && h.note && <div className="small">{h.note}</div>}
              <div className="muted small">{h.changed_by?.name} · {formatDateTime(h.changed_at)}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

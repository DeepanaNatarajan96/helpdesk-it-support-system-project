import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import FormField from '../components/FormField';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors, ticketsApi } from '../services/api';
import { CATEGORIES, PRIORITIES } from '../services/constants';

const EMPTY = { title: '', category: '', priority: '', description: '' };

function validate(form) {
  const errors = {};
  if (!form.title.trim()) errors.title = 'Title is required.';
  else if (form.title.trim().length > 200) errors.title = 'Title must be at most 200 characters.';
  if (!form.category) errors.category = 'Please choose a category.';
  if (!form.priority) errors.priority = 'Please choose a priority.';
  if (!form.description.trim()) errors.description = 'Description is required.';
  return errors;
}

export default function CreateTicket() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: undefined });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const res = await ticketsApi.create({ ...form, title: form.title.trim(), description: form.description.trim() });
      toast.success(res.data.message);
      navigate(`/tickets/${res.data.ticket.id}`);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Create Support Ticket" subtitle="Describe your issue and submit a request" />
      <form className="card form-card" onSubmit={onSubmit} noValidate>
        <FormField label="Title" required error={errors.title} htmlFor="title">
          <input id="title" name="title" placeholder="Brief description of the issue" maxLength={200}
            value={form.title} onChange={onChange} />
        </FormField>

        <div className="form-grid">
          <FormField label="Category" required error={errors.category} htmlFor="category">
            <select id="category" name="category" value={form.category} onChange={onChange}>
              <option value="">Select category</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </FormField>
          <FormField label="Priority" required error={errors.priority} htmlFor="priority"
            hint="Critical = work is completely blocked.">
            <select id="priority" name="priority" value={form.priority} onChange={onChange}>
              <option value="">Select priority</option>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </FormField>
        </div>

        <FormField label="Description" required error={errors.description} htmlFor="description"
          hint="Include what happened, any error messages, and what you already tried.">
          <textarea id="description" name="description" rows={6} maxLength={5000}
            placeholder="Provide more details about the issue…" value={form.description} onChange={onChange} />
        </FormField>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>Cancel</button>
          <button className="btn btn-primary" disabled={submitting}>
            <Send size={16} /> {submitting ? 'Submitting…' : 'Submit Ticket'}
          </button>
        </div>
      </form>
    </>
  );
}

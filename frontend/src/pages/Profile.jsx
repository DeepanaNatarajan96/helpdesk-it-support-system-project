import { useState } from 'react';
import { Save } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import FormField from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, getErrorMessage, getFieldErrors } from '../services/api';
import { ROLE_LABELS } from '../services/constants';
import { formatDate, initials } from '../services/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const saveName = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authApi.updateMe({ name: name.trim() });
      setUser(res.data.user);
      setErrors({});
      toast.success('Profile updated.');
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) {
      setErrors({ confirm: 'Passwords do not match.' });
      return;
    }
    setSaving(true);
    try {
      await authApi.updateMe({ current_password: pw.current_password, new_password: pw.new_password });
      setPw({ current_password: '', new_password: '', confirm: '' });
      setErrors({});
      toast.success('Password changed.');
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Profile" subtitle="Your account information" />
      <div className="grid-2 align-start">
        <form className="card" onSubmit={saveName} noValidate>
          <div className="profile-summary">
            <span className="avatar avatar-lg">{initials(user.name)}</span>
            <div>
              <h3>{user.name}</h3>
              <div className="muted">{user.email}</div>
              <div className="muted small">{ROLE_LABELS[user.role]} · Member since {formatDate(user.created_at)}</div>
            </div>
          </div>
          <FormField label="Display name" required error={errors.name} htmlFor="p-name">
            <input id="p-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label="Email" htmlFor="p-email" hint="Contact an admin to change your email.">
            <input id="p-email" value={user.email} disabled />
          </FormField>
          <button className="btn btn-primary" disabled={saving || !name.trim() || name.trim() === user.name}>
            <Save size={16} /> Save
          </button>
        </form>

        <form className="card" onSubmit={savePassword} noValidate>
          <div className="card-header"><h3>Change Password</h3></div>
          <FormField label="Current password" required error={errors.current_password} htmlFor="p-cur">
            <input id="p-cur" type="password" autoComplete="current-password" value={pw.current_password}
              onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
          </FormField>
          <FormField label="New password" required error={errors.new_password} htmlFor="p-new"
            hint="At least 8 characters, with letters and numbers.">
            <input id="p-new" type="password" autoComplete="new-password" value={pw.new_password}
              onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
          </FormField>
          <FormField label="Confirm new password" required error={errors.confirm} htmlFor="p-conf">
            <input id="p-conf" type="password" autoComplete="new-password" value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </FormField>
          <button className="btn btn-primary" disabled={saving || !pw.current_password || !pw.new_password}>
            Update Password
          </button>
        </form>
      </div>
    </>
  );
}

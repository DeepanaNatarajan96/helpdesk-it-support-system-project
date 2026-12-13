import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../services/api';

// Same rules as the backend (backend/app/utils/validation.py), checked early for a faster UX.
function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) errors.email = 'Please enter a valid email address.';
  if (form.password.length < 8) errors.password = 'Password must be at least 8 characters long.';
  else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = 'Password must contain at least one letter and one number.';
  }
  if (form.confirm !== form.password) errors.confirm = 'Passwords do not match.';
  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    setError('');
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success('Welcome! Your account has been created.');
      navigate('/', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, Icon, props) => (
    <div>
      <label className={`input-icon ${errors[name] ? 'invalid' : ''}`}>
        <Icon size={18} />
        <input name={name} value={form[name]} onChange={onChange} {...props} aria-label={props.placeholder} />
      </label>
      {errors[name] && <div className="field-error">{errors[name]}</div>}
    </div>
  );

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <h2>Create Account</h2>
        <p className="muted">Register to submit and track support requests</p>
        {error && <div className="alert alert-error">{error}</div>}
        {field('name', User, { placeholder: 'Full name', autoComplete: 'name' })}
        {field('email', Mail, { type: 'email', placeholder: 'Email address', autoComplete: 'email' })}
        {field('password', Lock, { type: 'password', placeholder: 'Password (min 8, letters + numbers)', autoComplete: 'new-password' })}
        {field('confirm', Lock, { type: 'password', placeholder: 'Confirm password', autoComplete: 'new-password' })}
        <button className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Register'}
        </button>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </AuthLayout>
  );
}

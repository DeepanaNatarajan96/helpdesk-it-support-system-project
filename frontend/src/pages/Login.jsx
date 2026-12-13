import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <h2>Welcome Back</h2>
        <p className="muted">Sign in to your account</p>

        {error && <div className="alert alert-error">{error}</div>}

        <label className="input-icon">
          <Mail size={18} />
          <input type="email" name="email" placeholder="Email address" autoComplete="email"
            value={form.email} onChange={onChange} aria-label="Email address" />
        </label>
        <label className="input-icon">
          <Lock size={18} />
          <input type={showPassword ? 'text' : 'password'} name="password" placeholder="Password"
            autoComplete="current-password" value={form.password} onChange={onChange} aria-label="Password" />
          <button type="button" className="icon-btn" onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </label>

        <button className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign In'}
        </button>
        <p className="auth-switch">Don't have an account? <Link to="/register">Register here</Link></p>
      </form>
    </AuthLayout>
  );
}

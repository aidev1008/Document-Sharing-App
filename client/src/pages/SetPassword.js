import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, Shield } from 'lucide-react';

// First-login flow for admin-created accounts. The backend's setPassword
// endpoint refuses to overwrite an already-set password, so this page is
// safe to expose publicly.
const SetPassword = () => {
  const [searchParams] = useSearchParams();
  const prefillEmail = searchParams.get('email') || '';
  const redirectTo = searchParams.get('redirect') || '';

  const [formData, setFormData] = useState({
    email: prefillEmail,
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const validateForm = () => {
    const next = {};
    if (!formData.email.trim()) next.email = 'Email is required';
    else if (!/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(formData.email)) {
      next.email = 'Please enter a valid email';
    }
    if (!formData.password) next.password = 'Password is required';
    else if (formData.password.length < 6) next.password = 'Must be at least 6 characters';
    if (formData.confirmPassword !== formData.password) {
      next.confirmPassword = 'Passwords do not match';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validateForm()) return;

    setLoading(true);
    try {
      const response = await authService.setPassword(formData.email, formData.password);
      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      navigate(redirectTo || '/documents');
    } catch (err) {
      setApiError(cleanMessage(err.response?.data?.message) || 'Could not set password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.brand}>
          <div style={s.logo}>
            <Shield size={22} color="white" />
          </div>
          <span style={s.brandText}>SecureShare</span>
        </div>

        <div style={s.header}>
          <h1 style={s.title}>Set your password</h1>
          <p style={s.subtitle}>
            Your account was created by an administrator. Choose a password to
            activate it and sign in.
          </p>
        </div>

        {apiError && <div style={s.alert}>{apiError}</div>}

        <form onSubmit={handleSubmit} style={s.form}>
          <div style={s.formGroup}>
            <label htmlFor="email" style={s.label}>Email</label>
            <div style={s.inputWrap}>
              <Mail size={18} color="var(--color-gray-400)" style={s.inputIcon} />
              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@company.com"
                style={{ ...s.input, borderColor: errors.email ? 'var(--color-error)' : 'var(--border-color)' }}
                autoComplete="email"
                disabled={loading || !!prefillEmail}
              />
            </div>
            {errors.email && <span style={s.fieldError}>{errors.email}</span>}
          </div>

          <div style={s.formGroup}>
            <label htmlFor="password" style={s.label}>New password</label>
            <div style={s.inputWrap}>
              <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="At least 6 characters"
                style={{ ...s.input, borderColor: errors.password ? 'var(--color-error)' : 'var(--border-color)' }}
                autoComplete="new-password"
                disabled={loading}
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={s.toggleBtn} tabIndex={-1}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password && <span style={s.fieldError}>{errors.password}</span>}
          </div>

          <div style={s.formGroup}>
            <label htmlFor="confirmPassword" style={s.label}>Confirm password</label>
            <div style={s.inputWrap}>
              <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter password"
                style={{ ...s.input, borderColor: errors.confirmPassword ? 'var(--color-error)' : 'var(--border-color)' }}
                autoComplete="new-password"
                disabled={loading}
              />
            </div>
            {errors.confirmPassword && <span style={s.fieldError}>{errors.confirmPassword}</span>}
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ ...s.submitBtn, opacity: loading ? 0.7 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
          >
            {loading
              ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Activating...</>
              : <>Activate account <ArrowRight size={18} /></>}
          </button>
        </form>
      </div>
    </div>
  );
};

const s = {
  page: {
    minHeight: '100vh',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'var(--color-gray-50)', padding: 'var(--space-6)',
  },
  card: {
    width: '100%', maxWidth: 440,
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)',
    padding: 'var(--space-7)',
  },
  brand: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' },
  logo: {
    width: 36, height: 36, borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--color-primary)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  brandText: { fontWeight: 700, color: 'var(--color-gray-900)', fontSize: '1rem' },
  header: { marginBottom: 'var(--space-5)' },
  title: { fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-gray-900)', margin: '0 0 var(--space-2) 0', letterSpacing: '-0.01em' },
  subtitle: { color: 'var(--color-gray-500)', fontSize: '0.9375rem', margin: 0, lineHeight: 1.5 },
  alert: {
    marginBottom: 'var(--space-4)',
    padding: 'var(--space-3) var(--space-4)',
    backgroundColor: 'var(--color-error-light)', color: 'var(--color-error-dark)',
    borderRadius: 'var(--radius-md)', fontSize: '0.875rem',
  },
  form: { display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' },
  label: { fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-gray-700)' },
  inputWrap: { position: 'relative' },
  inputIcon: { position: 'absolute', left: 'var(--space-3)', top: '50%', transform: 'translateY(-50%)' },
  input: {
    width: '100%', padding: '0.7rem 2.5rem 0.7rem 2.5rem',
    borderWidth: '1.5px', borderStyle: 'solid', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontFamily: 'inherit', boxSizing: 'border-box',
    transition: 'var(--transition-fast)',
  },
  toggleBtn: {
    position: 'absolute', right: 'var(--space-3)', top: '50%', transform: 'translateY(-50%)',
    background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--color-gray-400)',
    display: 'flex', alignItems: 'center',
  },
  fieldError: { color: 'var(--color-error)', fontSize: '0.8125rem' },
  submitBtn: {
    marginTop: 'var(--space-2)', padding: '0.75rem 1rem',
    backgroundColor: 'var(--color-primary)', color: 'white', border: 'none',
    borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', fontWeight: 600,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
  },
};

export default SetPassword;

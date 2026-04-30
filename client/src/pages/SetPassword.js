import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, Loader2,
  Shield, CheckCircle2, KeyRound,
} from 'lucide-react';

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
  const [showConfirm, setShowConfirm] = useState(false);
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

  const meetsLength = formData.password.length >= 6;
  const passwordsMatch =
    formData.password.length > 0 &&
    formData.confirmPassword.length > 0 &&
    formData.password === formData.confirmPassword;

  return (
    <div style={s.page}>
      <div style={s.left}>
        <div style={s.leftContent}>
          <div style={s.leftLogo}><Shield size={28} color="white" /></div>
          <h2 style={s.leftTitle}>Activate your account</h2>
          <p style={s.leftText}>
            Your administrator created your account. Choose a secure password
            to finish setting up and start collaborating.
          </p>
          <div style={s.leftFeature}>
            <KeyRound size={20} color="#A5B4FC" />
            <span>Your password is encrypted and stored securely</span>
          </div>
        </div>
      </div>

      <div style={s.right}>
        <div style={s.card}>
          <div style={s.header}>
            <h1 style={s.title}>Set your password</h1>
            <p style={s.subtitle}>
              Create a password to activate your account and sign in.
            </p>
          </div>

          {apiError && <div style={s.alert}>{apiError}</div>}

          <form onSubmit={handleSubmit} style={s.form} noValidate>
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
                  style={{
                    ...s.input,
                    borderColor: errors.email ? 'var(--color-error)' : 'var(--border-color)',
                    backgroundColor: prefillEmail ? 'var(--color-gray-50)' : 'var(--bg-card)',
                    cursor: prefillEmail ? 'not-allowed' : 'text',
                  }}
                  autoComplete="email"
                  disabled={loading || !!prefillEmail}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
              </div>
              {errors.email && <span id="email-error" style={s.fieldError}>{errors.email}</span>}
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
                  style={{
                    ...s.input,
                    borderColor: errors.password ? 'var(--color-error)' : 'var(--border-color)',
                  }}
                  autoComplete="new-password"
                  autoFocus={!!prefillEmail}
                  disabled={loading}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'password-error' : 'password-hint'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  style={s.toggleBtn}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password ? (
                <span id="password-error" style={s.fieldError}>{errors.password}</span>
              ) : (
                <div id="password-hint" style={s.hintRow}>
                  <CheckCircle2
                    size={14}
                    color={meetsLength ? 'var(--color-success, #16a34a)' : 'var(--color-gray-300)'}
                  />
                  <span style={{
                    ...s.hintText,
                    color: meetsLength ? 'var(--color-gray-700)' : 'var(--color-gray-500)',
                  }}>
                    At least 6 characters
                  </span>
                </div>
              )}
            </div>

            <div style={s.formGroup}>
              <label htmlFor="confirmPassword" style={s.label}>Confirm password</label>
              <div style={s.inputWrap}>
                <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                <input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter password"
                  style={{
                    ...s.input,
                    borderColor: errors.confirmPassword ? 'var(--color-error)' : 'var(--border-color)',
                  }}
                  autoComplete="new-password"
                  disabled={loading}
                  aria-invalid={!!errors.confirmPassword}
                  aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  style={s.toggleBtn}
                  tabIndex={-1}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.confirmPassword ? (
                <span id="confirm-error" style={s.fieldError}>{errors.confirmPassword}</span>
              ) : passwordsMatch ? (
                <div style={s.hintRow}>
                  <CheckCircle2 size={14} color="var(--color-success, #16a34a)" />
                  <span style={{ ...s.hintText, color: 'var(--color-gray-700)' }}>
                    Passwords match
                  </span>
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...s.submitBtn,
                opacity: loading ? 0.7 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading
                ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Activating...</>
                : <>Activate account <ArrowRight size={18} /></>}
            </button>
          </form>

          <div style={s.footer}>
            <p style={s.footerText}>
              Already activated?{' '}
              <a href="/login" style={s.link}>Sign in</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const s = {
  page: {
    display: 'flex',
    minHeight: '100vh',
    flexWrap: 'wrap',
  },
  left: {
    flex: '1 1 360px',
    minHeight: 280,
    background: 'linear-gradient(135deg, var(--color-gray-900) 0%, #1E1B4B 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 'var(--space-8)',
  },
  leftContent: { maxWidth: 380, color: 'white' },
  leftLogo: {
    width: 52, height: 52, borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--color-primary)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    marginBottom: 'var(--space-8)',
  },
  leftTitle: {
    fontSize: '2rem', fontWeight: 700,
    margin: '0 0 var(--space-4) 0',
    letterSpacing: '-0.02em', lineHeight: 1.2,
  },
  leftText: {
    color: 'var(--color-gray-400)', lineHeight: 1.7,
    margin: '0 0 var(--space-6) 0',
  },
  leftFeature: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    color: 'var(--color-gray-300)', fontSize: '0.9375rem',
  },

  right: {
    flex: '1 1 360px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 'var(--space-8)',
    backgroundColor: 'var(--bg-page)',
  },
  card: { maxWidth: 440, width: '100%' },
  header: { marginBottom: 'var(--space-7)' },
  title: {
    fontSize: '1.75rem', fontWeight: 700,
    color: 'var(--color-gray-900)',
    margin: '0 0 var(--space-2) 0',
    letterSpacing: '-0.02em',
  },
  subtitle: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem', margin: 0, lineHeight: 1.5,
  },

  alert: {
    backgroundColor: 'var(--color-error-light)',
    color: 'var(--color-error-dark)',
    padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-5)',
    fontSize: '0.875rem',
    border: '1px solid rgba(239,68,68,0.2)',
  },

  form: { display: 'flex', flexDirection: 'column' },
  formGroup: { marginBottom: 'var(--space-5)' },
  label: {
    display: 'block',
    marginBottom: 'var(--space-2)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
    fontSize: '0.875rem',
  },
  inputWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: 12, pointerEvents: 'none' },
  input: {
    width: '100%',
    padding: '0.75rem 2.75rem 0.75rem 2.5rem',
    borderRadius: 'var(--radius-md)',
    borderWidth: '1.5px', borderStyle: 'solid',
    fontSize: '0.9375rem', fontFamily: 'inherit',
    transition: 'var(--transition-fast)',
    backgroundColor: 'var(--bg-card)',
    boxSizing: 'border-box',
    outline: 'none',
  },
  toggleBtn: {
    position: 'absolute', right: 10,
    background: 'none', border: 'none',
    cursor: 'pointer',
    color: 'var(--color-gray-400)',
    padding: 4,
    display: 'flex', alignItems: 'center',
  },
  fieldError: {
    display: 'block',
    color: 'var(--color-error)',
    fontSize: '0.8125rem',
    marginTop: 'var(--space-2)',
  },
  hintRow: {
    display: 'flex', alignItems: 'center',
    gap: 'var(--space-2)',
    marginTop: 'var(--space-2)',
  },
  hintText: { fontSize: '0.8125rem' },

  submitBtn: {
    marginTop: 'var(--space-2)',
    width: '100%',
    padding: '0.85rem 1rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontWeight: 600,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
  },
  footer: { textAlign: 'center', marginTop: 'var(--space-7)' },
  footerText: { color: 'var(--color-gray-500)', fontSize: '0.875rem' },
  link: { color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 },
};

export default SetPassword;

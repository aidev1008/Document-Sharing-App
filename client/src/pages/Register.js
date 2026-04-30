import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { authService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import { User, Mail, Lock, Eye, EyeOff, Building2, ArrowRight, Loader2, Shield } from 'lucide-react';

const Register = () => {
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '';
  const prefillEmail = searchParams.get('email') || '';
  const shareToken = searchParams.get('shareToken') || '';
  const isGuestRegister = !!shareToken;

  const [formData, setFormData] = useState({
    name: '',
    email: prefillEmail,
    password: '',
    confirmPassword: '',
    organizationName: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required';
    else if (formData.name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(formData.email)) newErrors.email = 'Please enter a valid email';
    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    if (!formData.confirmPassword) newErrors.confirmPassword = 'Please confirm your password';
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') handleSubmit(e);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validateForm()) return;

    setLoading(true);
    try {
      let response;
      if (isGuestRegister) {
        // Guest registration — join share's org as viewer
        response = await authService.guestRegister({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          shareToken,
        });
      } else {
        // Normal registration — create new org as owner
        response = await authService.register({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          organizationName: formData.organizationName || undefined,
        });
      }
      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      navigate(redirectTo || '/documents');
    } catch (err) {
      setApiError(cleanMessage(err.response?.data?.message) || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const field = (id, label, type, placeholder, IconComp, extraProps = {}) => {
    const isPassword = type === 'password' || type === 'confirmPassword';
    const actualType = isPassword
      ? (id === 'password' ? (showPassword ? 'text' : 'password') : (showConfirmPassword ? 'text' : 'password'))
      : type;
    const toggleFn = id === 'password'
      ? () => setShowPassword(!showPassword)
      : () => setShowConfirmPassword(!showConfirmPassword);
    const isVisible = id === 'password' ? showPassword : showConfirmPassword;

    return (
      <div style={s.formGroup} key={id}>
        <label htmlFor={id} style={s.label}>{label}</label>
        <div style={s.inputWrap}>
          <IconComp size={18} color="var(--color-gray-400)" style={s.inputIcon} />
          <input
            id={id}
            type={actualType}
            name={id}
            value={formData[id]}
            onChange={handleChange}
            onKeyPress={handleKeyPress}
            placeholder={placeholder}
            style={{
              ...s.input,
              borderColor: errors[id] ? 'var(--color-error)' : 'var(--border-color)',
            }}
            disabled={loading}
            {...extraProps}
          />
          {isPassword && (
            <button type="button" onClick={toggleFn} style={s.toggleBtn} tabIndex={-1}>
              {isVisible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          )}
        </div>
        {errors[id] && <span style={s.fieldError}>{errors[id]}</span>}
      </div>
    );
  };

  return (
    <div style={s.page}>
      <div style={s.left}>
        <div style={s.leftContent}>
          <div style={s.leftLogo}><Shield size={28} color="white" /></div>
          <h2 style={s.leftTitle}>Start sharing securely</h2>
          <p style={s.leftText}>
            Create your workspace and invite your team. You'll be the owner with full control over files and permissions.
          </p>
          <div style={s.leftFeatures}>
            {['Create your organization workspace', 'Invite team members with roles', 'Share files with secure links'].map((t) => (
              <div key={t} style={s.leftFeature}>
                <div style={s.checkmark}>&#10003;</div>
                <span>{t}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={s.right}>
        <div style={s.card}>
          <div style={s.header}>
            <h1 style={s.title}>{isGuestRegister ? 'Create your account' : 'Create account'}</h1>
            <p style={s.subtitle}>
              {isGuestRegister
                ? 'Sign up to access the shared files'
                : 'Set up your organization in under a minute'}
            </p>
          </div>

          {apiError && <div style={s.alert}>{apiError}</div>}

          <form onSubmit={handleSubmit} style={s.form}>
            {field('name', 'Full Name', 'text', 'John Doe', User)}
            {field('email', 'Email', 'email', 'you@company.com', Mail)}
            {field('password', 'Password', 'password', 'Min. 6 characters', Lock)}
            {field('confirmPassword', 'Confirm Password', 'confirmPassword', 'Re-enter password', Lock)}

            {!isGuestRegister && (
              <div style={s.formGroup}>
                <label htmlFor="organizationName" style={s.label}>
                  Organization <span style={{ color: 'var(--color-gray-400)', fontWeight: 400 }}>(optional)</span>
                </label>
                <div style={s.inputWrap}>
                  <Building2 size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                  <input
                    id="organizationName"
                    type="text"
                    name="organizationName"
                    value={formData.organizationName}
                    onChange={handleChange}
                    onKeyPress={handleKeyPress}
                    placeholder="Acme Corp"
                    style={{ ...s.input, borderColor: 'var(--border-color)' }}
                    disabled={loading}
                  />
                </div>
                <span style={s.helperText}>A new workspace will be created. You'll be the owner.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                ...s.submitBtn,
                opacity: loading ? 0.7 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? (
                <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Creating account...</>
              ) : (
                <>Create account <ArrowRight size={18} /></>
              )}
            </button>
          </form>

          <div style={s.footer}>
            <p style={s.footerText}>
              Already have an account?{' '}
              <Link to={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}${prefillEmail ? `&email=${encodeURIComponent(prefillEmail)}` : ''}${shareToken ? `&shareToken=${shareToken}` : ''}` : '/login'} style={s.link}>Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const s = {
  page: { display: 'flex', minHeight: 'calc(100vh - var(--navbar-height))' },
  left: {
    flex: 1,
    background: 'linear-gradient(135deg, var(--color-gray-900) 0%, #1E1B4B 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 'var(--space-8)',
  },
  leftContent: { maxWidth: 400, color: 'white' },
  leftLogo: {
    width: 52, height: 52, borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--color-primary)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    marginBottom: 'var(--space-8)',
  },
  leftTitle: { fontSize: '2rem', fontWeight: 700, marginBottom: 'var(--space-4)', letterSpacing: '-0.02em' },
  leftText: { color: 'var(--color-gray-400)', lineHeight: 1.7, marginBottom: 'var(--space-8)' },
  leftFeatures: { display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' },
  leftFeature: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', color: 'var(--color-gray-300)', fontSize: '0.9375rem' },
  checkmark: {
    width: 22, height: 22, borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(79,70,229,0.2)', color: '#A5B4FC',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '0.7rem', fontWeight: 700, flexShrink: 0,
  },
  right: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 'var(--space-8)', backgroundColor: 'var(--bg-page)', overflowY: 'auto',
  },
  card: { maxWidth: 440, width: '100%' },
  header: { marginBottom: 'var(--space-6)' },
  title: { fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-gray-900)', marginBottom: 'var(--space-2)', letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-gray-500)', fontSize: '0.9375rem' },
  form: { display: 'flex', flexDirection: 'column' },
  formGroup: { marginBottom: 'var(--space-4)' },
  label: { display: 'block', marginBottom: 'var(--space-2)', fontWeight: 500, color: 'var(--color-gray-700)', fontSize: '0.875rem' },
  inputWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: 12, pointerEvents: 'none' },
  input: {
    width: '100%', padding: '0.7rem 0.75rem 0.7rem 2.5rem',
    borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border-color)',
    fontSize: '0.9375rem', fontFamily: 'inherit', transition: 'var(--transition-fast)',
    backgroundColor: 'var(--bg-card)', color: 'var(--color-gray-800)', boxSizing: 'border-box',
  },
  toggleBtn: {
    position: 'absolute', right: 10, background: 'none', border: 'none',
    cursor: 'pointer', color: 'var(--color-gray-400)', padding: 4, display: 'flex', alignItems: 'center',
  },
  fieldError: { color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: 'var(--space-1)', display: 'block' },
  helperText: { color: 'var(--color-gray-500)', fontSize: '0.8125rem', marginTop: 'var(--space-1)', display: 'block' },
  alert: {
    backgroundColor: 'var(--color-error-light)', color: 'var(--color-error-dark)',
    padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-6)', fontSize: '0.875rem', border: '1px solid rgba(239,68,68,0.2)',
  },
  submitBtn: {
    width: '100%', padding: '0.7rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontWeight: 600, cursor: 'pointer',
    transition: 'var(--transition-fast)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    marginTop: 'var(--space-2)',
  },
  footer: { textAlign: 'center', marginTop: 'var(--space-6)' },
  footerText: { color: 'var(--color-gray-500)', fontSize: '0.875rem' },
  link: { color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 },
};

export default Register;

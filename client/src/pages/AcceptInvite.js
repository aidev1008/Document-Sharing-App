import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { inviteService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import { User, Lock, Eye, EyeOff, ArrowRight, Loader2, Users, Shield } from 'lucide-react';

const AcceptInvite = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!formData.name.trim()) { setError('Name is required'); return; }
    if (formData.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (formData.password !== formData.confirmPassword) { setError('Passwords do not match'); return; }

    setLoading(true);
    try {
      const response = await inviteService.acceptInvite(token, { name: formData.name, password: formData.password });
      const { token: jwtToken, user } = response.data;
      localStorage.setItem('token', jwtToken);
      localStorage.setItem('user', JSON.stringify(user));
      navigate('/documents');
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to accept invitation. It may be expired or invalid.');
    } finally { setLoading(false); }
  };

  return (
    <div style={s.page}>
      <div style={s.left}>
        <div style={s.leftContent}>
          <div style={s.leftLogo}><Shield size={28} color="white" /></div>
          <h2 style={s.leftTitle}>Join the team</h2>
          <p style={s.leftText}>
            You've been invited to collaborate. Create your account to start working with your team.
          </p>
          <div style={s.leftFeature}>
            <Users size={20} color="#A5B4FC" />
            <span>Collaborate securely with your organization</span>
          </div>
        </div>
      </div>

      <div style={s.right}>
        <div style={s.card}>
          <div style={s.header}>
            <h1 style={s.title}>Accept Invitation</h1>
            <p style={s.subtitle}>Create your account to join the organization</p>
          </div>

          {error && <div style={s.alert}>{error}</div>}

          <form onSubmit={handleSubmit} style={s.form}>
            <div style={s.formGroup}>
              <label htmlFor="name" style={s.label}>Full Name</label>
              <div style={s.inputWrap}>
                <User size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                <input id="name" type="text" name="name" value={formData.name}
                  onChange={handleChange} placeholder="Your full name" style={s.input} disabled={loading} />
              </div>
            </div>

            <div style={s.formGroup}>
              <label htmlFor="password" style={s.label}>Password</label>
              <div style={s.inputWrap}>
                <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                <input id="password" type={showPassword ? 'text' : 'password'} name="password"
                  value={formData.password} onChange={handleChange} placeholder="Min. 6 characters"
                  style={s.input} disabled={loading} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} style={s.toggleBtn} tabIndex={-1}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div style={s.formGroup}>
              <label htmlFor="confirmPassword" style={s.label}>Confirm Password</label>
              <div style={s.inputWrap}>
                <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                <input id="confirmPassword" type="password" name="confirmPassword"
                  value={formData.confirmPassword} onChange={handleChange} placeholder="Re-enter password"
                  style={s.input} disabled={loading} />
              </div>
            </div>

            <button type="submit" disabled={loading} style={{
              ...s.submitBtn,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}>
              {loading ? (
                <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Joining...</>
              ) : (
                <>Accept & Join <ArrowRight size={18} /></>
              )}
            </button>
          </form>

          <div style={s.footer}>
            <p style={s.footerText}>
              Already have an account?{' '}
              <a href="/login" style={s.link}>Sign in</a>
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
    flex: 1, background: 'linear-gradient(135deg, var(--color-gray-900) 0%, #1E1B4B 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-8)',
  },
  leftContent: { maxWidth: 380, color: 'white' },
  leftLogo: {
    width: 52, height: 52, borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--color-primary)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    marginBottom: 'var(--space-8)',
  },
  leftTitle: { fontSize: '2rem', fontWeight: 700, marginBottom: 'var(--space-4)', letterSpacing: '-0.02em' },
  leftText: { color: 'var(--color-gray-400)', lineHeight: 1.7, marginBottom: 'var(--space-6)' },
  leftFeature: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    color: 'var(--color-gray-300)', fontSize: '0.9375rem',
  },
  right: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 'var(--space-8)', backgroundColor: 'var(--bg-page)',
  },
  card: { maxWidth: 420, width: '100%' },
  header: { marginBottom: 'var(--space-8)' },
  title: { fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-gray-900)', marginBottom: 'var(--space-2)', letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-gray-500)', fontSize: '0.9375rem', lineHeight: 1.5 },
  form: { display: 'flex', flexDirection: 'column' },
  formGroup: { marginBottom: 'var(--space-5)' },
  label: { display: 'block', marginBottom: 'var(--space-2)', fontWeight: 500, color: 'var(--color-gray-700)', fontSize: '0.875rem' },
  inputWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: 12, pointerEvents: 'none' },
  input: {
    width: '100%', padding: '0.7rem 0.75rem 0.7rem 2.5rem',
    borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border-color)',
    fontSize: '0.9375rem', fontFamily: 'inherit', transition: 'var(--transition-fast)',
    backgroundColor: 'var(--bg-card)', boxSizing: 'border-box',
  },
  toggleBtn: {
    position: 'absolute', right: 10, background: 'none', border: 'none',
    cursor: 'pointer', color: 'var(--color-gray-400)', padding: 4, display: 'flex', alignItems: 'center',
  },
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
  },
  footer: { textAlign: 'center', marginTop: 'var(--space-8)' },
  footerText: { color: 'var(--color-gray-500)', fontSize: '0.875rem' },
  link: { color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 },
};

export default AcceptInvite;

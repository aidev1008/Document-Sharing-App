import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, Shield, KeyRound, Info } from 'lucide-react';

const Login = () => {
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '';
  const prefillEmail = searchParams.get('email') || '';
  const shareToken = searchParams.get('shareToken') || '';

  const [formData, setFormData] = useState({ email: prefillEmail, password: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  // 'unknown' = haven't probed the email yet, OR active/nonexistent (don't reveal).
  // 'pending' = backend confirms this email belongs to an admin-created account
  // that hasn't activated. We swap the password field for a Set Password CTA.
  const [accountStatus, setAccountStatus] = useState('unknown');
  const [checkingAccount, setCheckingAccount] = useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    // Don't override prefilled email from redirect
    if (prefillEmail) return;
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
      setFormData((prev) => ({ ...prev, email: rememberedEmail }));
      setRememberMe(true);
    }
  }, [prefillEmail]);

  // Probe the prefilled email so the user lands on the activation CTA
  // directly if their account is pending — no manual blur needed.
  React.useEffect(() => {
    if (!prefillEmail) return;
    handleEmailBlur();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillEmail]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    // Editing the email invalidates any prior pending-account verdict.
    if (name === 'email' && accountStatus !== 'unknown') {
      setAccountStatus('unknown');
    }
  };

  // Probe the email when the user moves on from the field. We only act on the
  // 'pending' verdict; for active or nonexistent emails we keep the password
  // field visible (and don't reveal which it is).
  const handleEmailBlur = async () => {
    const email = formData.email.trim().toLowerCase();
    if (!email || !/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(email)) return;
    setCheckingAccount(true);
    try {
      const res = await authService.checkUser(email);
      if (res.data?.requiresPasswordSetup) setAccountStatus('pending');
      else setAccountStatus('unknown');
    } catch {
      // Probe is a UX nicety — fall back to the standard password flow.
      setAccountStatus('unknown');
    } finally {
      setCheckingAccount(false);
    }
  };

  const goToSetPassword = () => {
    const params = new URLSearchParams({ email: formData.email.trim().toLowerCase() });
    if (redirectTo) params.set('redirect', redirectTo);
    navigate(`/set-password?${params.toString()}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validateForm()) return;

    setLoading(true);
    try {
      const response = await authService.login(formData);
      // Admin-created accounts: backend returns 200 with requiresPasswordSetup=true
      // and no token. Send the user to the Set Password flow.
      if (response.data?.requiresPasswordSetup) {
        const params = new URLSearchParams({
          email: response.data.email || formData.email,
        });
        if (redirectTo) params.set('redirect', redirectTo);
        navigate(`/set-password?${params.toString()}`);
        return;
      }
      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', formData.email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }
      navigate(redirectTo || '/documents');
    } catch (err) {
      setApiError(cleanMessage(err.response?.data?.message) || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') handleSubmit(e);
  };

  return (
    <div style={s.page}>
      <div style={s.left}>
        <div style={s.leftContent}>
          <div style={s.leftLogo}>
            <Shield size={28} color="white" />
          </div>
          <h2 style={s.leftTitle}>Welcome back</h2>
          <p style={s.leftText}>
            Sign in to manage your documents, share securely, and track everything in one place.
          </p>
          <div style={s.leftFeatures}>
            {['End-to-end secure sharing', 'Role-based access control', 'Full audit trail'].map((t) => (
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
            <h1 style={s.title}>Sign in</h1>
            <p style={s.subtitle}>Enter your credentials to continue</p>
          </div>

          {apiError && (
            <div style={s.alert}>
              <span>{apiError}</span>
            </div>
          )}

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
                  onBlur={handleEmailBlur}
                  onKeyPress={handleKeyPress}
                  placeholder="you@company.com"
                  style={{
                    ...s.input,
                    borderColor: errors.email ? 'var(--color-error)' : 'var(--border-color)',
                  }}
                  autoComplete="email"
                  disabled={loading}
                />
                {checkingAccount && (
                  <Loader2
                    size={18}
                    style={{
                      position: 'absolute', right: 'var(--space-3)', top: '50%',
                      transform: 'translateY(-50%)',
                      animation: 'spin 1s linear infinite',
                      color: 'var(--color-gray-400)',
                    }}
                  />
                )}
              </div>
              {errors.email && <span style={s.fieldError}>{errors.email}</span>}
            </div>

            {accountStatus === 'pending' ? (
              // Admin-created account that hasn't activated yet. We hide the
              // password field entirely so the user can't fail a sign-in
              // attempt and get the confusing silent redirect.
              <div style={s.activateCard}>
                <div style={s.activateHeader}>
                  <Info size={16} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <p style={s.activateTitle}>Your account isn't activated yet</p>
                    <p style={s.activateText}>
                      An administrator created this account for you. Set a
                      password to activate it and sign in.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={goToSetPassword}
                  style={s.submitBtn}
                >
                  <KeyRound size={18} /> Set Password
                </button>
              </div>
            ) : (
              <>
                <div style={s.formGroup}>
                  <label htmlFor="password" style={s.label}>Password</label>
                  <div style={s.inputWrap}>
                    <Lock size={18} color="var(--color-gray-400)" style={s.inputIcon} />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      onKeyPress={handleKeyPress}
                      placeholder="Enter your password"
                      style={{
                        ...s.input,
                        borderColor: errors.password ? 'var(--color-error)' : 'var(--border-color)',
                      }}
                      autoComplete="current-password"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={s.toggleBtn}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && <span style={s.fieldError}>{errors.password}</span>}
                </div>

                <div style={s.rememberRow}>
                  <label style={s.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      style={s.checkbox}
                      disabled={loading}
                    />
                    <span>Remember me</span>
                  </label>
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
                  {loading ? (
                    <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Signing in...</>
                  ) : (
                    <>Sign in <ArrowRight size={18} /></>
                  )}
                </button>
              </>
            )}
          </form>

          {/* Public admin signup is intentionally disabled — accounts are
              provisioned by an existing admin via the Team page. */}
          <div style={s.footer}>
            <p style={s.footerText}>
              Need an account? Contact your administrator.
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
    minHeight: 'calc(100vh - var(--navbar-height))',
  },
  left: {
    flex: 1,
    background: 'linear-gradient(135deg, var(--color-gray-900) 0%, #1E1B4B 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--space-8)',
  },
  leftContent: {
    maxWidth: 400,
    color: 'white',
  },
  leftLogo: {
    width: 52,
    height: 52,
    borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--color-primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 'var(--space-8)',
  },
  leftTitle: {
    fontSize: '2rem',
    fontWeight: 700,
    marginBottom: 'var(--space-4)',
    letterSpacing: '-0.02em',
  },
  leftText: {
    color: 'var(--color-gray-400)',
    lineHeight: 1.7,
    marginBottom: 'var(--space-8)',
    fontSize: '1rem',
  },
  leftFeatures: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-4)',
  },
  leftFeature: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    color: 'var(--color-gray-300)',
    fontSize: '0.9375rem',
  },
  checkmark: {
    width: 22,
    height: 22,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(79, 70, 229, 0.2)',
    color: '#A5B4FC',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.7rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  right: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--space-8)',
    backgroundColor: 'var(--bg-page)',
  },
  card: {
    maxWidth: 420,
    width: '100%',
  },
  header: {
    marginBottom: 'var(--space-8)',
  },
  title: {
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--color-gray-900)',
    marginBottom: 'var(--space-2)',
    letterSpacing: '-0.02em',
  },
  subtitle: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
  },
  formGroup: {
    marginBottom: 'var(--space-5)',
  },
  label: {
    display: 'block',
    marginBottom: 'var(--space-2)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
    fontSize: '0.875rem',
  },
  inputWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: 12,
    pointerEvents: 'none',
  },
  input: {
    width: '100%',
    padding: '0.7rem 0.75rem 0.7rem 2.5rem',
    borderRadius: 'var(--radius-md)',
    border: '1.5px solid var(--border-color)',
    fontSize: '0.9375rem',
    fontFamily: 'inherit',
    transition: 'var(--transition-fast)',
    backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-800)',
    boxSizing: 'border-box',
  },
  toggleBtn: {
    position: 'absolute',
    right: 10,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--color-gray-400)',
    padding: 4,
    display: 'flex',
    alignItems: 'center',
  },
  fieldError: {
    color: 'var(--color-error)',
    fontSize: '0.8125rem',
    marginTop: 'var(--space-1)',
    display: 'block',
  },
  alert: {
    backgroundColor: 'var(--color-error-light)',
    color: 'var(--color-error-dark)',
    padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-6)',
    fontSize: '0.875rem',
    border: '1px solid rgba(239,68,68,0.2)',
  },
  rememberRow: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: 'var(--space-6)',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    color: 'var(--color-gray-600)',
    fontSize: '0.875rem',
    cursor: 'pointer',
  },
  checkbox: {
    width: 16,
    height: 16,
    accentColor: 'var(--color-primary)',
    cursor: 'pointer',
  },
  submitBtn: {
    width: '100%',
    padding: '0.7rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-2)',
  },
  activateCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-4)',
    padding: 'var(--space-4)',
    backgroundColor: 'var(--color-primary-light)',
    border: '1px solid rgba(99, 102, 241, 0.3)',
    borderRadius: 'var(--radius-md)',
  },
  activateHeader: {
    display: 'flex',
    gap: 'var(--space-3)',
    alignItems: 'flex-start',
  },
  activateTitle: {
    margin: '0 0 var(--space-1) 0',
    color: 'var(--color-gray-900)',
    fontSize: '0.9375rem',
    fontWeight: 600,
  },
  activateText: {
    margin: 0,
    color: 'var(--color-gray-600)',
    fontSize: '0.8125rem',
    lineHeight: 1.5,
  },
  footer: {
    textAlign: 'center',
    marginTop: 'var(--space-8)',
  },
  footerText: {
    color: 'var(--color-gray-500)',
    fontSize: '0.875rem',
  },
  link: {
    color: 'var(--color-primary)',
    textDecoration: 'none',
    fontWeight: 600,
  },
};

export default Login;

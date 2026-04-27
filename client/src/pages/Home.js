import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Clock, Download, FolderOpen, ArrowRight, LogOut, Lock, Eye } from 'lucide-react';

const Home = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  const handleGetStarted = () => {
    navigate(token ? '/documents' : '/login');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const features = [
    {
      icon: Shield,
      title: 'Token-Based Security',
      text: 'Unique, unpredictable tokens protect every shared file',
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-light)',
    },
    {
      icon: Clock,
      title: 'Auto-Expiry',
      text: 'Links automatically expire — no manual cleanup needed',
      color: 'var(--color-warning)',
      bg: 'var(--color-warning-light)',
    },
    {
      icon: Download,
      title: 'Download Limits',
      text: 'Control exactly how many times files can be downloaded',
      color: 'var(--color-success)',
      bg: 'var(--color-success-light)',
    },
    {
      icon: Lock,
      title: 'Password Protection',
      text: 'Add an extra layer of security with password-locked links',
      color: 'var(--color-error)',
      bg: 'var(--color-error-light)',
    },
    {
      icon: FolderOpen,
      title: 'Organize & Share',
      text: 'Keep files organized with nested folder support',
      color: 'var(--color-info)',
      bg: 'var(--color-info-light)',
    },
    {
      icon: Eye,
      title: 'Full Audit Trail',
      text: 'Track every download with IP addresses and timestamps',
      color: '#8B5CF6',
      bg: '#EDE9FE',
    },
  ];

  return (
    <div style={s.page}>
      {/* Hero */}
      <section style={s.hero}>
        <div style={s.heroBg} />
        <div style={s.heroContent}>
          <div style={s.badge}>Secure Document Sharing Platform</div>
          <h1 style={s.heroTitle}>
            Share files with<br />
            <span style={s.heroAccent}>confidence & control</span>
          </h1>
          <p style={s.heroSub}>
            Generate secure, time-limited share links with password protection,
            download limits, and full audit trails.
          </p>
          <div style={s.heroActions}>
            <button onClick={handleGetStarted} style={s.primaryBtn}>
              {token ? 'Go to Documents' : 'Get Started'}
              <ArrowRight size={18} />
            </button>
            {token && (
              <button onClick={handleLogout} style={s.ghostBtn}>
                <LogOut size={16} />
                Sign out
              </button>
            )}
          </div>
          {token && user && (
            <div style={s.userBanner}>
              <div style={s.userAvatar}>{user.name?.charAt(0).toUpperCase()}</div>
              <span>
                Signed in as <strong>{user.name}</strong>
                <span style={s.userRole}>{user.role}</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Features */}
      <section style={s.features}>
        <div style={s.featuresInner}>
          <h2 style={s.sectionTitle}>Everything you need for secure sharing</h2>
          <div style={s.grid}>
            {features.map((f) => (
              <div key={f.title} style={s.featureCard}>
                <div style={{ ...s.featureIcon, backgroundColor: f.bg, color: f.color }}>
                  <f.icon size={22} />
                </div>
                <h3 style={s.featureTitle}>{f.title}</h3>
                <p style={s.featureText}>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

const s = {
  page: {
    minHeight: 'calc(100vh - var(--navbar-height))',
  },
  hero: {
    position: 'relative',
    padding: '5rem 2rem 4rem',
    overflow: 'hidden',
  },
  heroBg: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(135deg, var(--color-gray-900) 0%, #1E1B4B 50%, var(--color-gray-900) 100%)',
    zIndex: 0,
  },
  heroContent: {
    position: 'relative',
    zIndex: 1,
    maxWidth: 680,
    margin: '0 auto',
    textAlign: 'center',
  },
  badge: {
    display: 'inline-block',
    padding: '0.35rem 1rem',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(79, 70, 229, 0.15)',
    color: '#A5B4FC',
    fontSize: '0.8125rem',
    fontWeight: 600,
    marginBottom: 'var(--space-6)',
    border: '1px solid rgba(79, 70, 229, 0.25)',
  },
  heroTitle: {
    fontSize: 'clamp(2rem, 5vw, 3.25rem)',
    fontWeight: 800,
    lineHeight: 1.15,
    color: 'white',
    marginBottom: 'var(--space-6)',
    letterSpacing: '-0.03em',
  },
  heroAccent: {
    background: 'linear-gradient(135deg, #818CF8, #A78BFA)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  heroSub: {
    fontSize: '1.125rem',
    color: 'var(--color-gray-400)',
    lineHeight: 1.7,
    marginBottom: 'var(--space-8)',
    maxWidth: 540,
    margin: '0 auto var(--space-8)',
  },
  heroActions: {
    display: 'flex',
    gap: 'var(--space-4)',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.8rem 1.75rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'var(--transition-base)',
  },
  ghostBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.8rem 1.75rem',
    backgroundColor: 'transparent',
    color: 'var(--color-gray-400)',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--transition-base)',
  },
  userBanner: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    marginTop: 'var(--space-8)',
    padding: '0.5rem 1.25rem 0.5rem 0.5rem',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: 'var(--color-gray-300)',
    fontSize: '0.875rem',
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.8rem',
    fontWeight: 700,
  },
  userRole: {
    marginLeft: 'var(--space-2)',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
    backgroundColor: 'var(--color-primary-light)',
    padding: '0.1rem 0.5rem',
    borderRadius: 'var(--radius-full)',
    textTransform: 'capitalize',
  },
  features: {
    padding: '4rem 2rem 5rem',
    backgroundColor: 'var(--bg-page)',
  },
  featuresInner: {
    maxWidth: 1000,
    margin: '0 auto',
  },
  sectionTitle: {
    textAlign: 'center',
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--color-gray-900)',
    marginBottom: 'var(--space-12)',
    letterSpacing: '-0.02em',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 'var(--space-6)',
  },
  featureCard: {
    backgroundColor: 'var(--bg-card)',
    padding: 'var(--space-8)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)',
    transition: 'var(--transition-base)',
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 'var(--space-4)',
  },
  featureTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-gray-900)',
    marginBottom: 'var(--space-2)',
  },
  featureText: {
    fontSize: '0.875rem',
    color: 'var(--color-gray-500)',
    lineHeight: 1.6,
  },
};

export default Home;

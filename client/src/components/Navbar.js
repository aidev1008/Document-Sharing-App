import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { notificationService } from '../services/api';
import {
  FileText,
  Upload,
  Share2,
  Users,
  BarChart3,
  LogOut,
  Shield,
  Settings,
  Menu,
  X,
  Bell,
  Check,
  CheckCheck,
  Download,
  UserPlus,
  Link2,
  Clock,
} from 'lucide-react';

/* ───────────────────────────────────────────
   Relative time (same utility as Dashboard)
   ─────────────────────────────────────────── */
const formatRelativeTime = (dateStr) => {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/* ───────────────────────────────────────────
   Notification type → icon + color
   ─────────────────────────────────────────── */
const typeConfig = {
  FILE_DOWNLOADED: { Icon: Download, color: '#EA580C', bg: '#FFF7ED' },
  USER_JOINED:     { Icon: UserPlus, color: '#059669', bg: '#D1FAE5' },
  SHARE_CREATED:   { Icon: Link2,    color: '#4F46E5', bg: '#EEF2FF' },
};

/* ───────────────────────────────────────────
   Notification Item
   ─────────────────────────────────────────── */
const NotificationItem = ({ notification, onMarkRead }) => {
  const [hovered, setHovered] = useState(false);
  const config = typeConfig[notification.type] || typeConfig.FILE_DOWNLOADED;
  const IconComp = config.Icon;

  return (
    <div
      style={{
        ...n.item,
        backgroundColor: hovered
          ? 'var(--color-gray-50)'
          : notification.isRead
            ? 'transparent'
            : '#FAFBFF',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div style={{ ...n.iconWrap, backgroundColor: config.bg }}>
        <IconComp size={15} color={config.color} />
      </div>
      <div style={n.itemBody}>
        <p style={{ ...n.itemMsg, fontWeight: notification.isRead ? 400 : 500 }}>
          {notification.message}
        </p>
        <span style={n.itemTime}>
          <Clock size={11} style={{ marginRight: 3 }} />
          {formatRelativeTime(notification.createdAt)}
        </span>
      </div>
      {!notification.isRead && (
        <button
          style={{ ...n.readBtn, opacity: hovered ? 1 : 0 }}
          title="Mark as read"
          onClick={(e) => {
            e.stopPropagation();
            onMarkRead(notification._id);
          }}
        >
          <Check size={14} />
        </button>
      )}
      {!notification.isRead && <div style={n.unreadDot} />}
    </div>
  );
};

/* ───────────────────────────────────────────
   Notification Panel (dropdown)
   ─────────────────────────────────────────── */
const NotificationPanel = ({ notifications, loading, onMarkRead, onMarkAllRead, onClose }) => {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div style={n.panel}>
      {/* Header */}
      <div style={n.panelHeader}>
        <h4 style={n.panelTitle}>Notifications</h4>
        <div style={n.panelActions}>
          {unreadCount > 0 && (
            <button style={n.markAllBtn} onClick={onMarkAllRead}>
              <CheckCheck size={14} /> Mark all read
            </button>
          )}
          <button style={n.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>

      {/* List */}
      <div style={n.panelList}>
        {loading ? (
          <div style={n.emptyState}>
            <p style={n.emptyText}>Loading...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div style={n.emptyState}>
            <Bell size={28} color="var(--color-gray-300)" />
            <p style={n.emptyText}>No notifications yet</p>
          </div>
        ) : (
          notifications.map((notif) => (
            <NotificationItem key={notif._id} notification={notif} onMarkRead={onMarkRead} />
          ))
        )}
      </div>
    </div>
  );
};

/* ───────────────────────────────────────────
   Main Navbar
   ─────────────────────────────────────────── */
const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
  const token = localStorage.getItem('token');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Notification state
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelRef = useRef(null);
  const bellRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Fetch notifications (skip on public pages to avoid 401 with stale tokens)
  const isPublicPage = location.pathname.startsWith('/guest-access') ||
                       location.pathname.startsWith('/accept-invite');

  const fetchNotifications = useCallback(async () => {
    if (!token || !user || isPublicPage) return;
    try {
      const res = await notificationService.getNotifications();
      setNotifications(res.data.data || []);
    } catch {
      // Silently fail — don't break navbar
    }
  }, [token, user?.id]);

  // Initial fetch + polling every 30s
  useEffect(() => {
    if (!token || !user) return;
    setNotifLoading(true);
    fetchNotifications().finally(() => setNotifLoading(false));

    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications, token]);

  // Re-fetch when navigating (catches actions on same session)
  useEffect(() => {
    if (token && user) fetchNotifications();
  }, [location.pathname]);

  // Close panel on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (
        panelOpen &&
        panelRef.current && !panelRef.current.contains(e.target) &&
        bellRef.current && !bellRef.current.contains(e.target)
      ) {
        setPanelOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [panelOpen]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch { /* ignore */ }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch { /* ignore */ }
  };

  const isActive = (path) => location.pathname === path;

  const navLink = (to, label, Icon) => (
    <Link
      to={to}
      onClick={() => setMobileOpen(false)}
      style={{
        ...s.link,
        ...(isActive(to) ? s.linkActive : {}),
      }}
    >
      <Icon size={16} style={{ flexShrink: 0 }} />
      <span>{label}</span>
    </Link>
  );

  /* Notification bell button */
  const bellButton = (
    <div style={{ position: 'relative' }}>
      <button
        ref={bellRef}
        onClick={() => setPanelOpen((v) => !v)}
        style={{
          ...s.logoutBtn,
          position: 'relative',
          ...(panelOpen ? { backgroundColor: 'rgba(255,255,255,0.14)', color: 'white' } : {}),
        }}
        title="Notifications"
      >
        <Bell size={17} />
      </button>
      {unreadCount > 0 && (
        <span style={n.badge}>
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </div>
  );

  return (
    <nav style={s.navbar}>
      <div style={s.inner}>
        <Link to="/" style={s.brand}>
          <div style={s.logoMark}>
            <Shield size={18} color="white" />
          </div>
          <span style={s.brandText}>SecureShare</span>
        </Link>

        {/* Desktop menu */}
        <div style={s.desktopMenu}>
          {user ? (
            <>
              {navLink('/documents', 'Documents', FileText)}
              {['owner', 'admin', 'editor'].includes(user.role) && (
                <>
                  {navLink('/upload', 'Upload', Upload)}
                  {navLink('/shares', 'Shares', Share2)}
                </>
              )}
              {['owner', 'admin'].includes(user.role) &&
                navLink('/team', 'Team', Users)}
              {user.role === 'owner' &&
                navLink('/dashboard', 'Dashboard', BarChart3)}
              {['owner', 'admin'].includes(user.role) &&
                navLink('/settings/recipients', 'Settings', Settings)}

              <div style={s.divider} />

              {/* Notification Bell */}
              {bellButton}

              <div style={s.userPill}>
                <div style={s.avatar}>
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <span style={s.userName}>{user.name}</span>
                <span style={s.roleBadge}>{user.role}</span>
              </div>

              <button onClick={handleLogout} style={s.logoutBtn} title="Sign out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" style={s.linkLight}>Sign in</Link>
              <Link to="/register" style={s.ctaBtn}>Get Started</Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          style={s.mobileToggle}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X size={22} color="white" /> : <Menu size={22} color="white" />}
        </button>
      </div>

      {/* Notification dropdown panel */}
      {panelOpen && user && (
        <div ref={panelRef} style={n.panelAnchor}>
          <NotificationPanel
            notifications={notifications}
            loading={notifLoading}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div style={s.mobileDrawer}>
          {user ? (
            <>
              <div style={{ ...s.userPill, margin: '0 0 1rem 0' }}>
                <div style={s.avatar}>{user.name?.charAt(0).toUpperCase()}</div>
                <span style={s.userName}>{user.name}</span>
                <span style={s.roleBadge}>{user.role}</span>
              </div>
              {/* Mobile notification link */}
              <button
                onClick={() => { setMobileOpen(false); setPanelOpen((v) => !v); }}
                style={{ ...s.link, background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}
              >
                <Bell size={16} />
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span style={n.mobileBadge}>{unreadCount}</span>
                )}
              </button>
              {navLink('/documents', 'Documents', FileText)}
              {['owner', 'admin', 'editor'].includes(user.role) && (
                <>
                  {navLink('/upload', 'Upload', Upload)}
                  {navLink('/shares', 'Shares', Share2)}
                </>
              )}
              {['owner', 'admin'].includes(user.role) &&
                navLink('/team', 'Team', Users)}
              {user.role === 'owner' &&
                navLink('/dashboard', 'Dashboard', BarChart3)}
              {['owner', 'admin'].includes(user.role) &&
                navLink('/settings/recipients', 'Settings', Settings)}
              <button onClick={handleLogout} style={{ ...s.logoutBtn, marginTop: '1rem', width: '100%', justifyContent: 'center' }}>
                <LogOut size={16} /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMobileOpen(false)} style={s.link}>Sign in</Link>
              <Link to="/register" onClick={() => setMobileOpen(false)} style={s.ctaBtn}>Get Started</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

/* ═══════════════════════════════════════════
   Styles — Navbar (original, preserved)
   ═══════════════════════════════════════════ */
const s = {
  navbar: {
    backgroundColor: 'var(--color-gray-900)',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    borderBottom: '1px solid rgba(255,255,255,0.06)',
  },
  inner: {
    maxWidth: 'var(--max-width)',
    margin: '0 auto',
    padding: '0 var(--space-6)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 'var(--navbar-height)',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    textDecoration: 'none',
    color: 'white',
  },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: 'var(--radius-md)',
    background: 'var(--color-primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: '1.125rem',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  desktopMenu: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-1)',
  },
  link: {
    color: 'var(--color-gray-400)',
    textDecoration: 'none',
    padding: '0.4rem 0.75rem',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.875rem',
    fontWeight: 500,
    transition: 'var(--transition-fast)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  linkActive: {
    color: 'white',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  linkLight: {
    color: 'var(--color-gray-300)',
    textDecoration: 'none',
    padding: '0.4rem 0.75rem',
    fontSize: '0.875rem',
    fontWeight: 500,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.12)',
    margin: '0 0.5rem',
  },
  userPill: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.25rem 0.75rem 0.25rem 0.25rem',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  userName: {
    color: 'var(--color-gray-200)',
    fontSize: '0.8125rem',
    fontWeight: 500,
    maxWidth: 120,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  roleBadge: {
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
    backgroundColor: 'var(--color-primary-light)',
    padding: '0.125rem 0.5rem',
    borderRadius: 'var(--radius-full)',
    textTransform: 'capitalize',
  },
  logoutBtn: {
    padding: '0.4rem 0.6rem',
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: 'var(--color-gray-400)',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.8125rem',
    transition: 'var(--transition-fast)',
  },
  ctaBtn: {
    padding: '0.45rem 1rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontSize: '0.8125rem',
    fontWeight: 600,
    textDecoration: 'none',
    transition: 'var(--transition-fast)',
  },
  mobileToggle: {
    display: 'none',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 4,
  },
  mobileDrawer: {
    padding: 'var(--space-4) var(--space-6) var(--space-6)',
    borderTop: '1px solid rgba(255,255,255,0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-1)',
  },
};

/* ═══════════════════════════════════════════
   Styles — Notification Bell & Panel
   ═══════════════════════════════════════════ */
const n = {
  /* Badge on bell icon */
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    backgroundColor: '#EF4444',
    color: 'white',
    fontSize: '0.625rem',
    fontWeight: 700,
    borderRadius: '9999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 4px',
    border: '2px solid var(--color-gray-900)',
    lineHeight: 1,
  },
  mobileBadge: {
    minWidth: 20,
    height: 20,
    backgroundColor: '#EF4444',
    color: 'white',
    fontSize: '0.6875rem',
    fontWeight: 700,
    borderRadius: '9999px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 5px',
    marginLeft: 'auto',
  },

  /* Panel anchor (positioned relative to navbar) */
  panelAnchor: {
    position: 'absolute',
    top: 'var(--navbar-height)',
    right: 'var(--space-6)',
    zIndex: 200,
  },

  /* Dropdown panel */
  panel: {
    width: 380,
    maxHeight: 480,
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xl)',
    border: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    animation: 'fadeIn 0.2s ease-out',
  },
  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 'var(--space-4) var(--space-5)',
    borderBottom: '1px solid var(--border-color)',
  },
  panelTitle: {
    margin: 0,
    fontSize: '0.9375rem',
    fontWeight: 600,
    color: 'var(--color-gray-800)',
  },
  panelActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
  },
  markAllBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--color-primary)',
    backgroundColor: 'var(--color-primary-light)',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
  },
  closeBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--color-gray-400)',
    borderRadius: 'var(--radius-sm)',
  },

  /* Scrollable list */
  panelList: {
    overflowY: 'auto',
    maxHeight: 400,
    flex: 1,
  },

  /* Single notification item */
  item: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--space-3)',
    padding: 'var(--space-3) var(--space-5)',
    borderBottom: '1px solid var(--color-gray-100)',
    transition: 'background-color 150ms ease',
    position: 'relative',
    cursor: 'default',
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 2,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
  },
  itemMsg: {
    margin: 0,
    fontSize: '0.8125rem',
    color: 'var(--color-gray-700)',
    lineHeight: 1.4,
    wordBreak: 'break-word',
  },
  itemTime: {
    fontSize: '0.6875rem',
    color: 'var(--color-gray-400)',
    marginTop: 3,
    display: 'flex',
    alignItems: 'center',
  },
  readBtn: {
    flexShrink: 0,
    padding: 4,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--color-gray-400)',
    borderRadius: 'var(--radius-sm)',
    transition: 'opacity 150ms ease',
    marginTop: 2,
  },
  unreadDot: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    width: 6,
    height: 6,
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary)',
  },

  /* Empty state */
  emptyState: {
    padding: 'var(--space-10)',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'var(--space-2)',
  },
  emptyText: {
    margin: 0,
    fontSize: '0.8125rem',
    color: 'var(--color-gray-400)',
  },
};

export default Navbar;

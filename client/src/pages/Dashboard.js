import React, { useState, useEffect, useMemo } from 'react';
import { dashboardService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import {
  FileText, Folder, Users, Share2, Link2, LinkIcon,
  Download, RefreshCw, Loader2, ShieldAlert, Clock,
  BarChart3, User, Mail, File, Filter, TrendingUp,
  ArrowRight, FileImage, FileVideo, FileArchive,
  FileSpreadsheet, ChevronDown, X,
} from 'lucide-react';

/* ───────────────────────────────────────────────
   Relative-time utility (no external dependency)
   ─────────────────────────────────────────────── */
const formatRelativeTime = (dateStr) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin} minute${diffMin !== 1 ? 's' : ''} ago`;
  if (diffHr < 24) return `${diffHr} hour${diffHr !== 1 ? 's' : ''} ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay} days ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/* ───────────────────────────────────────────────
   Time-freshness helper (for row highlighting)
   ─────────────────────────────────────────────── */
const getTimeFreshness = (dateStr) => {
  const diffMs = new Date() - new Date(dateStr);
  const diffHr = diffMs / (1000 * 60 * 60);
  if (diffHr <= 1) return 'recent';     // last hour
  if (diffHr <= 24) return 'today';     // today
  return 'older';                        // older
};

/* ───────────────────────────────────────────────
   File-type icon helper
   ─────────────────────────────────────────────── */
const getFileIcon = (mimeType, fileName) => {
  if (mimeType) {
    if (mimeType.startsWith('image/')) return FileImage;
    if (mimeType.startsWith('video/')) return FileVideo;
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar')) return FileArchive;
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) return FileSpreadsheet;
    if (mimeType.includes('pdf')) return FileText;
  }
  if (fileName) {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext)) return FileImage;
    if (['mp4', 'mov', 'avi', 'mkv'].includes(ext)) return FileVideo;
    if (['zip', 'rar', 'tar', 'gz', '7z'].includes(ext)) return FileArchive;
    if (['xls', 'xlsx', 'csv'].includes(ext)) return FileSpreadsheet;
    if (ext === 'pdf') return FileText;
  }
  return File;
};

/* ───────────────────────────────────────────────
   Insight summary — most downloaded file
   ─────────────────────────────────────────────── */
const InsightSummary = ({ logs }) => {
  const insight = useMemo(() => {
    if (!logs || logs.length === 0) return null;
    const counts = {};
    logs.forEach((l) => {
      const name = l.fileName || 'Unknown';
      if (name === 'Deleted File') return;
      counts[name] = (counts[name] || 0) + 1;
    });
    const entries = Object.entries(counts);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1] - a[1]);
    return { name: entries[0][0], count: entries[0][1] };
  }, [logs]);

  if (!insight) return null;

  return (
    <div style={act.insightBar}>
      <TrendingUp size={15} color="var(--color-primary)" />
      <span style={act.insightText}>
        Most downloaded: <strong>{insight.name}</strong> ({insight.count} download{insight.count !== 1 ? 's' : ''})
      </span>
    </div>
  );
};

/* ───────────────────────────────────────────────
   Activity Row
   ─────────────────────────────────────────────── */
const ActivityRow = ({ log }) => {
  const [hovered, setHovered] = useState(false);
  const freshness = getTimeFreshness(log.timestamp);
  const FileIcon = getFileIcon(log.mimeType, log.fileName);
  const isDeleted = log.fileName === 'Deleted File';

  const rowBg = hovered
    ? 'var(--color-gray-50)'
    : freshness === 'recent'
      ? '#F0FDF4'
      : 'transparent';

  const rowOpacity = freshness === 'older' ? 0.7 : 1;

  return (
    <tr
      style={{ ...act.tr, backgroundColor: rowBg, opacity: rowOpacity, transition: 'background-color 200ms ease, opacity 200ms ease' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <td style={act.td}>
        <div style={act.cellWithIcon}>
          <div style={act.avatar}>
            {(log.sharedBy || 'U').charAt(0).toUpperCase()}
          </div>
          <span style={act.cellPrimary}>{log.sharedBy || 'Unknown'}</span>
        </div>
      </td>
      <td style={act.td}>
        <div style={act.cellWithIcon}>
          <div style={{ ...act.fileIconWrap, backgroundColor: isDeleted ? '#FEE2E2' : '#EEF2FF' }}>
            <FileIcon size={14} color={isDeleted ? '#EF4444' : 'var(--color-primary)'} />
          </div>
          <span style={{ ...act.cellPrimary, ...(isDeleted ? { color: 'var(--color-gray-400)', fontStyle: 'italic' } : {}) }}>
            {log.fileName || 'Unknown'}
          </span>
        </div>
      </td>
      <td style={act.td}>
        <div style={act.cellWithIcon}>
          <Mail size={14} color="var(--color-gray-400)" />
          <span style={act.cellSecondary}>
            {log.recipientEmails && log.recipientEmails.length > 0
              ? log.recipientEmails.join(', ')
              : 'Unknown'}
          </span>
        </div>
      </td>
      <td style={act.td}>
        <div style={act.cellWithIcon}>
          <Clock size={13} color="var(--color-gray-400)" />
          <span style={act.timestamp} title={new Date(log.timestamp).toLocaleString()}>
            {formatRelativeTime(log.timestamp)}
          </span>
          {freshness === 'recent' && <span style={act.liveDot} />}
        </div>
      </td>
    </tr>
  );
};

/* ───────────────────────────────────────────────
   Filter Bar
   ─────────────────────────────────────────────── */
const FilterBar = ({ logs, userFilter, setUserFilter, docFilter, setDocFilter }) => {
  const users = useMemo(() => {
    const set = new Set();
    (logs || []).forEach((l) => { if (l.sharedBy && l.sharedBy !== 'Unknown') set.add(l.sharedBy); });
    return Array.from(set).sort();
  }, [logs]);

  const docs = useMemo(() => {
    const set = new Set();
    (logs || []).forEach((l) => { if (l.fileName && l.fileName !== 'Unknown' && l.fileName !== 'Deleted File') set.add(l.fileName); });
    return Array.from(set).sort();
  }, [logs]);

  const hasFilters = userFilter || docFilter;

  return (
    <div style={act.filterBar}>
      <Filter size={15} color="var(--color-gray-400)" />
      <div style={act.selectWrap}>
        <select
          style={act.select}
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
        >
          <option value="">All Users</option>
          {users.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
        <ChevronDown size={14} style={act.selectArrow} />
      </div>
      <div style={act.selectWrap}>
        <select
          style={act.select}
          value={docFilter}
          onChange={(e) => setDocFilter(e.target.value)}
        >
          <option value="">All Documents</option>
          {docs.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <ChevronDown size={14} style={act.selectArrow} />
      </div>
      {hasFilters && (
        <button
          style={act.clearBtn}
          onClick={() => { setUserFilter(''); setDocFilter(''); }}
        >
          <X size={13} /> Clear
        </button>
      )}
    </div>
  );
};

/* ───────────────────────────────────────────────
   Main Dashboard
   ─────────────────────────────────────────────── */
const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [userFilter, setUserFilter] = useState('');
  const [docFilter, setDocFilter] = useState('');

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAllowed = user?.role === 'admin';

  useEffect(() => {
    if (isAllowed) fetchDashboard();
  }, [isAllowed]);

  const fetchDashboard = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const response = await dashboardService.getDashboard();
      setData(response.data.data || response.data);
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredLogs = useMemo(() => {
    if (!data?.recentAccessLogs) return [];
    return data.recentAccessLogs.filter((log) => {
      if (userFilter && log.sharedBy !== userFilter) return false;
      if (docFilter && log.fileName !== docFilter) return false;
      return true;
    });
  }, [data, userFilter, docFilter]);

  if (!isAllowed) {
    return (
      <div style={s.page}>
        <div style={s.emptyCard}>
          <ShieldAlert size={48} color="var(--color-gray-300)" />
          <h2 style={s.emptyTitle}>Access Denied</h2>
          <p style={s.emptyText}>Only organization owners can view the dashboard.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={s.page}>
        <div style={s.loadingWrap}>
          <Loader2 size={32} color="var(--color-primary)" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ color: 'var(--color-gray-500)', marginTop: 'var(--space-4)' }}>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={s.page}>
        <div style={s.alert}>{error}</div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Files', value: data.totalFiles, Icon: FileText, color: '#4F46E5', bg: '#EEF2FF' },
    { label: 'Folders', value: data.totalFolders, Icon: Folder, color: '#7C3AED', bg: '#EDE9FE' },
    { label: 'Team Members', value: data.totalUsers, Icon: Users, color: '#0891B2', bg: '#CFFAFE' },
    { label: 'Total Shares', value: data.totalShares, Icon: Share2, color: '#059669', bg: '#D1FAE5' },
    { label: 'Active Links', value: data.activeLinks, Icon: Link2, color: '#D97706', bg: '#FEF3C7' },
    { label: 'Expired Links', value: data.expiredLinks, Icon: LinkIcon, color: '#DC2626', bg: '#FEE2E2' },
    { label: 'Downloads', value: data.totalDownloads, Icon: Download, color: '#EA580C', bg: '#FFF7ED' },
  ];

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.headerRow}>
            <BarChart3 size={24} color="var(--color-primary)" />
            <h1 style={s.title}>Dashboard</h1>
          </div>
          <p style={s.subtitle}>
            Organization overview{user?.organizationName ? ` \u2014 ${user.organizationName}` : ''}
          </p>
        </div>
        <button
          onClick={() => fetchDashboard(true)}
          disabled={refreshing}
          style={s.refreshBtn}
        >
          <RefreshCw size={16} style={refreshing ? { animation: 'spin 1s linear infinite' } : {}} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Stat Cards */}
      <div style={s.grid}>
        {statCards.map((card) => (
          <div key={card.label} style={s.statCard}>
            <div style={s.statTop}>
              <span style={s.statLabel}>{card.label}</span>
              <div style={{ ...s.statIcon, backgroundColor: card.bg, color: card.color }}>
                <card.Icon size={18} />
              </div>
            </div>
            <p style={{ ...s.statValue, color: card.color }}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Recent Download Activity */}
      <div style={act.card}>
        {/* Header */}
        <div style={act.header}>
          <div style={act.headerLeft}>
            <div style={act.headerIconWrap}>
              <Clock size={18} color="var(--color-primary)" />
            </div>
            <div>
              <h3 style={act.title}>Recent Download Activity</h3>
              <p style={act.subtitle}>
                {filteredLogs.length} activit{filteredLogs.length === 1 ? 'y' : 'ies'}
                {(userFilter || docFilter) ? ' (filtered)' : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Insight */}
        <InsightSummary logs={data.recentAccessLogs} />

        {/* Filter Bar */}
        {data.recentAccessLogs && data.recentAccessLogs.length > 0 && (
          <FilterBar
            logs={data.recentAccessLogs}
            userFilter={userFilter}
            setUserFilter={setUserFilter}
            docFilter={docFilter}
            setDocFilter={setDocFilter}
          />
        )}

        {/* Table */}
        {filteredLogs.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={act.table}>
              <thead>
                <tr>
                  <th style={act.th}><User size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />Shared By</th>
                  <th style={act.th}><File size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />Document</th>
                  <th style={act.th}><Mail size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />Downloaded By</th>
                  <th style={act.th}><Clock size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />When</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log, idx) => (
                  <ActivityRow key={idx} log={log} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={act.emptyTable}>
            <Download size={32} color="var(--color-gray-300)" />
            <p style={{ margin: 'var(--space-3) 0 0', color: 'var(--color-gray-400)' }}>
              {(userFilter || docFilter) ? 'No activity matches your filters' : 'No download activity yet'}
            </p>
          </div>
        )}

        {/* View All CTA */}
        {filteredLogs.length > 0 && (
          <div style={act.ctaWrap}>
            <button style={act.ctaBtn}>
              View Full Activity <ArrowRight size={15} style={{ marginLeft: 6 }} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════
   Styles — General (kept from original)
   ═══════════════════════════════════════════════ */
const s = {
  page: {
    maxWidth: 'var(--max-width)',
    margin: '0 auto',
    padding: 'var(--space-8) var(--space-6)',
    minHeight: 'calc(100vh - var(--navbar-height))',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 'var(--space-8)',
    flexWrap: 'wrap',
    gap: 'var(--space-4)',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    marginBottom: 'var(--space-1)',
  },
  title: {
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--color-gray-900)',
    letterSpacing: '-0.02em',
    margin: 0,
  },
  subtitle: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
    margin: 0,
  },
  refreshBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.5rem 1rem',
    backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-700)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    fontSize: '0.8125rem',
    fontWeight: 500,
    transition: 'var(--transition-fast)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: 'var(--space-4)',
    marginBottom: 'var(--space-8)',
  },
  statCard: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)',
    padding: 'var(--space-5)',
    transition: 'var(--transition-base)',
    boxShadow: 'var(--shadow-xs)',
  },
  statTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 'var(--space-3)',
  },
  statLabel: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    color: 'var(--color-gray-500)',
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: '1.875rem',
    fontWeight: 700,
    margin: 0,
    letterSpacing: '-0.02em',
  },
  loadingWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
  },
  alert: {
    backgroundColor: 'var(--color-error-light)',
    color: 'var(--color-error-dark)',
    padding: 'var(--space-4)',
    borderRadius: 'var(--radius-md)',
    maxWidth: 500,
    margin: '0 auto',
  },
  emptyCard: {
    textAlign: 'center',
    padding: 'var(--space-12)',
  },
  emptyTitle: {
    fontSize: '1.25rem',
    fontWeight: 600,
    color: 'var(--color-gray-700)',
    marginTop: 'var(--space-4)',
    marginBottom: 'var(--space-2)',
  },
  emptyText: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
  },
};

/* ═══════════════════════════════════════════════
   Styles — Activity Table (new)
   ═══════════════════════════════════════════════ */
const act = {
  card: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-sm)',
  },
  header: {
    padding: 'var(--space-5) var(--space-6)',
    borderBottom: '1px solid var(--border-color)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
  },
  headerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--color-primary-light)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    margin: 0,
    fontSize: '0.9375rem',
    fontWeight: 600,
    color: 'var(--color-gray-800)',
  },
  subtitle: {
    margin: 0,
    fontSize: '0.75rem',
    color: 'var(--color-gray-400)',
    marginTop: 2,
  },

  /* Insight */
  insightBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: 'var(--space-3) var(--space-6)',
    backgroundColor: '#FAFBFF',
    borderBottom: '1px solid var(--border-color)',
  },
  insightText: {
    fontSize: '0.8125rem',
    color: 'var(--color-gray-600)',
  },

  /* Filter */
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    padding: 'var(--space-3) var(--space-6)',
    borderBottom: '1px solid var(--border-color)',
    backgroundColor: 'var(--color-gray-50)',
    flexWrap: 'wrap',
  },
  selectWrap: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
  },
  select: {
    appearance: 'none',
    padding: '6px 28px 6px 10px',
    fontSize: '0.8125rem',
    color: 'var(--color-gray-700)',
    backgroundColor: 'white',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    minWidth: 140,
  },
  selectArrow: {
    position: 'absolute',
    right: 8,
    pointerEvents: 'none',
    color: 'var(--color-gray-400)',
  },
  clearBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 10px',
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--color-error)',
    backgroundColor: 'var(--color-error-light)',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
  },

  /* Table */
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    padding: 'var(--space-3) var(--space-6)',
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: 'var(--color-gray-500)',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    backgroundColor: 'var(--color-gray-50)',
    borderBottom: '1px solid var(--border-color)',
    whiteSpace: 'nowrap',
  },
  tr: {
    borderBottom: '1px solid var(--color-gray-100)',
    cursor: 'default',
  },
  td: {
    padding: 'var(--space-4) var(--space-6)',
    fontSize: '0.875rem',
    color: 'var(--color-gray-700)',
    verticalAlign: 'middle',
  },
  cellWithIcon: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.75rem',
    fontWeight: 700,
    flexShrink: 0,
    letterSpacing: '0.02em',
  },
  fileIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cellPrimary: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    color: 'var(--color-gray-800)',
  },
  cellSecondary: {
    fontSize: '0.8125rem',
    color: 'var(--color-gray-600)',
    wordBreak: 'break-word',
  },
  timestamp: {
    color: 'var(--color-gray-500)',
    fontSize: '0.8125rem',
    whiteSpace: 'nowrap',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    backgroundColor: 'var(--color-success)',
    display: 'inline-block',
    marginLeft: 4,
    animation: 'pulse 2s ease-in-out infinite',
  },
  emptyTable: {
    padding: 'var(--space-12)',
    textAlign: 'center',
  },

  /* CTA */
  ctaWrap: {
    padding: 'var(--space-4) var(--space-6)',
    borderTop: '1px solid var(--border-color)',
    display: 'flex',
    justifyContent: 'center',
  },
  ctaBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '8px 20px',
    fontSize: '0.8125rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
    backgroundColor: 'var(--color-primary-light)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
};

export default Dashboard;

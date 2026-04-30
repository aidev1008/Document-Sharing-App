import React, { useState, useEffect } from 'react';
import { allowedRecipientService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import {
  ShieldCheck, Plus, Trash2, Globe, Mail, AlertCircle,
  CheckCircle2, X, Loader2, ShieldAlert, Search,
} from 'lucide-react';

const AllowedRecipients = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState('domain');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAllowed = user?.role === 'admin';

  useEffect(() => {
    if (isAllowed) fetchEntries();
  }, [isAllowed]);

  const fetchEntries = async () => {
    try {
      setLoading(true);
      const res = await allowedRecipientService.getAll();
      setEntries(res.data.data || []);
    } catch {
      setError('Failed to load allowed recipients');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) { setError('Please enter a value'); return; }

    if (type === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmed)) { setError('Invalid email format'); return; }
    }
    if (type === 'domain') {
      const clean = trimmed.replace(/^@/, '');
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z]{2,})+$/.test(clean)) {
        setError('Invalid domain format (e.g. abc.com)');
        return;
      }
    }

    setAdding(true); setError(''); setSuccess('');
    try {
      const res = await allowedRecipientService.add(type, trimmed);
      setEntries((prev) => [...prev, res.data.data]);
      setValue('');
      setSuccess(`${type === 'domain' ? 'Domain' : 'Email'} added successfully`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to add entry');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this entry?')) return;
    try {
      await allowedRecipientService.remove(id);
      setEntries((prev) => prev.filter((e) => e._id !== id));
      setSuccess('Entry removed');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Failed to remove entry');
    }
  };

  const filtered = entries.filter((e) =>
    e.value.toLowerCase().includes(search.toLowerCase())
  );
  const domains = filtered.filter((e) => e.type === 'domain');
  const emails = filtered.filter((e) => e.type === 'email');

  if (!isAllowed) {
    return (
      <div style={s.page}>
        <div style={s.empty}>
          <ShieldAlert size={48} color="var(--color-gray-300)" />
          <h2 style={s.emptyTitle}>Access Denied</h2>
          <p style={s.emptyText}>Only owners and admins can manage recipient restrictions.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.headerRow}>
        <ShieldCheck size={24} color="var(--color-primary)" />
        <h1 style={s.title}>Allowed Recipients</h1>
      </div>
      <p style={s.subtitle}>
        Control which domains and emails can receive shared files.
        {entries.length === 0 && !loading && (
          <span style={{ color: 'var(--color-warning-dark)', fontWeight: 500 }}>
            {' '}No restrictions configured — all emails are currently allowed.
          </span>
        )}
      </p>

      {/* Alerts */}
      {error && (
        <div style={s.alert}>
          <AlertCircle size={16} />
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={() => setError('')} style={s.alertClose}><X size={16} /></button>
        </div>
      )}
      {success && (
        <div style={s.successAlert}>
          <CheckCircle2 size={16} />
          <span style={{ flex: 1 }}>{success}</span>
          <button onClick={() => setSuccess('')} style={s.alertClose}><X size={16} /></button>
        </div>
      )}

      {/* Add Form */}
      <div style={s.card}>
        <form onSubmit={handleAdd} style={s.addForm}>
          <div style={s.typeToggle}>
            <button
              type="button"
              onClick={() => setType('domain')}
              style={{
                ...s.toggleBtn,
                ...(type === 'domain' ? s.toggleActive : {}),
              }}
            >
              <Globe size={14} /> Domain
            </button>
            <button
              type="button"
              onClick={() => setType('email')}
              style={{
                ...s.toggleBtn,
                ...(type === 'email' ? s.toggleActive : {}),
              }}
            >
              <Mail size={14} /> Email
            </button>
          </div>
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={type === 'domain' ? 'abc.com' : 'user@example.com'}
            style={s.input}
          />
          <button
            type="submit"
            disabled={adding || !value.trim()}
            style={{
              ...s.addBtn,
              opacity: (adding || !value.trim()) ? 0.5 : 1,
              cursor: (adding || !value.trim()) ? 'not-allowed' : 'pointer',
            }}
          >
            {adding ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={16} />}
            Add
          </button>
        </form>
      </div>

      {/* Search */}
      {entries.length > 5 && (
        <div style={s.searchWrap}>
          <Search size={16} color="var(--color-gray-400)" style={{ position: 'absolute', left: 12, top: 10 }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries..."
            style={s.searchInput}
          />
        </div>
      )}

      {/* List */}
      {loading ? (
        <div style={s.loadingWrap}>
          <Loader2 size={28} color="var(--color-primary)" style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      ) : entries.length === 0 ? (
        <div style={s.emptyCard}>
          <ShieldCheck size={36} color="var(--color-gray-300)" />
          <p style={s.emptyCardText}>No restrictions yet. Add a domain or email to get started.</p>
        </div>
      ) : (
        <>
          {/* Domains */}
          {domains.length > 0 && (
            <div style={s.section}>
              <h3 style={s.sectionTitle}>
                <Globe size={16} color="var(--color-primary)" /> Allowed Domains ({domains.length})
              </h3>
              <div style={s.list}>
                {domains.map((entry) => (
                  <div key={entry._id} style={s.listItem}>
                    <div style={{ ...s.typeBadge, backgroundColor: '#EEF2FF', color: 'var(--color-primary)' }}>
                      <Globe size={13} />
                    </div>
                    <span style={s.listValue}>@{entry.value}</span>
                    <span style={s.listHint}>All emails from this domain are allowed</span>
                    <button onClick={() => handleDelete(entry._id)} style={s.deleteBtn} title="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Emails */}
          {emails.length > 0 && (
            <div style={s.section}>
              <h3 style={s.sectionTitle}>
                <Mail size={16} color="#EA580C" /> Allowed Emails ({emails.length})
              </h3>
              <div style={s.list}>
                {emails.map((entry) => (
                  <div key={entry._id} style={s.listItem}>
                    <div style={{ ...s.typeBadge, backgroundColor: '#FFF7ED', color: '#EA580C' }}>
                      <Mail size={13} />
                    </div>
                    <span style={s.listValue}>{entry.value}</span>
                    <span style={s.listHint}>Specific email allowed</span>
                    <button onClick={() => handleDelete(entry._id)} style={s.deleteBtn} title="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {search && filtered.length === 0 && (
            <p style={{ textAlign: 'center', color: 'var(--color-gray-400)', padding: 'var(--space-6)' }}>
              No entries match "{search}"
            </p>
          )}
        </>
      )}
    </div>
  );
};

const s = {
  page: {
    maxWidth: 'var(--max-width-narrow)',
    margin: '0 auto',
    padding: 'var(--space-8) var(--space-6)',
    minHeight: 'calc(100vh - var(--navbar-height))',
  },
  headerRow: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-1)',
  },
  title: { fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-gray-900)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-gray-500)', fontSize: '0.9375rem', margin: '0 0 var(--space-6) 0', lineHeight: 1.5 },
  alert: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    backgroundColor: 'var(--color-error-light)', color: 'var(--color-error-dark)',
    padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)', fontSize: '0.875rem',
  },
  successAlert: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    backgroundColor: 'var(--color-success-light)', color: 'var(--color-success-dark)',
    padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)', fontSize: '0.875rem',
  },
  alertClose: { background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 2, display: 'flex' },

  /* Add form */
  card: {
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)', padding: 'var(--space-5)',
    boxShadow: 'var(--shadow-xs)', marginBottom: 'var(--space-6)',
  },
  addForm: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap',
  },
  typeToggle: {
    display: 'flex', borderRadius: 'var(--radius-md)', overflow: 'hidden',
    border: '1px solid var(--border-color)',
  },
  toggleBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
    padding: '0.5rem 0.875rem', fontSize: '0.8125rem', fontWeight: 500,
    border: 'none', cursor: 'pointer', transition: 'var(--transition-fast)',
    backgroundColor: 'var(--bg-card)', color: 'var(--color-gray-500)',
  },
  toggleActive: {
    backgroundColor: 'var(--color-primary)', color: 'white',
  },
  input: {
    flex: 1, minWidth: 180, padding: '0.55rem 0.75rem',
    border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontFamily: 'inherit', boxSizing: 'border-box',
    transition: 'var(--transition-fast)',
  },
  addBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
    padding: '0.55rem 1.25rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontWeight: 600, fontSize: '0.875rem', whiteSpace: 'nowrap',
  },

  /* Search */
  searchWrap: {
    position: 'relative', marginBottom: 'var(--space-4)',
  },
  searchInput: {
    width: '100%', padding: '0.55rem 0.75rem 0.55rem 36px',
    border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    fontSize: '0.875rem', fontFamily: 'inherit', boxSizing: 'border-box',
    backgroundColor: 'var(--bg-card)',
  },

  /* Sections */
  section: { marginBottom: 'var(--space-6)' },
  sectionTitle: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-gray-700)',
    marginBottom: 'var(--space-3)', textTransform: 'uppercase', letterSpacing: '0.04em',
  },
  list: {
    display: 'flex', flexDirection: 'column', gap: 'var(--space-2)',
  },
  listItem: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    padding: 'var(--space-3) var(--space-4)',
    backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', transition: 'var(--transition-fast)',
  },
  typeBadge: {
    width: 30, height: 30, borderRadius: 'var(--radius-sm)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  listValue: {
    fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-gray-800)',
    fontFamily: 'var(--font-mono)',
  },
  listHint: {
    flex: 1, fontSize: '0.75rem', color: 'var(--color-gray-400)', textAlign: 'right',
  },
  deleteBtn: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--color-gray-400)', padding: 4, display: 'flex',
    borderRadius: 'var(--radius-sm)', transition: 'var(--transition-fast)',
  },

  /* States */
  loadingWrap: {
    display: 'flex', justifyContent: 'center', padding: 'var(--space-10)',
  },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', minHeight: 300, padding: 'var(--space-8)',
  },
  emptyTitle: { fontSize: '1.25rem', fontWeight: 600, color: 'var(--color-gray-700)', marginTop: 'var(--space-4)', marginBottom: 'var(--space-2)' },
  emptyText: { color: 'var(--color-gray-500)', fontSize: '0.9375rem' },
  emptyCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    padding: 'var(--space-10)', backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xs)',
  },
  emptyCardText: { color: 'var(--color-gray-400)', fontSize: '0.875rem', marginTop: 'var(--space-3)' },
};

export default AllowedRecipients;

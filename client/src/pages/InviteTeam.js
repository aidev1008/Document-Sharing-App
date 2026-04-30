import React, { useState, useEffect } from 'react';
import { inviteService, userService } from '../services/api';
import { copyToClipboard } from '../utils/clipboard';
import { cleanMessage } from '../utils/cleanMessage';
import {
  Users, Mail, Send, Copy, X, ShieldAlert, UserPlus,
  CheckCircle2, AlertCircle, Clock, Loader2, UserCheck, Info,
  FileText, FileBox, User as UserIcon,
} from 'lucide-react';

// Feature flag: invite UI is hidden in the simplified product.
// Backend APIs are intact; flip this to true to restore the UI.
const SHOW_INVITE_UI = false;

const InviteTeam = () => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [invitations, setInvitations] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Admin "Create User" form state — direct provisioning, no token / email link.
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    const name = newUserName.trim();
    const emailVal = newUserEmail.trim().toLowerCase();
    if (!name || !emailVal) { setError('Please provide both a name and an email.'); return; }
    setCreatingUser(true);
    try {
      const response = await userService.createUser(name, emailVal);
      const data = response.data?.data || response.data;
      setSuccess(
        `${data.name} (${data.email}) was added. They can sign in with this email and will be prompted to set a password on first login.`
      );
      setNewUserName(''); setNewUserEmail('');
      fetchMembers();
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to create user');
    } finally {
      setCreatingUser(false);
    }
  };

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAllowed = user?.role === 'admin';
  const isOwner = user?.role === 'admin';

  useEffect(() => {
    if (isAllowed) {
      if (SHOW_INVITE_UI) fetchInvitations();
      fetchMembers();
    }
  }, [isAllowed]);

  const fetchInvitations = async () => {
    try {
      const response = await inviteService.getInvitations();
      setInvitations(response.data.data || []);
    } catch (err) { console.log('Could not load invitations'); }
  };

  const fetchMembers = async () => {
    try {
      // Enriched endpoint: returns each member with the documents shared
      // explicitly with their email (active, non-expired shares only).
      const response = await inviteService.getMembersWithShares();
      setMembers(response.data.data || []);
    } catch (err) { console.log('Could not load members'); }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!email.trim()) { setError('Please enter an email address'); return; }
    setLoading(true);
    try {
      const response = await inviteService.createInvite({ email: email.trim(), role });
      const data = response.data.data || response.data;
      setSuccess(`Invitation sent to ${data.email} as ${data.role}`);
      setEmail(''); setRole('user');
      fetchInvitations();
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to send invitation');
    } finally { setLoading(false); }
  };

  const handleRevoke = async (inviteId) => {
    if (!window.confirm('Revoke this invitation?')) return;
    try {
      await inviteService.revokeInvite(inviteId);
      setInvitations(invitations.filter((inv) => inv._id !== inviteId));
      setSuccess('Invitation revoked');
    } catch (err) { setError('Failed to revoke invitation'); }
  };

  const handleCopyLink = async (token) => {
    const link = `${window.location.origin}/accept-invite/${token}`;
    const ok = await copyToClipboard(link);
    if (ok) {
      setSuccess('Invite link copied!');
      setTimeout(() => setSuccess(''), 2000);
    } else {
      setError('Could not copy automatically — please copy the link manually.');
    }
  };

  if (!isAllowed) {
    return (
      <div style={s.page}>
        <div style={s.empty}>
          <ShieldAlert size={48} color="var(--color-gray-300)" />
          <h2 style={s.emptyTitle}>Access Denied</h2>
          <p style={s.emptyText}>Only owners and admins can manage team invitations.</p>
        </div>
      </div>
    );
  }

  const pendingInvites = invitations.filter((inv) => inv.status === 'pending');

  const roleColors = {
    admin: { bg: '#EDE9FE', color: '#7C3AED' },
    user: { bg: 'var(--color-gray-100)', color: 'var(--color-gray-600)' },
    owner: { bg: 'var(--color-warning-light)', color: 'var(--color-warning-dark)' },
  };

  return (
    <div style={s.page}>
      <div style={s.headerRow}>
        <Users size={24} color="var(--color-primary)" />
        <h1 style={s.title}>Team</h1>
      </div>
      <p style={s.subtitle}>
        Manage your organization{user?.organizationName ? ` \u2014 ${user.organizationName}` : ''}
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

      {/* Admin: Create User — direct provisioning. The new user signs in with
          this email and is redirected to /set-password on first login. */}
      <div style={s.card}>
        <div style={s.cardHeader}>
          <UserPlus size={18} color="var(--color-gray-600)" />
          <h3 style={s.cardTitle}>Add a member</h3>
        </div>
        <form onSubmit={handleCreateUser} style={s.form}>
          <div style={s.inputGroup}>
            <UserIcon size={18} color="var(--color-gray-400)" style={s.inputIcon} />
            <input
              type="text"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="Full name"
              style={s.input}
              disabled={creatingUser}
            />
          </div>
          <div style={s.inputGroup}>
            <Mail size={18} color="var(--color-gray-400)" style={s.inputIcon} />
            <input
              type="email"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="colleague@example.com"
              style={s.input}
              disabled={creatingUser}
            />
          </div>
          <button
            type="submit"
            disabled={creatingUser}
            style={{
              ...s.inviteBtn,
              opacity: creatingUser ? 0.6 : 1,
              cursor: creatingUser ? 'not-allowed' : 'pointer',
            }}
          >
            {creatingUser
              ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Creating...</>
              : <><UserPlus size={16} /> Create User</>}
          </button>
        </form>
        <div style={s.roleInfo}>
          <Info size={16} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
          <p style={{ margin: 0, color: 'var(--color-gray-600)', fontSize: '0.8125rem', lineHeight: 1.5 }}>
            New users join your organization with the <strong>user</strong> role. They sign in with their
            email and set their own password on first login. Share the login URL with them out of band.
          </p>
        </div>
      </div>

      {/* Invite Form (hidden in simplified product) */}
      {SHOW_INVITE_UI && (isOwner ? (
        <div style={s.card}>
          <div style={s.cardHeader}>
            <UserPlus size={18} color="var(--color-gray-600)" />
            <h3 style={s.cardTitle}>Invite Team Member</h3>
          </div>
          <form onSubmit={handleInvite} style={s.form}>
            <div style={s.inputGroup}>
              <Mail size={18} color="var(--color-gray-400)" style={s.inputIcon} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com"
                style={s.input}
                disabled={loading}
              />
            </div>
            <select value={role} onChange={(e) => setRole(e.target.value)} style={s.select} disabled={loading}>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" disabled={loading} style={{
              ...s.inviteBtn,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}>
              {loading ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
                : <><Send size={16} /> Send Invite</>}
            </button>
          </form>

          <div style={s.roleInfo}>
            <Info size={16} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <p style={s.roleInfoLabel}>Role permissions:</p>
              <div style={s.roleList}>
                <span><strong>Admin</strong> — Full access, manage team</span>
                <span><strong>Editor</strong> — Upload, manage own files, create shares</span>
                <span><strong>Viewer</strong> — Read-only access</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={s.card}>
          <p style={{ margin: 0, color: 'var(--color-gray-500)', fontSize: '0.9375rem' }}>
            Only the organization owner can invite new members.
          </p>
        </div>
      ))}

      {/* Pending invitations (hidden in simplified product) */}
      {SHOW_INVITE_UI && pendingInvites.length > 0 && (
        <div style={s.sectionBlock}>
          <h3 style={s.sectionTitle}>
            <Clock size={16} color="var(--color-warning)" />
            Pending Invitations ({pendingInvites.length})
          </h3>
          <div style={s.list}>
            {pendingInvites.map((inv) => {
              const daysLeft = Math.max(0, Math.ceil((new Date(inv.expiresAt) - new Date()) / (1000 * 60 * 60 * 24)));
              const rc = roleColors[inv.role] || roleColors.user;
              return (
                <div key={inv._id} style={s.listItem}>
                  <div style={s.avatar}>{inv.email.charAt(0).toUpperCase()}</div>
                  <div style={{ flex: 1 }}>
                    <p style={s.itemEmail}>{inv.email}</p>
                    <div style={s.itemMeta}>
                      <span style={{ ...s.roleBadge, backgroundColor: rc.bg, color: rc.color }}>{inv.role}</span>
                      <span>Expires in {daysLeft}d</span>
                      <span>by {inv.invitedBy}</span>
                    </div>
                  </div>
                  {isOwner && (
                    <div style={s.itemActions}>
                      <button onClick={() => handleCopyLink(inv.token)} style={s.iconBtn} title="Copy invite link">
                        <Copy size={15} />
                      </button>
                      <button onClick={() => handleRevoke(inv._id)} style={s.revokeBtn} title="Revoke">
                        <X size={15} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All Org Members */}
      {members.length > 0 && (
        <div style={s.sectionBlock}>
          <h3 style={s.sectionTitle}>
            <UserCheck size={16} color="var(--color-success)" />
            Active Members ({members.length})
          </h3>
          <div style={s.list}>
            {members.map((member) => {
              const rc = roleColors[member.role] || roleColors.user;
              const docs = member.sharedDocuments || [];
              const isOwnerRow = member.role === 'admin';
              return (
                <div key={member._id} style={s.memberCard}>
                  <div style={s.memberHeader}>
                    <div style={{ ...s.avatar, backgroundColor: 'var(--color-success)', color: 'white' }}>
                      {(member.name || member.email).charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={s.itemEmail}>{member.name || member.email}</p>
                      <p style={s.itemEmailSub}>{member.email}</p>
                      <div style={s.itemMeta}>
                        <span style={{ ...s.roleBadge, backgroundColor: rc.bg, color: rc.color }}>{member.role}</span>
                        <span>Joined {new Date(member.joinedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <span style={s.joinedBadge}><CheckCircle2 size={14} /> Joined</span>
                  </div>

                  {/* Per-member shared documents */}
                  <div style={s.docsBlock}>
                    <div style={s.docsHeader}>
                      <FileBox size={14} color="var(--color-gray-500)" />
                      <span style={s.docsHeaderText}>
                        {isOwnerRow
                          ? 'Workspace owner — has access to all documents'
                          : `Shared documents (${docs.length})`}
                      </span>
                    </div>
                    {!isOwnerRow && (
                      docs.length === 0 ? (
                        <p style={s.docsEmpty}>No documents shared with this user yet.</p>
                      ) : (
                        <ul style={s.docsList}>
                          {docs.map((d) => (
                            <li key={d._id} style={s.docItem}>
                              <FileText size={14} color="var(--color-primary)" style={{ flexShrink: 0 }} />
                              <span style={s.docName} title={d.name}>{d.name}</span>
                              <span style={s.docMeta}>
                                {new Date(d.sharedAt).toLocaleDateString()}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {members.length === 0 && (
        <div style={s.empty}>
          <Users size={48} color="var(--color-gray-300)" />
          <h3 style={s.emptyTitle}>No team members yet</h3>
          <p style={s.emptyText}>
            {SHOW_INVITE_UI
              ? 'Invite your first team member above.'
              : 'Team members will appear here once they join.'}
          </p>
        </div>
      )}
    </div>
  );
};

const s = {
  page: { maxWidth: 'var(--max-width-narrow)', margin: '0 auto', padding: 'var(--space-8) var(--space-6)', minHeight: 'calc(100vh - var(--navbar-height))' },
  headerRow: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-1)' },
  title: { fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-gray-900)', margin: 0, letterSpacing: '-0.02em' },
  subtitle: { color: 'var(--color-gray-500)', fontSize: '0.9375rem', margin: '0 0 var(--space-6) 0' },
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
  card: {
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)', padding: 'var(--space-5)',
    boxShadow: 'var(--shadow-xs)', marginBottom: 'var(--space-6)',
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' },
  cardTitle: { margin: 0, fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-gray-800)' },
  form: { display: 'flex', gap: 'var(--space-3)', alignItems: 'stretch', flexWrap: 'wrap' },
  inputGroup: { position: 'relative', display: 'flex', alignItems: 'center', flex: 1, minWidth: 200 },
  inputIcon: { position: 'absolute', left: 12, pointerEvents: 'none' },
  input: {
    width: '100%', padding: '0.65rem 0.75rem 0.65rem 2.5rem',
    border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontFamily: 'inherit', boxSizing: 'border-box',
    transition: 'var(--transition-fast)',
  },
  select: {
    padding: '0.65rem 0.75rem', border: '1.5px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontFamily: 'inherit',
    backgroundColor: 'var(--bg-card)', cursor: 'pointer', minWidth: 110,
  },
  inviteBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    padding: '0.65rem 1.25rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap',
    transition: 'var(--transition-fast)',
  },
  roleInfo: {
    display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)',
    padding: 'var(--space-3) var(--space-4)', backgroundColor: 'var(--color-primary-light)',
    borderRadius: 'var(--radius-md)',
  },
  roleInfoLabel: { margin: '0 0 var(--space-1) 0', fontWeight: 600, fontSize: '0.8125rem', color: 'var(--color-gray-700)' },
  roleList: { display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', fontSize: '0.8125rem', color: 'var(--color-gray-600)' },
  sectionBlock: { marginTop: 'var(--space-6)' },
  sectionTitle: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-gray-800)',
    marginBottom: 'var(--space-3)',
  },
  list: {
    backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-xs)',
  },
  listItem: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    padding: 'var(--space-4) var(--space-5)',
    borderBottom: '1px solid var(--color-gray-100)',
    transition: 'var(--transition-fast)',
  },
  memberCard: {
    borderBottom: '1px solid var(--color-gray-100)',
    padding: 'var(--space-4) var(--space-5)',
  },
  memberHeader: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
  },
  docsBlock: {
    marginTop: 'var(--space-3)',
    marginLeft: 48,
    paddingLeft: 'var(--space-3)',
    borderLeft: '2px solid var(--color-gray-100)',
  },
  docsHeader: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    marginBottom: 'var(--space-2)',
  },
  docsHeaderText: {
    fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-gray-500)',
    textTransform: 'uppercase', letterSpacing: '0.04em',
  },
  docsEmpty: {
    margin: 0, fontSize: '0.8125rem', color: 'var(--color-gray-400)', fontStyle: 'italic',
  },
  docsList: {
    listStyle: 'none', margin: 0, padding: 0,
    display: 'flex', flexDirection: 'column', gap: 'var(--space-1)',
  },
  docItem: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    padding: '0.35rem 0.5rem', borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--color-gray-50)',
    fontSize: '0.8125rem',
  },
  docName: {
    flex: 1, color: 'var(--color-gray-800)', fontWeight: 500,
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  },
  docMeta: {
    fontSize: '0.75rem', color: 'var(--color-gray-500)', flexShrink: 0,
  },
  avatar: {
    width: 36, height: 36, borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary)', color: 'white',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '0.875rem', fontWeight: 700, flexShrink: 0,
  },
  itemEmail: { margin: 0, fontWeight: 600, fontSize: '0.9375rem', color: 'var(--color-gray-800)' },
  itemEmailSub: { margin: '0 0 var(--space-1) 0', fontSize: '0.8125rem', color: 'var(--color-gray-500)' },
  itemMeta: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', fontSize: '0.8125rem', color: 'var(--color-gray-500)', flexWrap: 'wrap' },
  roleBadge: {
    fontSize: '0.6875rem', fontWeight: 600, padding: '0.125rem 0.5rem',
    borderRadius: 'var(--radius-full)', textTransform: 'capitalize',
  },
  itemActions: { display: 'flex', gap: 'var(--space-1)', flexShrink: 0 },
  iconBtn: {
    background: 'none', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)', cursor: 'pointer',
    color: 'var(--color-gray-500)', padding: '0.35rem', display: 'flex',
    transition: 'var(--transition-fast)',
  },
  revokeBtn: {
    background: 'none', border: '1px solid var(--color-error-light)',
    borderRadius: 'var(--radius-sm)', cursor: 'pointer',
    color: 'var(--color-error)', padding: '0.35rem', display: 'flex',
    transition: 'var(--transition-fast)',
  },
  joinedBadge: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
    fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-success)',
    flexShrink: 0,
  },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', minHeight: 200, padding: 'var(--space-8)',
  },
  emptyTitle: { fontSize: '1.125rem', fontWeight: 600, color: 'var(--color-gray-700)', marginTop: 'var(--space-4)', marginBottom: 'var(--space-2)' },
  emptyText: { color: 'var(--color-gray-500)', fontSize: '0.9375rem' },
};

export default InviteTeam;

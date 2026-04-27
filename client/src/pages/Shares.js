import React, { useState, useEffect } from 'react';
import { documentService, shareService } from '../services/api';
import {
  Share2, Mail, Plus, X, Link2, Copy, Check, Send, Trash2,
  AlertCircle, CheckCircle2, ShieldAlert, Clock, Download, Loader2,
  FileText,
} from 'lucide-react';

const Shares = () => {
  const [documents, setDocuments] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [emailInput, setEmailInput] = useState('');
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [shares, setShares] = useState([]);
  const [generatedLink, setGeneratedLink] = useState('');
  const [generatedShareId, setGeneratedShareId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [sharedEmails, setSharedEmails] = useState([]);
  const [emailModalShareId, setEmailModalShareId] = useState(null);
  const [modalEmailInput, setModalEmailInput] = useState('');
  const [modalSending, setModalSending] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const canWrite = ['owner', 'admin', 'editor'].includes(user?.role);

  useEffect(() => {
    if (canWrite) { fetchDocuments(); fetchShares(); }
  }, [canWrite]);

  const fetchDocuments = async () => {
    try {
      const response = await documentService.getDocuments();
      const files = (Array.isArray(response.data) ? response.data : response.data?.data || [])
        .filter(doc => doc.type === 'file').sort((a, b) => a.name.localeCompare(b.name));
      setDocuments(files);
    } catch (err) { setError('Failed to load documents'); }
  };

  const fetchShares = async () => {
    try {
      const response = await shareService.getShares();
      const sharesList = Array.isArray(response.data) ? response.data : response.data?.data || [];
      const validShares = sharesList.filter(share => new Date(share.expiresAt) > new Date());
      setShares(validShares);
    } catch (err) { console.log('Could not load shares'); }
  };

  const handleFileSelect = (fileId) => {
    setSelectedFiles(prev => prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId]);
  };

  const handleAddEmail = () => {
    const trimmed = emailInput.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) { setError('Invalid email format'); return; }
    if (emails.includes(trimmed)) { setError('Email already added'); return; }
    setEmails([...emails, trimmed]);
    setEmailInput('');
    setError('');
  };

  const handleRemoveEmail = (emailToRemove) => { setEmails(emails.filter(e => e !== emailToRemove)); };

  const handleEmailKeyPress = (e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddEmail(); } };

  const handleCreateShare = async () => {
    if (selectedFiles.length === 0) { setError('Please select at least one file'); return; }

    // Auto-add email from input field if user forgot to click "+ Add"
    let finalEmails = [...emails];
    const pendingEmail = emailInput.trim().toLowerCase();
    if (pendingEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(pendingEmail)) { setError('Invalid email format in input field'); return; }
      if (!finalEmails.includes(pendingEmail)) {
        finalEmails.push(pendingEmail);
        setEmails(finalEmails);
        setEmailInput('');
      }
    }

    if (finalEmails.length === 0) { setError('Please add at least one recipient email'); return; }
    setLoading(true); setError(''); setSuccess(''); setGeneratedLink(''); setGeneratedShareId('');
    try {
      const response = await shareService.createShare(selectedFiles, finalEmails, { requiresAuth });
      const shareData = response.data.data || response.data;
      const token = shareData.token;
      const shareLink = shareData.shareLink || `${window.location.origin}/guest-access/${token}`;
      setGeneratedLink(shareLink);
      setGeneratedShareId(shareData.shareId);
      setSharedEmails(shareData.sharedWithEmails);
      const emailMsg = shareData.emailDetails
        ? ` ${shareData.emailDetails}.`
        : '';
      setSuccess(`Share link created successfully!${emailMsg}`);
      setSelectedFiles([]);
      setEmailInput('');
      setEmails([]);
      setTimeout(() => fetchShares(), 500);
    } catch (err) { setError(err.response?.data?.message || 'Failed to create share link'); }
    finally { setLoading(false); }
  };

  const handleCopyLink = (link) => {
    navigator.clipboard.writeText(link);
    setCopiedId(link);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteShare = async (shareId) => {
    if (!window.confirm('Delete this share link?')) return;
    try {
      await shareService.deleteShare(shareId);
      setShares(shares.filter(s => s._id !== shareId));
      setSuccess('Share link deleted');
    } catch (err) { setError('Failed to delete share'); }
  };

  const handleSendToCustomEmails = async () => {
    if (!emailModalShareId || !modalEmailInput.trim()) {
      setError('Please enter at least one email address');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const emailList = modalEmailInput
      .split(',')
      .map(e => e.trim().toLowerCase())
      .filter(e => e.length > 0);

    const invalid = emailList.filter(e => !emailRegex.test(e));
    if (invalid.length > 0) {
      setError(`Invalid email(s): ${invalid.join(', ')}`);
      return;
    }

    if (emailList.length === 0) {
      setError('Please enter at least one valid email');
      return;
    }

    setModalSending(true);
    setError('');
    setSuccess('');

    try {
      const response = await shareService.sendShareEmails(emailModalShareId, emailList);
      const emailData = response.data.data || response.data;
      if (emailData.emailsFailed === 0) {
        setSuccess(emailData.details);
      } else {
        setError(emailData.details);
      }
      setEmailModalShareId(null);
      setModalEmailInput('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send emails');
    } finally {
      setModalSending(false);
    }
  };

  if (!canWrite) {
    return (
      <div style={s.page}>
        <div style={s.empty}>
          <ShieldAlert size={48} color="var(--color-gray-300)" />
          <h2 style={s.emptyTitle}>Access Restricted</h2>
          <p style={s.emptyText}>You do not have permission to create share links.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.headerRow}>
        <Share2 size={24} color="var(--color-primary)" />
        <h1 style={s.title}>Share Files</h1>
      </div>
      <p style={s.subtitle}>Create secure, time-limited share links</p>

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

      <div style={s.card}>
        {/* File Selection */}
        <div style={s.section}>
          <label style={s.label}>
            <FileText size={16} color="var(--color-gray-500)" />
            Select Files
          </label>
          <div style={{
            ...s.fileList,
            ...(selectedFiles.length === 0 && emails.length > 0
              ? { borderColor: 'var(--color-warning)', boxShadow: '0 0 0 2px var(--color-warning-light)' }
              : {}),
          }}>
            {documents.length === 0 ? (
              <p style={s.emptyList}>No files available</p>
            ) : (
              documents.map(file => (
                <label
                  key={file._id}
                  style={{
                    ...s.fileOption,
                    backgroundColor: selectedFiles.includes(file._id) ? 'var(--color-primary-light)' : 'transparent',
                    borderColor: selectedFiles.includes(file._id) ? 'var(--color-primary)' : 'transparent',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedFiles.includes(file._id)}
                    onChange={() => handleFileSelect(file._id)}
                    style={s.checkbox}
                  />
                  <span style={s.fileOptionName}>{file.name}</span>
                  <span style={s.fileOptionSize}>
                    {file.size ? `${(file.size / 1024).toFixed(1)} KB` : ''}
                  </span>
                </label>
              ))
            )}
          </div>
          {selectedFiles.length > 0 && (
            <p style={s.selectedCount}>{selectedFiles.length} file(s) selected</p>
          )}
        </div>

        {/* Email Input */}
        <div style={s.section}>
          <label style={s.label}>
            <Mail size={16} color="var(--color-gray-500)" />
            Recipients
          </label>
          <div style={s.emailRow}>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyPress={handleEmailKeyPress}
              placeholder="recipient@example.com"
              style={s.emailInput}
            />
            <button onClick={handleAddEmail} style={s.addBtn}>
              <Plus size={16} /> Add
            </button>
          </div>

          {emails.length > 0 && (
            <div style={s.tags}>
              {emails.map(email => (
                <span key={email} style={s.tag}>
                  <Mail size={12} />
                  {email}
                  <button onClick={() => handleRemoveEmail(email)} style={s.tagRemove}>
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Require Login Toggle */}
        <div style={s.toggleSection}>
          <label style={s.toggleLabel}>
            <input
              type="checkbox"
              checked={requiresAuth}
              onChange={(e) => setRequiresAuth(e.target.checked)}
              style={s.checkbox}
            />
            <span>Require recipients to sign in before downloading</span>
          </label>
          {requiresAuth && (
            <p style={s.toggleHint}>
              Recipients will need to verify their email by logging in or creating an account before accessing files.
            </p>
          )}
        </div>

        {/* Create */}
        <button
          onClick={handleCreateShare}
          disabled={loading || selectedFiles.length === 0 || (emails.length === 0 && !emailInput.trim())}
          style={{
            ...s.createBtn,
            ...((loading || selectedFiles.length === 0 || (emails.length === 0 && !emailInput.trim()))
              ? { backgroundColor: 'var(--color-gray-300)', color: 'var(--color-gray-500)', cursor: 'not-allowed' }
              : { cursor: 'pointer' }),
          }}
        >
          {loading ? (
            <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Creating...</>
          ) : (
            <><Link2 size={18} /> Create Share Link</>
          )}
        </button>

        {/* Hint: tell user what's missing */}
        {!loading && (selectedFiles.length === 0 || (emails.length === 0 && !emailInput.trim())) && (
          <p style={s.hintText}>
            <AlertCircle size={14} />
            {selectedFiles.length === 0 && (emails.length === 0 && !emailInput.trim())
              ? 'Select at least one file and add a recipient email'
              : selectedFiles.length === 0
                ? 'Select at least one file above to continue'
                : 'Add at least one recipient email'}
          </p>
        )}
      </div>

      {/* Generated Link */}
      {generatedLink && (
        <div style={s.linkCard}>
          <div style={s.linkHeader}>
            <CheckCircle2 size={20} color="var(--color-success)" />
            <h3 style={s.linkTitle}>Share Link Ready</h3>
          </div>
          <div style={s.linkRow}>
            <input type="text" value={generatedLink} readOnly style={s.linkInput} />
            <button onClick={() => handleCopyLink(generatedLink)} style={s.copyBtn}>
              {copiedId === generatedLink ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy</>}
            </button>
          </div>

          <div style={s.warningBox}>
            <AlertCircle size={16} color="var(--color-warning)" />
            <div>
              <p style={s.warningTitle}>One-Time Download Link</p>
              <p style={s.warningText}>This link expires after one download or 24 hours.</p>
            </div>
          </div>

          <div style={s.successBox}>
            <CheckCircle2 size={16} color="var(--color-success)" />
            <div>
              <p style={s.successBoxTitle}>Email sent automatically</p>
              <p style={s.successBoxText}>The share link was emailed to all recipients.</p>
            </div>
          </div>

          <div style={s.linkActions}>
            <button
              onClick={() => { setGeneratedLink(''); setGeneratedShareId(''); setSharedEmails([]); setEmails([]); }}
              style={{ ...s.clearBtn, flex: 1 }}
            >
              Done
            </button>
          </div>
          <p style={s.recipientNote}>
            <Mail size={14} /> Sent to: {sharedEmails.join(', ')}
          </p>
        </div>
      )}

      {/* Send Email Modal */}
      {emailModalShareId && (
        <div style={s.modalOverlay} onClick={() => { setEmailModalShareId(null); setModalEmailInput(''); }}>
          <div style={s.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={s.modalHeader}>
              <h3 style={s.modalTitle}><Mail size={18} /> Send Share Link</h3>
              <button onClick={() => { setEmailModalShareId(null); setModalEmailInput(''); }} style={s.modalClose}>
                <X size={18} />
              </button>
            </div>
            <p style={s.modalDesc}>
              Enter email addresses separated by commas. The share link will be sent to each recipient.
            </p>
            <textarea
              value={modalEmailInput}
              onChange={(e) => setModalEmailInput(e.target.value)}
              placeholder="email1@example.com, email2@example.com"
              rows={3}
              style={s.modalTextarea}
            />
            <div style={s.modalActions}>
              <button
                onClick={() => { setEmailModalShareId(null); setModalEmailInput(''); }}
                style={s.modalCancelBtn}
              >
                Cancel
              </button>
              <button
                onClick={handleSendToCustomEmails}
                disabled={modalSending || !modalEmailInput.trim()}
                style={{
                  ...s.modalSendBtn,
                  opacity: (modalSending || !modalEmailInput.trim()) ? 0.6 : 1,
                  cursor: (modalSending || !modalEmailInput.trim()) ? 'not-allowed' : 'pointer',
                }}
              >
                {modalSending ? (
                  <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
                ) : (
                  <><Send size={16} /> Send</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Shares */}
      {shares.length > 0 && (
        <div style={s.activeSection}>
          <h3 style={s.activeSectionTitle}>
            <Link2 size={18} /> Active Share Links ({shares.length})
          </h3>
          <div style={s.sharesList}>
            {shares.map((share, idx) => {
              const shareLink = `${window.location.origin}/guest-access/${share.token}`;
              const hoursLeft = Math.max(0, Math.ceil((new Date(share.expiresAt) - new Date()) / (1000 * 60 * 60)));
              const isUsed = share.used;
              const maxDl = share.maxDownloads || 1;
              const dlCount = share.downloadCount || 0;

              return (
                <div key={share._id || idx} style={s.shareItem}>
                  <div style={s.shareTop}>
                    <div style={{ flex: 1 }}>
                      <p style={s.shareEmails}>{share.sharedWithEmails?.join(', ') || 'Unknown'}</p>
                      <div style={s.shareMeta}>
                        <span style={s.metaItem}><FileText size={12} /> {share.files?.length || share.fileIds?.length || 1} file(s)</span>
                        <span style={s.metaItem}><Clock size={12} /> {hoursLeft}h left</span>
                        <span style={s.metaItem}><Download size={12} /> {dlCount}/{maxDl}</span>
                        {share.passwordProtected && (
                          <span style={s.pwBadge}>Password</span>
                        )}
                        <span style={{
                          ...s.statusBadge,
                          backgroundColor: isUsed ? 'var(--color-gray-100)' : 'var(--color-success-light)',
                          color: isUsed ? 'var(--color-gray-500)' : 'var(--color-success-dark)',
                        }}>
                          {isUsed ? 'Used' : 'Active'}
                        </span>
                      </div>
                    </div>
                    <button onClick={() => handleDeleteShare(share._id)} style={s.deleteBtn} title="Delete share">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <button
                    onClick={() => handleCopyLink(shareLink)}
                    style={{
                      ...s.shareCopyBtn,
                      backgroundColor: copiedId === shareLink ? 'var(--color-success-light)' : 'var(--color-gray-50)',
                      color: copiedId === shareLink ? 'var(--color-success-dark)' : 'var(--color-gray-600)',
                    }}
                  >
                    {copiedId === shareLink ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy Link</>}
                  </button>
                  <button
                    onClick={() => {
                      setEmailModalShareId(share._id);
                      setModalEmailInput('');
                      setError('');
                    }}
                    style={{
                      ...s.shareEmailBtn,
                      ...(isUsed ? { opacity: 0.5, cursor: 'not-allowed' } : {}),
                    }}
                    disabled={isUsed}
                    title={isUsed ? 'Share already used' : 'Send share link via email'}
                  >
                    <Mail size={14} /> Send Email
                  </button>
                </div>
              );
            })}
          </div>
        </div>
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
    border: '1px solid var(--border-color)', padding: 'var(--space-6)',
    boxShadow: 'var(--shadow-xs)', marginBottom: 'var(--space-6)',
  },
  section: { marginBottom: 'var(--space-5)' },
  label: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    marginBottom: 'var(--space-2)', fontWeight: 500,
    color: 'var(--color-gray-700)', fontSize: '0.875rem',
  },
  fileList: {
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    maxHeight: 220, overflowY: 'auto', padding: 'var(--space-2)',
  },
  emptyList: { color: 'var(--color-gray-400)', margin: 'var(--space-3)', textAlign: 'center', fontSize: '0.875rem' },
  fileOption: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)',
    cursor: 'pointer', transition: 'var(--transition-fast)',
    border: '1px solid transparent', marginBottom: 2,
  },
  checkbox: { width: 16, height: 16, accentColor: 'var(--color-primary)', cursor: 'pointer', flexShrink: 0 },
  fileOptionName: { flex: 1, fontSize: '0.875rem', color: 'var(--color-gray-800)' },
  fileOptionSize: { fontSize: '0.75rem', color: 'var(--color-gray-400)', flexShrink: 0 },
  selectedCount: { margin: 'var(--space-2) 0 0', color: 'var(--color-primary)', fontSize: '0.8125rem', fontWeight: 500 },
  emailRow: { display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' },
  emailInput: {
    flex: 1, padding: '0.6rem 0.75rem', border: '1.5px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', fontFamily: 'inherit',
    boxSizing: 'border-box', transition: 'var(--transition-fast)',
  },
  addBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
    padding: '0.6rem 1rem', backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-700)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: 500,
    fontSize: '0.875rem', transition: 'var(--transition-fast)', whiteSpace: 'nowrap',
  },
  tags: { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' },
  tag: {
    display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)',
    backgroundColor: 'var(--color-primary)', color: 'white',
    padding: '0.3rem 0.5rem 0.3rem 0.75rem', borderRadius: 'var(--radius-full)',
    fontSize: '0.8125rem', fontWeight: 500,
  },
  tagRemove: {
    background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)',
    cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center',
  },
  hintText: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    marginTop: 'var(--space-3)', fontSize: '0.8125rem',
    color: 'var(--color-warning-dark)', fontWeight: 500,
  },
  toggleSection: {
    marginBottom: 'var(--space-5)', padding: 'var(--space-4)',
    backgroundColor: 'var(--color-gray-50)', borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
  },
  toggleLabel: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500,
    color: 'var(--color-gray-700)',
  },
  toggleHint: {
    margin: 'var(--space-2) 0 0 24px', fontSize: '0.8125rem',
    color: 'var(--color-gray-500)', lineHeight: 1.4,
  },
  createBtn: {
    width: '100%', padding: '0.7rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontWeight: 600, display: 'flex',
    alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
  },
  linkCard: {
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--color-success)', padding: 'var(--space-5)',
    marginBottom: 'var(--space-6)', boxShadow: 'var(--shadow-sm)',
  },
  linkHeader: { display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' },
  linkTitle: { margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--color-gray-900)' },
  linkRow: { display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' },
  linkInput: {
    flex: 1, padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', fontSize: '0.8125rem',
    fontFamily: 'var(--font-mono)', backgroundColor: 'var(--color-gray-50)',
    boxSizing: 'border-box',
  },
  copyBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
    padding: '0.6rem 1rem', backgroundColor: 'var(--color-gray-900)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    cursor: 'pointer', fontWeight: 500, fontSize: '0.8125rem', whiteSpace: 'nowrap',
  },
  successBox: {
    display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)',
    backgroundColor: 'var(--color-success-light)', padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)',
  },
  successBoxTitle: { margin: 0, fontWeight: 600, fontSize: '0.8125rem', color: 'var(--color-success-dark)' },
  successBoxText: { margin: 0, fontSize: '0.8125rem', color: 'var(--color-success-dark)', opacity: 0.8 },
  warningBox: {
    display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)',
    backgroundColor: 'var(--color-warning-light)', padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)',
  },
  warningTitle: { margin: 0, fontWeight: 600, fontSize: '0.8125rem', color: 'var(--color-warning-dark)' },
  warningText: { margin: 0, fontSize: '0.8125rem', color: 'var(--color-warning-dark)', opacity: 0.8 },
  linkActions: { display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' },
  sendBtn: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    padding: '0.6rem 1rem', backgroundColor: 'var(--color-success)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontWeight: 600, fontSize: '0.875rem',
  },
  clearBtn: {
    padding: '0.6rem 1rem', backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-600)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: 500, fontSize: '0.875rem',
  },
  recipientNote: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    margin: 0, fontSize: '0.8125rem', color: 'var(--color-gray-500)',
  },
  activeSection: { marginTop: 'var(--space-8)' },
  activeSectionTitle: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    fontSize: '1rem', fontWeight: 600, color: 'var(--color-gray-800)',
    marginBottom: 'var(--space-4)',
  },
  sharesList: {
    display: 'flex', flexDirection: 'column', gap: 'var(--space-3)',
  },
  shareItem: {
    backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
    boxShadow: 'var(--shadow-xs)',
  },
  shareTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' },
  shareEmails: { margin: '0 0 var(--space-2) 0', fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-gray-800)' },
  shareMeta: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' },
  metaItem: { display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: '0.75rem', color: 'var(--color-gray-500)' },
  statusBadge: {
    fontSize: '0.6875rem', fontWeight: 600, padding: '0.15rem 0.5rem',
    borderRadius: 'var(--radius-full)',
  },
  pwBadge: {
    fontSize: '0.6875rem', fontWeight: 600, padding: '0.15rem 0.5rem',
    borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-warning-light)',
    color: 'var(--color-warning-dark)',
  },
  deleteBtn: {
    background: 'none', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)', cursor: 'pointer',
    color: 'var(--color-gray-400)', padding: '0.35rem', display: 'flex',
    transition: 'var(--transition-fast)',
  },
  shareCopyBtn: {
    width: '100%', padding: '0.45rem', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', cursor: 'pointer',
    fontSize: '0.8125rem', fontWeight: 500, display: 'flex',
    alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
  },
  shareEmailBtn: {
    width: '100%', padding: '0.45rem', border: '1px solid var(--color-primary)',
    borderRadius: 'var(--radius-md)', cursor: 'pointer', backgroundColor: 'var(--bg-card)',
    color: 'var(--color-primary)', fontSize: '0.8125rem', fontWeight: 500,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: 'var(--space-2)', transition: 'var(--transition-fast)', marginTop: 'var(--space-2)',
  },
  modalOverlay: {
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modalContent: {
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
    padding: 'var(--space-6)', width: '100%', maxWidth: 480,
    boxShadow: 'var(--shadow-lg)', margin: 'var(--space-4)',
  },
  modalHeader: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 'var(--space-4)',
  },
  modalTitle: {
    margin: 0, fontSize: '1.125rem', fontWeight: 600,
    color: 'var(--color-gray-900)', display: 'flex',
    alignItems: 'center', gap: 'var(--space-2)',
  },
  modalClose: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--color-gray-400)', padding: 4, display: 'flex',
  },
  modalDesc: {
    color: 'var(--color-gray-500)', fontSize: '0.875rem',
    margin: '0 0 var(--space-4) 0', lineHeight: 1.5,
  },
  modalTextarea: {
    width: '100%', padding: '0.6rem 0.75rem',
    border: '1.5px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', fontSize: '0.9375rem',
    fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical',
    transition: 'var(--transition-fast)', marginBottom: 'var(--space-4)',
  },
  modalActions: {
    display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)',
  },
  modalCancelBtn: {
    padding: '0.5rem 1rem', backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-600)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', cursor: 'pointer',
    fontWeight: 500, fontSize: '0.875rem',
  },
  modalSendBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    padding: '0.5rem 1.25rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontWeight: 600, fontSize: '0.875rem',
  },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', minHeight: 300, padding: 'var(--space-8)',
  },
  emptyTitle: { fontSize: '1.25rem', fontWeight: 600, color: 'var(--color-gray-700)', marginTop: 'var(--space-4)', marginBottom: 'var(--space-2)' },
  emptyText: { color: 'var(--color-gray-500)', fontSize: '0.9375rem' },
};

export default Shares;

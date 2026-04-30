import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { guestService, authService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import {
  Lock, Download, FileText, Clock, User, AlertTriangle,
  CheckCircle2, Loader2, ArrowRight, ShieldAlert, Home,
  File, Image, Film, Music, FileArchive, FileSpreadsheet, Shield,
  Mail, LogIn, UserPlus,
} from 'lucide-react';

const GuestAccess = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [downloadingFileId, setDownloadingFileId] = useState(null);
  const [linkUsed, setLinkUsed] = useState(false);

  const [requiresPassword, setRequiresPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Auth-restricted share state
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authError, setAuthError] = useState('');
  const [checkingUser, setCheckingUser] = useState(false);
  const [notAllowed, setNotAllowed] = useState(false);

  useEffect(() => {
    fetchShare();
  }, [token]);

  const fetchShare = async () => {
    try {
      setLoading(true);
      setError('');
      setNotAllowed(false);
      const response = await guestService.guestAccess(token);

      // Requires authentication
      if (response.data?.requiresAuth) {
        // Check if user is already logged in with a valid session
        const loggedInUser = localStorage.getItem('user');
        const authToken = localStorage.getItem('token');
        if (loggedInUser && authToken) {
          // Retry the request with the auth token
          try {
            const retryRes = await guestService.guestAccessAuth(token, authToken);
            if (retryRes.data?.requiresAuth) {
              // Token was invalid/expired → clear stale session, show email prompt
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              setRequiresAuth(true);
              setLoading(false);
              return;
            }
            if (retryRes.data?.notAllowed) {
              setNotAllowed(true);
              setError('Your email is not authorized to access this share.');
              setLoading(false);
              return;
            }
            const shareData = retryRes.data?.data;
            setShare(shareData);
          } catch (retryErr) {
            if (retryErr.response?.data?.notAllowed) {
              setNotAllowed(true);
              setError('Your email is not authorized to access this share.');
            } else {
              // Auth failed (expired token, etc.) → clear stale session, show email prompt
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              setRequiresAuth(true);
            }
          }
          setLoading(false);
          return;
        }
        setRequiresAuth(true);
        setLoading(false);
        return;
      }

      if (response.data?.requiresPassword) {
        setRequiresPassword(true);
        setLoading(false);
        return;
      }
      const shareData = Array.isArray(response.data) ? response.data : response.data?.data;
      setShare(shareData);
    } catch (err) {
      if (err.response?.data?.notAllowed) {
        setNotAllowed(true);
        setError('Your email is not authorized to access this share.');
      } else {
        const errorMsg = cleanMessage(err.response?.data?.message) || 'Failed to access share. Link may be invalid or expired.';
        setError(errorMsg);
        setLinkUsed(errorMsg.includes('already been used') || errorMsg.includes('expired'));
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle email check for restricted shares
  const handleEmailCheck = async (e) => {
    e.preventDefault();
    const trimmed = authEmail.trim().toLowerCase();
    if (!trimmed) { setAuthError('Please enter your email'); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) { setAuthError('Please enter a valid email'); return; }

    setCheckingUser(true);
    setAuthError('');
    try {
      const res = await authService.checkUser(trimmed);
      const redirectPath = `/guest-access/${token}`;

      if (res.data.exists) {
        // Existing user → redirect to login
        navigate(`/login?email=${encodeURIComponent(trimmed)}&redirect=${encodeURIComponent(redirectPath)}&shareToken=${token}`);
      } else {
        // New user → redirect to register
        navigate(`/register?email=${encodeURIComponent(trimmed)}&redirect=${encodeURIComponent(redirectPath)}&shareToken=${token}`);
      }
    } catch {
      setAuthError('Failed to check email. Please try again.');
    } finally {
      setCheckingUser(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) { setPasswordError('Please enter a password'); return; }
    setVerifying(true);
    setPasswordError('');
    try {
      const response = await guestService.verifyPassword(token, password);
      const shareData = Array.isArray(response.data) ? response.data : response.data?.data;
      setShare(shareData);
      setRequiresPassword(false);
      setPassword('');
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) setPasswordError('Incorrect password. Please try again.');
      else if (status === 410) { setError('This share link has expired.'); setRequiresPassword(false); }
      else if (status === 403) { setError('This share link has already been used.'); setLinkUsed(true); setRequiresPassword(false); }
      else setPasswordError(cleanMessage(err.response?.data?.message) || 'Verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const getFileIcon = (mimeType) => {
    if (!mimeType) return <File size={20} />;
    if (mimeType.startsWith('image/')) return <Image size={20} />;
    if (mimeType.startsWith('video/')) return <Film size={20} />;
    if (mimeType.startsWith('audio/')) return <Music size={20} />;
    if (mimeType.includes('pdf')) return <FileText size={20} />;
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return <FileSpreadsheet size={20} />;
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('archive')) return <FileArchive size={20} />;
    return <File size={20} />;
  };

  const getIconColors = (mimeType) => {
    if (!mimeType) return { color: 'var(--color-gray-500)', bg: 'var(--color-gray-100)' };
    if (mimeType.startsWith('image/')) return { color: '#EC4899', bg: '#FCE7F3' };
    if (mimeType.startsWith('video/')) return { color: '#8B5CF6', bg: '#EDE9FE' };
    if (mimeType.startsWith('audio/')) return { color: '#F59E0B', bg: '#FEF3C7' };
    if (mimeType.includes('pdf')) return { color: '#EF4444', bg: '#FEE2E2' };
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return { color: '#10B981', bg: '#D1FAE5' };
    if (mimeType.includes('zip') || mimeType.includes('rar')) return { color: '#F97316', bg: '#FFF7ED' };
    return { color: 'var(--color-gray-500)', bg: 'var(--color-gray-100)' };
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const handleDownload = async (fileId, fileName, mimeType) => {
    setDownloadingFileId(fileId);
    try {
      const response = await guestService.downloadFile(token, fileId);
      const blob = new Blob([response.data], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

      const remaining = share?.remainingDownloads;
      if (remaining !== undefined && remaining <= 1) {
        setSuccess('Download complete! This share link is now inactive.');
        setShare(null);
        setLinkUsed(true);
      } else {
        setSuccess('Download complete!');
        if (share) {
          setShare((prev) => ({
            ...prev,
            downloadCount: (prev.downloadCount || 0) + 1,
            remainingDownloads: (prev.remainingDownloads || 1) - 1,
          }));
        }
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (err) {
      const errorMsg = cleanMessage(err.response?.data?.message) || 'Failed to download file.';
      setError(errorMsg);
      if (errorMsg.includes('already been used') || errorMsg.includes('expired') || errorMsg.includes('limit reached')) {
        setLinkUsed(true);
        setShare(null);
      }
    } finally {
      setDownloadingFileId(null);
    }
  };

  // --- LOADING ---
  if (loading) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <Loader2 size={32} color="var(--color-primary)" style={{ animation: 'spin 1s linear infinite' }} />
            <p style={s.loadingText}>Loading share information...</p>
          </div>
        </div>
      </div>
    );
  }

  // --- AUTH REQUIRED (email prompt) ---
  if (requiresAuth && !share && !notAllowed) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <div style={s.authIconWrap}>
              <LogIn size={28} color="var(--color-primary)" />
            </div>
            <h1 style={s.pwTitle}>Sign In Required</h1>
            <p style={s.pwSubtext}>
              This share requires authentication. Enter your email to continue.
            </p>

            <form onSubmit={handleEmailCheck} style={s.pwForm}>
              <div style={s.pwInputWrap}>
                <Mail size={18} color="var(--color-gray-400)" style={s.pwInputIcon} />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={authEmail}
                  onChange={(e) => { setAuthEmail(e.target.value); if (authError) setAuthError(''); }}
                  style={{
                    ...s.pwInput,
                    borderColor: authError ? 'var(--color-error)' : 'var(--border-color)',
                  }}
                  autoFocus
                />
              </div>

              {authError && (
                <div style={s.pwError}>
                  <AlertTriangle size={14} />
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={checkingUser}
                style={{
                  ...s.unlockBtn,
                  opacity: checkingUser ? 0.7 : 1,
                  cursor: checkingUser ? 'not-allowed' : 'pointer',
                }}
              >
                {checkingUser ? (
                  <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Checking...</>
                ) : (
                  <><ArrowRight size={18} /> Continue</>
                )}
              </button>
            </form>

            <p style={{ color: 'var(--color-gray-400)', fontSize: '0.8125rem', marginTop: 'var(--space-4)' }}>
              You'll be redirected to sign in or create an account.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --- NOT ALLOWED (email mismatch) ---
  if (notAllowed) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <div style={s.errorIcon}>
              <ShieldAlert size={32} color="var(--color-error)" />
            </div>
            <h1 style={s.errorTitle}>Access Denied</h1>
            <p style={s.errorMsg}>Your email is not authorized to access this share.</p>
            <p style={s.errorHint}>
              Only specific recipients can access this share. Please contact the person who shared this link.
            </p>
            <button onClick={() => navigate('/')} style={s.homeBtn}>
              <Home size={16} /> Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ERROR ---
  if (error && !share && !requiresPassword) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <div style={s.errorIcon}>
              <ShieldAlert size={32} color="var(--color-error)" />
            </div>
            <h1 style={s.errorTitle}>Access Denied</h1>
            <p style={s.errorMsg}>{error}</p>
            <p style={s.errorHint}>
              {linkUsed
                ? 'This share link has already been used or has expired.'
                : 'Please check that you have the correct link and try again.'}
            </p>
            <button onClick={() => navigate('/')} style={s.homeBtn}>
              <Home size={16} /> Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- PASSWORD ---
  if (requiresPassword && !share) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <div style={s.lockIconWrap}>
              <Lock size={28} color="var(--color-primary)" />
            </div>
            <h1 style={s.pwTitle}>Password Protected</h1>
            <p style={s.pwSubtext}>
              Enter the password to access the shared files.
            </p>

            <form onSubmit={handlePasswordSubmit} style={s.pwForm}>
              <div style={s.pwInputWrap}>
                <Lock size={18} color="var(--color-gray-400)" style={s.pwInputIcon} />
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (passwordError) setPasswordError(''); }}
                  style={{
                    ...s.pwInput,
                    borderColor: passwordError ? 'var(--color-error)' : 'var(--border-color)',
                  }}
                  autoFocus
                />
              </div>

              {passwordError && (
                <div style={s.pwError}>
                  <AlertTriangle size={14} />
                  {passwordError}
                </div>
              )}

              <button
                type="submit"
                disabled={verifying}
                style={{
                  ...s.unlockBtn,
                  opacity: verifying ? 0.7 : 1,
                  cursor: verifying ? 'not-allowed' : 'pointer',
                }}
              >
                {verifying ? (
                  <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Verifying...</>
                ) : (
                  <><ArrowRight size={18} /> Unlock Files</>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- SUCCESS (no more files) ---
  if (success && !share) {
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.center}>
            <div style={s.successIcon}>
              <CheckCircle2 size={32} color="var(--color-success)" />
            </div>
            <h2 style={s.successTitle}>Download Complete!</h2>
            <p style={s.successMsg}>{success}</p>
            <button onClick={() => navigate('/')} style={s.homeBtn}>
              <Home size={16} /> Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- FILE LIST ---
  return (
    <div style={s.page}>
      <div style={{ ...s.card, maxWidth: 700 }}>
        <div style={s.cardHeader}>
          <Shield size={20} color="var(--color-primary)" />
          <h1 style={s.cardTitle}>Shared Files</h1>
        </div>

        {/* Alerts */}
        {error && (
          <div style={s.warningAlert}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div style={s.successAlert}>
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        {share && (
          <>
            {/* Info */}
            <div style={s.infoCard}>
              <div style={s.infoGrid}>
                {share.sharedBy && (
                  <div style={s.infoItem}>
                    <User size={14} color="var(--color-gray-400)" />
                    <div>
                      <span style={s.infoLabel}>Shared by</span>
                      <span style={s.infoValue}>{share.sharedBy}</span>
                    </div>
                  </div>
                )}
                {share.remainingTime !== undefined && (
                  <div style={s.infoItem}>
                    <Clock size={14} color="var(--color-gray-400)" />
                    <div>
                      <span style={s.infoLabel}>Expires in</span>
                      <span style={s.infoValue}>
                        {share.remainingTime > 0 ? `${share.remainingTime} min` : 'Expired'}
                      </span>
                    </div>
                  </div>
                )}
                {share.remainingDownloads !== undefined && (
                  <div style={s.infoItem}>
                    <Download size={14} color="var(--color-gray-400)" />
                    <div>
                      <span style={s.infoLabel}>Downloads left</span>
                      <span style={s.infoValue}>{share.remainingDownloads}</span>
                    </div>
                  </div>
                )}
              </div>

              <div style={s.limitWarning}>
                <AlertTriangle size={14} />
                <span>
                  {share.maxDownloads === 1
                    ? 'One-time link \u2014 expires after download.'
                    : `${share.remainingDownloads} of ${share.maxDownloads} downloads remaining.`}
                </span>
              </div>
            </div>

            {/* Files */}
            <div style={s.filesHeader}>
              <FileText size={16} color="var(--color-gray-500)" />
              <span style={s.filesTitle}>Files ({share.files?.length || 0})</span>
            </div>

            {share.files && share.files.length > 0 ? (
              <div style={s.filesList}>
                {share.files.map((file, idx) => {
                  const ic = getIconColors(file.mimeType);
                  return (
                    <div key={file.id || idx} style={s.fileRow}>
                      <div style={s.fileLeft}>
                        <div style={{ ...s.fileIcon, backgroundColor: ic.bg, color: ic.color }}>
                          {getFileIcon(file.mimeType)}
                        </div>
                        <div>
                          <p style={s.fileName}>{file.name}</p>
                          <p style={s.fileMeta}>
                            {formatFileSize(file.size || 0)}
                            {file.uploadedAt && ` \u00B7 ${formatDate(file.uploadedAt)}`}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDownload(file.id, file.name, file.mimeType || 'application/octet-stream')}
                        disabled={downloadingFileId !== null}
                        style={{
                          ...s.dlBtn,
                          opacity: downloadingFileId !== null ? 0.6 : 1,
                          cursor: downloadingFileId !== null ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {downloadingFileId === file.id ? (
                          <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Downloading</>
                        ) : (
                          <><Download size={16} /> Download</>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={s.emptyFiles}>No files in this share.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const s = {
  page: {
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    minHeight: 'calc(100vh - var(--navbar-height))', padding: 'var(--space-8)',
    backgroundColor: 'var(--bg-page)',
  },
  card: {
    backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-xl)',
    boxShadow: 'var(--shadow-lg)', padding: 'var(--space-8)',
    maxWidth: 480, width: '100%', border: '1px solid var(--border-color)',
  },
  center: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
  },
  loadingText: { color: 'var(--color-gray-500)', marginTop: 'var(--space-4)', fontSize: '0.9375rem' },

  // Error
  errorIcon: {
    width: 64, height: 64, borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-error-light)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-5)',
  },
  errorTitle: { fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-gray-900)', marginBottom: 'var(--space-2)' },
  errorMsg: { color: 'var(--color-gray-600)', fontSize: '0.9375rem', marginBottom: 'var(--space-2)' },
  errorHint: { color: 'var(--color-gray-500)', fontSize: '0.8125rem', marginBottom: 'var(--space-6)' },
  homeBtn: {
    display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)',
    padding: '0.6rem 1.5rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontWeight: 600, cursor: 'pointer', transition: 'var(--transition-fast)',
  },

  // Auth required
  authIconWrap: {
    width: 64, height: 64, borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary-light)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-5)',
  },

  // Password
  lockIconWrap: {
    width: 64, height: 64, borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-primary-light)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-5)',
  },
  pwTitle: { fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-gray-900)', marginBottom: 'var(--space-2)' },
  pwSubtext: { color: 'var(--color-gray-500)', fontSize: '0.9375rem', marginBottom: 'var(--space-6)' },
  pwForm: { width: '100%', maxWidth: 340 },
  pwInputWrap: { position: 'relative', display: 'flex', alignItems: 'center', marginBottom: 'var(--space-3)' },
  pwInputIcon: { position: 'absolute', left: 12, pointerEvents: 'none' },
  pwInput: {
    width: '100%', padding: '0.7rem 0.75rem 0.7rem 2.5rem',
    borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border-color)',
    fontSize: '0.9375rem', fontFamily: 'inherit', transition: 'var(--transition-fast)',
    boxSizing: 'border-box',
  },
  pwError: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    backgroundColor: 'var(--color-error-light)', color: 'var(--color-error-dark)',
    padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)',
    fontSize: '0.8125rem', marginBottom: 'var(--space-3)',
  },
  unlockBtn: {
    width: '100%', padding: '0.7rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem', fontWeight: 600, cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
  },

  // Success
  successIcon: {
    width: 64, height: 64, borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-success-light)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-5)',
  },
  successTitle: { fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-gray-900)', marginBottom: 'var(--space-2)' },
  successMsg: { color: 'var(--color-gray-600)', fontSize: '0.9375rem', marginBottom: 'var(--space-6)' },

  // File list view
  cardHeader: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
    marginBottom: 'var(--space-6)',
  },
  cardTitle: { fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-gray-900)', margin: 0, letterSpacing: '-0.02em' },
  warningAlert: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    backgroundColor: 'var(--color-warning-light)', color: 'var(--color-warning-dark)',
    padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)', fontSize: '0.875rem',
  },
  successAlert: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    backgroundColor: 'var(--color-success-light)', color: 'var(--color-success-dark)',
    padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)', fontSize: '0.875rem',
  },
  infoCard: {
    backgroundColor: 'var(--color-gray-50)', borderRadius: 'var(--radius-lg)',
    padding: 'var(--space-5)', marginBottom: 'var(--space-6)',
    border: '1px solid var(--border-color)',
  },
  infoGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: 'var(--space-4)', marginBottom: 'var(--space-4)',
  },
  infoItem: { display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start' },
  infoLabel: { display: 'block', fontSize: '0.75rem', color: 'var(--color-gray-500)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' },
  infoValue: { display: 'block', fontSize: '0.9375rem', color: 'var(--color-gray-800)', fontWeight: 600 },
  limitWarning: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    backgroundColor: 'var(--color-warning-light)', color: 'var(--color-warning-dark)',
    padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)',
    fontSize: '0.8125rem', fontWeight: 500,
  },
  filesHeader: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    marginBottom: 'var(--space-3)',
  },
  filesTitle: { fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-gray-700)' },
  filesList: {
    display: 'flex', flexDirection: 'column', gap: 'var(--space-2)',
  },
  fileRow: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: 'var(--space-3) var(--space-4)', backgroundColor: 'var(--color-gray-50)',
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    gap: 'var(--space-3)', transition: 'var(--transition-fast)',
  },
  fileLeft: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flex: 1, minWidth: 0 },
  fileIcon: {
    width: 40, height: 40, borderRadius: 'var(--radius-md)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  fileName: { margin: '0 0 2px 0', fontWeight: 600, fontSize: '0.9375rem', color: 'var(--color-gray-800)', wordBreak: 'break-word' },
  fileMeta: { margin: 0, fontSize: '0.8125rem', color: 'var(--color-gray-500)' },
  dlBtn: {
    display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
    padding: '0.5rem 1rem', backgroundColor: 'var(--color-primary)',
    color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
    fontSize: '0.8125rem', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  emptyFiles: { textAlign: 'center', color: 'var(--color-gray-500)', padding: 'var(--space-8) 0' },
};

export default GuestAccess;

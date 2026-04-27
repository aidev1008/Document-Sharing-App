import React, { useState, useEffect } from 'react';
import { documentService } from '../services/api';
import {
  FileText, Folder, FolderPlus, Upload, Download, Trash2,
  ChevronRight, Home, X, Loader2, FolderOpen, AlertCircle,
  CheckCircle2, File, Image, Film, Music, FileArchive, FileSpreadsheet,
} from 'lucide-react';

const Documents = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentFolder, setCurrentFolder] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const canWrite = ['owner', 'admin', 'editor'].includes(user?.role);
  const isViewer = user?.role === 'viewer';

  const MAX_FILE_SIZE = 20 * 1024 * 1024;

  useEffect(() => {
    fetchDocuments();
  }, [currentFolder]);

  const fetchDocuments = async () => {
    setLoading(true);
    setError('');
    try {
      let response;
      if (currentFolder) {
        response = await documentService.getFolderContents(currentFolder);
      } else {
        response = await documentService.getDocuments();
      }
      const docs = (Array.isArray(response.data) ? response.data : response.data?.data) || [];
      const sorted = docs.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setDocuments(sorted);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folderId, folderName) => {
    setCurrentFolder(folderId);
    setBreadcrumbs([...breadcrumbs, { id: folderId, name: folderName }]);
  };

  const handleBreadcrumbClick = (index) => {
    if (index === -1) {
      setCurrentFolder(null);
      setBreadcrumbs([]);
    } else {
      const folder = breadcrumbs[index];
      setCurrentFolder(folder.id);
      setBreadcrumbs(breadcrumbs.slice(0, index + 1));
    }
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      await documentService.createFolder({ name: newFolderName, parentFolderId: currentFolder });
      setNewFolderName('');
      setShowFolderModal(false);
      fetchDocuments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create folder');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteDocument = async (docId, docName) => {
    if (!window.confirm(`Delete "${docName}"?`)) return;
    try {
      await documentService.deleteDocument(docId);
      fetchDocuments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete document');
    }
  };

  const handleViewDocument = async (docId, docName) => {
    try {
      const response = await documentService.downloadFile(docId);
      const blobUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = docName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to download document');
    }
  };

  const handleFileSelect = (files) => {
    setError('');
    const newFiles = Array.from(files);
    if (newFiles.length === 0) return;
    let successCount = 0;
    let failureCount = 0;
    const uploadFiles = async () => {
      setUploading(true);
      setError('');
      setUploadSuccess('');
      for (const file of newFiles) {
        if (file.size > MAX_FILE_SIZE) {
          setError(`File "${file.name}" exceeds 20MB limit`);
          failureCount++;
          continue;
        }
        try {
          await documentService.uploadFile(file, currentFolder);
          successCount++;
        } catch (err) {
          failureCount++;
          setError(err.response?.data?.message || `Failed to upload ${file.name}`);
        }
      }
      if (successCount > 0) {
        setUploadSuccess(`Successfully uploaded ${successCount} file${successCount > 1 ? 's' : ''}`);
        fetchDocuments();
      }
      setUploading(false);
    };
    uploadFiles();
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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

  const getFileIconColor = (mimeType) => {
    if (!mimeType) return { color: 'var(--color-gray-500)', bg: 'var(--color-gray-100)' };
    if (mimeType.startsWith('image/')) return { color: '#EC4899', bg: '#FCE7F3' };
    if (mimeType.startsWith('video/')) return { color: '#8B5CF6', bg: '#EDE9FE' };
    if (mimeType.startsWith('audio/')) return { color: '#F59E0B', bg: '#FEF3C7' };
    if (mimeType.includes('pdf')) return { color: '#EF4444', bg: '#FEE2E2' };
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return { color: '#10B981', bg: '#D1FAE5' };
    if (mimeType.includes('zip') || mimeType.includes('rar')) return { color: '#F97316', bg: '#FFF7ED' };
    return { color: 'var(--color-gray-500)', bg: 'var(--color-gray-100)' };
  };

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Documents</h1>
          <p style={s.subtitle}>
            {isViewer ? 'View your shared documents' : 'Manage and share your files'}
          </p>
        </div>
        {canWrite && (
          <div style={s.actions}>
            <button onClick={() => setShowFolderModal(true)} style={s.btnOutline}>
              <FolderPlus size={16} /> New Folder
            </button>
            <label style={{ ...s.btnPrimary, cursor: 'pointer', display: 'inline-flex' }}>
              <input
                type="file"
                multiple
                onChange={(e) => handleFileSelect(e.target.files)}
                style={{ display: 'none' }}
                disabled={uploading}
              />
              <Upload size={16} /> {uploading ? 'Uploading...' : 'Upload'}
            </label>
          </div>
        )}
      </div>

      {/* Breadcrumbs */}
      <div style={s.breadcrumbs}>
        <button onClick={() => handleBreadcrumbClick(-1)} style={s.breadcrumbBtn}>
          <Home size={14} />
          <span>Root</span>
        </button>
        {breadcrumbs.map((crumb, index) => (
          <React.Fragment key={crumb.id}>
            <ChevronRight size={14} color="var(--color-gray-400)" />
            <button onClick={() => handleBreadcrumbClick(index)} style={s.breadcrumbBtn}>
              {crumb.name}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Alerts */}
      {error && (
        <div style={s.alert}>
          <AlertCircle size={16} />
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={() => setError('')} style={s.alertClose}><X size={16} /></button>
        </div>
      )}
      {uploadSuccess && (
        <div style={s.successAlert}>
          <CheckCircle2 size={16} />
          <span style={{ flex: 1 }}>{uploadSuccess}</span>
          <button onClick={() => setUploadSuccess('')} style={s.alertClose}><X size={16} /></button>
        </div>
      )}

      {/* Folder Modal */}
      {showFolderModal && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <div style={s.modalHeader}>
              <h2 style={s.modalTitle}>Create New Folder</h2>
              <button onClick={() => { setShowFolderModal(false); setNewFolderName(''); }} style={s.modalClose}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateFolder}>
              <input
                type="text"
                placeholder="Folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                style={s.modalInput}
                autoFocus
                disabled={creatingFolder}
              />
              <div style={s.modalActions}>
                <button
                  type="button"
                  onClick={() => { setShowFolderModal(false); setNewFolderName(''); }}
                  style={s.btnOutline}
                >
                  Cancel
                </button>
                <button type="submit" disabled={creatingFolder} style={s.btnPrimary}>
                  {creatingFolder ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div style={s.empty}>
          <Loader2 size={32} color="var(--color-primary)" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={s.emptyText}>Loading documents...</p>
        </div>
      ) : documents.length === 0 ? (
        <div style={s.empty}>
          <FolderOpen size={48} color="var(--color-gray-300)" />
          <h3 style={s.emptyTitle}>No documents yet</h3>
          <p style={s.emptyText}>
            {isViewer ? 'No documents shared with you yet.' : 'Create a folder or upload a file to get started.'}
          </p>
        </div>
      ) : (
        <div style={s.list}>
          {documents.map((doc) => {
            const isFolder = doc.type === 'folder';
            const iconColors = isFolder
              ? { color: 'var(--color-primary)', bg: 'var(--color-primary-light)' }
              : getFileIconColor(doc.mimeType);

            return (
              <div
                key={doc._id}
                style={s.row}
                onClick={isFolder ? () => handleFolderClick(doc._id, doc.name) : undefined}
              >
                <div style={s.rowLeft}>
                  <div style={{ ...s.iconWrap, backgroundColor: iconColors.bg, color: iconColors.color }}>
                    {isFolder ? <Folder size={20} /> : getFileIcon(doc.mimeType)}
                  </div>
                  <div style={s.rowInfo}>
                    <p style={{
                      ...s.rowName,
                      cursor: isFolder ? 'pointer' : 'default',
                    }}>
                      {doc.name}
                    </p>
                    <div style={s.rowMeta}>
                      {doc.type === 'file' && (
                        <span>{formatFileSize(doc.fileSize)}</span>
                      )}
                      <span>{formatDate(doc.createdAt)}</span>
                      {doc.sharedWithEmails && doc.sharedWithEmails.length > 0 && (
                        <span style={s.sharedBadge}>
                          Shared with {doc.sharedWithEmails.length}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={s.rowActions}>
                  {isFolder ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleFolderClick(doc._id, doc.name); }}
                      style={s.actionBtn}
                      title="Open folder"
                    >
                      <ChevronRight size={18} />
                    </button>
                  ) : (
                    canWrite && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleViewDocument(doc._id, doc.name); }}
                        style={s.actionBtn}
                        title="Download"
                      >
                        <Download size={16} />
                      </button>
                    )
                  )}
                  {canWrite && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteDocument(doc._id, doc.name); }}
                      style={s.deleteBtn}
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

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
    marginBottom: 'var(--space-6)',
    flexWrap: 'wrap',
    gap: 'var(--space-4)',
  },
  title: {
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--color-gray-900)',
    margin: '0 0 var(--space-1) 0',
    letterSpacing: '-0.02em',
  },
  subtitle: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
    margin: 0,
  },
  actions: {
    display: 'flex',
    gap: 'var(--space-3)',
    flexWrap: 'wrap',
  },
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.5rem 1rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  btnOutline: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: '0.5rem 1rem',
    backgroundColor: 'var(--bg-card)',
    color: 'var(--color-gray-700)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.875rem',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  breadcrumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-1)',
    marginBottom: 'var(--space-5)',
    padding: 'var(--space-3) var(--space-4)',
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
    flexWrap: 'wrap',
  },
  breadcrumbBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary)',
    cursor: 'pointer',
    fontSize: '0.8125rem',
    fontWeight: 500,
    padding: '0.2rem 0.4rem',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-1)',
    transition: 'var(--transition-fast)',
  },
  alert: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    backgroundColor: 'var(--color-error-light)',
    color: 'var(--color-error-dark)',
    padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)',
    fontSize: '0.875rem',
  },
  successAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    backgroundColor: 'var(--color-success-light)',
    color: 'var(--color-success-dark)',
    padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-4)',
    fontSize: '0.875rem',
  },
  alertClose: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'inherit',
    padding: 2,
    display: 'flex',
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xl)',
    padding: 'var(--space-6)',
    maxWidth: 420,
    width: '90%',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 'var(--space-5)',
  },
  modalTitle: {
    fontSize: '1.125rem',
    fontWeight: 600,
    color: 'var(--color-gray-900)',
    margin: 0,
  },
  modalClose: {
    background: 'none',
    border: 'none',
    color: 'var(--color-gray-400)',
    cursor: 'pointer',
    padding: 4,
    display: 'flex',
  },
  modalInput: {
    width: '100%',
    padding: '0.7rem 0.75rem',
    border: '1.5px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontFamily: 'inherit',
    marginBottom: 'var(--space-5)',
    boxSizing: 'border-box',
    transition: 'var(--transition-fast)',
  },
  modalActions: {
    display: 'flex',
    gap: 'var(--space-3)',
    justifyContent: 'flex-end',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
    padding: 'var(--space-8)',
  },
  emptyTitle: {
    fontSize: '1.125rem',
    fontWeight: 600,
    color: 'var(--color-gray-700)',
    marginTop: 'var(--space-4)',
    marginBottom: 'var(--space-2)',
  },
  emptyText: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
    marginTop: 'var(--space-2)',
  },
  list: {
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-xs)',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 'var(--space-4) var(--space-5)',
    borderBottom: '1px solid var(--color-gray-100)',
    transition: 'var(--transition-fast)',
    cursor: 'default',
  },
  rowLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-4)',
    flex: 1,
    minWidth: 0,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    margin: '0 0 var(--space-1) 0',
    fontWeight: 600,
    fontSize: '0.9375rem',
    color: 'var(--color-gray-800)',
    wordBreak: 'break-word',
  },
  rowMeta: {
    fontSize: '0.8125rem',
    color: 'var(--color-gray-500)',
    display: 'flex',
    gap: 'var(--space-3)',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  sharedBadge: {
    color: 'var(--color-primary)',
    fontWeight: 500,
    fontSize: '0.75rem',
    backgroundColor: 'var(--color-primary-light)',
    padding: '0.1rem 0.5rem',
    borderRadius: 'var(--radius-full)',
  },
  rowActions: {
    display: 'flex',
    gap: 'var(--space-1)',
    marginLeft: 'var(--space-3)',
    flexShrink: 0,
  },
  actionBtn: {
    padding: '0.4rem',
    background: 'none',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    color: 'var(--color-gray-500)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'var(--transition-fast)',
  },
  deleteBtn: {
    padding: '0.4rem',
    background: 'none',
    border: '1px solid transparent',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    color: 'var(--color-gray-400)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'var(--transition-fast)',
  },
};

export default Documents;

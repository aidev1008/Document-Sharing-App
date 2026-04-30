import React, { useState, useEffect, useMemo } from 'react';
import { documentService } from '../services/api';
import { cleanMessage } from '../utils/cleanMessage';
import {
  FileText, Folder, FolderPlus, Upload, Download, Trash2,
  ChevronRight, ChevronDown, X, Loader2, FolderOpen, AlertCircle,
  CheckCircle2, File, Image, Film, Music, FileArchive, FileSpreadsheet,
} from 'lucide-react';

const Documents = () => {
  const [activeTab, setActiveTab] = useState('my'); // 'my' | 'shared'
  const [documents, setDocuments] = useState([]); // flat list of every reachable doc
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState({}); // { folderId: true } — which folders are open in the tree
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [createInFolderId, setCreateInFolderId] = useState(null); // null = create at root
  const [createInFolderName, setCreateInFolderName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');
  const isSharedTab = activeTab === 'shared';

  const MAX_FILE_SIZE = 20 * 1024 * 1024;

  useEffect(() => {
    fetchDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const fetchDocuments = async () => {
    setLoading(true);
    setError('');
    try {
      // Both endpoints return a flat list. The tree is built client-side from
      // parentFolder references — no per-folder API call per expand.
      const response = isSharedTab
        ? await documentService.getSharedDocuments()
        : await documentService.getMyDocuments();
      const docs = (Array.isArray(response.data) ? response.data : response.data?.data) || [];
      setDocuments(docs);
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  // Index documents by parentFolder for O(1) child lookups during tree render.
  // Tree roots are docs whose parent isn't in the result set (handles My Files,
  // where roots have parentFolder=null, and Shared, where a recipient may be
  // shared a non-root folder whose parent isn't visible to them).
  const { childrenByParent, rootDocs } = useMemo(() => {
    const docIds = new Set(documents.map((d) => String(d._id)));
    const map = new Map();
    const roots = [];
    for (const d of documents) {
      const parentKey = d.parentFolder ? String(d.parentFolder) : null;
      if (parentKey && docIds.has(parentKey)) {
        if (!map.has(parentKey)) map.set(parentKey, []);
        map.get(parentKey).push(d);
      } else {
        roots.push(d);
      }
    }
    const sortFn = (a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    };
    roots.sort(sortFn);
    map.forEach((arr) => arr.sort(sortFn));
    return { childrenByParent: map, rootDocs: roots };
  }, [documents]);

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;
    setExpanded({});
    setError('');
    setUploadSuccess('');
    setActiveTab(tab);
  };

  const handleToggle = (folderId) => {
    setExpanded((prev) => {
      const next = { ...prev };
      if (next[folderId]) delete next[folderId];
      else next[folderId] = true;
      return next;
    });
  };

  const openCreateFolder = (parentId, parentName) => {
    setCreateInFolderId(parentId);
    setCreateInFolderName(parentName || '');
    setNewFolderName('');
    setShowFolderModal(true);
  };

  const closeCreateFolder = () => {
    setShowFolderModal(false);
    setNewFolderName('');
    setCreateInFolderId(null);
    setCreateInFolderName('');
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      await documentService.createFolder({
        name: newFolderName,
        parentFolderId: createInFolderId,
      });
      // Auto-expand the parent so the new subfolder is immediately visible.
      if (createInFolderId) {
        setExpanded((prev) => ({ ...prev, [createInFolderId]: true }));
      }
      closeCreateFolder();
      fetchDocuments();
    } catch (err) {
      setError(cleanMessage(err.response?.data?.message) || 'Failed to create folder');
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
      setError(cleanMessage(err.response?.data?.message) || 'Failed to delete document');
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
      setError(cleanMessage(err.response?.data?.message) || 'Failed to download document');
    }
  };

  // Top-level Upload puts files at root. To upload into a specific folder,
  // use the dedicated /upload page which lets the user pick the parent.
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
          await documentService.uploadFile(file, null);
          successCount++;
        } catch (err) {
          failureCount++;
          setError(cleanMessage(err.response?.data?.message) || `Failed to upload ${file.name}`);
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
            {isSharedTab
              ? 'Files other users have shared with you'
              : 'Manage and share your files'}
          </p>
        </div>
        {!isSharedTab && (
          <div style={s.actions}>
            <button onClick={() => openCreateFolder(null, '')} style={s.btnOutline}>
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

      {/* Tabs */}
      <div style={s.tabBar} role="tablist">
        <button
          role="tab"
          aria-selected={!isSharedTab}
          onClick={() => handleTabChange('my')}
          style={!isSharedTab ? s.tabActive : s.tab}
        >
          My Files
        </button>
        <button
          role="tab"
          aria-selected={isSharedTab}
          onClick={() => handleTabChange('shared')}
          style={isSharedTab ? s.tabActive : s.tab}
        >
          Shared With Me
        </button>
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
              <h2 style={s.modalTitle}>
                {createInFolderId ? `New folder inside "${createInFolderName}"` : 'New folder'}
              </h2>
              <button onClick={closeCreateFolder} style={s.modalClose}>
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
                <button type="button" onClick={closeCreateFolder} style={s.btnOutline}>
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
      ) : rootDocs.length === 0 ? (
        <div style={s.empty}>
          <FolderOpen size={48} color="var(--color-gray-300)" />
          <h3 style={s.emptyTitle}>
            {isSharedTab ? 'Nothing shared with you yet' : 'No documents yet'}
          </h3>
          <p style={s.emptyText}>
            {isSharedTab
              ? 'Files and folders other users share with you will appear here.'
              : 'Create a folder or upload a file to get started.'}
          </p>
        </div>
      ) : (
        <div style={s.list}>
          {rootDocs.map((doc) => (
            <DocRow
              key={doc._id}
              doc={doc}
              depth={0}
              expanded={expanded}
              onToggle={handleToggle}
              childrenByParent={childrenByParent}
              onDownload={handleViewDocument}
              onDelete={!isSharedTab ? handleDeleteDocument : null}
              onCreateSubfolder={!isSharedTab ? openCreateFolder : null}
              showSharedBy={isSharedTab}
              getFileIcon={getFileIcon}
              getFileIconColor={getFileIconColor}
              formatFileSize={formatFileSize}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// Recursive tree row. Indentation is computed from `depth`. Each folder has
// a chevron toggle (and an inline "+" to create a subfolder when allowed),
// each file has a download button. Children render only when expanded.
const DocRow = ({
  doc, depth, expanded, onToggle, childrenByParent,
  onDownload, onDelete, onCreateSubfolder, showSharedBy,
  getFileIcon, getFileIconColor, formatFileSize, formatDate,
}) => {
  const isFolder = doc.type === 'folder';
  const isExp = !!expanded[doc._id];
  const iconColors = isFolder
    ? { color: 'var(--color-primary)', bg: 'var(--color-primary-light)' }
    : getFileIconColor(doc.mimeType);
  const children = isFolder ? (childrenByParent.get(String(doc._id)) || []) : [];

  return (
    <>
      <div
        style={{ ...s.row, paddingLeft: `calc(var(--space-5) + ${depth} * var(--space-6))` }}
        onClick={isFolder ? () => onToggle(doc._id) : undefined}
      >
        <div style={s.rowLeft}>
          {isFolder ? (
            <button
              onClick={(e) => { e.stopPropagation(); onToggle(doc._id); }}
              style={s.expandBtn}
              title={isExp ? 'Collapse' : 'Expand'}
              aria-expanded={isExp}
            >
              {isExp ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          ) : (
            <span style={s.expandSpacer} />
          )}
          <div style={{ ...s.iconWrap, backgroundColor: iconColors.bg, color: iconColors.color }}>
            {isFolder ? <Folder size={20} /> : getFileIcon(doc.mimeType)}
          </div>
          <div style={s.rowInfo}>
            <p style={{ ...s.rowName, cursor: isFolder ? 'pointer' : 'default' }}>
              {doc.name}
            </p>
            <div style={s.rowMeta}>
              {!isFolder && <span>{formatFileSize(doc.fileSize)}</span>}
              {isFolder && <span>{children.length} item{children.length === 1 ? '' : 's'}</span>}
              <span>{formatDate(doc.createdAt)}</span>
              {doc.sharedWithEmails && doc.sharedWithEmails.length > 0 && (
                <span style={s.sharedBadge}>Shared with {doc.sharedWithEmails.length}</span>
              )}
              {showSharedBy && doc.uploadedBy && (
                <span style={s.sharedByBadge} title={doc.uploadedBy.email || ''}>
                  Shared by {doc.uploadedBy.name || doc.uploadedBy.email}
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={s.rowActions}>
          {isFolder && onCreateSubfolder && (
            <button
              onClick={(e) => { e.stopPropagation(); onCreateSubfolder(doc._id, doc.name); }}
              style={s.actionBtn}
              title="New subfolder"
            >
              <FolderPlus size={16} />
            </button>
          )}
          {!isFolder && (
            <button
              onClick={(e) => { e.stopPropagation(); onDownload(doc._id, doc.name); }}
              style={s.actionBtn}
              title="Download"
            >
              <Download size={16} />
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(doc._id, doc.name); }}
              style={s.deleteBtn}
              title="Delete"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      {isFolder && isExp && (
        children.length === 0 ? (
          <div
            style={{
              ...s.emptyChild,
              paddingLeft: `calc(var(--space-5) + ${depth + 1} * var(--space-6))`,
            }}
          >
            (empty folder)
          </div>
        ) : (
          children.map((child) => (
            <DocRow
              key={child._id}
              doc={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              childrenByParent={childrenByParent}
              onDownload={onDownload}
              onDelete={onDelete}
              onCreateSubfolder={onCreateSubfolder}
              showSharedBy={showSharedBy}
              getFileIcon={getFileIcon}
              getFileIconColor={getFileIconColor}
              formatFileSize={formatFileSize}
              formatDate={formatDate}
            />
          ))
        )
      )}
    </>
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
  tabBar: {
    display: 'flex',
    gap: 'var(--space-1)',
    marginBottom: 'var(--space-5)',
    borderBottom: '1px solid var(--border-color)',
  },
  tab: {
    background: 'none',
    border: 'none',
    padding: '0.7rem 1rem',
    fontSize: '0.9375rem',
    fontWeight: 500,
    color: 'var(--color-gray-500)',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    marginBottom: '-1px',
    transition: 'var(--transition-fast)',
  },
  tabActive: {
    background: 'none',
    border: 'none',
    padding: '0.7rem 1rem',
    fontSize: '0.9375rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
    cursor: 'pointer',
    borderBottom: '2px solid var(--color-primary)',
    marginBottom: '-1px',
    transition: 'var(--transition-fast)',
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
    gap: 'var(--space-3)',
    flex: 1,
    minWidth: 0,
  },
  expandBtn: {
    width: 22,
    height: 22,
    padding: 0,
    background: 'none',
    border: 'none',
    color: 'var(--color-gray-500)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    flexShrink: 0,
  },
  expandSpacer: {
    width: 22,
    height: 22,
    flexShrink: 0,
  },
  emptyChild: {
    padding: 'var(--space-3) var(--space-5)',
    fontSize: '0.8125rem',
    color: 'var(--color-gray-400)',
    fontStyle: 'italic',
    borderBottom: '1px solid var(--color-gray-100)',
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
  sharedByBadge: {
    color: 'var(--color-gray-700)',
    fontWeight: 500,
    fontSize: '0.75rem',
    backgroundColor: 'var(--color-gray-100)',
    padding: '0.1rem 0.5rem',
    borderRadius: 'var(--radius-full)',
    cursor: 'help',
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

import React, { useState, useEffect } from 'react';
import { documentService } from '../services/api';
import {
  CloudUpload, FolderOpen, X, CheckCircle2, AlertCircle,
  File, Trash2, Loader2, ShieldAlert, UploadCloud,
} from 'lucide-react';

const Upload = () => {
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [uploadQueue, setUploadQueue] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const canWrite = ['owner', 'admin', 'editor'].includes(user?.role);

  const MAX_FILE_SIZE = 20 * 1024 * 1024;

  useEffect(() => {
    if (canWrite) loadFolders();
  }, [canWrite]);

  const loadFolders = async () => {
    setLoadingFolders(true);
    try {
      const response = await documentService.getDocuments();
      const folderList = (Array.isArray(response.data) ? response.data : response.data?.data || [])
        .filter((doc) => doc.type === 'folder') || [];
      setFolders(folderList);
    } catch (err) {
      setFolders([]);
    } finally {
      setLoadingFolders(false);
    }
  };

  const validateFile = (file) => {
    if (file.size > MAX_FILE_SIZE) {
      return `File "${file.name}" exceeds 20MB limit (${formatFileSize(file.size)})`;
    }
    return null;
  };

  const handleFileSelect = (files) => {
    setError('');
    const newFiles = Array.from(files);
    const validFiles = [];
    for (const file of newFiles) {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
      } else {
        validFiles.push({ id: Math.random(), file, progress: 0, status: 'pending' });
      }
    }
    setUploadQueue([...uploadQueue, ...validFiles]);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const removeFile = (fileId) => {
    setUploadQueue(uploadQueue.filter((f) => f.id !== fileId));
  };

  const handleUpload = async () => {
    if (uploadQueue.length === 0) { setError('Please select files to upload'); return; }
    setUploading(true);
    setError('');
    setSuccess('');
    let successCount = 0;
    let failureCount = 0;
    for (const fileItem of uploadQueue) {
      try {
        await documentService.uploadFile(fileItem.file, selectedFolder);
        successCount++;
        setUploadQueue((prev) =>
          prev.map((f) => f.id === fileItem.id ? { ...f, status: 'completed', progress: 100 } : f)
        );
      } catch (err) {
        failureCount++;
        setUploadQueue((prev) =>
          prev.map((f) => f.id === fileItem.id ? { ...f, status: 'failed', progress: 0 } : f)
        );
      }
    }
    setTimeout(() => {
      const completed = uploadQueue.filter((f) => f.status !== 'pending');
      setUploadQueue(completed);
      if (successCount > 0) setSuccess(`Successfully uploaded ${successCount} file${successCount > 1 ? 's' : ''}`);
      if (failureCount > 0) setError(`Failed to upload ${failureCount} file${failureCount > 1 ? 's' : ''}`);
    }, 1500);
    setUploading(false);
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (!canWrite) {
    return (
      <div style={s.page}>
        <div style={s.empty}>
          <ShieldAlert size={48} color="var(--color-gray-300)" />
          <h2 style={s.emptyTitle}>Access Restricted</h2>
          <p style={s.emptyText}>You do not have permission to upload files.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div style={s.headerRow}>
          <CloudUpload size={24} color="var(--color-primary)" />
          <h1 style={s.title}>Upload Files</h1>
        </div>
        <p style={s.subtitle}>Maximum file size: 20MB per file</p>
      </div>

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
        {/* Folder selection */}
        <div style={s.section}>
          <label style={s.label}>
            <FolderOpen size={16} color="var(--color-gray-500)" />
            Destination Folder
          </label>
          <select
            value={selectedFolder || ''}
            onChange={(e) => setSelectedFolder(e.target.value || null)}
            style={s.select}
            disabled={loadingFolders || uploading}
          >
            <option value="">Root Folder</option>
            {folders.map((folder) => (
              <option key={folder._id} value={folder._id}>{folder.name}</option>
            ))}
          </select>
        </div>

        {/* Drop zone */}
        <div
          style={{
            ...s.dropZone,
            borderColor: dragActive ? 'var(--color-primary)' : 'var(--border-color)',
            backgroundColor: dragActive ? 'var(--color-primary-light)' : 'var(--color-gray-50)',
          }}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <div style={s.dropContent}>
            <div style={{
              ...s.dropIcon,
              color: dragActive ? 'var(--color-primary)' : 'var(--color-gray-400)',
            }}>
              <UploadCloud size={40} />
            </div>
            <p style={s.dropTitle}>
              {dragActive ? 'Drop files here' : 'Drag and drop files here'}
            </p>
            <p style={s.dropOr}>or</p>
            <label style={s.browseBtn}>
              <input
                type="file"
                multiple
                onChange={(e) => handleFileSelect(e.target.files)}
                style={{ display: 'none' }}
                disabled={uploading}
              />
              Browse Files
            </label>
            <p style={s.dropHint}>Max 20MB per file</p>
          </div>
        </div>

        {/* Queue */}
        {uploadQueue.length > 0 && (
          <div style={s.section}>
            <div style={s.queueHeader}>
              <h3 style={s.sectionTitle}>Files ({uploadQueue.length})</h3>
            </div>

            <div style={s.queue}>
              {uploadQueue.map((fileItem) => (
                <div
                  key={fileItem.id}
                  style={{
                    ...s.queueItem,
                    borderColor: fileItem.status === 'completed' ? 'var(--color-success)'
                      : fileItem.status === 'failed' ? 'var(--color-error)'
                      : 'var(--border-color)',
                    backgroundColor: fileItem.status === 'completed' ? 'var(--color-success-light)'
                      : fileItem.status === 'failed' ? 'var(--color-error-light)'
                      : 'var(--bg-card)',
                  }}
                >
                  <div style={s.queueItemLeft}>
                    <div style={s.queueIcon}>
                      {fileItem.status === 'completed' ? <CheckCircle2 size={18} color="var(--color-success)" />
                        : fileItem.status === 'failed' ? <AlertCircle size={18} color="var(--color-error)" />
                        : <File size={18} color="var(--color-gray-400)" />}
                    </div>
                    <div>
                      <p style={s.queueName}>{fileItem.file.name}</p>
                      <p style={s.queueMeta}>
                        {formatFileSize(fileItem.file.size)}
                        {' \u00B7 '}
                        {fileItem.status === 'pending' && 'Ready to upload'}
                        {fileItem.status === 'uploading' && 'Uploading...'}
                        {fileItem.status === 'completed' && 'Completed'}
                        {fileItem.status === 'failed' && 'Failed'}
                      </p>
                    </div>
                  </div>
                  {fileItem.status === 'pending' && !uploading && (
                    <button onClick={() => removeFile(fileItem.id)} style={s.removeBtn}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={handleUpload}
              disabled={uploading || uploadQueue.every((f) => f.status !== 'pending')}
              style={{
                ...s.uploadBtn,
                opacity: uploading || uploadQueue.every((f) => f.status !== 'pending') ? 0.6 : 1,
                cursor: uploading || uploadQueue.every((f) => f.status !== 'pending') ? 'not-allowed' : 'pointer',
              }}
            >
              {uploading ? (
                <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Uploading...</>
              ) : (
                <><CloudUpload size={18} /> Start Upload</>
              )}
            </button>
          </div>
        )}
      </div>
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
  header: {
    marginBottom: 'var(--space-6)',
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
    margin: 0,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    color: 'var(--color-gray-500)',
    fontSize: '0.9375rem',
    margin: 0,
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
  card: {
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-color)',
    padding: 'var(--space-6)',
    boxShadow: 'var(--shadow-xs)',
  },
  section: {
    marginBottom: 'var(--space-6)',
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    marginBottom: 'var(--space-2)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
    fontSize: '0.875rem',
  },
  select: {
    width: '100%',
    padding: '0.7rem 0.75rem',
    border: '1.5px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontFamily: 'inherit',
    backgroundColor: 'var(--bg-card)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
    boxSizing: 'border-box',
  },
  dropZone: {
    border: '2px dashed var(--border-color)',
    borderRadius: 'var(--radius-lg)',
    padding: 'var(--space-10)',
    textAlign: 'center',
    transition: 'var(--transition-base)',
    marginBottom: 'var(--space-6)',
    cursor: 'pointer',
  },
  dropContent: {
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  dropIcon: {
    marginBottom: 'var(--space-4)',
    transition: 'var(--transition-base)',
  },
  dropTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-gray-700)',
    marginBottom: 'var(--space-2)',
  },
  dropOr: {
    color: 'var(--color-gray-400)',
    fontSize: '0.8125rem',
    marginBottom: 'var(--space-3)',
  },
  browseBtn: {
    display: 'inline-block',
    padding: '0.5rem 1.25rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    borderRadius: 'var(--radius-md)',
    fontWeight: 600,
    fontSize: '0.875rem',
    pointerEvents: 'auto',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  dropHint: {
    color: 'var(--color-gray-400)',
    fontSize: '0.8125rem',
    marginTop: 'var(--space-3)',
  },
  queueHeader: {
    marginBottom: 'var(--space-3)',
  },
  sectionTitle: {
    fontSize: '0.9375rem',
    fontWeight: 600,
    color: 'var(--color-gray-800)',
    margin: 0,
  },
  queue: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-2)',
    marginBottom: 'var(--space-5)',
  },
  queueItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 'var(--space-3) var(--space-4)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
    transition: 'var(--transition-fast)',
  },
  queueItemLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    flex: 1,
    minWidth: 0,
  },
  queueIcon: {
    flexShrink: 0,
    display: 'flex',
  },
  queueName: {
    margin: 0,
    fontWeight: 600,
    fontSize: '0.875rem',
    color: 'var(--color-gray-800)',
    wordBreak: 'break-word',
  },
  queueMeta: {
    margin: 0,
    fontSize: '0.8125rem',
    color: 'var(--color-gray-500)',
  },
  removeBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-gray-400)',
    cursor: 'pointer',
    padding: 4,
    display: 'flex',
    transition: 'var(--transition-fast)',
  },
  uploadBtn: {
    width: '100%',
    padding: '0.7rem',
    backgroundColor: 'var(--color-primary)',
    color: 'white',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-2)',
    transition: 'var(--transition-fast)',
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

export default Upload;

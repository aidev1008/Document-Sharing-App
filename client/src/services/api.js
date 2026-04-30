import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid tokens by cleaning up auth state
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Don't hard-redirect if user is on a guest/public page — it destroys URL context
      const path = window.location.pathname;
      const isPublicPage = path.startsWith('/guest-access') ||
                           path.startsWith('/accept-invite') ||
                           path === '/login' ||
                           path === '/register';
      if (!isPublicPage) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// API service methods
export const authService = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  checkUser: (email) => api.post('/auth/check-user', { email }),
  guestRegister: (data) => api.post('/auth/guest-register', data),
  setPassword: (email, password) => api.post('/auth/set-password', { email, password }),
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

// Admin-only user management. Backend enforces role; this is just a thin wrapper.
export const userService = {
  createUser: (name, email) => api.post('/users/create', { name, email }),
};

export const documentService = {
  getMyDocuments: () => api.get('/documents/my'),
  getSharedDocuments: () => api.get('/documents/shared'),
  uploadFile: (file, parentFolderId = null) => {
    const formData = new FormData();
    formData.append('file', file);
    if (parentFolderId) {
      formData.append('parentFolderId', parentFolderId);
    }
    return api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  createFolder: (data) => api.post('/documents/folder', data),
  getFolderContents: (folderId) => api.get(`/documents/folder/${folderId}`),
  deleteDocument: (documentId) => api.delete(`/documents/${documentId}`),
  downloadFile: (fileId) => {
    // Use blob response type for file downloads
    return api.get(`/download/${fileId}`, {
      responseType: 'blob',
    });
  },
};

export const shareService = {
  createShare: (fileIds, sharedWithEmails, { password, maxDownloads, expiresInHours, requiresAuth } = {}) =>
    api.post('/share', { fileIds, sharedWithEmails, password, maxDownloads, expiresInHours, requiresAuth }),
  sendShareEmails: (shareId, emails) =>
    api.post(`/share/${shareId}/send-email`, emails ? { emails } : undefined),
  getShare: (token) => api.get(`/share/${token}`),
  getShares: () => api.get('/shares'),
  deleteShare: (shareId) => api.delete(`/share/${shareId}`),
};

export const dashboardService = {
  getDashboard: () => api.get('/dashboard'),
};

export const inviteService = {
  createInvite: (data) => api.post('/invitations', data),
  getInvitations: () => api.get('/invitations'),
  getMembers: () => api.get('/members'),
  getMembersWithShares: () => api.get('/members-with-shares'),
  revokeInvite: (inviteId) => api.delete(`/invitations/${inviteId}`),
  acceptInvite: (token, data) => api.post(`/invitations/accept/${token}`, data),
};

export const notificationService = {
  getNotifications: () => api.get('/notifications'),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllAsRead: () => api.patch('/notifications/read-all'),
};

export const allowedRecipientService = {
  getAll: () => api.get('/allowed-recipients'),
  add: (type, value) => api.post('/allowed-recipients', { type, value }),
  remove: (id) => api.delete(`/allowed-recipients/${id}`),
};

export const guestService = {
  guestAccess: (token) => api.get(`/guest-access/${token}`),
  guestAccessAuth: (token, authToken) =>
    axios.get(`${API_BASE_URL}/guest-access/${token}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    }),
  verifyToken: (token) => api.get(`/verify-token/${token}`),
  verifyPassword: (token, password) => {
    // Use axios directly to bypass the 401 interceptor (wrong password returns 401)
    return axios.post(`${API_BASE_URL}/guest-access/${token}/verify-password`, { password });
  },
  downloadFile: (token, fileId) => {
    // Use different base URL for downloads to get binary data
    return axios.get(`${API_BASE_URL}/guest-download/${token}/${fileId}`, {
      responseType: 'blob',
    });
  },
};

export default api;

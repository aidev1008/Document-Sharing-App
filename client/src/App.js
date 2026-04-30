import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Documents from './pages/Documents';
import Upload from './pages/Upload';
import Shares from './pages/Shares';
import GuestAccess from './pages/GuestAccess';
import InviteTeam from './pages/InviteTeam';
import AcceptInvite from './pages/AcceptInvite';
import AllowedRecipients from './pages/AllowedRecipients';
import SetPassword from './pages/SetPassword';

// Backward-compat shim: users who were logged in before the role collapse
// have a legacy role string ('owner' / 'editor' / 'viewer') cached in
// localStorage. Normalize it once at module load so role-gated UI (admin
// links, etc.) renders correctly without forcing a re-login.
(() => {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return;
    const u = JSON.parse(raw);
    const map = { owner: 'admin', editor: 'user', viewer: 'user' };
    if (u && map[u.role]) {
      u.role = map[u.role];
      localStorage.setItem('user', JSON.stringify(u));
    }
  } catch { /* ignore */ }
})();

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/documents"
          element={
            <ProtectedRoute>
              <Documents />
            </ProtectedRoute>
          }
        />
        {/* Phase 5: every authenticated user can upload & share own files. */}
        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              <Upload />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shares"
          element={
            <ProtectedRoute>
              <Shares />
            </ProtectedRoute>
          }
        />
        {/* Dashboard hidden in simplified product — redirect to documents */}
        <Route path="/dashboard" element={<Navigate to="/documents" replace />} />
        <Route
          path="/team"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <InviteTeam />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/recipients"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AllowedRecipients />
            </ProtectedRoute>
          }
        />
        <Route path="/accept-invite/:token" element={<AcceptInvite />} />
        <Route path="/set-password" element={<SetPassword />} />
        <Route path="/guest-access/:token" element={<GuestAccess />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;

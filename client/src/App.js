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
        <Route
          path="/upload"
          element={
            <ProtectedRoute allowedRoles={['owner', 'admin', 'editor']}>
              <Upload />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shares"
          element={
            <ProtectedRoute allowedRoles={['owner', 'admin', 'editor']}>
              <Shares />
            </ProtectedRoute>
          }
        />
        {/* Dashboard hidden in simplified product — redirect to documents */}
        <Route path="/dashboard" element={<Navigate to="/documents" replace />} />
        <Route
          path="/team"
          element={
            <ProtectedRoute allowedRoles={['owner', 'admin']}>
              <InviteTeam />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/recipients"
          element={
            <ProtectedRoute allowedRoles={['owner', 'admin']}>
              <AllowedRecipients />
            </ProtectedRoute>
          }
        />
        <Route path="/accept-invite/:token" element={<AcceptInvite />} />
        <Route path="/guest-access/:token" element={<GuestAccess />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;

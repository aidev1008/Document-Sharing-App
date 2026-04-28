import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userRaw = localStorage.getItem('user');

    if (!token || !userRaw) {
      setIsAuthenticated(false);
      navigate('/login');
      return;
    }

    if (allowedRoles && allowedRoles.length > 0) {
      try {
        const user = JSON.parse(userRaw);
        if (!allowedRoles.includes(user.role)) {
          setIsAuthenticated(false);
          navigate('/documents', { replace: true });
          return;
        }
      } catch {
        setIsAuthenticated(false);
        navigate('/login');
        return;
      }
    }

    setIsAuthenticated(true);
  }, [navigate, allowedRoles]);

  if (isAuthenticated === null) {
    return <div>Loading...</div>;
  }

  return isAuthenticated ? children : null;
};

export default ProtectedRoute;

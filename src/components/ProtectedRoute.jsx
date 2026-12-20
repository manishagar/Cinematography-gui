import React from 'react';
import { Navigate } from 'react-router-dom';
import SessionManager from './SessionManager';
import { token, hasSession, isTokenExpired } from '../utils/authStorage';

export default function ProtectedRoute({ children }) {
  const enabled = import.meta.env.VITE_SESSION_ENABLED === 'true';
  const value = token();
  // An expired access token may still have a valid refresh cookie.
  // SessionManager checks the server before rendering protected children.
  if (!hasSession(value, enabled) || (!enabled && isTokenExpired(value))) {
    return <Navigate to="/shree-vani/admin/login" replace />;
  }
  return enabled ? <SessionManager>{children}</SessionManager> : children;
}

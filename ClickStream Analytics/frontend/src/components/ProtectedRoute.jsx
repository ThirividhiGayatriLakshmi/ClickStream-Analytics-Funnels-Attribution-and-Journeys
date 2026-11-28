import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import AmbientBackground from './AmbientBackground';

export default function ProtectedRoute({ children }) {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center bg-[#F6F7FA] dark:bg-[#050609] p-6">
        <AmbientBackground />
        <div className="relative flex flex-col items-center gap-4">
          <div className="animate-pulse">
            <BrandLogo size="lg" />
          </div>
          <p className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-slate-400">
            Authenticating workspace session...
          </p>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

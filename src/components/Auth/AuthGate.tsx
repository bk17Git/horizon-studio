import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { setPref } from '../../platform/storage';
import { sanitizeRedirectPath } from '../../utils/authValidation';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { AuthForm } from './AuthForm';

interface AuthGateProps {
  children: React.ReactNode;
}

/**
 * Mandatory authentication guard for Horizon Studio workspaces (/editor, /video, /templates).
 * Keeps public marketing (/) and legal (/privacy, /terms) routes accessible without login.
 */
export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const { status } = useAuth();
  const { isDoomsday } = useTheme();
  const location = useLocation();

  // Keep authReturnTo synced with the protected route the visitor tried to open
  useEffect(() => {
    if (status === 'guest') {
      setPref('horizon_auth_return_to_v1', sanitizeRedirectPath(`${location.pathname}${location.search}`, '/'));
    }
  }, [status, location.pathname, location.search]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8fafc] dark:bg-[#0b0f19] gap-4">
        <HorizonLogo size="lg" className="animate-pulse" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Checking your session...</p>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return (
      <div
        data-auth-gate="required"
        className={`min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 ${
          isDoomsday
            ? 'bg-[#050606] text-[#DBD8CC]'
            : 'bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100'
        }`}
      >
        <Link
          to="/"
          className={`mb-5 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
            isDoomsday
              ? 'text-[#a3aba2] hover:text-[#4ade80]'
              : 'text-slate-600 dark:text-slate-400 hover:text-[#0492c2] dark:hover:text-sky-400'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Home
        </Link>

        <div
          className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 sm:p-7 ${
            isDoomsday
              ? 'bg-[#090d0a] border-[#585855]/55 text-[#DBD8CC]'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-5">
            <HorizonLogo size="md" />
            <div>
              <span className="block text-base font-extrabold leading-none">Horizon</span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">from LightWayCo</span>
            </div>
          </div>

          <AuthForm />
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

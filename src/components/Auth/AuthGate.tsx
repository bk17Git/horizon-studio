import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { getPref, setPref } from '../../platform/storage';
import { sanitizeRedirectPath } from '../../utils/authValidation';
import { ONBOARDING_SEEN_KEY } from '../../pages/OnboardingPage';

interface AuthGateProps {
  children: React.ReactNode;
}

/**
 * Mandatory authentication guard for all Horizon Studio app routes (/, /templates, /editor, /video).
 * Sends first-time visitors to /onboarding and returning signed-out visitors to /login.
 * Public legal pages (/privacy, /terms) and /auth/callback stay outside AuthGate.
 */
export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const { status } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (status === 'guest') {
      const target = sanitizeRedirectPath(`${location.pathname}${location.search}`, '/');
      if (target !== '/login' && target !== '/onboarding') {
        setPref('horizon_auth_return_to_v1', target);
      }
    }
  }, [status, location.pathname, location.search]);

  if (status === 'loading') {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#05070e] text-white gap-4">
        <HorizonLogo size="lg" className="animate-pulse" />
        <p className="text-sm font-bold text-slate-300">Checking your session...</p>
      </div>
    );
  }

  if (status !== 'authenticated') {
    const seenOnboarding = getPref(ONBOARDING_SEEN_KEY) === '1';
    return <Navigate to={seenOnboarding ? '/login' : '/onboarding'} replace />;
  }

  return <>{children}</>;
};

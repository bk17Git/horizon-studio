import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AuthActionResult,
  deleteCurrentAccount,
  getAuthConfig,
  getSupabaseClient,
  getVerifiedAuthUser,
  sendEmailOtpCode,
  signInWithOAuthProvider,
  signOutAccount,
  verifyEmailOtpCode,
} from '../platform/auth';
import { sanitizeRedirectPath } from '../utils/authValidation';

export type AuthStatus = 'loading' | 'guest' | 'authenticated';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  isConfigured: boolean;
  isTurnstileConfigured: boolean;
  turnstileSiteKey: string | null;
  showAuthModal: boolean;
  authReturnTo: string;
  showAccountSheet: boolean;
  openAuthModal: (returnTo?: string) => void;
  closeAuthModal: () => void;
  openAccountSheet: () => void;
  closeAccountSheet: () => void;
  signInWithGoogle: (returnTo?: string) => Promise<AuthActionResult>;
  signInWithApple: (returnTo?: string) => Promise<AuthActionResult>;
  sendEmailOtp: (email: string, returnTo?: string, captchaToken?: string) => Promise<AuthActionResult>;
  verifyEmailOtp: (
    email: string,
    code: string,
    options?: { deferCommit?: boolean }
  ) => Promise<AuthActionResult>;
  commitAuthSession: () => Promise<void>;
  signOut: () => Promise<AuthActionResult>;
  deleteAccount: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const cfg = getAuthConfig();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(cfg.isSupabaseConfigured ? 'loading' : 'guest');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authReturnTo, setAuthReturnTo] = useState('/');
  const [showAccountSheet, setShowAccountSheet] = useState(false);
  // Lets the OTP verified fold-into-checkmark animation finish before AuthGate/AuthModal unmounts
  const holdAuthCommitRef = useRef(false);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setStatus('guest');
      return;
    }

    let alive = true;
    const hydrate = async () => {
      if (holdAuthCommitRef.current) return;
      const verified = await getVerifiedAuthUser();
      if (!alive || holdAuthCommitRef.current) return;
      setUser(verified);
      setStatus(verified ? 'authenticated' : 'guest');
    };
    void hydrate();

    const { data } = client.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (!session) {
        holdAuthCommitRef.current = false;
        setUser(null);
        setStatus('guest');
        return;
      }
      if (holdAuthCommitRef.current) return;
      // Verify identity via getClaims/getUser on auth transitions
      void hydrate();
    });

    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const openAuthModal = useCallback((returnTo?: string) => {
    const current =
      returnTo ||
      (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/');
    setAuthReturnTo(sanitizeRedirectPath(current, '/'));
    setShowAuthModal(true);
  }, []);

  const closeAuthModal = useCallback(() => setShowAuthModal(false), []);
  const openAccountSheet = useCallback(() => setShowAccountSheet(true), []);
  const closeAccountSheet = useCallback(() => setShowAccountSheet(false), []);

  const signInWithGoogle = useCallback(
    (returnTo?: string) => signInWithOAuthProvider('google', returnTo || authReturnTo),
    [authReturnTo]
  );

  const signInWithApple = useCallback(
    (returnTo?: string) => signInWithOAuthProvider('apple', returnTo || authReturnTo),
    [authReturnTo]
  );

  const sendEmailOtp = useCallback(
    (email: string, returnTo?: string, captchaToken?: string) =>
      sendEmailOtpCode(email, returnTo || authReturnTo, captchaToken),
    [authReturnTo]
  );

  const commitAuthSession = useCallback(async () => {
    holdAuthCommitRef.current = false;
    const verified = await getVerifiedAuthUser();
    setUser(verified);
    setStatus(verified ? 'authenticated' : 'guest');
    setShowAuthModal(false);
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, code: string, options?: { deferCommit?: boolean }) => {
      if (options?.deferCommit) {
        holdAuthCommitRef.current = true;
      }
      const res = await verifyEmailOtpCode(email, code);
      if (!res.ok) {
        holdAuthCommitRef.current = false;
        return res;
      }
      if (!options?.deferCommit) {
        await commitAuthSession();
      }
      return res;
    },
    [commitAuthSession]
  );

  const signOut = useCallback(async () => {
    const res = await signOutAccount();
    if (res.ok) {
      setUser(null);
      setStatus('guest');
      setShowAccountSheet(false);
    }
    return res;
  }, []);

  const deleteAccount = useCallback(async () => {
    const res = await deleteCurrentAccount();
    if (res.ok) {
      setUser(null);
      setStatus('guest');
      setShowAccountSheet(false);
    }
    return res;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        isConfigured: cfg.isSupabaseConfigured,
        isTurnstileConfigured: cfg.isTurnstileConfigured,
        turnstileSiteKey: cfg.turnstileSiteKey,
        showAuthModal,
        authReturnTo,
        showAccountSheet,
        openAuthModal,
        closeAuthModal,
        openAccountSheet,
        closeAccountSheet,
        signInWithGoogle,
        signInWithApple,
        sendEmailOtp,
        verifyEmailOtp,
        commitAuthSession,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

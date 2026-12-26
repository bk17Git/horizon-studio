import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AuthActionResult,
  SyncResult,
  deleteCurrentAccount,
  getAuthConfig,
  getSupabaseClient,
  getVerifiedAuthUser,
  sendEmailOtpCode,
  signInWithOAuthProvider,
  signOutAccount,
  syncLocalDraftsToCloud,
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
  verifyEmailOtp: (email: string, code: string) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  deleteAccount: () => Promise<AuthActionResult>;
  syncLocalDrafts: () => Promise<SyncResult>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const cfg = getAuthConfig();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(cfg.isSupabaseConfigured ? 'loading' : 'guest');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authReturnTo, setAuthReturnTo] = useState('/');
  const [showAccountSheet, setShowAccountSheet] = useState(false);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setStatus('guest');
      return;
    }

    let alive = true;
    const hydrate = async () => {
      const verified = await getVerifiedAuthUser();
      if (!alive) return;
      setUser(verified);
      setStatus(verified ? 'authenticated' : 'guest');
    };
    void hydrate();

    const { data } = client.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (!session) {
        setUser(null);
        setStatus('guest');
        return;
      }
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

  const verifyEmailOtp = useCallback(async (email: string, code: string) => {
    const res = await verifyEmailOtpCode(email, code);
    if (res.ok) {
      const verified = await getVerifiedAuthUser();
      setUser(verified);
      setStatus(verified ? 'authenticated' : 'guest');
      setShowAuthModal(false);
    }
    return res;
  }, []);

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

  const syncLocalDrafts = useCallback(async (): Promise<SyncResult> => {
    if (!user?.id) return { ok: false, syncedCount: 0, error: 'Please sign in first.' };
    return syncLocalDraftsToCloud(user.id);
  }, [user?.id]);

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
        signOut,
        deleteAccount,
        syncLocalDrafts,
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

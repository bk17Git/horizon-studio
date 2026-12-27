import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { consumeAuthReturnTo, getSupabaseClient } from '../platform/auth';
import { HorizonLogo } from '../components/Branding/HorizonLogo';

/**
 * Handles OAuth PKCE redirects (/auth/callback) and returns the user safely
 * to the validated same-origin path they started from.
 */
export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const finish = async () => {
      const params = new URLSearchParams(window.location.search);
      const errDesc = params.get('error_description') || params.get('error');
      if (errDesc) {
        if (alive) setErrorMsg(errDesc);
        return;
      }

      const client = getSupabaseClient();
      if (!client) {
        if (alive) setErrorMsg('Authentication is not configured yet.');
        return;
      }

      // With `detectSessionInUrl: true`, supabase-js automatically performs the
      // single PKCE ?code= exchange during initialization. Awaiting initialize()
      // avoids a second exchangeCodeForSession() call that throws
      // "PKCE code verifier not found in storage".
      const initResult = await client.auth.initialize();
      if (initResult?.error) {
        if (alive) setErrorMsg(initResult.error.message);
        return;
      }

      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      if (sessionErr) {
        if (alive) setErrorMsg(sessionErr.message);
        return;
      }
      if (!sessionData?.session) {
        if (alive) setErrorMsg('Sign-in session was not found. Please try signing in again.');
        return;
      }

      const dest = consumeAuthReturnTo();
      if (alive) navigate(dest, { replace: true });
    };
    void finish();
    return () => {
      alive = false;
    };
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f6f3fa] p-6 gap-4 text-center">
      <HorizonLogo size="lg" />
      {errorMsg ? (
        <div className="max-w-sm space-y-3 rounded-[1.75rem] bg-white dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] p-6 shadow-morfy">
          <p className="text-sm font-bold text-rose-500">Sign-in could not complete</p>
          <p className="text-xs text-[#777382] dark:text-[#a69fb8]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] text-white text-xs font-bold shadow-morfy-rose"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <p className="text-sm font-bold text-[#777382] dark:text-[#a69fb8] animate-pulse">Completing sign-in...</p>
      )}
    </div>
  );
};

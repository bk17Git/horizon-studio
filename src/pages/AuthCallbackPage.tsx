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
      const code = params.get('code');
      if (client && code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          if (alive) setErrorMsg(error.message);
          return;
        }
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8fafc] dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 p-6 gap-4 text-center">
      <HorizonLogo size="lg" />
      {errorMsg ? (
        <div className="max-w-sm space-y-3">
          <p className="text-sm font-bold text-rose-500">Sign-in could not complete</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{errorMsg}</p>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="px-5 py-2.5 rounded-xl bg-[#0492c2] text-white text-xs font-bold"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <p className="text-sm font-bold animate-pulse">Completing sign-in...</p>
      )}
    </div>
  );
};

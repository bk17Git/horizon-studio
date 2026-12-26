import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getPref, removePref, setPref } from '../../platform/storage';
import {
  isHoneypotTriggered,
  isValidEmail,
  isValidOtpCode,
  normalizeOtpCode,
} from '../../utils/authValidation';
import { TurnstileWidget, TurnstileWidgetHandle } from './TurnstileWidget';
import { AnimatedOtpInput, OtpAnimationPhase } from './AnimatedOtpInput';
import { Mail, ShieldCheck, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, ClipboardPaste } from 'lucide-react';

const EMAIL_DRAFT_KEY = 'horizon_auth_email_draft_v1';
// Flip to true once Apple Developer Services ID & .p8 key are configured in Supabase (iOS launch).
const APPLE_AUTH_ENABLED = false;

interface AuthFormProps {
  onSuccess?: (returnTo: string) => void;
  onNavigateLegal?: () => void;
}

/**
 * Shared sign-in form used by both AuthModal (on "/") and LoginPage (/login).
 * Enforces mandatory sign-in (no guest bypass). All user photos, videos, and drafts stay local-only.
 */
export const AuthForm: React.FC<AuthFormProps> = ({ onSuccess, onNavigateLegal }) => {
  const {
    isConfigured,
    isTurnstileConfigured,
    turnstileSiteKey,
    authReturnTo,
    signInWithGoogle,
    signInWithApple,
    sendEmailOtp,
    verifyEmailOtp,
    commitAuthSession,
  } = useAuth();
  const { theme, isDoomsday } = useTheme();

  const [step, setStep] = useState<'email' | 'otp' | 'verified'>('email');
  const [email, setEmail] = useState(() => getPref(EMAIL_DRAFT_KEY) || '');
  const [otp, setOtp] = useState('');
  const [otpPhase, setOtpPhase] = useState<OtpAnimationPhase>('idle');
  const [lastFailedCode, setLastFailedCode] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);
  const errorResetTimerRef = useRef<number | null>(null);
  const verifyAdvanceTimerRef = useRef<number | null>(null);
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (email) setPref(EMAIL_DRAFT_KEY, email);
    else removePref(EMAIL_DRAFT_KEY);
  }, [email]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  useEffect(() => {
    return () => {
      if (errorResetTimerRef.current) window.clearTimeout(errorResetTimerRef.current);
      if (verifyAdvanceTimerRef.current) window.clearTimeout(verifyAdvanceTimerRef.current);
    };
  }, []);

  const widgetTheme: 'light' | 'dark' = isDoomsday || theme === 'dark' ? 'dark' : 'light';
  const accentBtn = isDoomsday
    ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30 text-white'
    : 'bg-[#0492c2] hover:bg-[#037ea8] text-white';

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!isConfigured) {
      setErrorMsg('Supabase keys are not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
      return;
    }
    setLoading(true);
    const res = provider === 'google' ? await signInWithGoogle(authReturnTo) : await signInWithApple(authReturnTo);
    setLoading(false);
    if (!res.ok) setErrorMsg(res.error || 'Could not start sign-in.');
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (isHoneypotTriggered(honeypot)) {
      setErrorMsg('Verification failed. Please refresh and try again.');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!isConfigured) {
      setErrorMsg('Supabase Auth is not connected yet. Add your Supabase URL & publishable key to enable login.');
      return;
    }
    if (isTurnstileConfigured && !captchaToken) {
      setErrorMsg('Please complete the bot check below before requesting a code.');
      return;
    }

    setLoading(true);
    const res = await sendEmailOtp(email.trim(), authReturnTo, captchaToken || undefined);
    setLoading(false);
    turnstileRef.current?.reset();
    setCaptchaToken(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to send login code.');
      return;
    }

    setOtp('');
    setOtpPhase('idle');
    setLastFailedCode(null);
    setStep('otp');
    setCooldownSec(60);
    setInfoMsg(`We sent an 8-digit code to ${email.trim()}.`);
  };

  const runVerifyOtp = useCallback(
    async (rawCode: string) => {
      const normalized = normalizeOtpCode(rawCode);
      if (verifyingRef.current || !isValidOtpCode(normalized)) return;

      verifyingRef.current = true;
      if (errorResetTimerRef.current) window.clearTimeout(errorResetTimerRef.current);
      setErrorMsg(null);
      setInfoMsg(null);
      setLastFailedCode(null);
      setLoading(true);
      setOtpPhase('checking');

      // Ensure the spring wind-up animation is clearly perceptible even on very fast networks
      const minSpin = new Promise((r) => window.setTimeout(r, 520));
      const [res] = await Promise.all([
        verifyEmailOtp(email.trim(), normalized, { deferCommit: true }),
        minSpin,
      ]);
      setLoading(false);
      verifyingRef.current = false;

      if (!res.ok) {
        setOtpPhase('error');
        const formatted = `${normalized.slice(0, 4)}-${normalized.slice(4, 8)}`;
        setLastFailedCode(formatted);
        setErrorMsg(res.error || 'Incorrect or expired code.');
        // Keep the wrong code readable briefly, then reset to dots so the user can retry cleanly
        errorResetTimerRef.current = window.setTimeout(() => {
          setOtp('');
          setOtpPhase('idle');
        }, 1200);
        return;
      }

      // Success: trigger signature fold-into-checkmark animation!
      removePref(EMAIL_DRAFT_KEY);
      setOtpPhase('verified');
      verifyAdvanceTimerRef.current = window.setTimeout(() => {
        setStep('verified');
      }, 650);
    },
    [email, verifyEmailOtp]
  );

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidOtpCode(otp)) {
      setErrorMsg('Enter the 8-digit code from your email.');
      return;
    }
    void runVerifyOtp(otp);
  };

  const handlePasteClipboard = async () => {
    if (otpPhase === 'checking' || otpPhase === 'verified') return;
    try {
      const clip = await navigator.clipboard.readText();
      const digits = normalizeOtpCode(clip).slice(0, 8);
      if (digits.length > 0) {
        setOtpPhase('idle');
        setErrorMsg(null);
        setLastFailedCode(null);
        setOtp(digits);
      }
    } catch {
      setErrorMsg('Clipboard access blocked—just tap the boxes and paste directly.');
    }
  };

  const handleContinueVerified = async () => {
    await commitAuthSession();
    onSuccess?.(authReturnTo);
  };

  const formatCooldown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              isDoomsday
                ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/60'
                : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {isTurnstileConfigured ? 'Protected by Cloudflare Turnstile' : 'Sign-In Required'}
          </span>
          <span
            data-auth-plan-badge
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              isDoomsday
                ? 'bg-[#0d130e] text-[#DBD8CC] border-[#585855]/50'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            Free Plan
          </span>
        </div>

        <h2 className="text-xl font-extrabold tracking-tight transition-all duration-300">
          {step === 'verified'
            ? 'Verified'
            : step === 'otp'
              ? 'Enter verification code'
              : 'Sign in to Horizon'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {step === 'verified'
            ? "You're signed in to Horizon Studio. Your files stay on this device."
            : step === 'otp'
              ? `Enter the 8-digit code we sent to ${email.trim()}.`
              : 'Sign in is required to use Horizon Studio. Your photos, videos, and drafts stay only on your device—nothing is uploaded to our cloud.'}
        </p>
      </div>

      {!isConfigured && step === 'email' && (
        <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
          <strong>Setup pending:</strong> Supabase environment variables aren&apos;t connected yet. Sign-in is required to open the editor.
        </div>
      )}

      {errorMsg && step === 'email' && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && step === 'email' && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      {step === 'email' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <button
              type="button"
              data-action="auth-google"
              disabled={loading || !isConfigured}
              onClick={() => handleOAuth('google')}
              className={`w-full py-3 px-4 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 ${
                isDoomsday
                  ? 'border-[#585855]/60 bg-[#0d130e] hover:border-[#4ade80] text-[#DBD8CC]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.8-4.1 2.8-7 0-.7-.1-1.4-.2-2H12z" />
                <path fill="#34A853" d="M12 21c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 .9-3.3.9-2.5 0-4.7-1.7-5.4-4H3.4v2.5C5 18.8 8.2 21 12 21z" />
                <path fill="#4A90E2" d="M6.6 13.1c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V6.8H3.4C2.5 8.5 2 10.2 2 12s.5 3.5 1.4 5.2l3.2-2.5z" />
                <path fill="#FBBC05" d="M12 5.3c1.4 0 2.7.5 3.7 1.4l2.8-2.8C16.8 2.3 14.6 1.4 12 1.4 8.2 1.4 5 3.6 3.4 6.8l3.2 2.5c.7-2.3 2.9-4 5.4-4z" />
              </svg>
              Continue with Google
            </button>

            {APPLE_AUTH_ENABLED && (
              <button
                type="button"
                data-action="auth-apple"
                disabled={loading || !isConfigured}
                onClick={() => handleOAuth('apple')}
                className={`w-full py-3 px-4 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 ${
                  isDoomsday
                    ? 'border-[#585855]/60 bg-[#0d130e] hover:border-[#4ade80] text-[#DBD8CC]'
                    : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                }`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M16.36 12.68c.02 2.25 1.98 3 2 3.01-.02.05-.31 1.08-1.03 2.13-.62.91-1.26 1.82-2.28 1.84-1 .02-1.32-.59-2.46-.59s-1.5.57-2.45.61c-.98.04-1.73-.98-2.35-1.88-1.28-1.85-2.26-5.22-.95-7.5.65-1.13 1.82-1.85 3.08-1.87.96-.02 1.87.65 2.46.65.58 0 1.68-.8 2.83-.68.48.02 1.84.19 2.71 1.46-.07.04-1.62.95-1.56 2.82zM14.5 6.84c.52-.63.87-1.5.77-2.38-.75.03-1.66.5-2.2 1.13-.48.55-.9 1.44-.79 2.3.84.06 1.7-.42 2.22-1.05z" />
                </svg>
                Continue with Apple
              </button>
            )}
          </div>

          <div className="relative flex items-center justify-center py-1">
            <div className="w-full border-t border-slate-200 dark:border-slate-700" />
            <span
              className={`px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 whitespace-nowrap ${
                isDoomsday ? 'bg-[#090d0a]' : 'bg-white dark:bg-slate-900'
              }`}
            >
              Or Email Code
            </span>
            <div className="w-full border-t border-slate-200 dark:border-slate-700" />
          </div>

          <form onSubmit={handleSendOtp} className="space-y-3" noValidate>
            <div aria-hidden="true" className="hidden">
              <label htmlFor="horizon-website-field">Website</label>
              <input
                id="horizon-website-field"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="horizon-auth-email" className="text-xs font-bold block mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="horizon-auth-email"
                  data-input="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-sm focus:outline-none focus:ring-2 ${
                    isDoomsday
                      ? 'bg-[#050606] border-[#585855]/60 text-[#DBD8CC] focus:ring-[#4ade80]/40'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:ring-[#0492c2]/40'
                  }`}
                />
              </div>
            </div>

            {isTurnstileConfigured && turnstileSiteKey && (
              <TurnstileWidget
                ref={turnstileRef}
                siteKey={turnstileSiteKey}
                theme={widgetTheme}
                action="auth_otp"
                onToken={setCaptchaToken}
              />
            )}

            <button
              type="submit"
              data-action="auth-send-otp"
              disabled={loading || !isConfigured || (isTurnstileConfigured && !captchaToken)}
              className={`w-full py-3.5 rounded-2xl font-bold text-sm shadow-lg transition-all disabled:opacity-50 ${accentBtn}`}
            >
              {loading ? 'Sending code...' : 'Send 8-Digit Sign-In Code'}
            </button>
          </form>
        </div>
      )}

      {(step === 'otp' || step === 'verified') && (
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          {step === 'otp' && (
            <button
              type="button"
              disabled={otpPhase === 'checking' || otpPhase === 'verified'}
              onClick={() => {
                setStep('email');
                setOtp('');
                setOtpPhase('idle');
                setErrorMsg(null);
                setLastFailedCode(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Change email
            </button>
          )}

          <AnimatedOtpInput
            value={otp}
            onChange={(digits) => {
              if (otpPhase === 'error') setOtpPhase('idle');
              setErrorMsg(null);
              setOtp(digits);
            }}
            phase={step === 'verified' ? 'verified' : otpPhase}
            onComplete={runVerifyOtp}
            disabled={loading}
            isDoomsday={isDoomsday}
          />

          {/* Centered live status line matching the Apple-style OTP card */}
          <div className="min-h-[20px] text-center text-xs font-medium">
            {otpPhase === 'checking' ? (
              <span className="text-slate-400 animate-pulse">Checking...</span>
            ) : otpPhase === 'error' ? (
              <span className="text-rose-500 font-semibold">{errorMsg || 'Incorrect code'}</span>
            ) : lastFailedCode ? (
              <span className="text-slate-500 dark:text-slate-400">
                <span className="line-through text-rose-500 font-mono">{lastFailedCode}</span>{' '}
                didn&apos;t match
              </span>
            ) : errorMsg ? (
              <span className="text-rose-500 font-semibold">{errorMsg}</span>
            ) : step === 'verified' ? (
              <span className="text-emerald-500 font-semibold">Code verified</span>
            ) : (
              <span className="text-slate-400">Type or paste your 8-digit code</span>
            )}
          </div>

          {step === 'verified' ? (
            <button
              type="button"
              data-action="auth-verified-continue"
              onClick={handleContinueVerified}
              className={`w-full py-3.5 rounded-full font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 horizon-stagger ${
                isDoomsday
                  ? 'bg-[#1D761C] hover:bg-[#155e14] text-white'
                  : 'bg-[#0b0b0c] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950'
              }`}
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center justify-between pt-2 text-xs font-semibold">
              <button
                type="button"
                data-action="auth-paste-otp"
                disabled={otpPhase === 'checking' || otpPhase === 'verified'}
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 disabled:opacity-40 transition-colors"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Paste code
              </button>

              <button
                type="button"
                disabled={cooldownSec > 0 || otpPhase === 'checking' || otpPhase === 'verified'}
                onClick={() => {
                  setStep('email');
                  setOtpPhase('idle');
                }}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50 font-mono tabular-nums"
              >
                {cooldownSec > 0 ? `Resend in ${formatCooldown(cooldownSec)}` : 'Send new code'}
              </button>
            </div>
          )}
        </form>
      )}

      <p className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        By signing in, you agree to our{' '}
        <Link
          to="/terms"
          onClick={onNavigateLegal}
          className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
        >
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link
          to="/privacy"
          onClick={onNavigateLegal}
          className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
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
import { X, Mail, ShieldCheck, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

const EMAIL_DRAFT_KEY = 'horizon_auth_email_draft_v1';
// Flip to true once Apple Developer Services ID & .p8 key are configured in Supabase (iOS launch).
const APPLE_AUTH_ENABLED = false;

export const AuthModal: React.FC = () => {
  const {
    showAuthModal,
    closeAuthModal,
    isConfigured,
    isTurnstileConfigured,
    turnstileSiteKey,
    authReturnTo,
    signInWithGoogle,
    signInWithApple,
    sendEmailOtp,
    verifyEmailOtp,
  } = useAuth();
  const { theme, isDoomsday } = useTheme();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState(() => getPref(EMAIL_DRAFT_KEY) || '');
  const [otp, setOtp] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);

  useEffect(() => {
    if (!showAuthModal) return;
    setErrorMsg(null);
    setInfoMsg(null);
  }, [showAuthModal]);

  useEffect(() => {
    if (email) setPref(EMAIL_DRAFT_KEY, email);
    else removePref(EMAIL_DRAFT_KEY);
  }, [email]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  if (!showAuthModal) return null;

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
      // Silently reject automated bot form fills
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
    // Turnstile tokens are single-use — always reset after submit attempt
    turnstileRef.current?.reset();
    setCaptchaToken(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to send login code.');
      return;
    }

    setStep('otp');
    setCooldownSec(60);
    setInfoMsg(`We sent a 6-digit code to ${email.trim()}.`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidOtpCode(otp)) {
      setErrorMsg('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    const res = await verifyEmailOtp(email.trim(), normalizeOtpCode(otp));
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Invalid or expired code.');
      return;
    }
    removePref(EMAIL_DRAFT_KEY);
    setOtp('');
    setStep('email');
  };

  return (
    <div
      onClick={closeAuthModal}
      className="horizon-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
    >
      <div
        data-modal="auth"
        onClick={(e) => e.stopPropagation()}
        className={`horizon-modal-card relative w-full max-w-md rounded-3xl border shadow-2xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto ${
          isDoomsday
            ? 'bg-[#090d0a] border-[#585855]/55 text-[#DBD8CC]'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
        }`}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                isDoomsday
                  ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                  : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {isTurnstileConfigured ? 'Protected by Cloudflare Turnstile' : 'Guest Editing Always Free'}
            </span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">
            {step === 'otp' ? 'Enter your code' : 'Sign in to Horizon'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {step === 'otp'
              ? 'Check your inbox (and spam folder) for your one-time sign-in code.'
              : 'Sign in to manage your Horizon Studio account. Your photos, videos, and drafts stay only on your device—nothing is uploaded to our cloud. Editing works without an account too.'}
          </p>
        </div>

        {!isConfigured && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
            <strong>Setup pending:</strong> Supabase environment variables aren&apos;t connected yet. You can keep editing everything locally in Guest Mode.
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {step === 'email' ? (
          <div className="space-y-4">
            {/* OAuth Providers */}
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

            {/* Passwordless Email OTP Form */}
            <form onSubmit={handleSendOtp} className="space-y-3" noValidate>
              {/* Hidden honeypot input against naive bots */}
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

              {/* Cloudflare Turnstile Bot Verification */}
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
                {loading ? 'Sending code...' : 'Send 6-Digit Sign-In Code'}
              </button>
            </form>

            <button
              type="button"
              onClick={closeAuthModal}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Continue as Guest
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setOtp('');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Change email ({email})
            </button>

            <div>
              <label htmlFor="horizon-auth-otp" className="text-xs font-bold block mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                id="horizon-auth-otp"
                data-input="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(normalizeOtpCode(e.target.value))}
                className={`w-full px-4 py-3.5 rounded-2xl border text-center text-2xl font-mono tracking-[0.35em] focus:outline-none focus:ring-2 ${
                  isDoomsday
                    ? 'bg-[#050606] border-[#585855]/60 text-[#4ade80] focus:ring-[#4ade80]/40'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:ring-[#0492c2]/40'
                }`}
              />
            </div>

            <button
              type="submit"
              data-action="auth-verify-otp"
              disabled={loading || !isValidOtpCode(otp)}
              className={`w-full py-3.5 rounded-2xl font-bold text-sm shadow-lg transition-all disabled:opacity-50 ${accentBtn}`}
            >
              {loading ? 'Verifying...' : 'Verify & Sign In'}
            </button>

            <button
              type="button"
              disabled={cooldownSec > 0}
              onClick={() => setStep('email')}
              className="w-full py-2 text-xs font-semibold text-slate-500 disabled:opacity-50"
            >
              {cooldownSec > 0 ? `Resend code in ${cooldownSec}s` : 'Send a new code'}
            </button>
          </form>
        )}

        <p className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          By signing in, you agree to our{' '}
          <Link
            to="/terms"
            onClick={closeAuthModal}
            className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            to="/privacy"
            onClick={closeAuthModal}
            className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
};

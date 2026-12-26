import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, HardDrive, ShieldCheck } from 'lucide-react';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import { StudioShowcasePanel } from '../components/Auth/StudioShowcasePanel';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { setPref } from '../platform/storage';

export const ONBOARDING_SEEN_KEY = 'horizon_onboarding_seen_v1';

/**
 * First-visit dark editorial onboarding page inspired by the sleek creator-studio intro flow.
 * Marks onboarding seen on "Let's Start" / "Sign in" and transitions cleanly to /login.
 */
export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { status } = useAuth();
  const { isDoomsday } = useTheme();

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  const goToLogin = () => {
    setPref(ONBOARDING_SEEN_KEY, '1');
    navigate('/login', { replace: true });
  };

  return (
    <div
      data-page="onboarding"
      className="min-h-[100dvh] w-full flex flex-col bg-[#05070e] text-white overflow-x-hidden relative"
    >
      {/* Subtle atmospheric glow */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background: isDoomsday
            ? 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(29, 118, 28, 0.30), transparent 65%)'
            : 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(2, 190, 221, 0.22), transparent 65%)',
        }}
      />

      {/* Minimal top header */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <HorizonLogo size="md" />
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-white">Horizon</span>
            <span className="block text-[10px] text-slate-400">from LightWayCo</span>
          </div>
        </div>
        <button
          type="button"
          onClick={goToLogin}
          data-action="onboarding-skip"
          className="text-xs font-semibold text-slate-300 hover:text-white transition-colors px-3 py-1.5 rounded-xl hover:bg-white/5"
        >
          Sign In
        </button>
      </header>

      {/* Main Onboarding Showcase */}
      <main className="relative z-10 flex-1 w-full max-w-md lg:max-w-5xl mx-auto px-5 sm:px-8 py-2 sm:py-8 flex flex-col lg:grid lg:grid-cols-2 lg:items-center lg:gap-14 justify-center gap-5">
        {/* Visual Preview Card */}
        <div className="horizon-stagger w-full" style={{ animationDelay: '40ms' }}>
          <StudioShowcasePanel compact isDoomsday={isDoomsday} />
        </div>

        {/* Copy + Primary CTA */}
        <div className="flex flex-col gap-3.5 sm:gap-5 pb-2 lg:pb-0">
          <div className="horizon-stagger flex flex-wrap items-center gap-2" style={{ animationDelay: '140ms' }}>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                isDoomsday
                  ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/60'
                  : 'bg-[#02bedd]/10 text-[#38bdf8] border-[#02bedd]/25'
              }`}
            >
              <HardDrive className="w-3 h-3" />
              Local-Only Storage
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border border-white/15 bg-white/5 text-slate-200">
              <ShieldCheck className="w-3 h-3" />
              Free Plan
            </span>
          </div>

          <div className="horizon-stagger space-y-2.5 sm:space-y-3" style={{ animationDelay: '180ms' }}>
            <h1 className="text-[1.95rem] sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Unlock Your{' '}
              <span
                className={`block bg-clip-text text-transparent horizon-text-shimmer ${
                  isDoomsday
                    ? 'bg-gradient-to-r from-[#4ade80] via-[#a3e635] to-[#1D761C]'
                    : 'bg-gradient-to-r from-[#38bdf8] via-[#02bedd] to-[#0ea5e9]'
                }`}
              >
                Creative Potential
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-md">
              Edit photos, seamless carousels, and videos directly on your device—zero watermarks, zero cloud uploads.
            </p>
          </div>

          <div className="horizon-stagger space-y-3 pt-1" style={{ animationDelay: '280ms' }}>
            <button
              type="button"
              data-action="onboarding-start"
              onClick={goToLogin}
              className={`horizon-cta-shine w-full sm:w-auto sm:min-w-[260px] py-4 px-7 rounded-2xl font-bold text-base text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.015] active:scale-[0.985] ${
                isDoomsday
                  ? 'bg-gradient-to-r from-[#1D761C] to-[#22c55e] shadow-[0_12px_36px_-8px_rgba(34,197,94,0.55)]'
                  : 'bg-gradient-to-r from-[#0492c2] via-[#02bedd] to-[#0284c7] shadow-[0_12px_36px_-8px_rgba(2,190,221,0.55)]'
              }`}
            >
              Let&apos;s Start
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Subtle legal footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 py-3.5 sm:py-5 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-[11px] text-slate-500">
        <span>Horizon Studio by LightWayCo</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-slate-200 underline underline-offset-2">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-slate-200 underline underline-offset-2">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
};

import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, HardDrive, ShieldCheck } from 'lucide-react';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import { StudioShowcasePanel } from '../components/Auth/StudioShowcasePanel';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { setPref } from '../platform/storage';

export const ONBOARDING_SEEN_KEY = 'horizon_onboarding_seen_v1';

/**
 * First-visit airy futuristic onboarding screen matching the Morfy Studio iridescent pastel theme.
 * Marks onboarding seen on "Let's Start" / "Sign In" and routes cleanly to /login.
 */
export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { status } = useAuth();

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
      className="min-h-[100dvh] w-full flex flex-col bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f5f2fa] overflow-x-hidden relative transition-colors duration-200"
    >
      {/* Subtle pastel ambient washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-75 dark:opacity-35"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 15% 5%, rgba(244, 124, 164, 0.16), transparent 65%), radial-gradient(ellipse 55% 45% at 88% 12%, rgba(139, 198, 248, 0.18), transparent 65%), radial-gradient(ellipse 55% 40% at 50% 95%, rgba(184, 166, 248, 0.14), transparent 65%)',
        }}
      />

      {/* Minimal Header */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <HorizonLogo size="md" />
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight">Horizon</span>
            <span className="block text-[10px] text-[#777382] dark:text-[#a9a2bc]">
              from LightWayCo
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={goToLogin}
            data-action="onboarding-skip"
            className="text-xs font-bold text-[#f47ca4] hover:text-[#e86390] transition-colors px-3 py-1.5 rounded-full bg-[#fdeaf1] dark:bg-[#f47ca4]/15"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Main Showcase */}
      <main className="relative z-10 flex-1 w-full max-w-md lg:max-w-5xl mx-auto px-5 sm:px-8 py-2 sm:py-8 flex flex-col lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 justify-center gap-4">
        {/* Futuristic 3D Liquid Orb */}
        <div className="horizon-stagger w-full" style={{ animationDelay: '40ms' }}>
          <StudioShowcasePanel compact />
        </div>

        {/* Copy + CTA */}
        <div className="flex flex-col gap-3.5 sm:gap-5 pb-2 lg:pb-0 text-center lg:text-left items-center lg:items-start">
          <div
            className="horizon-stagger flex flex-wrap items-center justify-center lg:justify-start gap-2"
            style={{ animationDelay: '130ms' }}
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[#efeafe] dark:bg-[#b8a6f8]/15 text-[#7c61e2] dark:text-[#c9bafa]">
              <HardDrive className="w-3 h-3" />
              Local-Only Storage
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[#fdeaf1] dark:bg-[#f47ca4]/15 text-[#e86390] dark:text-[#f8a3bf]">
              <ShieldCheck className="w-3 h-3" />
              Free Plan
            </span>
          </div>

          <div className="horizon-stagger space-y-2.5 sm:space-y-3" style={{ animationDelay: '180ms' }}>
            <h1 className="text-[2rem] sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#1f1e24] dark:text-white">
              Get more Creative With{' '}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#f47ca4] via-[#b8a6f8] to-[#7ec2f8]">
                Horizon Studio
              </span>
            </h1>
            <p className="text-sm sm:text-base text-[#777382] dark:text-[#a9a2bc] leading-relaxed max-w-md mx-auto lg:mx-0">
              Edit photos, seamless carousels, and videos directly on your device—zero watermarks, zero cloud uploads.
            </p>
          </div>

          <div className="horizon-stagger w-full sm:w-auto pt-1" style={{ animationDelay: '260ms' }}>
            <button
              type="button"
              data-action="onboarding-start"
              onClick={goToLogin}
              className="horizon-cta-shine w-full sm:w-auto sm:min-w-[260px] py-4 px-8 rounded-full font-bold text-base text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.985] bg-gradient-to-r from-[#f47ca4] via-[#d792ee] to-[#8bc6f8] shadow-[0_14px_34px_-10px_rgba(244,124,164,0.52)]"
            >
              Let&apos;s Start
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Legal Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 py-3.5 sm:py-5 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-[11px] text-[#9895a3]">
        <span>Horizon Studio by LightWayCo</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-[#f47ca4] underline underline-offset-2">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[#f47ca4] underline underline-offset-2">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
};

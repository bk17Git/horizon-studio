import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, HardDrive, Layers, Sparkles } from 'lucide-react';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { AuthForm } from '../components/Auth/AuthForm';
import { StudioShowcasePanel } from '../components/Auth/StudioShowcasePanel';
import { useAuth } from '../context/AuthContext';
import { consumeAuthReturnTo } from '../platform/auth';
import { setPref } from '../platform/storage';
import { ONBOARDING_SEEN_KEY } from './OnboardingPage';

/**
 * Dedicated full-screen Login Page (/login) styled in the airy Morfy iridescent pastel theme.
 * Preserves the exact 8-digit folding AnimatedOtpInput untouched.
 */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-white gap-4">
        <div className="w-16 h-16 horizon-liquid-orb" />
        <p className="text-sm font-bold text-[#777382] dark:text-[#a9a2bc]">Checking your session...</p>
      </div>
    );
  }

  if (status === 'authenticated') {
    const dest = consumeAuthReturnTo();
    return <Navigate to={dest || '/'} replace />;
  }

  const handleSuccess = (returnTo: string) => {
    const dest = returnTo && returnTo !== '/login' && returnTo !== '/onboarding' ? returnTo : '/';
    navigate(dest, { replace: true });
  };

  return (
    <div
      data-page="login"
      className="min-h-[100dvh] w-full flex flex-col relative overflow-x-hidden transition-colors duration-200 bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f5f2fa]"
    >
      {/* Subtle iridescent ambient washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-80 dark:opacity-35"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 15% 5%, rgba(244, 124, 164, 0.16), transparent 65%), radial-gradient(ellipse 55% 45% at 90% 10%, rgba(139, 198, 248, 0.18), transparent 65%), radial-gradient(ellipse 55% 40% at 50% 95%, rgba(184, 166, 248, 0.15), transparent 65%)',
        }}
      />

      {/* Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <HorizonLogo size="md" />
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight">Horizon</span>
            <span className="block text-[10px] text-[#777382] dark:text-[#a9a2bc]">from LightWayCo</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPref(ONBOARDING_SEEN_KEY, '');
              navigate('/onboarding');
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#777382] dark:text-[#a9a2bc] hover:text-[#f47ca4] px-3 py-1.5 rounded-full bg-white/80 dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Intro
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Desktop Showcase */}
        <section className="hidden lg:flex flex-col gap-6 horizon-stagger" style={{ animationDelay: '60ms' }}>
          <StudioShowcasePanel />
          <div className="space-y-2 text-center lg:text-left">
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Your entire creator studio, right on your device.
            </h1>
            <p className="text-sm text-[#777382] dark:text-[#a9a2bc] leading-relaxed max-w-md">
              Seamless carousels, 3D LUT film color grading, Chroma Key cutouts, and multi-track video editing—without uploading your files to the cloud.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: HardDrive, label: 'Local-Only Files', bg: 'bg-[#efeafe] dark:bg-[#b8a6f8]/15', ink: 'text-[#7c61e2] dark:text-[#c9bafa]' },
              { icon: Layers, label: 'Photo & Carousels', bg: 'bg-[#e8f3ff] dark:bg-[#8bc6f8]/15', ink: 'text-[#4895dc] dark:text-[#9dd1fa]' },
              { icon: Sparkles, label: 'Video & 3D LUTs', bg: 'bg-[#fdeaf1] dark:bg-[#f47ca4]/15', ink: 'text-[#e86390] dark:text-[#f8a3bf]' },
            ].map(({ icon: Icon, label, bg, ink }) => (
              <div
                key={label}
                className="rounded-3xl border p-3.5 flex flex-col gap-2 text-xs font-bold bg-white/90 dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] shadow-morfy"
              >
                <span className={`w-8 h-8 rounded-2xl flex items-center justify-center ${bg} ${ink}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Login Card */}
        <section className="w-full max-w-md mx-auto lg:mx-0 lg:ml-auto horizon-stagger" style={{ animationDelay: '130ms' }}>
          <div className="rounded-[2rem] border shadow-morfy p-6 sm:p-8 backdrop-blur-xl bg-white/95 dark:bg-[#171324]/95 border-[#ece8f1] dark:border-[#2a233d] text-[#1f1e24] dark:text-[#f5f2fa]">
            <AuthForm onSuccess={handleSuccess} />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-[11px] text-[#9895a3]">
        <span>Horizon Studio by LightWayCo</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-[#f47ca4] hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-[#f47ca4] hover:underline">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
};

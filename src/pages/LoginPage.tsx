import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, HardDrive, Layers, Sparkles } from 'lucide-react';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { AuthForm } from '../components/Auth/AuthForm';
import { StudioShowcasePanel } from '../components/Auth/StudioShowcasePanel';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { consumeAuthReturnTo } from '../platform/auth';
import { setPref } from '../platform/storage';
import { ONBOARDING_SEEN_KEY } from './OnboardingPage';

/**
 * Dedicated full-screen Login Page (/login).
 * Signed-out visitors land here after onboarding; signed-in users redirect straight into the app.
 */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { status } = useAuth();
  const { isDoomsday } = useTheme();

  if (status === 'loading') {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#05070e] text-white gap-4">
        <HorizonLogo size="lg" className="animate-pulse" />
        <p className="text-sm font-bold text-slate-300">Checking your session...</p>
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
      className={`min-h-[100dvh] w-full flex flex-col relative overflow-x-hidden transition-colors duration-200 ${
        isDoomsday
          ? 'bg-[#050606] text-[#DBD8CC]'
          : 'bg-slate-50 dark:bg-[#05070e] text-slate-900 dark:text-slate-100'
      }`}
    >
      {/* Ambient background glow */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background: isDoomsday
            ? 'radial-gradient(ellipse 70% 50% at 20% 0%, rgba(29, 118, 28, 0.24), transparent 65%)'
            : 'radial-gradient(ellipse 70% 50% at 20% 0%, rgba(2, 190, 221, 0.14), transparent 65%)',
        }}
      />

      {/* Minimal Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <HorizonLogo size="md" />
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight">Horizon</span>
            <span className="block text-[10px] text-slate-500 dark:text-slate-400">from LightWayCo</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPref(ONBOARDING_SEEN_KEY, '');
              navigate('/onboarding');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0492c2] dark:hover:text-sky-400 px-2.5 py-1.5 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Intro
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Desktop Editorial Showcase */}
        <section className="hidden lg:flex flex-col gap-6 horizon-stagger" style={{ animationDelay: '60ms' }}>
          <StudioShowcasePanel isDoomsday={isDoomsday} />
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Your entire creator studio, right on your device.
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md">
              Seamless carousels, 3D LUT film color grading, Chroma Key cutouts, and multi-track video editing—without uploading your files to the cloud.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: HardDrive, label: 'Local-Only Files' },
              { icon: Layers, label: 'Photo & Carousels' },
              { icon: Sparkles, label: 'Video & 3D LUTs' },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className={`rounded-2xl border p-3 flex flex-col gap-2 text-xs font-semibold ${
                  isDoomsday
                    ? 'bg-[#090d0a]/80 border-[#585855]/40 text-[#DBD8CC]'
                    : 'bg-white/80 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                }`}
              >
                <Icon className={`w-4 h-4 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Login Card */}
        <section className="w-full max-w-md mx-auto lg:mx-0 lg:ml-auto horizon-stagger" style={{ animationDelay: '130ms' }}>
          <div
            className={`rounded-3xl border shadow-2xl p-6 sm:p-8 backdrop-blur-xl ${
              isDoomsday
                ? 'bg-[#090d0a]/95 border-[#585855]/55 text-[#DBD8CC]'
                : 'bg-white dark:bg-[#0b101d]/95 border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100'
            }`}
          >
            <AuthForm onSuccess={handleSuccess} />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-[11px] text-slate-500">
        <span>Horizon Studio by LightWayCo</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { AuthButton } from '../Auth/AuthButton';

import { useSafeBack } from '../../utils/navHistory';

interface LegalLayoutProps {
  activePage: 'privacy' | 'terms';
  title: string;
  effectiveDate: string;
  lastUpdated: string;
  children: React.ReactNode;
}

export const LegalLayout: React.FC<LegalLayoutProps> = ({
  activePage,
  title,
  effectiveDate,
  lastUpdated,
  children,
}) => {
  const goBack = useSafeBack('/');

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300 bg-white dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100">
      {/* Sticky Header */}
      <nav
        aria-label="Main navigation"
        className="sticky top-0 z-50 backdrop-blur-lg border-b transition-colors bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-nav-back
              onClick={() => goBack('/')}
              aria-label="Go back"
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <Link to="/" className="flex items-center gap-2 min-w-0">
              <HorizonLogo size="md" />
              <div className="min-w-0">
                <span className="block text-[15px] sm:text-lg font-extrabold tracking-tight leading-none text-slate-900 dark:text-white">
                  Horizon
                </span>
                <span className="block text-[9px] sm:text-xs font-medium leading-tight mt-0.5 truncate text-slate-500 dark:text-slate-400">
                  from LightWayCo
                </span>
              </div>
            </Link>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <AuthButton />
            <ThemeToggle className="max-[420px]:w-7 max-[420px]:h-7" />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Document Switcher */}
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl border mb-7 bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <Link
            to="/privacy"
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activePage === 'privacy'
                ? 'bg-white dark:bg-slate-800 text-[#0492c2] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activePage === 'terms'
                ? 'bg-white dark:bg-slate-800 text-[#0492c2] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Terms of Service
          </Link>
        </div>

        <article className="space-y-8">
          <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <p>
                <strong className="text-slate-700 dark:text-slate-200">Effective date:</strong>{' '}
                {effectiveDate}
              </p>
              <p>
                <strong className="text-slate-700 dark:text-slate-200">Last updated:</strong>{' '}
                {lastUpdated}
              </p>
            </div>
          </header>

          <div className="space-y-7 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:mb-3 [&_h2]:mt-2 [&_h2]:text-slate-900 dark:[&_h2]:text-white [&_h3]:text-slate-900 dark:[&_h3]:text-white [&_a]:text-[#0492c2] dark:[&_a]:text-sky-400 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mb-2 [&_h3]:mt-4 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ul]:mt-3 [&_ul+p]:mt-3 [&_a]:underline [&_a]:underline-offset-2">
            {children}
          </div>
        </article>
      </main>

      {/* Matching Footer */}
      <footer className="py-8 border-t bg-slate-50 dark:bg-[#080c14] border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HorizonLogo size="sm" />
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">Horizon</span>
              <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline font-medium text-[#0492c2] dark:text-sky-400"
                >
                  LightWayCo
                </a>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <Link to="/privacy" className="hover:underline hover:text-[#0492c2] dark:hover:text-sky-400">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline hover:text-[#0492c2] dark:hover:text-sky-400">
              Terms of Service
            </Link>
            <span>Photo, carousel, and video editor built by LightWayCo.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

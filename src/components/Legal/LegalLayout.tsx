import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { AuthButton } from '../Auth/AuthButton';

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
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300 bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f6f3fa]">
      {/* Sticky Header */}
      <nav
        aria-label="Main navigation"
        className="sticky top-0 z-50 backdrop-blur-xl border-b transition-colors bg-[#faf8fb]/85 dark:bg-[#0e0b16]/85 border-[#ece8f1] dark:border-[#2a233d]"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Back to Horizon Studio home"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 text-[#5c5868] dark:text-[#c9c3d8] hover:text-[#e05688] dark:hover:text-[#f9a6c3] hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <Link to="/" className="flex items-center gap-2 min-w-0">
              <HorizonLogo size="md" />
              <div className="min-w-0">
                <span className="block text-[15px] sm:text-lg font-extrabold tracking-tight leading-none text-[#1f1e24] dark:text-white">
                  Horizon
                </span>
                <span className="block text-[9px] sm:text-xs font-medium leading-tight mt-0.5 truncate text-[#777382] dark:text-[#a69fb8]">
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
        <div className="inline-flex items-center gap-1 p-1 rounded-full border mb-7 bg-[#f5f2f8] dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d]">
          <Link
            to="/privacy"
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              activePage === 'privacy'
                ? 'bg-white dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3] shadow-sm'
                : 'text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
            }`}
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              activePage === 'terms'
                ? 'bg-white dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3] shadow-sm'
                : 'text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
            }`}
          >
            Terms of Service
          </Link>
        </div>

        <article className="space-y-8 rounded-[2rem] bg-white dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] p-6 sm:p-10 shadow-morfy">
          <header className="pb-6 border-b border-[#ece8f1] dark:border-[#2a233d]">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1f1e24] dark:text-white">
              {title}
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-[#777382] dark:text-[#a69fb8]">
              <p>
                <strong className="text-[#1f1e24] dark:text-[#f6f3fa]">Effective date:</strong>{' '}
                {effectiveDate}
              </p>
              <p>
                <strong className="text-[#1f1e24] dark:text-[#f6f3fa]">Last updated:</strong>{' '}
                {lastUpdated}
              </p>
            </div>
          </header>

          <div className="space-y-7 text-[15px] leading-relaxed text-[#45424f] dark:text-[#d5cfe3] [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:mb-3 [&_h2]:mt-2 [&_h2]:text-[#1f1e24] dark:[&_h2]:text-white [&_h3]:text-[#1f1e24] dark:[&_h3]:text-white [&_a]:text-[#e05688] dark:[&_a]:text-[#f9a6c3] [&_h3]:text-base [&_h3]:font-bold [&_h3]:mb-2 [&_h3]:mt-4 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ul]:mt-3 [&_ul+p]:mt-3 [&_a]:underline [&_a]:underline-offset-2">
            {children}
          </div>
        </article>
      </main>

      {/* Matching Footer */}
      <footer className="py-8 border-t bg-[#f5f2f8]/80 dark:bg-[#0b0912] border-[#ece8f1] dark:border-[#2a233d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HorizonLogo size="sm" />
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-[#1f1e24] dark:text-[#f6f3fa]">Horizon</span>
              <span className="text-xs sm:text-sm font-medium text-[#777382] dark:text-[#a69fb8]">
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline font-medium text-[#e05688] dark:text-[#f9a6c3]"
                >
                  LightWayCo
                </a>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#9895a3] dark:text-[#7f7792]">
            <Link to="/privacy" className="hover:underline hover:text-[#e05688] dark:hover:text-[#f9a6c3]">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline hover:text-[#e05688] dark:hover:text-[#f9a6c3]">
              Terms of Service
            </Link>
            <span>Photo, carousel, and video editor built by LightWayCo.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

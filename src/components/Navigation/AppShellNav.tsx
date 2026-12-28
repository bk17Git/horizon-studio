import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LayoutTemplate, FolderOpen, User, HelpCircle, Plus, Sparkles, Calendar } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { AuthButton } from '../Auth/AuthButton';
import { useAuth } from '../../context/AuthContext';

export type AppNavTab = 'home' | 'ideas' | 'calendar' | 'templates' | 'projects' | 'profile';

interface AppShellNavProps {
  activeTab: AppNavTab;
  onOpenCreate?: () => void;
  onOpenHelp?: () => void;
}

/**
 * Shared responsive navigation shell:
 * - Desktop (md+): top header bar with Home, Templates, Projects, utility controls, Profile avatar, and optional + New Project.
 * - Mobile (<md): clean compact top bar + fixed bottom tab bar (Home, Templates, Projects, Profile).
 */
export const AppShellNav: React.FC<AppShellNavProps> = ({
  activeTab,
  onOpenCreate,
  onOpenHelp,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const desktopNavItems: { id: Exclude<AppNavTab, 'profile'>; label: string; icon: React.ElementType; path: string }[] = [
    { id: 'home', label: 'Home', icon: Home, path: '/' },
    { id: 'ideas', label: 'Ideas', icon: Sparkles, path: '/ideas' },
    { id: 'calendar', label: 'Calendar', icon: Calendar, path: '/calendar' },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate, path: '/templates' },
    { id: 'projects', label: 'Projects', icon: FolderOpen, path: '/projects' },
  ];

  const mobileNavItems: { id: 'home' | 'ideas' | 'calendar' | 'projects'; label: string; icon: React.ElementType; path: string }[] = [
    { id: 'home', label: 'Home', icon: Home, path: '/' },
    { id: 'ideas', label: 'Ideas', icon: Sparkles, path: '/ideas' },
    { id: 'calendar', label: 'Calendar', icon: Calendar, path: '/calendar' },
    { id: 'projects', label: 'Projects', icon: FolderOpen, path: '/projects' },
  ];

  const isProfileActive = activeTab === 'profile';

  return (
    <>
      {/* TOP BAR (compact on mobile, full navigation on desktop) */}
      <nav
        aria-label="Main navigation"
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 shrink-0 text-left group"
          >
            <HorizonLogo size="md" />
            <div className="leading-tight">
              <span className="block text-[16px] sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Horizon
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                from LightWayCo
              </span>
            </div>
          </button>

          {/* Desktop Primary Tabs */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-2xl border bg-slate-100/80 dark:bg-slate-900/90 border-slate-200/70 dark:border-slate-800">
            {desktopNavItems.map(({ id, label, icon: Icon, path }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-desktop-nav={id}
                  onClick={() => navigate(path)}
                  className={`inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1.5 rounded-xl text-sm font-bold border transition-all ${
                    isActive
                      ? 'bg-[#0492c2]/10 text-[#0492c2] dark:bg-[#0492c2]/20 dark:text-[#38bdf8] border-[#0492c2]/20 shadow-sm'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                data-action="open-help"
                aria-label="Help and Tutorial"
                title="Help & Quick Tutorial"
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl border transition-colors bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <ThemeToggle />

            {/* Desktop profile avatar routing to /profile */}
            <div className="hidden md:flex items-center">
              <AuthButton />
            </div>

            {onOpenCreate && (
              <button
                type="button"
                data-nav-new-project
                onClick={onOpenCreate}
                className="hidden md:inline-flex horizon-cta-shine items-center gap-1.5 px-4 py-2 rounded-xl text-white font-bold text-sm shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] bg-[#0492c2] hover:bg-[#037ea8] shadow-[#0492c2]/25"
              >
                <Plus className="w-4 h-4" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILE BOTTOM TAB BAR (hidden on md+ desktop) */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-[#0b0f19]/95 border-slate-200/80 dark:border-slate-800/90"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {mobileNavItems.map(({ id, label, icon: Icon, path }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-mobile-nav={id}
                onClick={() => navigate(path)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
                  isActive
                    ? 'text-[#0492c2] dark:text-[#38bdf8]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isActive && (
                  <span className="absolute top-1.5 h-0.5 w-6 rounded-full bg-[#0492c2] dark:bg-[#38bdf8]" />
                )}
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className={`text-[10px] ${isActive ? 'font-bold' : 'font-semibold'}`}>
                  {label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-mobile-nav="profile"
            onClick={() => navigate('/profile')}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
              isProfileActive
                ? 'text-[#0492c2] dark:text-[#38bdf8]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isProfileActive && (
              <span className="absolute top-1.5 h-0.5 w-6 rounded-full bg-[#0492c2] dark:bg-[#38bdf8]" />
            )}
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className={`w-5 h-5 rounded-full object-cover ring-1 ${
                  isProfileActive
                    ? 'ring-[#0492c2] dark:ring-[#38bdf8]'
                    : 'ring-slate-300 dark:ring-slate-600'
                }`}
              />
            ) : (
              <User className="w-5 h-5" strokeWidth={isProfileActive ? 2.4 : 1.9} />
            )}
            <span className={`text-[10px] ${isProfileActive ? 'font-bold' : 'font-semibold'}`}>
              Profile
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};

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
  hideMobileTopBar?: boolean;
}

/**
 * Shared responsive navigation shell:
 * - Desktop (md+): top header bar with Home, Ideas, Calendar, Templates, Projects, utility controls, Profile avatar, and optional + New Project.
 * - Mobile (<md): optional compact top bar + sleek floating pill bottom bar with centered glowing + button.
 */
export const AppShellNav: React.FC<AppShellNavProps> = ({
  activeTab,
  onOpenCreate,
  onOpenHelp,
  hideMobileTopBar = false,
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

  const isProfileActive = activeTab === 'profile';

  return (
    <>
      {/* TOP BAR (compact on mobile unless hidden by mobile hero, full navigation on desktop) */}
      <nav
        aria-label="Main navigation"
        className={`${hideMobileTopBar ? 'hidden md:block' : 'block'} sticky top-0 z-40 backdrop-blur-xl border-b transition-colors bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800/80`}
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

      {/* MOBILE FLOATING PILL BOTTOM BAR with centered glowing + Create button (hidden on md+ desktop) */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className="md:hidden fixed bottom-3 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none flex justify-center"
      >
        <div className="pointer-events-auto w-full max-w-[360px] h-[60px] px-2 rounded-full bg-[#0c1220]/95 dark:bg-[#111827]/95 backdrop-blur-xl border border-white/10 shadow-[0_14px_34px_-8px_rgba(2,6,23,0.65)] grid grid-cols-5 items-center">
          {/* Home */}
          <button
            type="button"
            data-mobile-nav="home"
            onClick={() => navigate('/')}
            aria-label="Home"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'home'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.3 : 1.8} />
          </button>

          {/* Ideas */}
          <button
            type="button"
            data-mobile-nav="ideas"
            onClick={() => navigate('/ideas')}
            aria-label="Ideas and Script Studio"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'ideas'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-5 h-5" strokeWidth={activeTab === 'ideas' ? 2.3 : 1.8} />
          </button>

          {/* Centered Glowing + Create Button */}
          <button
            type="button"
            data-mobile-create-fab
            onClick={() => (onOpenCreate ? onOpenCreate() : navigate('/projects'))}
            aria-label="Create new project"
            className="mx-auto w-12 h-12 rounded-full flex items-center justify-center text-white border border-[#38bdf8]/60 bg-[radial-gradient(circle_at_35%_30%,#38bdf8_0%,#0492c2_45%,#0b1220_100%)] shadow-[0_0_22px_rgba(56,189,248,0.45)] transition-transform active:scale-90"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Calendar */}
          <button
            type="button"
            data-mobile-nav="calendar"
            onClick={() => navigate('/calendar')}
            aria-label="Content Calendar"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'calendar'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Calendar className="w-5 h-5" strokeWidth={activeTab === 'calendar' ? 2.3 : 1.8} />
          </button>

          {/* Profile */}
          <button
            type="button"
            data-mobile-nav="profile"
            onClick={() => navigate('/profile')}
            aria-label="Profile"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              isProfileActive
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className={`w-6 h-6 rounded-full object-cover ring-1 ${
                  isProfileActive ? 'ring-[#0492c2]' : 'ring-white/40'
                }`}
              />
            ) : (
              <User className="w-5 h-5" strokeWidth={isProfileActive ? 2.3 : 1.8} />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};

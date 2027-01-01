import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LayoutTemplate, FolderOpen, User, HelpCircle, Plus, Sparkles, Calendar, FileText, ArrowLeft } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { AuthButton } from '../Auth/AuthButton';
import { useAuth } from '../../context/AuthContext';
import { useSafeBack } from '../../utils/navHistory';

export type AppNavTab = 'home' | 'ideas' | 'scripts' | 'calendar' | 'templates' | 'projects' | 'profile';

interface AppShellNavProps {
  activeTab: AppNavTab;
  onOpenCreate?: () => void;
  onOpenHelp?: () => void;
  onBack?: () => void;
  backLabel?: string;
  hideMobileTopBar?: boolean;
}

/**
 * Shared responsive navigation shell:
 * - Desktop (md+): top header bar with Back arrow on sub-pages, primary tabs, utility controls, Profile avatar, and optional + New Project.
 * - Mobile (<md): top bar with Back arrow on sub-pages + sleek floating pill bottom bar with centered glowing + button.
 */
export const AppShellNav: React.FC<AppShellNavProps> = ({
  activeTab,
  onOpenCreate,
  onOpenHelp,
  onBack,
  backLabel = 'Go back',
  hideMobileTopBar = false,
}) => {
  const navigate = useNavigate();
  const goBack = useSafeBack('/');
  const { user } = useAuth();
  const showBackArrow = activeTab !== 'home' || Boolean(onBack);

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const desktopNavItems: { id: Exclude<AppNavTab, 'profile'>; label: string; icon: React.ElementType; path: string }[] = [
    { id: 'home', label: 'Home', icon: Home, path: '/' },
    { id: 'ideas', label: 'Ideas', icon: Sparkles, path: '/ideas' },
    { id: 'scripts', label: 'Scripts', icon: FileText, path: '/scripts' },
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
        className={`${hideMobileTopBar ? 'hidden md:block' : 'block'} sticky top-0 z-40 border-b transition-colors bg-white/92 dark:bg-[#080d1a]/92 md:bg-white/75 md:dark:bg-[#080d1a]/75 md:backdrop-blur-md border-white/75 dark:border-white/10 shadow-[0_4px_18px_-12px_rgba(15,23,42,0.1)]`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left: Safe Back Arrow (on sub-pages) + Brand */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            {showBackArrow && (
              <button
                type="button"
                data-nav-back
                onClick={() => (onBack ? onBack() : goBack('/'))}
                aria-label={backLabel}
                title={backLabel}
                className="w-9 h-9 rounded-full horizon-glass-btn flex items-center justify-center text-slate-700 dark:text-slate-100 hover:text-[#0492c2] dark:hover:text-[#38bdf8] shrink-0 active:scale-95 transition-transform"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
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
          </div>

          {/* Desktop Primary Tabs */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full horizon-glass">
            {desktopNavItems.map(({ id, label, icon: Icon, path }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-desktop-nav={id}
                  onClick={() => navigate(path)}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-full text-xs lg:text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0492c2]/14 text-[#0492c2] dark:bg-[#38bdf8]/20 dark:text-[#7dd3fc] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200 hover:text-[#0492c2] dark:hover:text-sky-300"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <ThemeToggle glass shape="pill" />

            {/* Desktop profile avatar routing to /profile */}
            <div className="hidden md:flex items-center">
              <AuthButton />
            </div>

            {onOpenCreate && (
              <button
                type="button"
                data-nav-new-project
                onClick={onOpenCreate}
                className="hidden md:inline-flex horizon-cta-shine horizon-glass-cta items-center gap-1.5 px-4 py-2 rounded-full text-white font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILE FLOATING LIQUID GLASS PILL BAR — adapts cleanly to Light & Dark mode */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className="md:hidden fixed bottom-3 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none flex justify-center"
      >
        <div className="pointer-events-auto w-full max-w-[360px] h-[62px] px-2 rounded-full horizon-glass-strong grid grid-cols-5 items-center transition-colors duration-200">
          {/* Home */}
          <button
            type="button"
            data-mobile-nav="home"
            onClick={() => navigate('/')}
            aria-label="Home"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'home'
                ? 'bg-white text-[#0492c2] shadow-[0_6px_16px_-4px_rgba(4,146,194,0.28),inset_0_1px_0_rgba(255,255,255,1)] dark:bg-white/[0.18] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-white'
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
                ? 'bg-white text-[#0492c2] shadow-[0_6px_16px_-4px_rgba(4,146,194,0.28),inset_0_1px_0_rgba(255,255,255,1)] dark:bg-white/[0.18] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-5 h-5" strokeWidth={activeTab === 'ideas' ? 2.3 : 1.8} />
          </button>

          {/* Centered Glowing Liquid Glass + Create Orb */}
          <button
            type="button"
            data-mobile-create-fab
            onClick={() => (onOpenCreate ? onOpenCreate() : navigate('/projects'))}
            aria-label="Create new project"
            className="mx-auto w-12 h-12 rounded-full flex items-center justify-center text-white horizon-glass-cta transition-transform active:scale-90"
          >
            <Plus className="w-5 h-5 stroke-[2.6] relative z-10" />
          </button>

          {/* Calendar */}
          <button
            type="button"
            data-mobile-nav="calendar"
            onClick={() => navigate('/calendar')}
            aria-label="Content Calendar"
            className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'calendar'
                ? 'bg-white text-[#0492c2] shadow-[0_6px_16px_-4px_rgba(4,146,194,0.28),inset_0_1px_0_rgba(255,255,255,1)] dark:bg-white/[0.18] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-white'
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
                ? 'bg-white text-[#0492c2] shadow-[0_6px_16px_-4px_rgba(4,146,194,0.28),inset_0_1px_0_rgba(255,255,255,1)] dark:bg-white/[0.18] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-white'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className={`w-6 h-6 rounded-full object-cover ring-1 ${
                  isProfileActive ? 'ring-[#0492c2]' : 'ring-slate-300/80 dark:ring-white/40'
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

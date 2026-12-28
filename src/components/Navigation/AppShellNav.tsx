import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  LayoutTemplate,
  FolderOpen,
  User,
  HelpCircle,
  Plus,
  Sparkles,
  Calendar,
} from 'lucide-react';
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
 * Shared Obsidian Studio navigation shell:
 * - Desktop (md+): crisp minimal frosted top bar with pill tabs and luminous obsidian "+ New Project".
 * - Mobile (<md): clean avatar + compact utility top bar + floating obsidian pill dock with central violet "+" orb.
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

  const handleCenterPlus = () => {
    if (onOpenCreate) {
      onOpenCreate();
      return;
    }
    navigate('/projects');
  };

  return (
    <>
      {/* TOP BAR */}
      <nav
        aria-label="Main navigation"
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Mobile: Avatar/Profile chip on left like reference; Desktop: Brand mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Open profile"
              className="md:hidden w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-slate-900 dark:text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 shrink-0 text-left"
            >
              <HorizonLogo size="md" className="hidden md:flex" />
              <div className="leading-tight">
                <span className="block text-[16px] sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Horizon
                </span>
                <span className="hidden sm:block text-[10px] font-medium text-slate-500 dark:text-[#8f8f9e]">
                  from LightWayCo
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Primary Tabs */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full border bg-slate-100/80 dark:bg-slate-900/90 border-slate-200/70 dark:border-slate-800">
            {desktopNavItems.map(({ id, label, icon: Icon, path }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-desktop-nav={id}
                  onClick={() => navigate(path)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs lg:text-sm font-semibold border transition-all ${
                    isActive
                      ? 'bg-[#0492c2] text-white border-transparent shadow-sm'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="md:hidden h-9 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white shadow-sm inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#0492c2]" />
              Projects
            </button>

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                data-action="open-help"
                aria-label="Help and Tutorial"
                title="Help & Quick Tutorial"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#0492c2]/50 shadow-sm"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <ThemeToggle />

            <div className="hidden md:flex items-center">
              <AuthButton />
            </div>

            {onOpenCreate && (
              <button
                type="button"
                data-nav-new-project
                onClick={onOpenCreate}
                className="hidden md:inline-flex bg-gradient-to-r from-[#0284c7] via-[#0492c2] to-[#06b6d4] hover:opacity-95 shadow-lg shadow-[#0492c2]/25 items-center gap-1.5 px-4 py-2 rounded-full text-white font-semibold text-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-white" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* FLOATING OBSIDIAN MOBILE BOTTOM PILL DOCK */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className="md:hidden fixed bottom-3 inset-x-3 z-40 mx-auto max-w-[360px] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="h-[62px] rounded-full bg-[#0b0f19]/95 backdrop-blur-xl border border-white/10 shadow-xl shadow-slate-900/25 dark:shadow-black/50 px-2.5 flex items-center justify-between">
          {/* Home */}
          <button
            type="button"
            data-mobile-nav="home"
            onClick={() => navigate('/')}
            aria-label="Home"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'home'
                ? 'bg-white text-[#0492c2] shadow'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.8} />
          </button>

          {/* Ideas */}
          <button
            type="button"
            data-mobile-nav="ideas"
            onClick={() => navigate('/ideas')}
            aria-label="Ideas and hooks"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'ideas'
                ? 'bg-white text-[#0492c2] shadow'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Sparkles className="w-5 h-5" strokeWidth={activeTab === 'ideas' ? 2.4 : 1.8} />
          </button>

          {/* Center Luminous Violet "+" Orb */}
          <button
            type="button"
            data-mobile-nav="create-orb"
            onClick={handleCenterPlus}
            aria-label="Create new project"
            className="bg-gradient-to-br from-[#38bdf8] via-[#0492c2] to-[#0284c7] shadow-lg shadow-[#0492c2]/40 w-12 h-12 rounded-full text-white flex items-center justify-center border border-white/30 transition-transform active:scale-95 hover:scale-105"
          >
            <Plus className="w-5 h-5 stroke-[2.2]" />
          </button>

          {/* Calendar */}
          <button
            type="button"
            data-mobile-nav="calendar"
            onClick={() => navigate('/calendar')}
            aria-label="Content Calendar"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'calendar'
                ? 'bg-white text-[#0492c2] shadow'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Calendar className="w-5 h-5" strokeWidth={activeTab === 'calendar' ? 2.4 : 1.8} />
          </button>

          {/* Profile */}
          <button
            type="button"
            data-mobile-nav="profile"
            onClick={() => navigate('/profile')}
            aria-label="Profile"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'profile'
                ? 'bg-white text-[#0492c2] shadow'
                : 'text-white/70 hover:text-white'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className="w-7 h-7 rounded-full object-cover ring-1 ring-white/40"
              />
            ) : (
              <User className="w-5 h-5" strokeWidth={activeTab === 'profile' ? 2.4 : 1.8} />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};

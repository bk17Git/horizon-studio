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
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors bg-[#f6f6f7]/88 dark:bg-[#09090c]/88 border-[#e7e7ec]/80 dark:border-white/[0.06]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Mobile: Avatar/Profile chip on left like reference; Desktop: Brand mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Open profile"
              className="md:hidden w-9 h-9 rounded-full overflow-hidden border border-[#dedee6] dark:border-white/15 bg-white dark:bg-[#141419] flex items-center justify-center shadow-sm"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-[#0e0e11] dark:text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 shrink-0 text-left"
            >
              <HorizonLogo size="md" className="hidden md:flex" />
              <div className="leading-tight">
                <span className="block text-[16px] sm:text-lg font-extrabold tracking-tight text-[#0e0e11] dark:text-white">
                  Horizon
                </span>
                <span className="hidden sm:block text-[10px] font-medium text-[#6e6e78] dark:text-[#8f8f9e]">
                  from LightWayCo
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Primary Tabs */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full border bg-[#ececf0]/90 dark:bg-[#141419] border-[#e2e2e9] dark:border-white/[0.08]">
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
                      ? 'bg-[#0b0b0f] text-white dark:bg-white dark:text-[#0b0b0f] border-transparent shadow-sm'
                      : 'border-transparent text-[#5e5e68] dark:text-[#9c9cab] hover:text-[#0e0e11] dark:hover:text-white'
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
              className="md:hidden h-9 px-3.5 rounded-full bg-white dark:bg-[#141419] border border-[#e3e3ea] dark:border-white/10 text-xs font-semibold text-[#0e0e11] dark:text-white shadow-sm inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#8f5cff]" />
              Projects
            </button>

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                data-action="open-help"
                aria-label="Help and Tutorial"
                title="Help & Quick Tutorial"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors bg-white dark:bg-[#141419] border-[#e3e3ea] dark:border-white/10 text-[#0e0e11] dark:text-[#e5e5ec] hover:border-[#8f5cff]/50 shadow-sm"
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
                className="hidden md:inline-flex obsidian-cta items-center gap-1.5 px-4 py-2 rounded-full text-white font-semibold text-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-[#d0baff]" />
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
        <div className="h-[62px] rounded-full bg-[#0b0b0f]/95 backdrop-blur-xl border border-white/10 shadow-obsidian-dock px-2.5 flex items-center justify-between">
          {/* Home */}
          <button
            type="button"
            data-mobile-nav="home"
            onClick={() => navigate('/')}
            aria-label="Home"
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              activeTab === 'home'
                ? 'bg-white text-[#0b0b0f] shadow'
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
                ? 'bg-white text-[#0b0b0f] shadow'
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
            className="obsidian-orb w-12 h-12 rounded-full text-white flex items-center justify-center border border-[#c5a8ff]/40 transition-transform active:scale-95 hover:scale-105"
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
                ? 'bg-white text-[#0b0b0f] shadow'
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
                ? 'bg-white text-[#0b0b0f] shadow'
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

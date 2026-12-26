import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LayoutTemplate, FolderOpen, User, HelpCircle, Plus } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { LookSwitcher } from '../ThemeToggle/LookSwitcher';
import { AuthButton } from '../Auth/AuthButton';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export type AppNavTab = 'home' | 'templates' | 'projects';

interface AppShellNavProps {
  activeTab: AppNavTab;
  onSelectProjects?: () => void;
  onOpenCreate?: () => void;
  onOpenHelp?: () => void;
}

/**
 * Shared responsive navigation shell:
 * - Desktop (md+): top header bar with Home, Templates, Projects, utility controls, and + Create.
 * - Mobile (<md): clean compact top bar + fixed bottom tab bar (Home, Templates, Projects, Profile).
 */
export const AppShellNav: React.FC<AppShellNavProps> = ({
  activeTab,
  onSelectProjects,
  onOpenCreate,
  onOpenHelp,
}) => {
  const navigate = useNavigate();
  const { user, openAccountSheet } = useAuth();
  const { isDoomsday } = useTheme();

  const handleProjectsClick = () => {
    if (onSelectProjects) {
      onSelectProjects();
    } else {
      navigate('/?view=projects');
    }
  };

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const desktopNavItems: { id: AppNavTab; label: string; icon: React.ElementType; onClick: () => void }[] = [
    { id: 'home', label: 'Home', icon: Home, onClick: () => navigate('/') },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate, onClick: () => navigate('/templates') },
    { id: 'projects', label: 'Projects', icon: FolderOpen, onClick: handleProjectsClick },
  ];

  const activeText = isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2] dark:text-[#38bdf8]';
  const activeBg = isDoomsday
    ? 'bg-[#152416] text-[#4ade80] border-[#4ade80]/30'
    : 'bg-[#0492c2]/10 text-[#0492c2] dark:bg-[#0492c2]/20 dark:text-[#38bdf8] border-[#0492c2]/20';

  return (
    <>
      {/* TOP BAR (compact on mobile, full navigation on desktop) */}
      <nav
        aria-label="Main navigation"
        className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors ${
          isDoomsday
            ? 'bg-[#050606]/92 border-[#585855]/35'
            : 'bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800/80'
        }`}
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
              <span
                className={`block text-[16px] sm:text-lg font-extrabold tracking-tight ${
                  isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                }`}
              >
                Horizon
              </span>
              <span
                className={`hidden sm:block text-[10px] font-medium ${
                  isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                from LightWayCo
              </span>
            </div>
          </button>

          {/* Desktop Primary Tabs (hidden on mobile because mobile uses bottom bar) */}
          <div
            className={`hidden md:flex items-center gap-1 p-1 rounded-2xl border ${
              isDoomsday
                ? 'bg-[#090d0a] border-[#585855]/40'
                : 'bg-slate-100/80 dark:bg-slate-900/90 border-slate-200/70 dark:border-slate-800'
            }`}
          >
            {desktopNavItems.map(({ id, label, icon: Icon, onClick }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-desktop-nav={id}
                  onClick={onClick}
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-bold border transition-all ${
                    isActive
                      ? `${activeBg} shadow-sm`
                      : `border-transparent ${
                          isDoomsday
                            ? 'text-[#a3aba2] hover:text-[#DBD8CC]'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`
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
            <LookSwitcher compact />

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                data-action="open-help"
                aria-label="Help and Tutorial"
                title="Help & Quick Tutorial"
                className={`inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl border transition-colors ${
                  isDoomsday
                    ? 'bg-[#0b100c] border-[#585855]/50 text-[#a3aba2] hover:text-[#4ade80] hover:border-[#4ade80]/50'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <ThemeToggle />

            {/* Desktop profile avatar (mobile uses bottom bar Profile tab) */}
            <div className="hidden md:flex items-center">
              <AuthButton />
            </div>

            {onOpenCreate && (
              <button
                type="button"
                data-nav-new-project
                onClick={onOpenCreate}
                className={`hidden md:inline-flex horizon-cta-shine items-center gap-1.5 px-4 py-2 rounded-xl text-white font-bold text-sm shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] ${
                  isDoomsday
                    ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30 shadow-[#1D761C]/35'
                    : 'bg-[#0492c2] hover:bg-[#037ea8] shadow-[#0492c2]/25'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILE BOTTOM TAB BAR (inspired by ClipCraft reference; hidden on md+ desktop) */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl pb-[env(safe-area-inset-bottom)] ${
          isDoomsday
            ? 'bg-[#050606]/95 border-[#585855]/40'
            : 'bg-white/95 dark:bg-[#0b0f19]/95 border-slate-200/80 dark:border-slate-800/90'
        }`}
      >
        <div className="grid grid-cols-4 h-16 px-2">
          {desktopNavItems.map(({ id, label, icon: Icon, onClick }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-mobile-nav={id}
                onClick={onClick}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
                  isActive
                    ? activeText
                    : isDoomsday
                      ? 'text-[#9ca39b]'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isActive && (
                  <span
                    className={`absolute top-1.5 h-0.5 w-6 rounded-full ${
                      isDoomsday ? 'bg-[#4ade80]' : 'bg-[#0492c2] dark:bg-[#38bdf8]'
                    }`}
                  />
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
            onClick={openAccountSheet}
            className={`flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
              isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-300 dark:ring-slate-600"
              />
            ) : (
              <User className="w-5 h-5" strokeWidth={1.9} />
            )}
            <span className="text-[10px] font-semibold">Profile</span>
          </button>
        </div>
      </nav>
    </>
  );
};

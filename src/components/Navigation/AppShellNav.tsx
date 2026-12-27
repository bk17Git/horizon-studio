import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LayoutTemplate, FolderOpen, User, HelpCircle, Plus } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { AuthButton } from '../Auth/AuthButton';
import { useAuth } from '../../context/AuthContext';

export type AppNavTab = 'home' | 'templates' | 'projects' | 'profile';

interface AppShellNavProps {
  activeTab: AppNavTab;
  onOpenCreate?: () => void;
  onOpenHelp?: () => void;
}

/**
 * Shared responsive navigation shell styled in the airy Morfy iridescent pastel theme:
 * - Desktop (md+): frosted top header with Home, Templates, Projects, circular pastel controls, Profile avatar, and + New Project.
 * - Mobile (<md): compact top bar + frosted rounded bottom tab bar with rose-pink active indicator dot.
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

  const primaryNavItems: { id: 'home' | 'templates' | 'projects'; label: string; icon: React.ElementType; path: string }[] = [
    { id: 'home', label: 'Home', icon: Home, path: '/' },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate, path: '/templates' },
    { id: 'projects', label: 'Projects', icon: FolderOpen, path: '/projects' },
  ];

  const isProfileActive = activeTab === 'profile';

  return (
    <>
      {/* TOP BAR */}
      <nav
        aria-label="Main navigation"
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors bg-[#faf8fb]/88 dark:bg-[#0e0b16]/88 border-[#ece8f1]/80 dark:border-[#241d36]/80"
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
              <span className="block text-[17px] sm:text-lg font-extrabold tracking-tight text-[#1f1e24] dark:text-white">
                Horizon
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-[#9895a3] dark:text-[#a9a2bc]">
                from LightWayCo
              </span>
            </div>
          </button>

          {/* Desktop Primary Tabs */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full border bg-white/85 dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] shadow-tool">
            {primaryNavItems.map(({ id, label, icon: Icon, path }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-desktop-nav={id}
                  onClick={() => navigate(path)}
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold transition-all ${
                    isActive
                      ? 'bg-[#fdeaf1] dark:bg-[#f47ca4]/20 text-[#e86390] dark:text-[#f8a3bf]'
                      : 'text-[#777382] dark:text-[#a9a2bc] hover:text-[#1f1e24] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={isActive ? 2.4 : 2} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Pastel Circular Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                data-action="open-help"
                aria-label="Help and Tutorial"
                title="Help & Quick Tutorial"
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border transition-colors bg-[#efeafe]/80 dark:bg-[#b8a6f8]/15 border-[#b8a6f8]/25 text-[#7c61e2] dark:text-[#c9bafa] hover:bg-[#efeafe]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <ThemeToggle />

            {/* Desktop profile avatar */}
            <div className="hidden md:flex items-center">
              <AuthButton />
            </div>

            {onOpenCreate && (
              <button
                type="button"
                data-nav-new-project
                onClick={onOpenCreate}
                className="hidden md:inline-flex horizon-cta-shine items-center gap-1.5 px-4 py-2 rounded-full text-white font-bold text-sm shadow-morfy-rose transition-all hover:scale-[1.02] active:scale-[0.98] bg-[#f47ca4] hover:bg-[#e86390]"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILE BOTTOM TAB BAR */}
      <nav
        aria-label="Mobile navigation"
        data-mobile-bottom-nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl pb-[env(safe-area-inset-bottom)] bg-white/92 dark:bg-[#171324]/92 border-[#ece8f1]/90 dark:border-[#2a233d] rounded-t-[1.5rem] shadow-[0_-8px_30px_-14px_rgba(162,122,184,0.22)]"
      >
        <div className="grid grid-cols-4 h-16 px-2">
          {primaryNavItems.map(({ id, label, icon: Icon, path }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-mobile-nav={id}
                onClick={() => navigate(path)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
                  isActive
                    ? 'text-[#f47ca4]'
                    : 'text-[#9895a3] dark:text-[#8e86a3]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className={`text-[10px] ${isActive ? 'font-bold' : 'font-semibold'}`}>
                  {label}
                </span>
                {isActive && (
                  <span className="h-1 w-1 rounded-full bg-[#f47ca4] -mt-0.5" />
                )}
              </button>
            );
          })}

          <button
            type="button"
            data-mobile-nav="profile"
            onClick={() => navigate('/profile')}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
              isProfileActive
                ? 'text-[#f47ca4]'
                : 'text-[#9895a3] dark:text-[#8e86a3]'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className={`w-5 h-5 rounded-full object-cover ring-2 ${
                  isProfileActive ? 'ring-[#f47ca4]' : 'ring-[#ece8f1] dark:ring-[#2a233d]'
                }`}
              />
            ) : (
              <User className="w-5 h-5" strokeWidth={isProfileActive ? 2.4 : 1.9} />
            )}
            <span className={`text-[10px] ${isProfileActive ? 'font-bold' : 'font-semibold'}`}>
              Profile
            </span>
            {isProfileActive && (
              <span className="h-1 w-1 rounded-full bg-[#f47ca4] -mt-0.5" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};

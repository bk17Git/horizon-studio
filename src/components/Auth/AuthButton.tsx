import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LogIn, User } from 'lucide-react';

/**
 * Compact navbar account button that routes signed-in creators to /profile.
 */
export const AuthButton: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, status, openAuthModal } = useAuth();
  const isProfileActive = location.pathname.startsWith('/profile');

  if (status === 'authenticated' && user) {
    const avatarUrl =
      typeof user.user_metadata?.avatar_url === 'string' && user.user_metadata.avatar_url.startsWith('https://')
        ? user.user_metadata.avatar_url
        : null;
    const initial = (user.email || 'U').charAt(0).toUpperCase();

    return (
      <button
        type="button"
        data-nav-account
        onClick={() => navigate('/profile')}
        title={user.email || 'Profile'}
        aria-label="Open profile"
        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border-2 font-bold text-xs shrink-0 overflow-hidden transition-all hover:scale-105 ${
          isProfileActive
            ? 'border-[#f47ca4] ring-2 ring-[#f47ca4]/30 bg-[#fdeaf1] text-[#e86390]'
            : 'border-[#f47ca4]/35 bg-[#fdeaf1] dark:bg-[#f47ca4]/15 text-[#e86390]'
        }`}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          initial || <User className="w-3.5 h-3.5" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      data-nav-signin
      onClick={() => openAuthModal()}
      aria-label="Sign in"
      title="Sign in to your account"
      className="inline-flex items-center gap-1.5 p-1.5 sm:px-3.5 sm:py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors shrink-0 text-[#5c5868] dark:text-[#c9c3d8] hover:text-[#e05688] dark:hover:text-[#f9a6c3] hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b]"
    >
      <LogIn className="w-4 h-4" />
      <span className="hidden lg:inline">Sign In</span>
    </button>
  );
};

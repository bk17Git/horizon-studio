import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  HardDrive,
  Sun,
  Moon,
  FolderOpen,
  LayoutTemplate,
  HelpCircle,
  Sparkles,
  Shield,
  FileText,
  ChevronRight,
  LogOut,
  Trash2,
  AlertCircle,
  Image as ImageIcon,
  Layers,
  Film,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { loadSavedProjects, markTutorialSeen } from '../utils/storage';
import { loadSavedVideoProjects } from '../utils/videoStorage';
import { setPref } from '../platform/storage';
import { ONBOARDING_SEEN_KEY } from './OnboardingPage';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { TutorialModal } from '../components/Modals/TutorialModal';

interface StorageBreakdown {
  total: number;
  photos: number;
  carousels: number;
  videos: number;
}

/**
 * Dedicated Profile & Settings page (/profile) replacing the compact modal sheet.
 * Keeps all media strictly local-only and exposes account plan, appearance, help, legal, and deletion.
 */
export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut, deleteAccount } = useAuth();
  const { theme, setTheme } = useTheme();

  const [stats, setStats] = useState<StorageBreakdown | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadSavedProjects(), loadSavedVideoProjects()])
      .then(([photoProjects, videoProjects]) => {
        if (!active) return;
        let photos = 0;
        let carousels = 0;
        for (const p of photoProjects) {
          if (p.slideCount === 0) photos += 1;
          else carousels += 1;
        }
        const videos = videoProjects.length;
        setStats({ total: photos + carousels + videos, photos, carousels, videos });
      })
      .catch(() => {
        if (active) setStats({ total: 0, photos: 0, carousels: 0, videos: 0 });
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const displayName =
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name) ||
    user?.email?.split('@')[0] ||
    'Creator';

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const rawProvider =
    typeof user?.app_metadata?.provider === 'string' ? user.app_metadata.provider : '';
  const providerLabel =
    rawProvider === 'google' ? 'Google Account' : rawProvider === 'email' ? 'Email OTP' : 'Account';

  const handleSignOut = async () => {
    setPref(ONBOARDING_SEEN_KEY, '1');
    await signOut();
    navigate('/login', { replace: true });
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setErrorMsg(null);
    const res = await deleteAccount();
    setDeleting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not delete account yet.');
    }
  };

  const handleReplayIntro = () => {
    setPref(ONBOARDING_SEEN_KEY, '');
    navigate('/onboarding');
  };

  return (
    <div
      data-page="profile"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-slate-50/70 dark:bg-[#070b14] text-slate-900 dark:text-slate-100"
    >
      <AppShellNav activeTab="profile" />

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-5">
        <header>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Profile</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage your account, device storage, and studio preferences.
          </p>
        </header>

        {/* Identity Card */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#0492c2]/30 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#0492c2]/15 text-[#0492c2] flex items-center justify-center shrink-0">
              <User className="w-8 h-8" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-extrabold truncate">{displayName}</h2>
              <span
                data-account-plan="free"
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border bg-[#0492c2]/10 text-[#0492c2] dark:text-sky-300 border-[#0492c2]/25 shrink-0"
              >
                Free Plan
              </span>
            </div>
            {user?.email && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
            )}
            <p className="text-[11px] font-semibold text-slate-400">
              Signed in via {providerLabel}
            </p>
          </div>
        </section>

        {/* Stored on This Device Card */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold">Stored on This Device</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Local-only browser storage
                </p>
              </div>
            </div>
            <Link
              to="/projects"
              className="text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline shrink-0"
            >
              Manage
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: 'Total', value: stats?.total, icon: FolderOpen },
              { label: 'Photos', value: stats?.photos, icon: ImageIcon },
              { label: 'Carousels', value: stats?.carousels, icon: Layers },
              { label: 'Videos', value: stats?.videos, icon: Film },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-2.5 sm:p-3 text-center"
              >
                <Icon className="w-3.5 h-3.5 mx-auto text-[#0492c2] mb-1" />
                <p className="text-base sm:text-lg font-extrabold font-mono leading-tight">
                  {value === undefined ? '—' : value}
                </p>
                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  {label}
                </p>
              </div>
            ))}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Your photos, videos, and drafts stay only on your device and are never uploaded to our cloud. Keep your own copies—if you delete local files or clear browser data, they cannot be recovered.
          </p>
        </section>

        {/* Preferences & Workspace */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          <div className="p-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div>
                <p className="text-sm font-bold">Appearance</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Switch between light and dark studio mode
                </p>
              </div>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Dark
              </button>
            </div>
          </div>

          <Link
            to="/projects"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <FolderOpen className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">My Projects</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>{stats ? stats.total : '—'}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </Link>

          <Link
            to="/templates"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <LayoutTemplate className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Browse Templates</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="w-full p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <HelpCircle className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Help &amp; Quick Tutorial</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={handleReplayIntro}
            className="w-full p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Replay Intro</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        </section>

        {/* Legal & About */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          <Link
            to="/privacy"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-bold">Privacy Policy</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            to="/terms"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-bold">Terms of Service</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <div className="px-4 sm:px-6 py-3 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Horizon Studio from LightWayCo</span>
            <span>Local-only edition</span>
          </div>
        </section>

        {/* Account Actions */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-3">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl border text-xs bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            data-action="profile-sign-out"
            onClick={() => void handleSignOut()}
            className="w-full py-3 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              data-action="profile-delete-start"
              onClick={() => setConfirmDelete(true)}
              className="w-full py-2 text-xs font-semibold text-rose-500 hover:underline flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Account
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
              <p className="text-xs text-rose-600 dark:text-rose-300 font-semibold leading-relaxed">
                Permanently delete your Horizon Studio account? Photos, videos, and drafts stored on this device remain on your device.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteAccount()}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {showHelpModal && (
        <TutorialModal
          onClose={() => {
            markTutorialSeen();
            setShowHelpModal(false);
          }}
        />
      )}
    </div>
  );
};

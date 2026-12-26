import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { loadSavedProjects } from '../../utils/storage';
import { loadSavedVideoProjects } from '../../utils/videoStorage';
import { setPref } from '../../platform/storage';
import { ONBOARDING_SEEN_KEY } from '../../pages/OnboardingPage';
import { X, HardDrive, LogOut, Trash2, AlertCircle, User } from 'lucide-react';

export const AccountSheet: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    showAccountSheet,
    closeAccountSheet,
    signOut,
    deleteAccount,
  } = useAuth();
  const { isDoomsday } = useTheme();

  const [localDraftCount, setLocalDraftCount] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!showAccountSheet || !user?.id) return;
    setErrorMsg(null);
    setConfirmDelete(false);
    Promise.all([loadSavedProjects(), loadSavedVideoProjects()])
      .then(([photos, videos]) => setLocalDraftCount(photos.length + videos.length))
      .catch(() => setLocalDraftCount(0));
  }, [showAccountSheet, user?.id]);

  if (!showAccountSheet || !user) return null;

  const displayName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
    user.email?.split('@')[0] ||
    'Creator';

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === 'string' && user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const handleDelete = async () => {
    setDeleting(true);
    setErrorMsg(null);
    const res = await deleteAccount();
    setDeleting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not delete account yet.');
    }
  };

  return (
    <div
      onClick={closeAccountSheet}
      className="horizon-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
    >
      <div
        data-modal="account"
        onClick={(e) => e.stopPropagation()}
        className={`horizon-modal-card relative w-full max-w-sm rounded-3xl border shadow-2xl p-6 ${
          isDoomsday
            ? 'bg-[#090d0a] border-[#585855]/55 text-[#DBD8CC]'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
        }`}
      >
        <button
          type="button"
          onClick={closeAccountSheet}
          aria-label="Close account dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName} className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
          ) : (
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isDoomsday ? 'bg-[#152416] text-[#4ade80]' : 'bg-[#0492c2]/15 text-[#0492c2]'}`}>
              <User className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold truncate">{displayName}</h2>
              <span
                data-account-plan="free"
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border shrink-0 ${
                  isDoomsday
                    ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/60'
                    : 'bg-[#0492c2]/10 text-[#0492c2] dark:text-sky-300 border-[#0492c2]/25'
                }`}
              >
                Free Plan
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{user.email}</p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 mb-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <HardDrive className="w-3.5 h-3.5 text-[#0492c2]" />
              Stored on This Device
            </span>
            <span className="font-mono font-bold">{localDraftCount === null ? '...' : localDraftCount}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Your photos, videos, and drafts stay only on your device and are never uploaded to our cloud. Keep your own copies—if you delete local files or clear browser data, they cannot be recovered.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl border text-xs bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={async () => {
              setPref(ONBOARDING_SEEN_KEY, '1');
              await signOut();
              navigate('/login', { replace: true });
            }}
            className="w-full py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full py-2 text-[11px] font-semibold text-rose-500 hover:underline flex items-center justify-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Delete Account
            </button>
          ) : (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
              <p className="text-[11px] text-rose-600 dark:text-rose-300 font-semibold">
                Permanently delete your Horizon Studio account? Photos, videos, and drafts stored on this device stay on your device.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
          <Link
            to="/privacy"
            onClick={closeAccountSheet}
            className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            onClick={closeAccountSheet}
            className="underline underline-offset-2 hover:text-[#0492c2] dark:hover:text-sky-400"
          >
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
};

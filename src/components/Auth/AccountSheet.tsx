import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { fetchCloudProjectCount } from '../../platform/auth';
import { X, CloudUpload, LogOut, Trash2, CheckCircle2, AlertCircle, User } from 'lucide-react';

export const AccountSheet: React.FC = () => {
  const {
    user,
    showAccountSheet,
    closeAccountSheet,
    signOut,
    deleteAccount,
    syncLocalDrafts,
  } = useAuth();
  const { isDoomsday } = useTheme();

  const [cloudCount, setCloudCount] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!showAccountSheet || !user?.id) return;
    setFeedback(null);
    setConfirmDelete(false);
    fetchCloudProjectCount(user.id).then(setCloudCount);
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

  const handleSync = async () => {
    setSyncing(true);
    setFeedback(null);
    const res = await syncLocalDrafts();
    setSyncing(false);
    if (res.ok) {
      setFeedback({ type: 'ok', text: `Synced ${res.syncedCount} local draft(s) to cloud.` });
      fetchCloudProjectCount(user.id).then(setCloudCount);
    } else {
      setFeedback({ type: 'err', text: res.error || 'Sync failed.' });
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setFeedback(null);
    const res = await deleteAccount();
    setDeleting(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not delete account yet.' });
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
          <div className="min-w-0">
            <h2 className="text-base font-extrabold truncate">{displayName}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 mb-4 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Cloud Drafts</span>
          <span className="font-mono font-bold">{cloudCount === null ? '...' : cloudCount}</span>
        </div>

        {feedback && (
          <div
            className={`mb-4 flex items-start gap-2 p-3 rounded-xl border text-xs ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className={`w-full py-3 rounded-2xl font-bold text-xs text-white flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 ${
              isDoomsday ? 'bg-[#1D761C] hover:bg-[#155e14]' : 'bg-[#0492c2] hover:bg-[#037ea8]'
            }`}
          >
            <CloudUpload className="w-4 h-4" />
            {syncing ? 'Backing up...' : 'Back Up Local Drafts'}
          </button>

          <button
            type="button"
            onClick={() => void signOut()}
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
                Permanently delete your account &amp; cloud drafts? Local device drafts stay safe.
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

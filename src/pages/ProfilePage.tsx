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
  Laptop,
  Smartphone,
  Pencil,
  Check,
  X,
  History,
  CheckCircle2,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ActiveDeviceSession,
  SecurityAuditEntry,
  checkSessionEnvironmentDrift,
  listActiveSessions,
  listSecurityAuditLog,
  signOutOtherDevices,
} from '../platform/auth';
import {
  ProjectRegistryEntry,
  ProjectRegistryMetaInput,
  ProjectRegistrySummary,
  detectDeviceKind,
  getLocalDeviceId,
  getLocalDeviceName,
  listAccountProjectRegistry,
  renameLocalDeviceInRegistry,
  summarizeProjectRegistry,
  syncLocalProjectsToRegistry,
} from '../platform/projectRegistry';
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

function formatDeviceLabel(ua: string): string {
  if (!ua) return 'Browser session';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua) && !/Chromium\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /iPhone|iPad|iOS/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Device';
  return `${browser} on ${os}`;
}

function formatRelativeTime(iso: string): string {
  if (!iso) return 'Recently';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

function formatAuditEvent(type: string): string {
  if (type === 'account_created') return 'Account created';
  if (type === 'session_created') return 'Signed in';
  if (type === 'other_sessions_revoked') return 'Signed out other devices';
  if (type === 'account_deleted') return 'Account deleted';
  return 'Security event';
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
  const [registryEntries, setRegistryEntries] = useState<ProjectRegistryEntry[] | null>(null);
  const [registrySyncing, setRegistrySyncing] = useState(false);
  const [registryFilter, setRegistryFilter] = useState<'all' | 'active'>('all');
  const [localDeviceId] = useState(() => getLocalDeviceId());
  const [localDeviceName, setLocalDeviceName] = useState(() => getLocalDeviceName());
  const [editingDeviceName, setEditingDeviceName] = useState(false);
  const [deviceNameDraft, setDeviceNameDraft] = useState('');
  const [savingDeviceName, setSavingDeviceName] = useState(false);
  const [sessions, setSessions] = useState<ActiveDeviceSession[] | null>(null);
  const [auditEntries, setAuditEntries] = useState<SecurityAuditEntry[] | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);
  const [envDriftDetected, setEnvDriftDetected] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshProjectInventory = async (isActiveRef: () => boolean = () => true) => {
    setRegistrySyncing(true);
    try {
      const [photoProjects, videoProjects] = await Promise.all([
        loadSavedProjects(),
        loadSavedVideoProjects(),
      ]);
      if (!isActiveRef()) return;

      let photos = 0;
      let carousels = 0;
      const syncItems: ProjectRegistryMetaInput[] = [];
      for (const p of photoProjects) {
        if (p.slideCount === 0) photos += 1;
        else carousels += 1;
        syncItems.push({
          projectId: p.id,
          kind: p.slideCount === 0 ? 'photo' : 'carousel',
          title: p.title,
          aspectRatio: p.aspectRatio,
          slideCount: p.slideCount,
        });
      }
      const videos = videoProjects.length;
      for (const v of videoProjects) {
        syncItems.push({
          projectId: v.id,
          kind: 'video',
          title: v.title,
          aspectRatio: v.aspectRatio,
          slideCount: 0,
        });
      }
      setStats({ total: photos + carousels + videos, photos, carousels, videos });

      if (syncItems.length > 0) {
        await syncLocalProjectsToRegistry(syncItems);
      }
      const entries = await listAccountProjectRegistry();
      if (!isActiveRef()) return;
      if (entries !== null) {
        setRegistryEntries(entries);
      } else {
        // Offline / unconfigured fallback synthesized from local device storage only
        const nowIso = new Date().toISOString();
        setRegistryEntries(
          syncItems.map((item) => ({
            id: `local-${item.projectId}`,
            deviceId: localDeviceId,
            deviceName: getLocalDeviceName(),
            projectId: item.projectId,
            kind: item.kind,
            title: item.title,
            aspectRatio: item.aspectRatio,
            slideCount: item.slideCount,
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
            deletedAt: null,
          }))
        );
      }
    } catch {
      if (isActiveRef()) {
        setStats((prev) => prev ?? { total: 0, photos: 0, carousels: 0, videos: 0 });
        setRegistryEntries((prev) => prev ?? []);
      }
    } finally {
      if (isActiveRef()) setRegistrySyncing(false);
    }
  };

  useEffect(() => {
    let active = true;
    void refreshProjectInventory(() => active);
    Promise.all([listActiveSessions(), listSecurityAuditLog(8)])
      .then(([sessList, logList]) => {
        if (!active) return;
        setSessions(sessList);
        setAuditEntries(logList);
      })
      .catch(() => {
        if (!active) return;
        setSessions([]);
        setAuditEntries([]);
      });
    setEnvDriftDetected(checkSessionEnvironmentDrift());
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSaveDeviceName = async () => {
    if (!deviceNameDraft.trim()) return;
    setSavingDeviceName(true);
    const updated = await renameLocalDeviceInRegistry(deviceNameDraft);
    setLocalDeviceName(updated);
    setEditingDeviceName(false);
    setSavingDeviceName(false);
    await refreshProjectInventory();
  };

  const registrySummary: ProjectRegistrySummary | null = registryEntries
    ? summarizeProjectRegistry(registryEntries, localDeviceId)
    : null;

  const visibleProjects = (registryEntries ?? []).filter((entry) =>
    registryFilter === 'active' ? entry.status === 'active' : true
  );

  const handleSignOutOthers = async () => {
    setRevokingOthers(true);
    setSecurityNotice(null);
    setErrorMsg(null);
    const res = await signOutOtherDevices();
    setRevokingOthers(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to sign out other devices right now.');
      return;
    }
    setSecurityNotice('Signed out all other devices.');
    const [sessList, logList] = await Promise.all([listActiveSessions(), listSecurityAuditLog(8)]);
    setSessions(sessList);
    setAuditEntries(logList);
  };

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
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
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
        <section className="rounded-3xl horizon-glass p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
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

        {/* Cross-Device Project Totals & Storage Locations */}
        <section
          data-section="cross-device-projects"
          className="rounded-3xl horizon-glass p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center shrink-0">
                <HardDrive className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold">Your Projects Across Devices</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Total created &amp; editing · Stored on each device locally
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-action="refresh-project-registry"
                onClick={() => void refreshProjectInventory()}
                disabled={registrySyncing}
                aria-label="Refresh project counts"
                title="Refresh project counts"
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#0492c2] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${registrySyncing ? 'animate-spin' : ''}`} />
              </button>
              <Link
                to="/projects"
                className="text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline shrink-0"
              >
                Manage
              </Link>
            </div>
          </div>

          {/* Account-wide Headline Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
            <div className="rounded-2xl border border-[#0492c2]/25 bg-[#0492c2]/10 dark:bg-[#0492c2]/15 p-3 text-center">
              <p className="text-lg sm:text-xl font-extrabold font-mono leading-tight text-[#0492c2] dark:text-[#38bdf8]">
                {registrySummary ? registrySummary.totalCreated : stats === null ? '—' : stats.total}
              </p>
              <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                Total Created
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-center">
              <p className="text-lg sm:text-xl font-extrabold font-mono leading-tight text-emerald-600 dark:text-emerald-300">
                {registrySummary ? registrySummary.activeEditing : stats === null ? '—' : stats.total}
              </p>
              <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                Editing Now
              </p>
            </div>
            {[
              { label: 'Photos', active: registrySummary?.photosActive ?? stats?.photos, total: registrySummary?.photosCreated ?? stats?.photos, icon: ImageIcon },
              { label: 'Carousels', active: registrySummary?.carouselsActive ?? stats?.carousels, total: registrySummary?.carouselsCreated ?? stats?.carousels, icon: Layers },
              { label: 'Videos', active: registrySummary?.videosActive ?? stats?.videos, total: registrySummary?.videosCreated ?? stats?.videos, icon: Film },
            ].map(({ label, active, total, icon: Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-2.5 text-center"
              >
                <Icon className="w-3.5 h-3.5 mx-auto text-[#0492c2] mb-0.5" />
                <p className="text-base sm:text-lg font-extrabold font-mono leading-tight">
                  {active === undefined ? '—' : active}
                </p>
                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  {label}
                  {typeof total === 'number' && typeof active === 'number' && total > active
                    ? ` (${total} total)`
                    : ''}
                </p>
              </div>
            ))}
          </div>

          {/* This Device Label & Local-only Summary */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                {detectDeviceKind(localDeviceName) === 'mobile' ? (
                  <Smartphone className="w-3.5 h-3.5 text-[#0492c2] shrink-0" />
                ) : (
                  <Laptop className="w-3.5 h-3.5 text-[#0492c2] shrink-0" />
                )}
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                  Stored on This Device:
                </span>
                {!editingDeviceName ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8] truncate">
                    <span className="truncate">{localDeviceName}</span>
                    <button
                      type="button"
                      data-action="rename-device-start"
                      onClick={() => {
                        setDeviceNameDraft(localDeviceName);
                        setEditingDeviceName(true);
                      }}
                      aria-label="Rename this device"
                      title="Rename this device (e.g. MacBook, iPhone)"
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      data-input="device-name"
                      value={deviceNameDraft}
                      maxLength={60}
                      onChange={(e) => setDeviceNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveDeviceName();
                        if (e.key === 'Escape') setEditingDeviceName(false);
                      }}
                      placeholder="e.g. Bastav's MacBook"
                      aria-label="Device label"
                      className="px-2 py-0.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40 w-40"
                    />
                    <button
                      type="button"
                      data-action="rename-device-save"
                      disabled={savingDeviceName}
                      onClick={() => void handleSaveDeviceName()}
                      aria-label="Save device name"
                      className="p-1 rounded-lg bg-[#0492c2] text-white disabled:opacity-50"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDeviceName(false)}
                      aria-label="Cancel rename"
                      className="p-1 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                {stats ? `${stats.total} local` : '—'}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Photos, videos, and project drafts stay only on the device where they were created—never uploaded to our cloud. Only project names, types, and device labels are synced here so you know where each project is stored.
            </p>
          </div>

          {/* Per-Device Breakdown Pills */}
          {registrySummary && registrySummary.byDevice.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Devices Holding Your Projects
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {registrySummary.byDevice.map((dev) => {
                  const DevIcon = dev.deviceKind === 'mobile' ? Smartphone : Laptop;
                  return (
                    <div
                      key={dev.deviceId}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/25"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center shrink-0">
                          <DevIcon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold truncate">{dev.deviceName}</p>
                            {dev.isCurrentDevice && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                                This device
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">
                            {dev.activeCount} editing · {dev.totalCreatedCount} created
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Project List with Storage Device Beside Every Entry */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold">Projects &amp; Where They&apos;re Stored</span>
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setRegistryFilter('all')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    registryFilter === 'all'
                      ? 'bg-white dark:bg-slate-900 text-[#0492c2] shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  All ({registryEntries?.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setRegistryFilter('active')}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    registryFilter === 'active'
                      ? 'bg-white dark:bg-slate-900 text-[#0492c2] shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Editing ({registrySummary?.activeEditing ?? 0})
                </button>
              </div>
            </div>

            {registryEntries === null ? (
              <div className="space-y-2">
                <div className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
                <div className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
              </div>
            ) : visibleProjects.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No projects recorded yet. Create a photo, carousel, or video and it will appear here with the device where it is stored.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                {visibleProjects.map((entry) => {
                  const isLocal = entry.deviceId === localDeviceId;
                  const isActive = entry.status === 'active';
                  const KindIcon =
                    entry.kind === 'video'
                      ? Film
                      : entry.kind === 'photo'
                        ? ImageIcon
                        : Layers;
                  const DeviceIcon =
                    detectDeviceKind(entry.deviceName) === 'mobile' ? Smartphone : Laptop;
                  const metaLabel =
                    entry.kind === 'video'
                      ? `Video · ${entry.aspectRatio}`
                      : entry.kind === 'photo'
                        ? 'Direct Photo'
                        : `${entry.slideCount} slides · ${entry.aspectRatio}`;
                  const openPath =
                    isLocal && isActive
                      ? entry.kind === 'video'
                        ? `/video?projectId=${encodeURIComponent(entry.projectId)}`
                        : `/editor?projectId=${encodeURIComponent(entry.projectId)}`
                      : null;

                  const content = (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-[#0492c2]/10 text-[#0492c2]'
                              : 'bg-slate-200/70 dark:bg-slate-800 text-slate-400'
                          }`}
                        >
                          <KindIcon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p
                              className={`text-xs font-bold truncate ${
                                isActive ? '' : 'line-through text-slate-400'
                              }`}
                            >
                              {entry.title}
                            </p>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide shrink-0 ${
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25'
                                  : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isActive ? 'Editing' : 'Removed'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {metaLabel} · {formatRelativeTime(entry.updatedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border max-w-[165px] ${
                            isLocal
                              ? 'bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] border-[#0492c2]/25'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                          title={
                            isLocal
                              ? `Stored locally on this device (${entry.deviceName})`
                              : `Stored locally on ${entry.deviceName}`
                          }
                        >
                          <DeviceIcon className="w-3 h-3 shrink-0" />
                          <span className="truncate">Stored on {entry.deviceName}</span>
                        </span>
                        {openPath && (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                        )}
                      </div>
                    </>
                  );

                  return (
                    <li key={`${entry.deviceId}-${entry.projectId}`}>
                      {openPath ? (
                        <Link
                          to={openPath}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 hover:border-[#0492c2]/45 transition-colors"
                        >
                          {content}
                        </Link>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20">
                          {content}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Active Devices & Security Audit Log */}
        <section
          data-section="security-devices"
          className="rounded-3xl horizon-glass p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center">
                <Laptop className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold">Logged-In Devices</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Active sessions linked to your account
                </p>
              </div>
            </div>
            {sessions && sessions.length > 1 && (
              <button
                type="button"
                data-action="sign-out-other-devices"
                disabled={revokingOthers}
                onClick={() => void handleSignOutOthers()}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {revokingOthers ? 'Signing out...' : 'Sign out others'}
              </button>
            )}
          </div>

          {envDriftDetected && (
            <div
              data-session-drift-warning
              className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-700 dark:text-amber-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Unusual browser or OS change detected</p>
                <p className="text-[11px] leading-relaxed opacity-90">
                  This session looks different from when you signed in. If this wasn&apos;t you, sign out other devices or sign out and back in.
                </p>
              </div>
            </div>
          )}

          {securityNotice && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-600 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{securityNotice}</span>
            </div>
          )}

          <div className="space-y-2">
            {sessions === null ? (
              <div className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : sessions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current browser session active.
              </p>
            ) : (
              sessions.map((s) => (
                <div
                  key={`${s.sessionId}-${s.createdAt}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold truncate">{formatDeviceLabel(s.userAgent)}</p>
                      {s.isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">
                          This device
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Last active {formatRelativeTime(s.lastActiveAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                <History className="w-3.5 h-3.5 text-[#0492c2]" />
                Security Activity
              </span>
              <span className="text-[10px] font-semibold text-slate-400">Append-only log</span>
            </div>
            {auditEntries === null ? (
              <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : auditEntries.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                New sign-ins and security actions will appear here.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {auditEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate">
                      <span className="font-semibold">{formatAuditEvent(entry.eventType)}</span>
                      {entry.deviceLabel && entry.eventType === 'session_created'
                        ? ` · ${formatDeviceLabel(entry.deviceLabel)}`
                        : ''}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                      {formatRelativeTime(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Preferences & Workspace */}
        <section className="rounded-3xl horizon-glass divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden">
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
              <span>{registrySummary ? registrySummary.activeEditing : stats ? stats.total : '—'}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </Link>

          <Link
            to="/ideas"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Content Ideas &amp; Hooks</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            to="/scripts"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Script Studio &amp; Teleprompter</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            to="/calendar"
            className="p-4 sm:px-6 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-[#0492c2]" />
              <span className="text-sm font-bold">Monthly Content Calendar</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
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
        <section className="rounded-3xl horizon-glass divide-y divide-slate-200/50 dark:divide-white/10 overflow-hidden">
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
        <section className="rounded-3xl horizon-glass p-5 sm:p-6 space-y-3">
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
                Permanently delete your Horizon Studio account? Photos, videos, and drafts stored on this device remain on your device. Type <strong>DELETE</strong> to confirm.
              </p>
              <input
                type="text"
                data-input="confirm-delete-account"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                aria-label="Type DELETE to confirm account deletion"
                autoComplete="off"
                className="w-full px-3 py-2 rounded-xl border border-rose-500/35 bg-white dark:bg-slate-900 text-xs font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    setDeleteConfirmText('');
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-action="confirm-delete-account-btn"
                  disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                  onClick={() => void handleDeleteAccount()}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-45"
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

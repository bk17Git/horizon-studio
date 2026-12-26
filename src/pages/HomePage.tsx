import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AspectRatioType, ASPECT_RATIOS } from '../types/scrl';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { LookSwitcher } from '../components/ThemeToggle/LookSwitcher';
import { AuthButton } from '../components/Auth/AuthButton';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { PWAInstallPrompt } from '../components/PWA/PWAInstallPrompt';
import {
  loadSavedProjects,
  deleteSavedProject,
  SavedProjectMeta,
  markTutorialSeen,
  readNewProjectDraftPrefs,
  saveNewProjectDraftPrefs,
} from '../utils/storage';
import {
  loadSavedVideoProjects,
  deleteSavedVideoProject,
} from '../utils/videoStorage';
import { SavedVideoProjectMeta } from '../types/video';
import { formatTimeUs } from '../engine/time';
import { trackEvent } from '../utils/analytics';
import { loadImageDimensions, readImageFileAsset, setPendingDirectPhoto } from '../platform/media';
import {
  DOOMSDAY_EVENT_ENABLED,
  DOOMSDAY_CANVAS_BACKGROUNDS,
  DOOMSDAY_PALETTE,
  DOOMSDAY_POSTERS,
  DoomsdayPosterAsset,
} from '../data/doomsdayAssets';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import { DoomTriggerButton } from '../components/Branding/DoomTriggerButton';
import {
  DoomDecreeOverlay,
  DoomEffectBurst,
  playDoomDecreeAudio,
} from '../components/Effects/DoomDecreeOverlay';
import { useScrollReveal } from '../hooks/useScrollReveal';
import {
  TEMPLATES_CATALOG,
  TemplateCatalogItem,
} from '../data/templatePresets';
import { TemplateCard } from '../components/Templates/TemplateCard';
import {
  Plus,
  Sparkles,
  Layers,
  LayoutTemplate,
  Download,
  Smartphone,
  Grid3X3,
  Type,
  Frame,
  Sliders,
  ArrowRight,
  Zap,
  X,
  Monitor,
  Clock,
  Trash2,
  HelpCircle,
  ImagePlus,
  Shield,
  Palette,
  Film,
  Scissors,
  Music,
  Play,
  Camera,
} from 'lucide-react';

const FEATURES = [
  { icon: Layers, title: 'Multi-Slide Carousels', desc: 'Place photos across slide edges with magnetic snap alignment.' },
  { icon: Sparkles, title: '20 Film Filters', desc: 'Cinematic, Vintage, Gold, and B&W 3D LUT presets built in.' },
  { icon: Sliders, title: 'Fine Adjustments', desc: 'Exposure, contrast, saturation, warmth, grain, vignette, and chroma key cutouts.' },
  { icon: Frame, title: 'Polaroid & Frames', desc: 'Instant-print Polaroid cards with captions, rounded corners, and custom borders.' },
  { icon: Grid3X3, title: 'Photo Grid Layouts', desc: '26 collage layouts from 2-slot to 16-slot grids with adjustable anchors.' },
  { icon: Type, title: 'Editorial Typography', desc: 'Fonts and spacing controls for titles, captions, and notes.' },
  { icon: Smartphone, title: 'Swipe Simulator', desc: 'Preview how your carousel swipes in a phone frame before posting.' },
  { icon: Download, title: 'Flexible Export', desc: 'Save individual slides, a bundled ZIP, a wide panorama, or a transparent PNG.' },
];

const ScrollRevealCard: React.FC<{
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}> = ({ children, delayMs = 0, className = '' }) => {
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>({
    rootMargin: '60px 0px',
  });
  return (
    <div
      ref={ref}
      style={{ transitionDelay: isRevealed ? `${delayMs}ms` : '0ms' }}
      className={`horizon-reveal-item ${isRevealed ? 'is-revealed' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { isDoomsday, setSiteLook } = useTheme();
  const { status: authStatus, openAuthModal } = useAuth();
  const isSignedIn = authStatus === 'authenticated';

  const requireAuth = (action: () => void, returnTo?: string) => {
    if (!isSignedIn) {
      openAuthModal(returnTo);
      return;
    }
    action();
  };

  const goProtected = (path: string) => {
    requireAuth(() => navigate(path), path);
  };
  const initialDraftPrefs = readNewProjectDraftPrefs();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>(initialDraftPrefs.aspectRatio);
  const [slideCount, setSlideCount] = useState(initialDraftPrefs.slideCount);
  const [bgColor, setBgColor] = useState(initialDraftPrefs.backgroundColor);
  const [isLoadingDirectPhoto, setIsLoadingDirectPhoto] = useState(false);
  const [openingPosterId, setOpeningPosterId] = useState<string | null>(null);
  const [recentProjects, setRecentProjects] = useState<SavedProjectMeta[]>([]);
  const [recentVideos, setRecentVideos] = useState<SavedVideoProjectMeta[]>([]);
  const [heroActiveSlide, setHeroActiveSlide] = useState(0);
  const [doomQuaking, setDoomQuaking] = useState(false);
  const [doomBurst, setDoomBurst] = useState<DoomEffectBurst>(null);
  const doomDecreeActive = isDoomsday;
  const prevDoomRef = useRef(isDoomsday);
  const skipNextAutoRewindRef = useRef(false);

  const photoSectionReveal = useScrollReveal<HTMLDivElement>();
  const videoSectionReveal = useScrollReveal<HTMLDivElement>();
  const featuresReveal = useScrollReveal<HTMLDivElement>();
  const spotlightReveal = useScrollReveal<HTMLDivElement>();
  const ctaReveal = useScrollReveal<HTMLDivElement>();

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroActiveSlide((prev) => (prev + 1) % 3);
    }, 2600);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (prevDoomRef.current && !isDoomsday) {
      if (skipNextAutoRewindRef.current) {
        skipNextAutoRewindRef.current = false;
      } else {
        playDoomDecreeAudio('rewind');
        setDoomBurst({
          id: Date.now(),
          mode: 'rewind',
          x: typeof window !== 'undefined' ? window.innerWidth / 2 : 300,
          y: 36,
        });
      }
    }
    prevDoomRef.current = isDoomsday;
  }, [isDoomsday]);

  useEffect(() => {
    if (doomDecreeActive) {
      document.documentElement.setAttribute('data-doom-decree', 'active');
    } else {
      document.documentElement.removeAttribute('data-doom-decree');
    }
    return () => {
      document.documentElement.removeAttribute('data-doom-decree');
    };
  }, [doomDecreeActive]);

  const handleToggleDoomDecree = (origin?: { x: number; y: number }) => {
    const nextDoom = !isDoomsday;
    const mode = nextDoom ? 'summon' : 'rewind';
    const x = origin?.x ?? (typeof window !== 'undefined' ? window.innerWidth / 2 : 300);
    const y = origin?.y ?? (typeof window !== 'undefined' ? window.innerHeight / 2 : 300);

    if (!nextDoom) {
      skipNextAutoRewindRef.current = true;
    }
    playDoomDecreeAudio(mode);
    setDoomBurst({ id: Date.now(), mode, x, y });
    setSiteLook(nextDoom ? 'doomsday' : 'classic');
    setDoomQuaking(true);
    window.setTimeout(() => setDoomQuaking(false), 380);
  };

  const spotlightIds = ['ft-her-soft-launch', 'coquette-ribbon-diary', 'paris-editorial'];
  const spotlightTemplates = spotlightIds
    .map((id) => TEMPLATES_CATALOG.find((item) => item.id === id))
    .filter((item): item is TemplateCatalogItem => Boolean(item));

  const handleOpenTemplate = (tmpl: TemplateCatalogItem) => {
    const target = `/editor?template=${encodeURIComponent(tmpl.id)}`;
    requireAuth(() => {
      trackEvent('open_template', {
        template_id: tmpl.id,
        mode: tmpl.mode,
        category: tmpl.category,
        slides: tmpl.slides,
      });
      navigate(target);
    }, target);
  };

  useEffect(() => {
    saveNewProjectDraftPrefs({
      aspectRatio: selectedRatio,
      slideCount,
      backgroundColor: bgColor,
    });
  }, [selectedRatio, slideCount, bgColor]);

  useEffect(() => {
    let active = true;
    const refreshRecent = () => {
      loadSavedProjects().then((list) => {
        if (active) setRecentProjects(list);
      });
      loadSavedVideoProjects().then((list) => {
        if (active) setRecentVideos(list);
      });
    };

    refreshRecent();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshRecent();
    };
    window.addEventListener('pageshow', refreshRecent);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.removeEventListener('pageshow', refreshRecent);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const directPhotoInputRef = useRef<HTMLInputElement>(null);

  const handleCreateBlank = () => {
    requireAuth(() => setShowCreateModal(true), '/editor');
  };

  const handleDirectPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSignedIn) {
      e.target.value = '';
      openAuthModal('/editor?slides=0');
      return;
    }
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsLoadingDirectPhoto(true);
    try {
      const asset = await readImageFileAsset(file);
      if (!asset) return;

      setPendingDirectPhoto(asset);
      trackEvent('start_project', {
        aspect_ratio: 'direct',
        slide_count: 0,
      });
      const params = new URLSearchParams({
        slides: '0',
        bg: bgColor,
      });
      goProtected(`/editor?${params.toString()}`);
    } finally {
      setIsLoadingDirectPhoto(false);
    }
  };

  const handleStartProject = () => {
    if (!isSignedIn) {
      openAuthModal('/editor');
      return;
    }
    setPendingDirectPhoto(null);
    trackEvent('start_project', {
      aspect_ratio: slideCount === 0 ? 'direct' : selectedRatio,
      slide_count: slideCount,
    });
    const params = new URLSearchParams({
      ratio: selectedRatio,
      slides: String(slideCount),
      bg: bgColor,
    });
    goProtected(`/editor?${params.toString()}`);
  };

  const handleOpenDoomsdayPoster = async (poster: DoomsdayPosterAsset, slides: number = 0) => {
    if (!isSignedIn) {
      openAuthModal(slides === 0 ? '/editor?slides=0' : `/editor?ratio=4:5&slides=${slides}`);
      return;
    }
    setOpeningPosterId(poster.id);
    try {
      const asset = await loadImageDimensions(poster.file);
      if (!asset) return;

      if (slides === 0) {
        setPendingDirectPhoto(asset);
        trackEvent('start_project', {
          aspect_ratio: 'direct_doomsday',
          slide_count: 0,
        });
        navigate(`/editor?${new URLSearchParams({ slides: '0', bg: '#050606' }).toString()}`);
      } else {
        setPendingDirectPhoto(null);
        navigate(`/editor?${new URLSearchParams({ ratio: '4:5', slides: String(slides), bg: '#050606' }).toString()}`);
      }
    } finally {
      setOpeningPosterId(null);
    }
  };

  const modalBgSwatches = isDoomsday
    ? [...DOOMSDAY_CANVAS_BACKGROUNDS, '#ffffff']
    : [
      '#ffffff',
      '#f8fafc',
      '#0f172a',
      '#0492c2',
      'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
      'linear-gradient(135deg, #0492c2 0%, #6366f1 100%)',
      'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
    ];

  return (
    <div
      className={`min-h-screen font-sans overflow-x-hidden transition-colors duration-200 ${isDoomsday
        ? 'bg-[#050606] text-[#DBD8CC]'
        : 'bg-white dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100'
        }`}
    >
      {/* ========== STICKY NAV ========== */}
      <nav
        aria-label="Main navigation"
        className={`sticky top-0 z-50 backdrop-blur-lg border-b transition-colors ${isDoomsday
          ? 'bg-[#050606]/92 border-[#585855]/35'
          : 'bg-white/90 dark:bg-[#0b0f19]/90 border-slate-100 dark:border-slate-800'
          }`}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <HorizonLogo size="md" />
            <div className="min-w-0">
              <span
                className={`block text-[15px] sm:text-lg font-extrabold tracking-tight leading-none ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                  }`}
              >
                Horizon
              </span>
              <p
                className={`text-[9px] sm:text-xs font-medium leading-tight mt-0.5 truncate ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`underline underline-offset-2 transition-colors ${isDoomsday
                    ? 'text-[#DBD8CC] hover:text-[#4ade80] decoration-[#585855]'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 decoration-slate-300 dark:decoration-slate-600'
                    }`}
                >
                  LightWayCo
                </a>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <LookSwitcher compact />

            <button
              onClick={() => goProtected('/video')}
              data-nav-video
              className={`hidden md:inline-flex items-center gap-1.5 text-sm font-semibold transition-colors px-3 py-1.5 ${isDoomsday
                ? 'text-[#a3aba2] hover:text-[#4ade80]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400'
                }`}
            >
              <Film className="w-3.5 h-3.5" />
              Video
            </button>

            <button
              onClick={() => goProtected('/templates')}
              data-nav-templates
              className={`hidden md:inline-flex text-sm font-semibold transition-colors px-3 py-1.5 ${isDoomsday
                ? 'text-[#a3aba2] hover:text-[#DBD8CC]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              Templates
            </button>

            <button
              onClick={() => setShowHelpModal(true)}
              data-action="open-help"
              aria-label="Help and Tutorial"
              title="Help & Quick Tutorial"
              className={`inline-flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors shrink-0 ${isDoomsday
                ? 'text-[#a3aba2] hover:text-[#4ade80] hover:bg-[#152416]'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Help</span>
            </button>

            {/* Account */}
            <AuthButton />

            {/* Dark / Light Theme Toggle */}
            <ThemeToggle className="max-[420px]:w-7 max-[420px]:h-7" />

            <button
              onClick={handleCreateBlank}
              data-nav-new-project
              className={`horizon-cta-shine flex items-center gap-1 sm:gap-2 px-2 sm:px-5 py-1.5 sm:py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] shrink-0 ${isDoomsday
                ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30 shadow-[#1D761C]/35'
                : 'bg-[#0492c2] hover:bg-[#037ea8] shadow-[#0492c2]/25'
                }`}
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">New Project</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </div>
      </nav>

      <main className={doomQuaking ? 'horizon-doom-quake' : ''}>
        {/* ========== HERO ========== */}
        <section className="relative overflow-hidden">
          <div
            className={`absolute inset-0 pointer-events-none ${isDoomsday
              ? 'bg-[radial-gradient(ellipse_at_top_right,rgba(29,118,28,0.28),#050606_62%)]'
              : 'bg-gradient-to-br from-[#0492c2]/5 via-white to-sky-50/50 dark:from-[#0492c2]/10 dark:via-[#0b0f19] dark:to-slate-900'
              }`}
          />
          <div
            className={`horizon-orb-drift absolute -top-10 -right-12 sm:top-20 sm:right-0 w-72 h-72 sm:w-[500px] sm:h-[500px] rounded-full blur-3xl pointer-events-none ${isDoomsday ? 'bg-[#1D761C]/25' : 'bg-[#0492c2]/15 dark:bg-[#0492c2]/20'
              }`}
          />
          <div
            className={`horizon-orb-drift absolute -bottom-8 -left-12 sm:bottom-0 sm:left-0 w-64 h-64 sm:w-[400px] sm:h-[400px] rounded-full blur-3xl pointer-events-none ${isDoomsday ? 'bg-[#78461B]/20' : 'bg-sky-200/55 dark:bg-sky-900/25'
              }`}
            style={{ animationDelay: '-3.8s' }}
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-20 pb-14 sm:pb-28">
            <div className="max-w-3xl">
              <div
                className="horizon-stagger flex flex-wrap items-center gap-2 mb-4 sm:mb-6"
                style={{ animationDelay: '40ms' }}
              >
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${isDoomsday
                    ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                    : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
                    }`}
                >
                  <Zap className="w-3.5 h-3.5 horizon-icon-breathe" />
                  No Watermarks · All Tools Unlocked
                </div>
                {isDoomsday && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#0d120e] text-[#B07D37] border border-[#78461B]/50">
                    <Shield className="w-3 h-3 text-[#4ade80]" />
                    <span>Doomsday Tribute Look (Unofficial Fan Theme)</span>
                  </div>
                )}
              </div>

              <h1
                className={`horizon-stagger text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                  }`}
                style={{ animationDelay: '100ms' }}
              >
                {doomDecreeActive ? 'VON DOOM.' : 'HORIZON.'}
                <span
                  className={`block mt-1.5 bg-clip-text text-transparent horizon-text-shimmer ${isDoomsday
                    ? doomDecreeActive
                      ? 'bg-gradient-to-r from-[#4ade80] via-[#DBD8CC] to-[#4ade80]'
                      : 'bg-gradient-to-r from-[#4ade80] via-emerald-300 to-[#4ade80]'
                    : 'bg-gradient-to-r from-[#0492c2] via-sky-400 to-[#0492c2]'
                    }`}
                >
                  {doomDecreeActive ? 'All Canvas Belongs to Doom.' : 'Create Beyond Limits.'}
                </span>
              </h1>

              <p
                className={`horizon-stagger mt-3 sm:mt-5 text-base sm:text-xl leading-relaxed max-w-2xl font-medium ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
                style={{ animationDelay: '160ms' }}
              >
                {doomDecreeActive
                  ? "There is no flaw. There is only Victor's intellect."
                  : 'Your vision. Your creativity. Your canvas.'}
              </p>

              <div
                className="horizon-stagger mt-5 sm:mt-10 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-4 lg:max-w-[540px] xl:max-w-[680px]"
                style={{ animationDelay: '220ms' }}
              >
                <button
                  onClick={handleCreateBlank}
                  className={`horizon-cta-shine flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3.5 sm:py-4 rounded-2xl text-white font-bold text-base shadow-xl transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.96] ${isDoomsday
                    ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30 shadow-[#1D761C]/35'
                    : 'bg-[#0492c2] hover:bg-[#037ea8] shadow-[#0492c2]/25'
                    }`}
                >
                  <Plus className="w-5 h-5" />
                  Create New Project
                </button>
                <button
                  onClick={() => goProtected('/templates')}
                  className={`group flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3.5 sm:py-4 rounded-2xl font-bold text-base transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.96] border ${isDoomsday
                    ? 'bg-[#0d130e] hover:bg-[#152416] text-[#DBD8CC] border-[#585855]/45'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-transparent'
                    }`}
                >
                  <LayoutTemplate className={`w-5 h-5 transition-transform duration-300 group-hover:scale-110 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                  Browse Templates
                  <ArrowRight className="w-4 h-4 text-slate-400 horizon-arrow-nudge transition-transform duration-300 group-hover:translate-x-1" />
                </button>
                {DOOMSDAY_EVENT_ENABLED && (
                  <DoomTriggerButton
                    active={doomDecreeActive}
                    onTrigger={handleToggleDoomDecree}
                    className="justify-center sm:justify-start py-2.5 sm:py-3.5"
                  />
                )}
              </div>

              {/* Quick stats */}
              <div
                className={`horizon-stagger mt-10 sm:mt-12 flex flex-wrap items-center gap-4 sm:gap-8 text-xs sm:text-sm font-semibold ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
                style={{ animationDelay: '280ms' }}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full horizon-dot-halo ${isDoomsday ? 'bg-[#4ade80]' : 'bg-emerald-400'}`} />
                  20 Film LUT Filters
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full horizon-dot-halo ${isDoomsday ? 'bg-[#B07D37]' : 'bg-amber-400'}`} style={{ animationDelay: '650ms' }} />
                  26 Grid Layouts
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full horizon-dot-halo ${isDoomsday ? 'bg-[#DBD8CC]' : 'bg-[#0492c2]'}`} style={{ animationDelay: '1300ms' }} />
                  PWA &amp; Offline Ready
                </div>
              </div>
            </div>

            {/* Hero visual — simulated carousel preview */}
            <div
              className="horizon-stagger hidden lg:block absolute top-16 right-8 xl:right-16 w-[480px]"
              style={{ animationDelay: '180ms' }}
            >
              <div className="relative">
                {/* Simulated phone frame */}
                <div
                  className={`horizon-hero-phone w-[280px] mx-auto rounded-[36px] p-3 shadow-2xl border-2 transition-transform duration-500 hover:scale-[1.02] ${isDoomsday
                    ? 'bg-[#050606] border-[#585855]/70 shadow-[#1D761C]/30'
                    : 'bg-slate-900 border-slate-700'
                    }`}
                >
                  <div className="w-20 h-3 bg-slate-800 rounded-full mx-auto mb-2" />
                  <div
                    className={`rounded-2xl overflow-hidden aspect-[3/5] ${isDoomsday ? 'bg-[#090d0a]' : 'bg-white dark:bg-slate-950'
                      }`}
                  >
                    {/* Fake IG post */}
                    <div
                      className={`flex items-center gap-2 px-3 py-2 border-b ${isDoomsday ? 'border-[#585855]/30' : 'border-slate-100 dark:border-slate-800'
                        }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full p-[1px] ${isDoomsday
                          ? 'bg-gradient-to-tr from-[#1D761C] via-[#4ade80] to-[#B07D37]'
                          : 'bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600'
                          }`}
                      >
                        <HorizonLogo size="xs" variant="circle" className="w-full h-full" />
                      </div>
                      <span
                        className={`text-[10px] font-bold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-800 dark:text-slate-200'
                          }`}
                      >
                        horizon.studio
                      </span>
                    </div>
                    <img
                      src={
                        isDoomsday
                          ? '/assets/doomsday/doomsday-sentinel.svg'
                          : 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&h=500&fit=crop&q=80'
                      }
                      alt={
                        isDoomsday
                          ? 'Doomsday emerald and metallic steel preview poster'
                          : 'Horizon Studio seamless 3-slide carousel preview in mobile mockup'
                      }
                      className="w-full aspect-[4/5] object-cover transition-transform duration-700"
                      style={{
                        transform: `scale(${heroActiveSlide === 1 ? 1.03 : 1})`,
                      }}
                    />
                    <div className="flex justify-center gap-1 py-2">
                      {[0, 1, 2].map((dotIdx) => (
                        <div
                          key={dotIdx}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            heroActiveSlide === dotIdx
                              ? isDoomsday
                                ? 'w-3.5 bg-[#4ade80]'
                                : 'w-3.5 bg-[#0492c2]'
                              : 'w-1.5 bg-slate-300 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Floating filter badge */}
                <div
                  className={`horizon-hero-chip-a absolute -left-8 top-32 rounded-2xl shadow-xl border p-3 flex items-center gap-3 ${isDoomsday
                    ? 'bg-[#0b100c] border-[#1D761C]/50'
                    : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
                    }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDoomsday
                      ? 'bg-[#152416]'
                      : 'bg-gradient-to-br from-amber-100 to-orange-200 dark:from-amber-900/50 dark:to-orange-900/50'
                      }`}
                  >
                    <Sparkles className={`w-5 h-5 ${isDoomsday ? 'text-[#4ade80]' : 'text-amber-600 dark:text-amber-400'}`} />
                  </div>
                  <div>
                    <p className={`text-xs font-bold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-800 dark:text-white'}`}>
                      {isDoomsday ? (doomDecreeActive ? 'Latverian Decree' : 'Emerald Doom Glow') : 'Cinematic 52'}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {isDoomsday ? (doomDecreeActive ? 'Battleworld Override' : 'Latverian Mask Palette') : 'Film LUT Applied'}
                    </p>
                  </div>
                </div>

                {/* Floating slide badge */}
                <div
                  className={`horizon-hero-chip-b absolute -right-4 bottom-24 rounded-2xl shadow-xl border p-3 flex items-center gap-3 ${isDoomsday
                    ? 'bg-[#0b100c] border-[#585855]/45'
                    : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
                    }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDoomsday ? 'bg-[#152416]' : 'bg-[#0492c2]/10'
                      }`}
                  >
                    <Layers className={`w-5 h-5 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                  </div>
                  <div>
                    <p className={`text-xs font-bold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-800 dark:text-white'}`}>
                      3 Slides
                    </p>
                    <p className="text-[10px] text-slate-400">Multi-Slide Export</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========== DOOMSDAY EDITION SHOWCASE (ONLY IN DOOMSDAY TAB) ========== */}
        {isDoomsday && (
          <section
            aria-label="Doomsday Edition Posters and Colors"
            className="py-12 sm:py-16 border-t border-[#585855]/30 bg-gradient-to-b from-[#070b08] to-[#050606]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#152416] border border-[#1D761C]/50 text-[#4ade80] text-[11px] font-bold mb-3">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Doomsday Release Tribute · Unofficial Theme Preview</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#DBD8CC] tracking-tight">
                    Doomsday Posters &amp; Palette
                  </h2>
                  <p className="text-sm text-[#9ca39b] mt-1 max-w-2xl">
                    Built from the metallic steel, shadow obsidian, emerald backlight, and antique bronze palette of Avengers: Doomsday. Open any poster in Direct Photo Mode or switch back to Classic at the top bar anytime.
                  </p>
                </div>
              </div>

              {/* 3 Custom Doomsday Posters */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {DOOMSDAY_POSTERS.map((poster) => {
                  const isOpening = openingPosterId === poster.id;
                  return (
                    <div
                      key={poster.id}
                      className="group rounded-3xl overflow-hidden border border-[#585855]/40 bg-[#0b100c] hover:border-[#1D761C] transition-all shadow-xl shadow-black/50 flex flex-col"
                    >
                      <div className="relative aspect-[4/5] bg-[#050606] overflow-hidden">
                        <img
                          src={poster.file}
                          alt={poster.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#050606] via-[#050606]/70 to-transparent pointer-events-none" />
                      </div>
                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-extrabold text-[#DBD8CC]">{poster.title}</h3>
                          <p className="text-xs text-[#9ca39b] mt-0.5">{poster.subtitle}</p>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isOpening}
                            onClick={() => handleOpenDoomsdayPoster(poster, 0)}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#1D761C] hover:bg-[#155e14] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {isOpening ? 'Opening...' : 'Edit Poster (0 Slides)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Official Doomsday Color Palette Strip */}
              <div className="p-4 sm:p-5 rounded-2xl border border-[#585855]/35 bg-[#090d0a]">
                <div className="flex items-center gap-2 mb-3">
                  <Palette className="w-4 h-4 text-[#4ade80]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#DBD8CC]">
                    Doomsday Palette (Click Swatch to Start Canvas)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {DOOMSDAY_PALETTE.map((swatch) => (
                    <button
                      key={swatch.name}
                      type="button"
                      onClick={() => {
                        const params = new URLSearchParams({
                          ratio: '4:5',
                          slides: '1',
                          bg: swatch.canvasBg,
                        });
                        goProtected(`/editor?${params.toString()}`);
                      }}
                      className="p-2.5 rounded-xl border border-[#585855]/40 hover:border-[#4ade80]/70 bg-[#050606] text-left transition-all flex items-center gap-2.5 group cursor-pointer"
                    >
                      <span
                        className="w-8 h-8 rounded-lg border border-white/15 shrink-0 shadow-sm group-hover:scale-105 transition-transform"
                        style={{ background: swatch.canvasBg }}
                      />
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold text-[#DBD8CC] truncate">
                          {swatch.name}
                        </span>
                        <span className="block text-[10px] font-mono text-[#9ca39b]">{swatch.hex}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ========== PHOTO & VIDEO EDITING SECTIONS ========== */}
        <section
          aria-label="Photo and Video Editing Studios"
          className={`py-12 sm:py-16 border-t ${isDoomsday ? 'border-[#585855]/30 bg-[#060907]' : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30'
            }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
            {/* Section 1: Photo Editing */}
            <div
              ref={photoSectionReveal.ref}
              data-section="photo-editing"
              className={`horizon-reveal-item ${photoSectionReveal.isRevealed ? 'is-revealed' : ''} rounded-3xl border p-6 sm:p-8 lg:p-10 transition-all duration-300 ${isDoomsday
                ? 'bg-[#0b100c] border-[#585855]/45 hover:border-[#4ade80]/60'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[#0492c2]/45 shadow-sm hover:shadow-xl hover:shadow-[#0492c2]/5'
                }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${isDoomsday
                      ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                      : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
                      }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Photo Editing
                  </div>
                  <h2
                    className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                      }`}
                  >
                    Single photos, seamless carousels &amp; film color grades
                  </h2>
                  <p
                    className={`text-sm sm:text-base leading-relaxed max-w-xl ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                      }`}
                  >
                    Open a photo straight from your gallery in 0-slide mode or stitch up to 10 seamless Instagram slides with 20 3D LUTs, Chroma Key cutouts, Polaroid cards, and 26 collage grids.
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs font-semibold">
                    {['0-Slide Direct Edit', '20 Film LUTs', 'Chroma Key', '26 Grid Layouts'].map((pill) => (
                      <span
                        key={pill}
                        className={`px-3 py-1 rounded-full border ${isDoomsday
                          ? 'bg-[#090d0a] border-[#585855]/45 text-[#DBD8CC]'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      data-action="section-open-photo"
                      onClick={handleCreateBlank}
                      className={`horizon-cta-shine inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-white font-bold text-sm shadow-lg transition-all hover:-translate-y-0.5 active:scale-[0.97] ${isDoomsday
                        ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30'
                        : 'bg-[#0492c2] hover:bg-[#037ea8]'
                        }`}
                    >
                      <ImagePlus className="w-4 h-4" />
                      Open Photo Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => goProtected('/templates')}
                      className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm border transition-all hover:-translate-y-0.5 ${isDoomsday
                        ? 'bg-[#090d0a] border-[#585855]/45 text-[#DBD8CC] hover:border-[#4ade80]/60'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                      <LayoutTemplate className="w-4 h-4" />
                      Photo Templates
                    </button>
                  </div>
                </div>

                {/* Visual Photo Card */}
                <div className="lg:col-span-5">
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 ${isDoomsday
                      ? 'bg-[#070b08] border-[#585855]/40'
                      : 'bg-gradient-to-br from-sky-50 via-white to-slate-50 dark:from-slate-800/70 dark:via-slate-900 dark:to-slate-950 border-slate-200/80 dark:border-slate-700/80'
                      }`}
                  >
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { label: '0 Slides', sub: 'Direct Photo', icon: ImagePlus },
                        { label: '1–10 Slides', sub: 'Carousels', icon: Layers },
                        { label: '20 LUTs', sub: 'Film Color', icon: Sparkles },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`rounded-xl p-3 border text-center ${isDoomsday
                            ? 'bg-[#0d130e] border-[#1D761C]/45'
                            : 'bg-white dark:bg-slate-800 border-slate-200/70 dark:border-slate-700 shadow-sm'
                            }`}
                        >
                          <item.icon className={`w-5 h-5 mx-auto mb-1.5 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                          <p className={`text-xs font-extrabold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'}`}>{item.label}</p>
                          <p className="text-[10px] text-slate-400">{item.sub}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Video Editing */}
            <div
              ref={videoSectionReveal.ref}
              data-section="video-editing"
              className={`horizon-reveal-item ${videoSectionReveal.isRevealed ? 'is-revealed' : ''} rounded-3xl border p-6 sm:p-8 lg:p-10 transition-all duration-300 ${isDoomsday
                ? 'bg-gradient-to-br from-[#0b100c] via-[#09120b] to-[#070b08] border-[#1D761C]/55 hover:border-[#4ade80]'
                : 'bg-gradient-to-br from-slate-900 via-[#0d1526] to-slate-950 border-slate-800 text-white shadow-xl'
                }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${isDoomsday
                      ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/60'
                      : 'bg-[#0492c2]/20 text-sky-300 border-[#0492c2]/35'
                      }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    Video Editing · New
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Simple 3-track video editing for Reels, Shorts &amp; stories
                  </h2>
                  <p className="text-sm sm:text-base leading-relaxed max-w-xl text-slate-300">
                    Trim, split, reorder, adjust speed (0.5×–4×), add smooth transitions, timed animated text, Horizon&apos;s 14 shapes, 20 film LUTs, Chroma Key, music waveforms &amp; auto-ducking — then export watermark-free 1080p MP4 locally in your browser.
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs font-semibold">
                    {['Trim & Split', '6 Transitions', 'Animated Text', 'Audio Ducking', '1080p MP4 Export'].map((pill) => (
                      <span
                        key={pill}
                        className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-slate-100"
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      data-action="section-open-video"
                      onClick={() => goProtected('/video?ratio=9:16')}
                      className={`horizon-cta-shine inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-white font-bold text-sm shadow-lg transition-all hover:-translate-y-0.5 active:scale-[0.97] ${isDoomsday
                        ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/35'
                        : 'bg-[#0492c2] hover:bg-[#037ea8]'
                        }`}
                    >
                      <Play className="w-4 h-4" />
                      Open Video Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => goProtected('/video?ratio=16:9')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-all hover:-translate-y-0.5"
                    >
                      <Monitor className="w-4 h-4" />
                      Start 16:9 Video
                    </button>
                  </div>
                </div>

                {/* Mini 3-Track Timeline Visual Preview */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/90 p-4 space-y-2.5 shadow-2xl">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className={isDoomsday ? 'text-[#4ade80]' : 'text-sky-400'}>00:03.2 / 00:12.0</span>
                      <span className="inline-flex items-center gap-1"><Scissors className="w-3 h-3" /> 30fps · 1080p</span>
                    </div>
                    <div className="space-y-1.5 relative">
                      <div className="flex items-center gap-1.5">
                        <span className="w-10 text-[9px] font-bold uppercase text-slate-500">Main</span>
                        <div className="flex-1 h-9 rounded-lg flex gap-1 overflow-hidden">
                          <div className={`flex-[1.2] rounded-lg px-2 flex items-center text-[10px] font-bold text-white ${isDoomsday ? 'bg-[#1D761C]/80 border border-[#4ade80]/50' : 'bg-[#0492c2]/75 border border-sky-300/40'}`}>
                            Intro · 3.0s
                          </div>
                          <div className="flex-[1.4] rounded-lg bg-slate-700/90 border border-slate-500/40 px-2 flex items-center text-[10px] font-bold text-slate-100">
                            Clip 02 · 1.5×
                          </div>
                          <div className="flex-[0.9] rounded-lg bg-indigo-700/75 border border-indigo-300/35 px-2 flex items-center text-[10px] font-bold text-white">
                            Outro
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-10 text-[9px] font-bold uppercase text-slate-500">Text</span>
                        <div className="flex-1 h-6 rounded-md flex">
                          <div className="w-3" />
                          <div className="flex-[1.3] rounded-md bg-violet-600/80 border border-violet-300/40 px-2 flex items-center text-[9px] font-bold text-white">
                            Hook Title (Pop)
                          </div>
                          <div className="flex-1" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-10 text-[9px] font-bold uppercase text-slate-500">Audio</span>
                        <div className="flex-1 h-7 rounded-md bg-emerald-900/70 border border-emerald-400/35 px-2 flex items-center gap-1">
                          <Music className="w-3 h-3 text-emerald-300 shrink-0" />
                          <div className="flex-1 flex items-center gap-[2px] h-4">
                            {[35, 70, 50, 88, 60, 40, 92, 65, 45, 78, 55, 82, 48, 62, 30].map((h, i) => (
                              <span key={i} className="flex-1 rounded-full bg-emerald-300/80" style={{ height: `${h}%` }} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========== RECENT PROJECTS (AUTO-SAVED) ========== */}
        {(recentProjects.length > 0 || recentVideos.length > 0) && (
          <section
            className={`py-10 sm:py-14 border-t ${isDoomsday ? 'border-[#585855]/30' : 'border-slate-100 dark:border-slate-800/80'
              }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Clock className={`w-4 h-4 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                  <h2
                    className={`text-lg sm:text-xl font-extrabold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                      }`}
                  >
                    Recent Projects
                  </h2>
                </div>
                <span className="text-xs text-slate-400 font-medium">Auto-saved locally</span>
              </div>

              <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none sm:grid sm:grid-cols-2 lg:grid-cols-3">
                {recentVideos.map((vid, idx) => (
                  <div
                    key={`vid-${vid.id}`}
                    onClick={() => goProtected(`/video?projectId=${encodeURIComponent(vid.id)}`)}
                    style={{ animationDelay: `${Math.min(idx, 5) * 60}ms` }}
                    className={`horizon-stagger group relative min-w-[240px] sm:min-w-0 p-4 rounded-2xl border hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex items-center justify-between gap-3 ${isDoomsday
                      ? 'border-[#1D761C]/50 bg-[#0b100c] hover:border-[#4ade80]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#0492c2]/50'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-14 rounded-xl border border-slate-700 shrink-0 shadow-sm flex items-center justify-center text-white"
                        style={{ background: vid.backgroundColor }}
                      >
                        <Film className={`w-5 h-5 ${isDoomsday ? 'text-[#4ade80]' : 'text-sky-400'}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3
                            className={`font-bold text-sm truncate transition-colors ${isDoomsday
                              ? 'text-[#DBD8CC] group-hover:text-[#4ade80]'
                              : 'text-slate-900 dark:text-white group-hover:text-[#0492c2]'
                              }`}
                          >
                            {vid.title}
                          </h3>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${isDoomsday ? 'bg-[#152416] text-[#4ade80]' : 'bg-[#0492c2]/15 text-[#0492c2]'}`}>
                            Video
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {vid.aspectRatio} · {vid.clipCount} Clip{vid.clipCount === 1 ? '' : 's'} · {formatTimeUs(vid.durationUs)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        const updated = await deleteSavedVideoProject(vid.id);
                        setRecentVideos(updated);
                      }}
                      title="Delete saved video"
                      aria-label="Delete saved video"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {recentProjects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    onClick={() => {
                      trackEvent('resume_project', {
                        aspect_ratio: proj.aspectRatio,
                        slide_count: proj.slideCount,
                      });
                      goProtected(`/editor?projectId=${proj.id}`);
                    }}
                    style={{ animationDelay: `${Math.min(idx, 5) * 60}ms` }}
                    className={`horizon-stagger group relative min-w-[240px] sm:min-w-0 p-4 rounded-2xl border hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex items-center justify-between gap-3 ${isDoomsday
                      ? 'border-[#585855]/40 bg-[#0b100c] hover:border-[#4ade80]/60'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#0492c2]/50'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-14 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 shadow-sm"
                        style={{ background: proj.backgroundColor }}
                      />
                      <div className="min-w-0">
                        <h3
                          className={`font-bold text-sm truncate transition-colors ${isDoomsday
                            ? 'text-[#DBD8CC] group-hover:text-[#4ade80]'
                            : 'text-slate-900 dark:text-white group-hover:text-[#0492c2]'
                            }`}
                        >
                          {proj.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {proj.slideCount === 0
                            ? `Direct Photo · ${proj.layerCount} Layers`
                            : `${proj.aspectRatio} · ${proj.slideCount} Slides · ${proj.layerCount} Layers`}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        const updated = await deleteSavedProject(proj.id);
                        setRecentProjects(updated);
                      }}
                      title="Delete saved project"
                      aria-label="Delete saved project"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ========== FEATURES GRID (Hidden on mobile viewports < md) ========== */}
        <section
          data-section="features"
          className={`hidden md:block py-16 sm:py-24 ${isDoomsday ? 'bg-[#080c09] border-t border-[#585855]/25' : 'bg-slate-50/70 dark:bg-slate-900/50'
            }`}
        >
          <div ref={featuresReveal.ref} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div
              className={`horizon-reveal-item text-center mb-16 ${featuresReveal.isRevealed ? 'is-revealed' : ''}`}
            >
              <h2
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                  }`}
              >
                Everything you need to create
              </h2>
              <p
                className={`mt-4 text-base sm:text-lg max-w-2xl mx-auto ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                Editing tools right in your browser. Install on mobile or desktop as a web app with no app store download.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {FEATURES.map((feat, idx) => (
                <div
                  key={idx}
                  style={{ transitionDelay: featuresReveal.isRevealed ? `${idx * 55}ms` : '0ms' }}
                  className={`horizon-reveal-item ${featuresReveal.isRevealed ? 'is-revealed' : ''} group p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-1 ${isDoomsday
                    ? 'bg-[#0b100c] border-[#585855]/35 hover:border-[#1D761C]/70 hover:shadow-lg hover:shadow-[#1D761C]/15'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[#0492c2]/30 dark:hover:border-[#0492c2]/50 hover:shadow-xl hover:shadow-[#0492c2]/10'
                    }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 ${isDoomsday
                      ? 'bg-[#152416] group-hover:bg-[#1D761C]'
                      : 'bg-[#0492c2]/10 group-hover:bg-[#0492c2]'
                      }`}
                  >
                    <feat.icon
                      className={`w-6 h-6 group-hover:text-white transition-colors duration-300 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'
                        }`}
                    />
                  </div>
                  <h3
                    className={`text-base font-bold mb-2 ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                      }`}
                  >
                    {feat.title}
                  </h3>
                  <p
                    className={`text-sm leading-relaxed ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                      }`}
                  >
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========== CURATED TEMPLATES SPOTLIGHT (UNCLUTTERED) ========== */}
        <section id="templates-gallery" className="py-12 sm:py-20">
          <div ref={spotlightReveal.ref} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div
              className={`horizon-reveal-item mb-8 ${spotlightReveal.isRevealed ? 'is-revealed' : ''}`}
            >
              <div
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold mb-3 border ${isDoomsday
                  ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                  : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
                  }`}
              >
                <LayoutTemplate className="w-3.5 h-3.5 horizon-icon-breathe" />
                Top Picks · Carousels &amp; Single Photo
              </div>
              <h2
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'
                  }`}
              >
                <span className="sm:hidden">Start with a top template</span>
                <span className="hidden sm:inline">Start with a top template or blank canvas</span>
              </h2>
              <p
                className={`mt-2 text-sm sm:text-base max-w-2xl leading-relaxed ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                <span className="sm:hidden">Jump straight into our favorite starter templates.</span>
                <span className="hidden sm:inline">Jump straight into a blank canvas or our favorite starter templates.</span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch">
              {/* Blank canvas card (hidden on mobile < sm so "+ Create New Project" doesn't repeat below itself) */}
              <button
                type="button"
                data-blank-canvas-card
                onClick={handleCreateBlank}
                className={`horizon-reveal-item ${spotlightReveal.isRevealed ? 'is-revealed' : ''} hidden sm:flex group relative min-h-[210px] sm:min-h-[300px] rounded-3xl border-2 border-dashed flex-col items-center justify-center gap-3.5 p-6 transition-all duration-300 shadow-sm hover:-translate-y-1 hover:shadow-xl ${isDoomsday
                  ? 'border-[#585855]/50 hover:border-[#4ade80] bg-[#090d0a] hover:bg-[#152416]/50'
                  : 'border-slate-300 dark:border-slate-700 hover:border-[#0492c2] bg-slate-50 dark:bg-slate-900 hover:bg-[#0492c2]/5'
                  }`}
              >
                <div
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl shadow-lg flex items-center justify-center group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300 ${isDoomsday ? 'bg-[#152416]' : 'bg-white dark:bg-slate-800'
                    }`}
                >
                  <Plus className={`w-6 h-6 sm:w-7 sm:h-7 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
                </div>
                <div className="text-center">
                  <p className={`font-bold text-base ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'}`}>
                    Start Blank Canvas
                  </p>
                  <p className={`text-xs mt-1 leading-relaxed ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'}`}>
                    Build from scratch with custom slide counts, single-photo mode, grids, and 3D LUT filters.
                  </p>
                </div>
              </button>

              {/* Top 3 Curated Cards — each observes scroll independently so mobile scroll reveals card-by-card */}
              {spotlightTemplates.map((tmpl, idx) => (
                <ScrollRevealCard
                  key={tmpl.id}
                  delayMs={idx * 75}
                  className="flex"
                >
                  <TemplateCard
                    template={tmpl}
                    onSelect={handleOpenTemplate}
                    isDoomsday={isDoomsday}
                    className="w-full"
                  />
                </ScrollRevealCard>
              ))}
            </div>

            <ScrollRevealCard delayMs={120} className="mt-8 flex justify-center">
              <button
                type="button"
                data-cta-all-templates
                onClick={() => goProtected('/templates')}
                className={`horizon-cta-shine group w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl font-bold text-sm border transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.96] ${isDoomsday
                  ? 'bg-[#152416] hover:bg-[#1D761C] text-[#DBD8CC] border-[#4ade80]/40'
                  : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent hover:opacity-95 shadow-lg'
                  }`}
              >
                <LayoutTemplate className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                <span>View All {TEMPLATES_CATALOG.length} Templates</span>
                <ArrowRight className="w-4 h-4 horizon-arrow-nudge transition-transform duration-300 group-hover:translate-x-1" />
              </button>
            </ScrollRevealCard>
          </div>
        </section>

        {/* ========== CTA SECTION ========== */}
        <section
          className={`py-20 ${isDoomsday
            ? 'bg-gradient-to-br from-[#070b08] via-[#152416] to-[#1D761C] border-t border-[#1D761C]/40'
            : 'bg-[#0492c2]'
            }`}
        >
          <div
            ref={ctaReveal.ref}
            className={`horizon-reveal-item max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center ${ctaReveal.isRevealed ? 'is-revealed' : ''}`}
          >
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Start editing right in your browser
            </h2>
            <p className="mt-4 text-base sm:text-lg text-white/80">
              Works on desktop, tablet, and phone. Installable as a PWA.
            </p>
            <button
              onClick={handleCreateBlank}
              className={`horizon-cta-shine mt-8 inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-white font-bold text-base shadow-xl shadow-black/10 hover:scale-[1.03] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300 ${isDoomsday ? 'text-[#152416]' : 'text-[#0492c2]'
                }`}
            >
              <Plus className="w-5 h-5" />
              Start Creating (Free)
            </button>
          </div>
        </section>
      </main>

      {/* ========== FOOTER ========== */}
      <footer
        className={`py-8 border-t ${isDoomsday
          ? 'bg-[#050606] border-[#585855]/30'
          : 'bg-slate-50 dark:bg-[#080c14] border-slate-200 dark:border-slate-800'
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HorizonLogo size="sm" />
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span
                className={`text-sm font-bold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-800 dark:text-slate-200'
                  }`}
              >
                Horizon
              </span>
              <span
                className={`text-xs sm:text-sm font-medium ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`hover:underline font-medium ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2] dark:text-sky-400'
                    }`}
                >
                  LightWayCo
                </a>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <Link
              to="/privacy"
              data-footer-privacy
              className={`hover:underline ${isDoomsday ? 'hover:text-[#4ade80]' : 'hover:text-[#0492c2] dark:hover:text-sky-400'}`}
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              data-footer-terms
              className={`hover:underline ${isDoomsday ? 'hover:text-[#4ade80]' : 'hover:text-[#0492c2] dark:hover:text-sky-400'}`}
            >
              Terms of Service
            </Link>
            <span>Photo, carousel, and video editor built by LightWayCo.</span>
          </div>
        </div>
      </footer>

      {/* ========== CREATE PROJECT MODAL ========== */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
        >
          <div
            className={`horizon-modal-card relative w-full max-w-lg rounded-3xl shadow-2xl p-6 sm:p-8 border max-h-[90vh] overflow-y-auto ${isDoomsday
              ? 'bg-[#090d0a] border-[#585855]/50 text-[#DBD8CC]'
              : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
              }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-5">
              <h3 className={`text-xl font-extrabold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'}`}>New Project</h3>
              <p className={`text-sm mt-1 ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'}`}>
                Edit a single photo directly or configure a slide carousel.
              </p>
            </div>

            {/* Direct Gallery Photo Mode (0 Slides) */}
            <input
              ref={directPhotoInputRef}
              type="file"
              accept="image/*"
              data-input="direct-photo-file"
              onChange={handleDirectPhotoPick}
              className="hidden"
            />
            <button
              type="button"
              data-action="direct-photo-open"
              disabled={isLoadingDirectPhoto}
              aria-busy={isLoadingDirectPhoto}
              onClick={() => directPhotoInputRef.current?.click()}
              className={`w-full mb-5 p-3.5 rounded-2xl border-2 flex items-center gap-3.5 text-left transition-all hover:shadow-md active:scale-[0.99] group disabled:opacity-60 ${isDoomsday
                ? 'border-[#1D761C]/60 hover:border-[#4ade80] bg-gradient-to-r from-[#152416] via-[#0b100c] to-[#090d0a]'
                : 'border-[#0492c2]/35 hover:border-[#0492c2] bg-gradient-to-r from-[#0492c2]/10 via-sky-50 to-white dark:from-[#0492c2]/20 dark:via-slate-800/80 dark:to-slate-900'
                }`}
            >
              <div className={`w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform ${isDoomsday ? 'bg-[#1D761C] shadow-[#1D761C]/30' : 'bg-[#0492c2] shadow-[#0492c2]/25'}`}>
                {isLoadingDirectPhoto ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <ImagePlus className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm font-extrabold ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-white'}`}>
                    {isLoadingDirectPhoto ? 'Reading Photo From Gallery...' : 'Edit Photo From Gallery'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isDoomsday ? 'bg-[#1D761C]/30 text-[#4ade80]' : 'bg-[#0492c2]/15 text-[#0492c2] dark:text-sky-400'}`}>
                    0 Slides
                  </span>
                </div>
                <p className={`text-xs mt-0.5 ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'}`}>
                  No slide grid. Opens directly at your photo&apos;s size.
                </p>
              </div>
              <ArrowRight className={`w-4 h-4 shrink-0 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
            </button>

            <div className="relative flex items-center justify-center mb-5">
              <div className={`w-full border-t ${isDoomsday ? 'border-[#585855]/35' : 'border-slate-200 dark:border-slate-800'}`} />
              <span className={`px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 whitespace-nowrap ${isDoomsday ? 'bg-[#090d0a]' : 'bg-white dark:bg-slate-900'}`}>
                Or Build With Slides
              </span>
              <div className={`w-full border-t ${isDoomsday ? 'border-[#585855]/35' : 'border-slate-200 dark:border-slate-800'}`} />
            </div>

            {/* Aspect Ratio */}
            <div className={`mb-6 transition-opacity ${slideCount === 0 ? 'opacity-50' : ''}`}>
              <div className="flex items-center justify-between mb-3">
                <label className={`text-xs font-bold uppercase tracking-wider ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-600 dark:text-slate-300'}`}>
                  Aspect Ratio
                </label>
                {slideCount === 0 && (
                  <span className={`text-[10px] font-semibold ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`}>
                    Auto-fits your uploaded photo
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => {
                  const cfg = ASPECT_RATIOS[r];
                  const isActive = selectedRatio === r;
                  return (
                    <button
                      key={r}
                      onClick={() => setSelectedRatio(r)}
                      className={`p-2.5 sm:p-3 rounded-xl border-2 text-center transition-all ${isActive
                        ? isDoomsday
                          ? 'border-[#4ade80] bg-[#152416] shadow-sm'
                          : 'border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15 shadow-sm'
                        : isDoomsday
                          ? 'border-[#585855]/45 hover:border-[#4ade80]/50'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                    >
                      <div
                        className={`mx-auto border-2 rounded-sm mb-2 ${isActive
                          ? isDoomsday ? 'border-[#4ade80]' : 'border-[#0492c2]'
                          : isDoomsday ? 'border-[#585855]' : 'border-slate-300 dark:border-slate-600'
                          }`}
                        style={{
                          width: `${Math.min(28, 28 * cfg.ratio)}px`,
                          height: `${Math.min(28, 28 / cfg.ratio)}px`,
                        }}
                      />
                      <span
                        className={`text-xs font-bold ${isActive
                          ? isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'
                          : isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-600 dark:text-slate-300'
                          }`}
                      >
                        {r}
                      </span>
                      <p className="text-[9px] text-slate-400 mt-0.5 leading-tight truncate">
                        {cfg.sublabel.split('(')[0].trim()}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slide Count */}
            <div className="mb-6">
              <label className={`text-xs font-bold uppercase tracking-wider mb-3 block ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-600 dark:text-slate-300'}`}>
                Number of Slides
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  data-input="slide-count"
                  min={0}
                  max={10}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className={`flex-1 h-2 rounded-lg cursor-pointer ${isDoomsday ? 'accent-[#4ade80] bg-[#152416]' : 'accent-[#0492c2] bg-slate-200 dark:bg-slate-700'}`}
                />
                <div className={`w-12 h-10 rounded-xl flex items-center justify-center text-lg font-extrabold ${isDoomsday ? 'bg-[#152416] text-[#4ade80]' : 'bg-slate-100 dark:bg-slate-800 text-[#0492c2]'}`}>
                  {slideCount}
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {slideCount === 0
                  ? 'Direct Photo Mode (0 Slides) · Auto-fits uploaded photo'
                  : slideCount === 1
                    ? `Single Slide Mode · ${ASPECT_RATIOS[selectedRatio].width} × ${ASPECT_RATIOS[selectedRatio].height} px`
                    : `Carousel Mode (${slideCount} slides) · ${ASPECT_RATIOS[selectedRatio].width * slideCount} × ${ASPECT_RATIOS[selectedRatio].height} px`}
              </p>
            </div>

            {/* Background Color */}
            <div className="mb-8">
              <label className={`text-xs font-bold uppercase tracking-wider mb-3 block ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-600 dark:text-slate-300'}`}>
                Canvas Background
              </label>
              <div className="flex items-center gap-2.5 flex-wrap">
                {modalBgSwatches.map((c) => (
                  <button
                    key={c}
                    onClick={() => setBgColor(c)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 transition-all ${bgColor === c
                      ? isDoomsday ? 'border-[#4ade80] scale-110 ring-2 ring-[#4ade80]/30' : 'border-[#0492c2] scale-110 ring-2 ring-[#0492c2]/30'
                      : isDoomsday ? 'border-[#585855]/60' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    style={{ background: c }}
                  />
                ))}
                <input
                  type="color"
                  value={bgColor.startsWith('#') ? bgColor : '#0492c2'}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-slate-200 dark:border-slate-700 cursor-pointer p-0 overflow-hidden"
                />
              </div>
            </div>

            {/* Submit */}
            <button
              onClick={handleStartProject}
              className={`horizon-cta-shine w-full flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl text-white font-bold text-base shadow-lg transition-all hover:scale-[1.01] active:scale-[0.99] ${isDoomsday
                ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/35 shadow-[#1D761C]/35'
                : 'bg-[#0492c2] hover:bg-[#037ea8] shadow-[#0492c2]/25'
                }`}
            >
              <Monitor className="w-5 h-5" />
              Open Editor
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Help / Tutorial Modal */}
      {showHelpModal && (
        <TutorialModal
          onClose={() => {
            markTutorialSeen();
            setShowHelpModal(false);
          }}
        />
      )}

      {/* Doctor Doom Eldritch Mandala & Time Platform Burst Overlay */}
      <DoomDecreeOverlay burst={doomBurst} />

      {/* Active Doom Sovereign Quote HUD & Time Platform Reversal Bar */}
      {isDoomsday && doomDecreeActive && (
        <div
          data-doom-decree-banner
          className="horizon-drawer-mobile fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[60] max-w-xl bg-[#090d0a]/95 backdrop-blur-md border border-[#4ade80]/55 rounded-2xl px-4 py-3 shadow-[0_12px_40px_rgba(29,118,28,0.45)] flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#4ade80] font-bold">
              Victor von Doom · Sovereign Decree Active
            </p>
            <p className="text-xs font-semibold text-[#DBD8CC] truncate mt-0.5">
              &ldquo;In time, all things shall belong to Doom.&rdquo;
            </p>
          </div>
          <button
            type="button"
            data-action="doom-reverse"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              handleToggleDoomDecree({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#152416] hover:bg-[#1D761C] text-[#B07D37] hover:text-white border border-[#B07D37]/60 text-xs font-bold transition-colors cursor-pointer"
          >
            <span>Time Platform</span>
          </button>
        </div>
      )}

      {/* PWA Mobile Installation Prompt (yields cleanly while Doom Decree banner is active) */}
      {!doomDecreeActive && <PWAInstallPrompt />}
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AspectRatioType, ASPECT_RATIOS } from '../types/scrl';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { PWAInstallPrompt } from '../components/PWA/PWAInstallPrompt';
import { getSavedProjects, deleteSavedProject, SavedProjectMeta, markTutorialSeen } from '../utils/storage';
import { trackEvent } from '../utils/analytics';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import {
  Plus,
  Sparkles,
  Layers,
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
} from 'lucide-react';

const FEATURES = [
  { icon: Layers, title: 'Seamless Carousels', desc: 'Photos flow naturally across slide boundaries with pixel-perfect alignment.' },
  { icon: Sparkles, title: '20 Film-Grade Filters', desc: 'Authentic 3D LUT color grading — Cinematic, Vintage, Gold, B&W, and more.' },
  { icon: Sliders, title: 'Pro Adjustments', desc: 'Exposure, contrast, saturation, warmth, grain, vignette — full darkroom control.' },
  { icon: Frame, title: 'Polaroid & Frames', desc: 'Instant-print Polaroid cards with captions, rounded corners, and custom borders.' },
  { icon: Grid3X3, title: 'Photo Grid Layouts', desc: '26 collage templates from 2-slot to 16-slot grids with dynamic anchors.' },
  { icon: Type, title: 'Editorial Typography', desc: 'Designer fonts with headline, subtitle, and body presets for storytelling.' },
  { icon: Smartphone, title: 'Swipe Simulator', desc: 'Preview your carousel in a realistic Instagram phone mockup before posting.' },
  { icon: Download, title: 'One-Click Export', desc: 'Download perfectly sliced slides as a ZIP or a single continuous panorama.' },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>('4:5');
  const [slideCount, setSlideCount] = useState(1);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [recentProjects, setRecentProjects] = useState<SavedProjectMeta[]>([]);

  useEffect(() => {
    setRecentProjects(getSavedProjects());
  }, []);

  const templateSectionRef = useRef<HTMLDivElement>(null);

  const handleCreateBlank = () => {
    setShowCreateModal(true);
  };

  const handleStartProject = () => {
    trackEvent('start_project', {
      aspect_ratio: selectedRatio,
      slide_count: slideCount,
    });
    const params = new URLSearchParams({
      ratio: selectedRatio,
      slides: String(slideCount),
      bg: bgColor,
    });
    navigate(`/editor?${params.toString()}`);
  };

  const scrollToTemplates = () => {
    templateSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 font-sans overflow-x-hidden transition-colors duration-200">
      {/* ========== STICKY NAV ========== */}
      <nav aria-label="Main navigation" className="sticky top-0 z-50 bg-white/90 dark:bg-[#0b0f19]/90 backdrop-blur-lg border-b border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HorizonLogo size="md" />
            <div>
              <span className="block text-lg font-extrabold tracking-tight leading-none text-slate-900 dark:text-white">
                Horizon
              </span>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium leading-tight mt-0.5">
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-700 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 underline decoration-slate-300 dark:decoration-slate-600 underline-offset-2 transition-colors"
                >
                  LightWayCo
                </a>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              onClick={scrollToTemplates}
              className="hidden sm:inline-flex text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors px-3 py-1.5"
            >
              Templates
            </button>

            <button
              onClick={() => setShowHelpModal(true)}
              data-action="open-help"
              aria-label="Help and Tutorial"
              title="Help & Quick Tutorial"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0492c2] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Help</span>
            </button>

            {/* Dark / Light Theme Toggle */}
            <ThemeToggle />

            <button
              onClick={handleCreateBlank}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white font-bold text-xs sm:text-sm shadow-lg shadow-[#0492c2]/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden min-[380px]:inline">New Project</span>
              <span className="min-[380px]:hidden">New</span>
            </button>
          </div>
        </div>
      </nav>

      <main>
      {/* ========== HERO ========== */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0492c2]/5 via-white to-sky-50/50 dark:from-[#0492c2]/10 dark:via-[#0b0f19] dark:to-slate-900 pointer-events-none" />
        <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-[#0492c2]/5 dark:bg-[#0492c2]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-sky-100/50 dark:bg-sky-950/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-20 pb-16 sm:pb-28">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0492c2]/10 text-[#0492c2] text-xs font-bold mb-6 border border-[#0492c2]/20">
              <Zap className="w-3.5 h-3.5" />
              100% Free Forever · No Watermarks · All Tools Unlocked
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] text-slate-900 dark:text-white">
              HORIZON.
              <span className="block text-[#0492c2] mt-1.5">
                Create Beyond Limits.
              </span>
            </h1>

            <p className="mt-5 text-lg sm:text-xl text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl font-medium">
              Your vision. Your creativity. Your canvas.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row gap-4">
              <button
                onClick={handleCreateBlank}
                className="flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#0492c2] hover:bg-[#037ea8] text-white font-bold text-base shadow-xl shadow-[#0492c2]/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus className="w-5 h-5" />
                Create New Project
              </button>
              <button
                onClick={scrollToTemplates}
                className="flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-base transition-all"
              >
                <Clock className="w-5 h-5 text-[#0492c2]" />
                Templates Coming Soon
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Quick stats */}
            <div className="mt-10 sm:mt-12 flex flex-wrap items-center gap-4 sm:gap-8 text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                20 Film LUT Filters
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-amber-400" />
                26 Grid Layouts
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#0492c2]" />
                PWA & Offline Ready
              </div>
            </div>
          </div>

          {/* Hero visual — simulated carousel preview */}
          <div className="hidden lg:block absolute top-16 right-8 xl:right-16 w-[480px]">
            <div className="relative">
              {/* Simulated phone frame */}
              <div className="w-[280px] mx-auto bg-slate-900 rounded-[36px] p-3 shadow-2xl border-2 border-slate-700">
                <div className="w-20 h-3 bg-slate-800 rounded-full mx-auto mb-2" />
                <div className="bg-white dark:bg-slate-950 rounded-2xl overflow-hidden aspect-[3/5]">
                  {/* Fake IG post */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-[1px]">
                      <HorizonLogo size="xs" variant="circle" className="w-full h-full" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200">
                      horizon.studio
                    </span>
                  </div>
                  <img
                    src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&h=500&fit=crop&q=80"
                    alt="Horizon Studio seamless 3-slide carousel preview in mobile mockup"
                    className="w-full aspect-[4/5] object-cover"
                  />
                  <div className="flex justify-center gap-1 py-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#0492c2]" />
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  </div>
                </div>
              </div>

              {/* Floating filter badge */}
              <div className="absolute -left-8 top-32 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-orange-200 dark:from-amber-900/50 dark:to-orange-900/50 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">Cinematic 52</p>
                  <p className="text-[10px] text-slate-400">Film LUT Applied</p>
                </div>
              </div>

              {/* Floating slide badge */}
              <div className="absolute -right-4 bottom-24 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0492c2]/10 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-[#0492c2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">3 Slides</p>
                  <p className="text-[10px] text-slate-400">Seamless Export</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== RECENT PROJECTS (AUTO-SAVED) ========== */}
      {recentProjects.length > 0 && (
        <section className="py-10 sm:py-14 border-t border-slate-100 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0492c2]" />
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  Recent Projects
                </h2>
              </div>
              <span className="text-xs text-slate-400 font-medium">Auto-saved locally</span>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {recentProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => {
                    trackEvent('resume_project', {
                      aspect_ratio: proj.aspectRatio,
                      slide_count: proj.slideCount,
                    });
                    navigate(`/editor?projectId=${proj.id}`);
                  }}
                  className="group relative min-w-[240px] sm:min-w-0 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#0492c2]/50 hover:shadow-lg transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-14 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 shadow-sm"
                      style={{ background: proj.backgroundColor }}
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate group-hover:text-[#0492c2] transition-colors">
                        {proj.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {proj.aspectRatio} · {proj.slideCount} Slides · {proj.layerCount} Layers
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRecentProjects(deleteSavedProject(proj.id));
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

      {/* ========== FEATURES GRID ========== */}
      <section className="py-16 sm:py-24 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Everything you need to create
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Professional-grade tools, right in your browser. Install on mobile as a PWA, no app store downloads needed.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((feat, idx) => (
              <div
                key={idx}
                className="group p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#0492c2]/30 dark:hover:border-[#0492c2]/50 hover:shadow-lg hover:shadow-[#0492c2]/5 transition-all duration-300"
              >
                <div className="w-12 h-12 rounded-xl bg-[#0492c2]/10 flex items-center justify-center mb-4 group-hover:bg-[#0492c2] transition-colors duration-300">
                  <feat.icon className="w-6 h-6 text-[#0492c2] group-hover:text-white transition-colors duration-300" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== TEMPLATES COMING SOON ========== */}
      <section ref={templateSectionRef} className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* Blank canvas card */}
            <button
              onClick={handleCreateBlank}
              className="group relative min-h-[260px] rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0492c2] bg-slate-50 dark:bg-slate-900 hover:bg-[#0492c2]/5 flex flex-col items-center justify-center gap-4 p-8 transition-all duration-300 shadow-sm"
            >
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 shadow-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                <Plus className="w-8 h-8 text-[#0492c2]" />
              </div>
              <div className="text-center">
                <p className="font-bold text-slate-900 dark:text-white text-lg">Start Blank Canvas</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Design freely with photos, collage grids, 3D LUT filters, crop &amp; export
                </p>
              </div>
            </button>

            {/* Templates Coming Soon Banner */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/30 p-8 sm:p-10 flex flex-col justify-center items-start shadow-sm">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0492c2]/10 text-[#0492c2] text-xs font-bold mb-4 border border-[#0492c2]/20">
                <Clock className="w-3.5 h-3.5" />
                Templates
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Templates coming soon
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
                We&apos;ve temporarily removed pre-made templates while we polish them for every screen size. Everything else — collage grids, filters, fine adjustments, cropping, and multi-slide carousel export — is ready to use free!
              </p>
              <button
                onClick={handleCreateBlank}
                className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#0492c2] hover:bg-[#037ea8] text-white font-bold text-sm shadow-lg shadow-[#0492c2]/25 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Create Blank Project</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ========== CTA SECTION ========== */}
      <section className="py-20 bg-[#0492c2]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Ready to create something beautiful?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-white/80">
            Works on desktop, tablet, and mobile. Installable as a native PWA.
          </p>
          <button
            onClick={handleCreateBlank}
            className="mt-8 inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-white text-[#0492c2] font-bold text-base shadow-xl shadow-black/10 hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <Plus className="w-5 h-5" />
            Start Creating — It's Free
          </button>
        </div>
      </section>
      </main>

      {/* ========== FOOTER ========== */}
      <footer className="py-8 bg-slate-50 dark:bg-[#080c14] border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HorizonLogo size="sm" />
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Horizon
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                from{' '}
                <a
                  href="https://lightwayco.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0492c2] dark:text-sky-400 hover:underline font-medium"
                >
                  LightWayCo
                </a>
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Seamless carousel creator. Built for content creators worldwide.
          </p>
        </div>
      </footer>

      {/* ========== CREATE PROJECT MODAL ========== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-6">
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">New Project</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Configure your carousel canvas.
              </p>
            </div>

            {/* Aspect Ratio */}
            <div className="mb-6">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 block">
                Aspect Ratio
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => {
                  const cfg = ASPECT_RATIOS[r];
                  const isActive = selectedRatio === r;
                  return (
                    <button
                      key={r}
                      onClick={() => setSelectedRatio(r)}
                      className={`p-2.5 sm:p-3 rounded-xl border-2 text-center transition-all ${
                        isActive
                          ? 'border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div
                        className={`mx-auto border-2 rounded-sm mb-2 ${
                          isActive ? 'border-[#0492c2]' : 'border-slate-300 dark:border-slate-600'
                        }`}
                        style={{
                          width: `${Math.min(28, 28 * cfg.ratio)}px`,
                          height: `${Math.min(28, 28 / cfg.ratio)}px`,
                        }}
                      />
                      <span
                        className={`text-xs font-bold ${
                          isActive ? 'text-[#0492c2]' : 'text-slate-600 dark:text-slate-300'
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
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 block">
                Number of Slides
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="flex-1 accent-[#0492c2] h-2 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
                />
                <div className="w-12 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg font-extrabold text-[#0492c2]">
                  {slideCount}
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {slideCount === 1
                  ? 'Single Photo Mode'
                  : `Carousel Mode (${slideCount} seamless slides)`}{' '}
                · {ASPECT_RATIOS[selectedRatio].width * slideCount} ×{' '}
                {ASPECT_RATIOS[selectedRatio].height} px
              </p>
            </div>

            {/* Background Color */}
            <div className="mb-8">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 block">
                Canvas Background
              </label>
              <div className="flex items-center gap-2.5 flex-wrap">
                {[
                  '#ffffff',
                  '#f8fafc',
                  '#0f172a',
                  '#0492c2',
                  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
                  'linear-gradient(135deg, #0492c2 0%, #6366f1 100%)',
                  'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
                ].map((c) => (
                  <button
                    key={c}
                    onClick={() => setBgColor(c)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 transition-all ${
                      bgColor === c
                        ? 'border-[#0492c2] scale-110 ring-2 ring-[#0492c2]/30'
                        : 'border-slate-200 dark:border-slate-700'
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
              className="w-full flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-[#0492c2] hover:bg-[#037ea8] text-white font-bold text-base shadow-lg shadow-[#0492c2]/25 transition-all hover:scale-[1.01] active:scale-[0.99]"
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

      {/* PWA Mobile Installation Prompt */}
      <PWAInstallPrompt />
    </div>
  );
};

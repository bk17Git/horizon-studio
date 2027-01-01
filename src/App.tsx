import React, { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { AuthModal } from './components/Auth/AuthModal';
import { AuthGate } from './components/Auth/AuthGate';
import { sanitizeAspectRatio, sanitizeSlideCount, sanitizeBackground } from './utils/validation';
import { initAnalytics, trackPageView } from './utils/analytics';
import { recordVisitedRoute } from './utils/navHistory';
import { HorizonLogo } from './components/Branding/HorizonLogo';

// Route-level code splitting keeps the initial Home bundle lean and fast to parse
const TemplatesPageLazy = lazy(() => import('./pages/TemplatesPage').then(m => ({ default: m.TemplatesPage })));
const ProjectsPageLazy = lazy(() => import('./pages/ProjectsPage').then(m => ({ default: m.ProjectsPage })));
const ProfilePageLazy = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })));
const IdeasPageLazy = lazy(() => import('./pages/IdeasPage').then(m => ({ default: m.IdeasPage })));
const ScriptsPageLazy = lazy(() => import('./pages/ScriptsPage').then(m => ({ default: m.ScriptsPage })));
const CalendarPageLazy = lazy(() => import('./pages/CalendarPage').then(m => ({ default: m.CalendarPage })));
const AuthCallbackPageLazy = lazy(() => import('./pages/AuthCallbackPage').then(m => ({ default: m.AuthCallbackPage })));
const OnboardingPageLazy = lazy(() => import('./pages/OnboardingPage').then(m => ({ default: m.OnboardingPage })));
const LoginPageLazy = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const PrivacyPolicyPageLazy = lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsOfServicePageLazy = lazy(() => import('./pages/TermsOfServicePage').then(m => ({ default: m.TermsOfServicePage })));

function AnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    recordVisitedRoute(`${location.pathname}${location.search}`);
    const isEditor = location.pathname.startsWith('/editor');
    const isVideo = location.pathname.startsWith('/video');
    const isTemplates = location.pathname.startsWith('/templates');
    const isProjects = location.pathname.startsWith('/projects');
    const isProfile = location.pathname.startsWith('/profile');
    const isIdeas = location.pathname.startsWith('/ideas');
    const isScripts = location.pathname.startsWith('/scripts');
    const isCalendar = location.pathname.startsWith('/calendar');
    const isAuthCallback = location.pathname.startsWith('/auth/callback');
    const isPrivacy = location.pathname === '/privacy';
    const isTerms = location.pathname === '/terms';
    const isLogin = location.pathname === '/login';
    const isOnboarding = location.pathname === '/onboarding';
    document.title = isLogin
      ? 'Sign In | Horizon Studio by LightWayCo'
      : isOnboarding
        ? 'Welcome | Horizon Studio by LightWayCo'
        : isPrivacy
          ? 'Privacy Policy | Horizon Studio by LightWayCo'
          : isTerms
            ? 'Terms of Service | Horizon Studio by LightWayCo'
            : isAuthCallback
              ? 'Signing in | Horizon Studio by LightWayCo'
              : isVideo
                ? 'Video Editor | Horizon Studio by LightWayCo'
                : isEditor
                  ? 'Editor | Horizon Studio by LightWayCo'
                  : isIdeas
                    ? 'Ideas & Hooks | Horizon Studio by LightWayCo'
                    : isScripts
                      ? 'Script Studio | Horizon Studio by LightWayCo'
                      : isCalendar
                      ? 'Content Calendar | Horizon Studio by LightWayCo'
                      : isProjects
                        ? 'Projects | Horizon Studio by LightWayCo'
                        : isProfile
                          ? 'Profile | Horizon Studio by LightWayCo'
                          : isTemplates
                            ? 'Templates | Horizon Studio by LightWayCo'
                            : 'Horizon Studio | Free Carousel, Photo & Video Editor | LightWayCo';

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        isPrivacy
          ? 'Read the Horizon Studio Privacy Policy: photos, videos, and drafts stay locally on your device only; accounts use Supabase Auth, Google Sign-In, Turnstile, Resend, Netlify, and GA4.'
          : isTerms
            ? 'Read the Terms of Service for Horizon Studio by LightWayCo, covering guest and account usage, content ownership, acceptable use, and service terms.'
            : 'Create Instagram carousels, photo collages, 3D LUT film grades, Chroma Key cutouts, and single-photo edits free in your browser. Zero watermarks, offline PWA.'
      );
    }

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute(
        'href',
        isLogin
          ? 'https://horizon.lightwayco.space/login'
          : isOnboarding
            ? 'https://horizon.lightwayco.space/onboarding'
            : isPrivacy
              ? 'https://horizon.lightwayco.space/privacy'
              : isTerms
                ? 'https://horizon.lightwayco.space/terms'
                : isVideo
                  ? 'https://horizon.lightwayco.space/video'
                  : isEditor
                    ? 'https://horizon.lightwayco.space/editor'
                    : isIdeas
                      ? 'https://horizon.lightwayco.space/ideas'
                      : isScripts
                        ? 'https://horizon.lightwayco.space/scripts'
                        : isCalendar
                        ? 'https://horizon.lightwayco.space/calendar'
                        : isProjects
                          ? 'https://horizon.lightwayco.space/projects'
                      : isProfile
                        ? 'https://horizon.lightwayco.space/profile'
                        : isTemplates
                          ? 'https://horizon.lightwayco.space/templates'
                          : 'https://horizon.lightwayco.space/'
      );
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  return null;
}

// Lazy-load only the heavy canvas & video editor workspaces
const EditorPageLazy = lazy(() => import('./pages/EditorPage').then(m => ({ default: m.EditorPage })));
const VideoEditorPageLazy = lazy(() => import('./pages/VideoEditorPage').then(m => ({ default: m.VideoEditorPage })));

function VideoRoute() {
  const params = new URLSearchParams(window.location.search);
  const ratio = sanitizeAspectRatio(params.get('ratio'), '9:16');
  const rawProjectId = params.get('projectId');
  const projectId = rawProjectId && /^[a-zA-Z0-9_-]{1,64}$/.test(rawProjectId) ? rawProjectId : null;

  return (
    <Suspense fallback={<EditorLoadingScreen label="Loading Video Studio..." />}>
      <VideoEditorPageLazy initialRatio={ratio} projectId={projectId} />
    </Suspense>
  );
}

function EditorRoute() {
  const params = new URLSearchParams(window.location.search);
  const ratio = sanitizeAspectRatio(params.get('ratio'), '4:5');
  const slides = sanitizeSlideCount(params.get('slides'), 1);
  const bg = sanitizeBackground(params.get('bg'), '#ffffff');

  return (
    <Suspense fallback={<EditorLoadingScreen />}>
      <EditorPageLazy
        aspectRatio={ratio}
        slideCount={slides}
        backgroundColor={bg}
      />
    </Suspense>
  );
}

function EditorLoadingScreen({ label = 'Loading Horizon Studio...' }: { label?: string }) {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#f8fafc] gap-4">
      <HorizonLogo size="lg" className="animate-pulse" />
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-bold text-slate-700">{label}</p>
        <p className="text-xs text-slate-400">Preparing your canvas</p>
      </div>
      <div className="w-32 h-1 bg-slate-200 rounded-full overflow-hidden">
        <div className="h-full bg-[#0492c2] rounded-full animate-[loading_1.5s_ease-in-out_infinite]" style={{ width: '60%' }} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <AnalyticsTracker />
      <Suspense fallback={<EditorLoadingScreen label="Loading Horizon Studio..." />}>
        <Routes>
          <Route path="/onboarding" element={<OnboardingPageLazy />} />
          <Route path="/login" element={<LoginPageLazy />} />
          <Route
            path="/"
            element={
              <AuthGate>
                <HomePage />
              </AuthGate>
            }
          />
          <Route
            path="/templates"
            element={
              <AuthGate>
                <TemplatesPageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/ideas"
            element={
              <AuthGate>
                <IdeasPageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/scripts"
            element={
              <AuthGate>
                <ScriptsPageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/calendar"
            element={
              <AuthGate>
                <CalendarPageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/projects"
            element={
              <AuthGate>
                <ProjectsPageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/profile"
            element={
              <AuthGate>
                <ProfilePageLazy />
              </AuthGate>
            }
          />
          <Route
            path="/editor"
            element={
              <AuthGate>
                <EditorRoute />
              </AuthGate>
            }
          />
          <Route
            path="/video"
            element={
              <AuthGate>
                <VideoRoute />
              </AuthGate>
            }
          />
          <Route path="/privacy" element={<PrivacyPolicyPageLazy />} />
          <Route path="/terms" element={<TermsOfServicePageLazy />} />
          <Route path="/auth/callback" element={<AuthCallbackPageLazy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <AuthModal />
    </>
  );
}

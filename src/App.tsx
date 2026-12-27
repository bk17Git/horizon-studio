import React, { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { TemplatesPage } from './pages/TemplatesPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { LoginPage } from './pages/LoginPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsOfServicePage } from './pages/TermsOfServicePage';
import { AuthModal } from './components/Auth/AuthModal';
import { AuthGate } from './components/Auth/AuthGate';
import { sanitizeAspectRatio, sanitizeSlideCount, sanitizeBackground } from './utils/validation';
import { initAnalytics, trackPageView } from './utils/analytics';
import { HorizonLogo } from './components/Branding/HorizonLogo';

function AnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    const isEditor = location.pathname.startsWith('/editor');
    const isVideo = location.pathname.startsWith('/video');
    const isTemplates = location.pathname.startsWith('/templates');
    const isProjects = location.pathname.startsWith('/projects');
    const isProfile = location.pathname.startsWith('/profile');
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
                    : isProjects
                      ? 'https://horizon.lightwayco.space/projects'
                      : isProfile
                        ? 'https://horizon.lightwayco.space/profile'
                        : isTemplates
                          ? 'https://horizon.lightwayco.space/templates'
                          : 'https://horizon.lightwayco.space/'
      );
    }
  }, [location.pathname]);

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
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#faf8fb] dark:bg-[#0e0b16] gap-4">
      <HorizonLogo size="lg" className="animate-pulse" />
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-bold text-[#1f1e24] dark:text-[#f6f3fa]">{label}</p>
        <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Preparing your canvas</p>
      </div>
      <div className="w-32 h-1.5 bg-[#ece8f1] dark:bg-[#2a233d] rounded-full overflow-hidden">
        <div className="h-full bg-gradient-to-r from-[#f47ca4] via-[#b8a6f8] to-[#8bc6f8] rounded-full animate-[loading_1.5s_ease-in-out_infinite]" style={{ width: '60%' }} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <AnalyticsTracker />
      <Routes>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/login" element={<LoginPage />} />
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
              <TemplatesPage />
            </AuthGate>
          }
        />
        <Route
          path="/projects"
          element={
            <AuthGate>
              <ProjectsPage />
            </AuthGate>
          }
        />
        <Route
          path="/profile"
          element={
            <AuthGate>
              <ProfilePage />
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
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsOfServicePage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AuthModal />
    </>
  );
}

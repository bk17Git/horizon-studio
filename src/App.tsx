import React, { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { TemplatesPage } from './pages/TemplatesPage';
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
    const isTemplates = location.pathname.startsWith('/templates');
    document.title = isEditor
      ? 'Editor | Horizon Studio by LightWayCo'
      : isTemplates
        ? 'Templates | Horizon Studio by LightWayCo'
        : 'Horizon Studio | Free Carousel, Collage & Photo Editor | LightWayCo';

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute(
        'href',
        isEditor
          ? 'https://horizon.lightwayco.space/editor'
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

// Lazy-load only the heavy canvas editor workspace
const EditorPageLazy = lazy(() => import('./pages/EditorPage').then(m => ({ default: m.EditorPage })));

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

function EditorLoadingScreen() {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#f8fafc] gap-4">
      <HorizonLogo size="lg" className="animate-pulse" />
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-bold text-slate-700">Loading Horizon Studio...</p>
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
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/editor" element={<EditorRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

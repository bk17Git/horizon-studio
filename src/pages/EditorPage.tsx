import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ProjectState,
  AspectRatioType,
  Layer,
  ImageLayer,
  TextLayer,
  ShapeLayer,
  ShapeKind,
  PhotoAdjustments,
  DEFAULT_ADJUSTMENTS,
  ASPECT_RATIOS,
  getCanvasMetrics,
  computeDirectPhotoCanvasSize,
} from '../types/scrl';
import { consumePendingDirectPhoto } from '../platform/media';
import {
  saveProjectToStorage,
  saveCrashCheckpointSync,
  getSavedProjectByIdSync,
  loadSavedProjectById,
  hasSeenTutorial,
  markTutorialSeen,
} from '../utils/storage';
import { sanitizeAspectRatio, sanitizeSlideCount, sanitizeBackground } from '../utils/validation';
import { loadScrlGridRects, getCollageSamplePhoto } from '../utils/gridLoader';
import { Header } from '../components/Header/Header';
import { PanoramaCanvas } from '../components/Canvas/PanoramaCanvas';
import { PhotosPanel } from '../components/Sidebar/PhotosPanel';
import { FiltersPanel } from '../components/Sidebar/FiltersPanel';
import { AdjustPanel } from '../components/Sidebar/AdjustPanel';
import { GridsPanel } from '../components/Sidebar/GridsPanel';
import { TextPanel } from '../components/Sidebar/TextPanel';
import { FramesPanel } from '../components/Sidebar/FramesPanel';
import { ShapesPanel } from '../components/Sidebar/ShapesPanel';
import { LayersPanel } from '../components/Sidebar/LayersPanel';
import { TemplatesPanel } from '../components/Sidebar/TemplatesPanel';
import { SwipePreviewModal } from '../components/Modals/SwipePreviewModal';
import { ExportModal } from '../components/Modals/ExportModal';
import { CropModal } from '../components/Modals/CropModal';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { GridTemplateAsset } from '../data/assetsManifest';
import { buildTemplateProjectState } from '../data/templatePresets';
import {
  LayoutTemplate,
  ImagePlus,
  Sparkles,
  Sliders,
  LayoutGrid,
  Type,
  Frame,
  Shapes,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  X,
} from 'lucide-react';

export interface EditorPageProps {
  aspectRatio?: AspectRatioType;
  slideCount?: number;
  backgroundColor?: string;
}

export const EditorPage: React.FC<EditorPageProps> = ({
  aspectRatio: defaultRatio = '4:5',
  slideCount: defaultSlides = 1,
  backgroundColor: defaultBg = '#ffffff',
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const ratioParam = sanitizeAspectRatio(searchParams.get('ratio'), defaultRatio);
  const slidesParam = sanitizeSlideCount(searchParams.get('slides'), defaultSlides);
  const bgParam = sanitizeBackground(searchParams.get('bg'), defaultBg);
  const projectIdParam = searchParams.get('projectId');
  const templateParam = searchParams.get('template');

  const [project, setProject] = useState<ProjectState>(() => {
    if (projectIdParam) {
      const saved = getSavedProjectByIdSync(projectIdParam);
      if (saved) return saved;
    }

    if (templateParam) {
      const templated = buildTemplateProjectState(templateParam);
      if (templated) return templated;
    }

    const initialSlides = Math.min(10, Math.max(0, slidesParam));
    if (initialSlides === 0) {
      const pending = consumePendingDirectPhoto();
      if (pending) {
        const dim = computeDirectPhotoCanvasSize(pending.width, pending.height);
        const directImgId = `img-${Date.now()}`;
        const directLayer: ImageLayer = {
          id: directImgId,
          type: 'image',
          name: 'Photo 1',
          x: 0,
          y: 0,
          width: dim.width,
          height: dim.height,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          zIndex: 1,
          src: pending.src,
          originalWidth: pending.width,
          originalHeight: pending.height,
          borderRadius: 0,
          borderWidth: 0,
          borderColor: '#ffffff',
          borderStyle: 'solid',
          isPolaroid: false,
          shadowBlur: 0,
          shadowColor: 'transparent',
          shadowOffsetX: 0,
          shadowOffsetY: 0,
          flipH: false,
          flipV: false,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
        };
        return {
          id: `scrl-${Date.now()}`,
          title: 'Direct Photo Edit',
          aspectRatio: ratioParam,
          slideCount: 0,
          canvasWidth: dim.width,
          canvasHeight: dim.height,
          backgroundColor: bgParam,
          selectedLayerId: directImgId,
          zoom: 0.45,
          activeTab: 'adjust',
          layers: [directLayer],
        };
      }
    }

    return {
      id: `scrl-${Date.now()}`,
      title: initialSlides === 0 ? 'Direct Photo Edit' : 'Untitled Carousel',
      aspectRatio: ratioParam,
      slideCount: initialSlides,
      backgroundColor: bgParam,
      selectedLayerId: null,
      zoom: 0.45,
      activeTab: 'photos',
      layers: [],
    };
  });

  const [isHydratingDraft, setIsHydratingDraft] = useState(() =>
    Boolean(projectIdParam && !getSavedProjectByIdSync(projectIdParam))
  );

  // Hydrate full project state from IndexedDB / checkpoint when opening or restoring a projectId
  useEffect(() => {
    if (!projectIdParam) {
      setIsHydratingDraft(false);
      return;
    }
    let active = true;
    loadSavedProjectById(projectIdParam)
      .then((saved) => {
        if (!active) return;
        setIsHydratingDraft(false);
        if (!saved || projectRef.current.layers.length > 0) return;
        projectRef.current = saved;
        setProject(saved);
        setHistory([saved]);
        setHistoryIndex(0);
      })
      .catch(() => {
        if (active) setIsHydratingDraft(false);
      });
    return () => {
      active = false;
    };
  }, [projectIdParam]);

  // Keep projectId synced into the URL once edits exist so reload, back/forward, iOS kill, or returning 3 days later restores this exact project
  useEffect(() => {
    if (project.layers.length === 0) return;
    if (searchParams.get('projectId') === project.id) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('projectId', project.id);
        next.delete('template');
        return next;
      },
      { replace: true }
    );
  }, [project.id, project.layers.length, searchParams, setSearchParams]);

  // Auto-save project to IndexedDB / fallback store (debounced) + immediate synchronous flush on lifecycle interruptions
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void saveProjectToStorage(project);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const flushNow = () => {
      const current = projectRef.current;
      if (current.layers.length === 0) return;
      saveCrashCheckpointSync(current);
      void saveProjectToStorage(current);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };

    // Immediately checkpoint initial hydrated Direct Photo too so navigating or killing tab never loses uploaded asset
    if (projectRef.current.layers.length > 0) {
      flushNow();
    }

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);

    return () => {
      flushNow();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
    };
  }, []);

  const [history, setHistory] = useState<ProjectState[]>([project]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [isDrawerOpen, setIsDrawerOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isFirstTimeTutorial, setIsFirstTimeTutorial] = useState(() => !hasSeenTutorial());
  const [showTutorialModal, setShowTutorialModal] = useState(() => !hasSeenTutorial() && !templateParam);
  const [cropLayerId, setCropLayerId] = useState<string | null>(null);
  const [isChromaPicking, setIsChromaPicking] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [sheetDragY, setSheetDragY] = useState(0);
  const sheetDragRef = React.useRef<{ startY: number; startTime: number } | null>(null);
  const projectRef = React.useRef(project);
  projectRef.current = project;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!sheetDragRef.current) return;
      const dy = Math.max(0, e.clientY - sheetDragRef.current.startY);
      setSheetDragY(dy);
    };
    const onUp = (e: PointerEvent) => {
      if (!sheetDragRef.current) return;
      const dy = Math.max(0, e.clientY - sheetDragRef.current.startY);
      const elapsed = Math.max(1, Date.now() - sheetDragRef.current.startTime);
      const velocity = dy / elapsed;
      sheetDragRef.current = null;
      setSheetDragY(0);
      if (dy >= 65 || (dy >= 24 && velocity > 0.35)) {
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const pushState = (newProject: ProjectState) => {
    projectRef.current = newProject;
    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push(newProject);
    if (nextHistory.length > 30) nextHistory.shift();
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
    setProject(newProject);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const target = history[historyIndex - 1];
      projectRef.current = target;
      setHistoryIndex(historyIndex - 1);
      setProject(target);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const target = history[historyIndex + 1];
      projectRef.current = target;
      setHistoryIndex(historyIndex + 1);
      setProject(target);
    }
  };

  // Layer Updates (uses synchronous projectRef so rapid 120Hz touch moves never drop frames)
  const handleUpdateLayer = (
    layerId: string,
    updates: Partial<Layer>,
    commit: boolean = true
  ) => {
    const base = projectRef.current;
    const updatedLayers = base.layers.map((l) =>
      l.id === layerId ? ({ ...l, ...updates } as Layer) : l
    );
    const nextProject = { ...base, layers: updatedLayers };
    projectRef.current = nextProject;
    if (commit) {
      pushState(nextProject);
    } else {
      setProject(nextProject);
    }
  };

  const handleCommit = () => {
    pushState({ ...projectRef.current });
  };

  const handleApplyTemplate = (templateId: string) => {
    const built = buildTemplateProjectState(templateId);
    if (!built) return;
    setActiveSlideIndex(0);
    setCropLayerId(null);
    setIsChromaPicking(false);
    pushState({
      ...built,
      activeTab: projectRef.current.activeTab,
    });
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setIsDrawerOpen(false);
    }
  };

  const handleSelectLayer = (layerId: string | null) => {
    const base = projectRef.current;
    if (!layerId) {
      setIsChromaPicking(false);
      const next = { ...base, selectedLayerId: null };
      projectRef.current = next;
      setProject(next);
      return;
    }
    const layer = base.layers.find((l) => l.id === layerId);
    let newTab = base.activeTab;
    if (layer?.type === 'text' && base.activeTab !== 'text' && base.activeTab !== 'layers') {
      newTab = 'text';
    } else if (layer?.type === 'shape' && base.activeTab !== 'shapes' && base.activeTab !== 'layers') {
      newTab = 'shapes';
    } else if (layer?.type === 'image' && (base.activeTab === 'text' || base.activeTab === 'shapes')) {
      newTab = 'filters';
    }
    const next = { ...base, selectedLayerId: layerId, activeTab: newTab };
    projectRef.current = next;
    setProject(next);
  };

  const handleDeleteLayer = (layerId: string) => {
    const base = projectRef.current;
    const remaining = base.layers.filter((l) => l.id !== layerId);
    pushState({ ...base, layers: remaining, selectedLayerId: null });
  };

  const handleDuplicateLayer = (layerId: string) => {
    const base = projectRef.current;
    const layer = base.layers.find((l) => l.id === layerId);
    if (!layer) return;

    const maxZ = Math.max(...base.layers.map((l) => l.zIndex), 0);
    const duplicated: Layer = {
      ...layer,
      id: `layer-${Date.now()}`,
      name: `${layer.name} Copy`,
      x: layer.x + 40,
      y: layer.y + 40,
      zIndex: maxZ + 1,
    };

    pushState({
      ...base,
      layers: [...base.layers, duplicated],
      selectedLayerId: duplicated.id,
    });
  };

  const handleReorderLayer = (layerId: string, direction: 'up' | 'down' | 'top' | 'bottom') => {
    const base = projectRef.current;
    const clonedLayers = base.layers.map((l) => ({ ...l }));
    const layer = clonedLayers.find((l) => l.id === layerId);
    if (!layer) return;

    const layersSorted = [...clonedLayers].sort((a, b) => a.zIndex - b.zIndex);
    const currIdx = layersSorted.findIndex((l) => l.id === layerId);

    if (direction === 'top') {
      const maxZ = Math.max(...clonedLayers.map((l) => l.zIndex), 0);
      layer.zIndex = maxZ + 1;
    } else if (direction === 'bottom') {
      const minZ = Math.min(...clonedLayers.map((l) => l.zIndex), 0);
      layer.zIndex = Math.max(0, minZ - 1);
    } else if (direction === 'up' && currIdx < layersSorted.length - 1) {
      const nextLayer = layersSorted[currIdx + 1];
      const tempZ = layer.zIndex;
      layer.zIndex = nextLayer.zIndex;
      nextLayer.zIndex = tempZ;
    } else if (direction === 'down' && currIdx > 0) {
      const prevLayer = layersSorted[currIdx - 1];
      const tempZ = layer.zIndex;
      layer.zIndex = prevLayer.zIndex;
      prevLayer.zIndex = tempZ;
    }

    pushState({ ...base, layers: clonedLayers });
  };

  // Add Elements directly onto the currently viewed slide (or auto-fit canvas in 0-slide Direct Photo Mode)
  const handleAddImage = (src: string, width: number, height: number) => {
    const base = projectRef.current;
    const maxZ = Math.max(...base.layers.map((l) => l.zIndex), 0);

    // If canvas is empty in 0-slide Direct Photo Mode, size the canvas edge-to-edge to this photo
    if (base.slideCount === 0 && base.layers.length === 0) {
      const dim = computeDirectPhotoCanvasSize(width, height);
      const newLayer: ImageLayer = {
        id: `img-${Date.now()}`,
        type: 'image',
        name: 'Photo 1',
        x: 0,
        y: 0,
        width: dim.width,
        height: dim.height,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        src,
        originalWidth: width,
        originalHeight: height,
        borderRadius: 0,
        borderWidth: 0,
        borderColor: '#ffffff',
        borderStyle: 'solid',
        isPolaroid: false,
        shadowBlur: 0,
        shadowColor: 'transparent',
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        flipH: false,
        flipV: false,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };

      pushState({
        ...base,
        canvasWidth: dim.width,
        canvasHeight: dim.height,
        layers: [newLayer],
        selectedLayerId: newLayer.id,
        activeTab: 'adjust',
      });
      if (window.innerWidth < 640) {
        setIsDrawerOpen(false);
      }
      return;
    }

    const metrics = getCanvasMetrics(base);
    const defaultW = Math.min(width, Math.round(metrics.slideWidth * 0.72));
    const defaultH = Math.round((defaultW / (width || 1)) * (height || 1));
    const targetSlide = Math.min(metrics.effectiveSlides - 1, Math.max(0, activeSlideIndex));

    const newLayer: ImageLayer = {
      id: `img-${Date.now()}`,
      type: 'image',
      name: `Photo ${base.layers.filter((l) => l.type === 'image').length + 1}`,
      x: Math.round(targetSlide * metrics.slideWidth + metrics.slideWidth / 2 - defaultW / 2),
      y: Math.round(metrics.slideHeight / 2 - defaultH / 2),
      width: defaultW,
      height: defaultH,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      zIndex: maxZ + 1,
      src,
      originalWidth: width,
      originalHeight: height,
      borderRadius: 16,
      borderWidth: 0,
      borderColor: '#ffffff',
      borderStyle: 'solid',
      isPolaroid: false,
      shadowBlur: 20,
      shadowColor: 'rgba(0,0,0,0.15)',
      shadowOffsetX: 0,
      shadowOffsetY: 6,
      flipH: false,
      flipV: false,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };

    pushState({
      ...base,
      layers: [...base.layers, newLayer],
      selectedLayerId: newLayer.id,
      activeTab: 'filters',
    });
    if (window.innerWidth < 640) {
      setIsDrawerOpen(false);
    }
  };

  const handleAddText = (
    text: string,
    fontSize: number,
    fontWeight: string,
    fontFamily: string
  ) => {
    const base = projectRef.current;
    const maxZ = Math.max(...base.layers.map((l) => l.zIndex), 0);
    const metrics = getCanvasMetrics(base);
    const targetSlide = Math.min(metrics.effectiveSlides - 1, Math.max(0, activeSlideIndex));

    const newLayer: TextLayer = {
      id: `text-${Date.now()}`,
      type: 'text',
      name: `Text ${base.layers.filter((l) => l.type === 'text').length + 1}`,
      x: Math.round(targetSlide * metrics.slideWidth + metrics.slideWidth / 2 - 250),
      y: Math.round(metrics.slideHeight / 2 - 50),
      width: Math.min(500, Math.round(metrics.slideWidth * 0.85)),
      height: 100,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      zIndex: maxZ + 1,
      text,
      fontFamily,
      fontSize,
      fontWeight,
      fontStyle: 'normal',
      textDecoration: 'none',
      color: '#0f172a',
      textAlign: 'center',
      letterSpacing: 2,
      lineHeight: 1.2,
      shadowBlur: 0,
      shadowColor: 'transparent',
    };

    pushState({
      ...base,
      layers: [...base.layers, newLayer],
      selectedLayerId: newLayer.id,
    });
    if (window.innerWidth < 640) {
      setIsDrawerOpen(false);
    }
  };

  const handleApplyGrid = async (grid: GridTemplateAsset) => {
    const metrics = getCanvasMetrics(project);
    const maxZ = Math.max(...project.layers.map((l) => l.zIndex), 0);
    const targetSlide = Math.min(metrics.effectiveSlides - 1, Math.max(0, activeSlideIndex));
    const rects = await loadScrlGridRects(
      grid,
      metrics.slideWidth,
      metrics.slideHeight,
      targetSlide * metrics.slideWidth
    );

    const newLayers: Layer[] = rects.map((r, i) => ({
      id: `grid-slot-${Date.now()}-${i}`,
      type: 'image',
      name: `Grid Slot ${i + 1}`,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      zIndex: maxZ + 1 + i,
      src: getCollageSamplePhoto(i),
      originalWidth: 800,
      originalHeight: 800,
      borderRadius: r.borderRadius,
      borderWidth: 0,
      borderColor: '#ffffff',
      borderStyle: 'solid',
      isPolaroid: false,
      shadowBlur: 10,
      shadowColor: 'rgba(0,0,0,0.1)',
      shadowOffsetX: 0,
      shadowOffsetY: 4,
      flipH: false,
      flipV: false,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    }));

    const base = projectRef.current;
    pushState({
      ...base,
      layers: [...base.layers, ...newLayers],
      selectedLayerId: newLayers[0]?.id || null,
    });
    if (window.innerWidth < 640) {
      setIsDrawerOpen(false);
    }
  };

  const handleAddSlide = (position: 'left' | 'right') => {
    const base = projectRef.current;
    if (base.slideCount >= 10) return;
    const cfg = ASPECT_RATIOS[base.aspectRatio];

    let updatedLayers = [...base.layers];
    if (position === 'left') {
      updatedLayers = updatedLayers.map((l) => ({ ...l, x: l.x + cfg.width }));
    }

    pushState({
      ...base,
      slideCount: base.slideCount + 1,
      layers: updatedLayers,
    });
  };

  const handleDeleteSlide = (slideIndex: number) => {
    const base = projectRef.current;
    if (base.slideCount <= 1) return;
    const cfg = ASPECT_RATIOS[base.aspectRatio];
    const slideStart = slideIndex * cfg.width;
    const slideEnd = slideStart + cfg.width;

    // Shift layers after the deleted slide left, and keep layers that start before or span across
    const updatedLayers = base.layers
      .filter((l) => !(l.x >= slideStart && l.x + l.width <= slideEnd))
      .map((l) => (l.x >= slideEnd ? { ...l, x: l.x - cfg.width } : l));

    const nextCount = base.slideCount - 1;
    setActiveSlideIndex((idx) => Math.min(nextCount - 1, Math.max(0, idx)));
    pushState({
      ...base,
      slideCount: nextCount,
      layers: updatedLayers,
      selectedLayerId: null,
    });
  };

  const handleAddShape = (kind: ShapeKind, preset?: Partial<ShapeLayer>) => {
    const base = projectRef.current;
    const maxZ = Math.max(...base.layers.map((l) => l.zIndex), 0);
    const metrics = getCanvasMetrics(base);
    const w = preset?.width || 240;
    const h = preset?.height || 240;
    const targetSlide = Math.min(metrics.effectiveSlides - 1, Math.max(0, activeSlideIndex));

    const newShape: ShapeLayer = {
      id: `shape-${Date.now()}`,
      type: 'shape',
      name: `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${base.layers.filter((l) => l.type === 'shape').length + 1}`,
      x: Math.round(targetSlide * metrics.slideWidth + metrics.slideWidth / 2 - w / 2),
      y: Math.round(metrics.slideHeight / 2 - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      zIndex: maxZ + 1,
      shapeKind: kind,
      fill: preset?.fill || '#0492c2',
      stroke: preset?.stroke || 'transparent',
      strokeWidth: preset?.strokeWidth || 0,
      strokeStyle: 'solid',
      borderRadius: preset?.borderRadius || 0,
    };

    pushState({
      ...base,
      layers: [...base.layers, newShape],
      selectedLayerId: newShape.id,
      activeTab: 'shapes',
    });
    if (window.innerWidth < 640) {
      setIsDrawerOpen(false);
    }
  };

  const handleTabClick = (tabId: typeof project.activeTab) => {
    setIsChromaPicking(false);
    const cur = projectRef.current;
    if (cur.activeTab === tabId && isDrawerOpen) {
      setIsDrawerOpen(false);
      return;
    }

    let nextSelectedId = cur.selectedLayerId;
    const activeLayer = cur.layers.find((l) => l.id === nextSelectedId);

    // If user opens Filters, Adjust, or Frames without an image selected, auto-select the topmost visible image
    if (
      (tabId === 'filters' || tabId === 'adjust' || tabId === 'frames') &&
      (!activeLayer || activeLayer.type !== 'image')
    ) {
      const topImage = [...cur.layers]
        .filter((l) => l.type === 'image' && l.visible !== false)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      if (topImage) nextSelectedId = topImage.id;
    }

    const next = { ...cur, activeTab: tabId, selectedLayerId: nextSelectedId };
    projectRef.current = next;
    setProject(next);
    setIsDrawerOpen(true);
  };

  const selectedLayer = project.layers.find((l) => l.id === project.selectedLayerId) || null;

  const NAV_TABS = [
    { id: 'photos', label: 'Photos', icon: ImagePlus },
    { id: 'filters', label: 'Filters', icon: Sparkles },
    { id: 'adjust', label: 'Adjust', icon: Sliders },
    { id: 'grids', label: 'Grids', icon: LayoutGrid },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'shapes', label: 'Shapes', icon: Shapes },
    { id: 'frames', label: 'Frames', icon: Frame },
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  ] as const;

  return (
    <div className="flex flex-col h-app-dvh w-full max-w-[100vw] bg-[#f8fafc] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden font-sans transition-colors duration-200">
      {/* Top Header with Home button integrated directly in Header */}
      <Header
        project={project}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onUpdateAspectRatio={(r) => pushState({ ...project, aspectRatio: r })}
        onUpdateSlideCount={(c) => {
          const base = projectRef.current;
          if (c >= 1 && base.slideCount === 0) {
            pushState({
              ...base,
              slideCount: c,
              canvasWidth: undefined,
              canvasHeight: undefined,
            });
          } else {
            pushState({ ...base, slideCount: c });
          }
        }}
        onUpdateBackgroundColor={(col) => pushState({ ...project, backgroundColor: col })}
        onOpenPreview={() => setShowPreviewModal(true)}
        onOpenExport={() => {
          const current = projectRef.current;
          if (current.layers.length > 0) {
            saveCrashCheckpointSync(current);
            void saveProjectToStorage(current);
          }
          setShowExportModal(true);
        }}
        onOpenHelp={() => {
          setIsFirstTimeTutorial(false);
          setShowTutorialModal(true);
        }}
        onBack={async () => {
          saveCrashCheckpointSync(projectRef.current);
          await saveProjectToStorage(projectRef.current);
          navigate('/');
        }}
        onOpenPhotos={() => {
          setProject((p) => ({ ...p, activeTab: 'photos' }));
          setIsDrawerOpen(true);
        }}
      />

      {/* Main Workspace Body */}
      <div className="flex flex-1 overflow-hidden relative">
        {isHydratingDraft && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/25 backdrop-blur-[2px]">
            <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="w-3.5 h-3.5 border-2 border-scrl-primary border-t-transparent rounded-full animate-spin" />
              <span>Restoring saved draft...</span>
            </div>
          </div>
        )}
        {/* Leftmost Icon Bar */}
        <div
          data-doomsday-surface="panel"
          className="hidden sm:flex w-16 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col items-center py-4 space-y-3 z-30 shrink-0 transition-colors"
        >
          {NAV_TABS.map(({ id, label, icon: Icon }) => {
            const isActive = project.activeTab === id && isDrawerOpen;
            return (
              <button
                key={id}
                onClick={() => handleTabClick(id)}
                title={`${label} (Click to toggle panel)`}
                className={`flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 group relative ${
                  isActive
                    ? 'bg-scrl-light dark:bg-scrl-dark/50 text-scrl-primary dark:text-scrl-accent shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
                <span className="text-[9px] font-bold mt-1 tracking-tight">{label}</span>
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-scrl-primary rounded-r-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Secondary Drawer / Mobile Bottom Sheet */}
        {isDrawerOpen && (
          <aside
            data-doomsday-surface="panel"
            style={
              sheetDragY > 0
                ? { transform: `translateY(${sheetDragY}px)`, transition: 'none' }
                : undefined
            }
            className="fixed sm:relative inset-x-0 bottom-16 sm:bottom-auto sm:inset-y-0 sm:left-0 z-40 sm:z-20 w-full sm:w-80 h-[52vh] sm:h-full max-h-[560px] sm:max-h-none bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-none border-t sm:border-t-0 sm:border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 shadow-2xl sm:shadow-sm transition-all duration-300"
          >
            {/* Mobile Grab Pill & Header (drag down to dismiss mobile sheet cleanly) */}
            <div
              data-sheet-drag-handle
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                sheetDragRef.current = { startY: e.clientY, startTime: Date.now() };
                setSheetDragY(0);
              }}
              className="sm:hidden flex flex-col px-4 pt-2.5 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-14 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-full mx-auto mb-2" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-scrl-primary inline-block" />
                  {project.activeTab}
                  <span className="text-[10px] font-medium normal-case text-slate-400">· Slide down</span>
                </span>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Close panel"
                  className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Desktop Collapse Handle */}
            <button
              onClick={() => setIsDrawerOpen(false)}
              title="Collapse Panel (Maximize Canvas)"
              className="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-12 rounded-r-lg bg-white dark:bg-slate-900 border border-l-0 border-slate-200 dark:border-slate-800 text-slate-400 hover:text-scrl-primary dark:hover:text-scrl-accent items-center justify-center shadow-sm z-30 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              key={project.activeTab}
              className="flex-1 overflow-y-auto overscroll-contain touch-pan-y horizon-panel-enter"
            >
              {project.activeTab === 'templates' && (
                <TemplatesPanel
                  onApplyTemplate={handleApplyTemplate}
                  activeSlideCount={project.slideCount}
                />
              )}
              {project.activeTab === 'photos' && <PhotosPanel onAddImage={handleAddImage} />}
              {project.activeTab === 'filters' && (
                <FiltersPanel
                  selectedLayer={selectedLayer}
                  onUpdateLayer={handleUpdateLayer}
                  onCommit={handleCommit}
                  onOpenPhotos={() => handleTabClick('photos')}
                  onSyncAllImages={(adjustments: PhotoAdjustments) => {
                    const base = projectRef.current;
                    const updated = base.layers.map((l) =>
                      l.type === 'image' ? ({ ...l, adjustments: { ...adjustments } } as Layer) : l
                    );
                    pushState({ ...base, layers: updated });
                  }}
                />
              )}
              {project.activeTab === 'adjust' && (
                <AdjustPanel
                  selectedLayer={selectedLayer}
                  onUpdateLayer={handleUpdateLayer}
                  onCommit={handleCommit}
                  onOpenPhotos={() => handleTabClick('photos')}
                  isChromaPicking={isChromaPicking}
                  onStartChromaPick={() => {
                    setIsChromaPicking(true);
                    if (window.innerWidth < 640) {
                      setIsDrawerOpen(false);
                    }
                  }}
                  onSyncAllImages={(adjustments: PhotoAdjustments) => {
                    const base = projectRef.current;
                    const updated = base.layers.map((l) =>
                      l.type === 'image' ? ({ ...l, adjustments: { ...adjustments } } as Layer) : l
                    );
                    pushState({ ...base, layers: updated });
                  }}
                />
              )}
              {project.activeTab === 'grids' && (
                <GridsPanel project={project} onApplyGrid={handleApplyGrid} />
              )}
              {project.activeTab === 'text' && (
                <TextPanel
                  selectedLayer={selectedLayer}
                  onAddText={handleAddText}
                  onUpdateLayer={handleUpdateLayer}
                  onCommit={handleCommit}
                />
              )}
              {project.activeTab === 'frames' && (
                <FramesPanel
                  selectedLayer={selectedLayer}
                  onUpdateLayer={handleUpdateLayer}
                  onCommit={handleCommit}
                />
              )}
              {project.activeTab === 'shapes' && (
                <ShapesPanel
                  selectedLayer={selectedLayer}
                  onAddShape={handleAddShape}
                  onUpdateLayer={handleUpdateLayer}
                  onCommit={handleCommit}
                />
              )}
              {project.activeTab === 'layers' && (
                <LayersPanel
                  project={project}
                  onSelectLayer={handleSelectLayer}
                  onUpdateLayer={handleUpdateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onDuplicateLayer={handleDuplicateLayer}
                  onReorderLayer={handleReorderLayer}
                />
              )}
            </div>
          </aside>
        )}

        {/* When drawer is closed on desktop: show expand handle */}
        {!isDrawerOpen && (
          <button
            onClick={() => setIsDrawerOpen(true)}
            title="Expand Tools Panel"
            className="hidden sm:flex absolute left-16 top-1/2 -translate-y-1/2 w-6 h-12 rounded-r-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-scrl-primary dark:hover:text-scrl-accent items-center justify-center shadow-sm z-20 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* When drawer is closed on mobile: show prominent floating re-open pill */}
        {!isDrawerOpen && (
          <button
            onClick={() => {
              setProject((p) => ({ ...p, activeTab: 'photos' }));
              setIsDrawerOpen(true);
            }}
            title="Add Photos & Open Tools"
            className="sm:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-5 py-2.5 bg-scrl-primary hover:bg-scrl-hover text-white rounded-full shadow-lg shadow-scrl-primary/40 font-bold text-xs tracking-wide active:scale-95 transition-all animate-in fade-in slide-in-from-bottom-2 duration-150"
          >
            <ImagePlus className="w-4 h-4" />
            <span>+ Add Photos</span>
            <ChevronUp className="w-3.5 h-3.5 opacity-90" />
          </button>
        )}

        {/* Mobile Backdrop Overlay (stays above bottom-16 dock cleanly) */}
        {isDrawerOpen && (
          <div
            onClick={() => setIsDrawerOpen(false)}
            className="sm:hidden fixed inset-x-0 top-0 bottom-16 bg-slate-900/40 backdrop-blur-xs z-30 horizon-modal-backdrop"
          />
        )}

        {/* Center Panorama Canvas */}
        <PanoramaCanvas
          project={project}
          onUpdateLayer={handleUpdateLayer}
          onSelectLayer={handleSelectLayer}
          onAddSlide={handleAddSlide}
          onDeleteSlide={handleDeleteSlide}
          onDeleteLayer={handleDeleteLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onReorderLayer={handleReorderLayer}
          onCommit={handleCommit}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenCrop={(id) => setCropLayerId(id)}
          onActiveSlideChange={(idx) => setActiveSlideIndex(idx)}
          onAddDirectImage={handleAddImage}
          isChromaPicking={isChromaPicking}
          onCancelChromaPick={() => setIsChromaPicking(false)}
          onPickChromaColor={(layerId, hex) => {
            const target = projectRef.current.layers.find((l) => l.id === layerId);
            if (target && target.type === 'image') {
              const imgTarget = target as ImageLayer;
              handleUpdateLayer(
                layerId,
                {
                  adjustments: {
                    ...imgTarget.adjustments,
                    chromaKeyEnabled: true,
                    chromaKeyColor: hex,
                  },
                },
                true
              );
            }
            setIsChromaPicking(false);
            setIsDrawerOpen(true);
          }}
          onSwitchTab={(tab) => {
            const next = { ...projectRef.current, activeTab: tab };
            projectRef.current = next;
            setProject(next);
            setIsDrawerOpen(true);
          }}
        />
      </div>

      {/* Mobile Bottom Navigation Bar (< sm screens) */}
      <div
        data-doomsday-surface="panel"
        className="sm:hidden relative z-40 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-start overflow-x-auto scrollbar-none px-2.5 gap-1 touch-pan-x transition-colors"
      >
        {NAV_TABS.map(({ id, label, icon: Icon }) => {
          const isActive = project.activeTab === id && isDrawerOpen;
          const isPhotosTab = id === 'photos';
          return (
            <button
              key={id}
              onClick={() => handleTabClick(id)}
              className={`flex flex-col items-center justify-center min-w-[54px] px-1.5 py-1.5 rounded-xl shrink-0 transition-all active:scale-95 ${
                isActive
                  ? 'text-scrl-primary dark:text-scrl-accent bg-scrl-light dark:bg-scrl-dark/40 font-bold'
                  : isPhotosTab && !isDrawerOpen
                  ? 'text-scrl-primary dark:text-scrl-accent font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className={`w-4.5 h-4.5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
                {isPhotosTab && !isDrawerOpen && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-scrl-primary animate-pulse" />
                )}
              </div>
              <span className="text-[9px] mt-0.5 tracking-tight font-medium truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Swipe Preview Modal (Instagram Carousel Simulator) */}
      {showPreviewModal && (
        <SwipePreviewModal project={project} onClose={() => setShowPreviewModal(false)} />
      )}

      {/* Export Sliced Carousel Modal */}
      {showExportModal && <ExportModal project={project} onClose={() => setShowExportModal(false)} />}

      {/* First-Time Onboarding & Re-openable Help Tutorial */}
      {showTutorialModal && (
        <TutorialModal
          isFirstTime={isFirstTimeTutorial}
          onClose={() => {
            markTutorialSeen();
            setShowTutorialModal(false);
          }}
        />
      )}

      {/* Interactive Photo Crop Modal */}
      {cropLayerId && (() => {
        const target = project.layers.find((l) => l.id === cropLayerId);
        if (!target || target.type !== 'image') return null;
        const imgTarget = target as ImageLayer;
        return (
          <CropModal
            layer={imgTarget}
            onApplyCrop={(croppedSrc, croppedW, croppedH) => {
              const cur = projectRef.current;
              const metrics = getCanvasMetrics(cur);
              const isFullBleedDirect =
                cur.slideCount === 0 &&
                imgTarget.x === 0 &&
                imgTarget.y === 0 &&
                Math.abs(imgTarget.width - metrics.totalWidth) <= 4;

              if (isFullBleedDirect) {
                const dim = computeDirectPhotoCanvasSize(croppedW, croppedH);
                pushState({
                  ...cur,
                  canvasWidth: dim.width,
                  canvasHeight: dim.height,
                  layers: cur.layers.map((l) =>
                    l.id === imgTarget.id
                      ? ({
                          ...l,
                          src: croppedSrc,
                          originalWidth: croppedW,
                          originalHeight: croppedH,
                          width: dim.width,
                          height: dim.height,
                        } as Layer)
                      : l
                  ),
                });
                return;
              }

              const newH = Math.round((imgTarget.width / croppedW) * croppedH);
              handleUpdateLayer(imgTarget.id, {
                src: croppedSrc,
                originalWidth: croppedW,
                originalHeight: croppedH,
                height: newH,
              });
            }}
            onClose={() => setCropLayerId(null)}
          />
        );
      })()}
    </div>
  );
};

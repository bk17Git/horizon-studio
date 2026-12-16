import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  ProjectState,
  Layer,
  ImageLayer,
  TextLayer,
  ShapeLayer,
  getCanvasMetrics,
} from '../../types/scrl';
import { LiveLutImage } from './LiveLutImage';
import { ShapeGraphic } from './ShapeGraphic';
import { sampleCoverColorAtLayerPoint } from '../../utils/filterEngine';
import { readImageFileAsset } from '../../platform/media';
import {
  Plus,
  Trash2,
  Copy,
  Lock,
  Unlock,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize,
  Maximize2,
  Sparkles,
  Sliders,
  Frame,
  Type,
  Shapes,
  Pipette,
  X,
  ImagePlus,
  ArrowUp,
  ArrowDown,
  FlipHorizontal,
  FlipVertical,
  Eye,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  Crop,
  RefreshCw,
  Columns3,
} from 'lucide-react';

interface PanoramaCanvasProps {
  project: ProjectState;
  onUpdateLayer: (layerId: string, updates: Partial<Layer>, commit?: boolean) => void;
  onSelectLayer: (layerId: string | null) => void;
  onAddSlide: (position: 'left' | 'right') => void;
  onDeleteSlide?: (slideIndex: number) => void;
  onDeleteLayer: (layerId: string) => void;
  onDuplicateLayer: (layerId: string) => void;
  onReorderLayer?: (layerId: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  onCommit?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenCrop?: (layerId: string) => void;
  onActiveSlideChange?: (slideIndex: number) => void;
  onSwitchTab?: (tab: ProjectState['activeTab']) => void;
  isChromaPicking?: boolean;
  onPickChromaColor?: (layerId: string, hex: string) => void;
  onCancelChromaPick?: () => void;
  onAddDirectImage?: (src: string, width: number, height: number) => void;
}

export const PanoramaCanvas: React.FC<PanoramaCanvasProps> = ({
  project,
  onUpdateLayer,
  onSelectLayer,
  onAddSlide,
  onDeleteSlide,
  onDeleteLayer,
  onDuplicateLayer,
  onReorderLayer,
  onCommit,
  onUndo,
  onRedo,
  onOpenCrop,
  onActiveSlideChange,
  onSwitchTab,
  isChromaPicking = false,
  onPickChromaColor,
  onCancelChromaPick,
  onAddDirectImage,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasBoxRef = useRef<HTMLDivElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const directUploadInputRef = useRef<HTMLInputElement>(null);
  const [showSafeGrid, setShowSafeGrid] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [isOverviewMode, setIsOverviewMode] = useState(false);

  const {
    isDirectPhoto,
    slideWidth,
    slideHeight,
    totalWidth,
    totalHeight,
    effectiveSlides,
  } = getCanvasMetrics(project);

  // Zoom and pan state
  const [scale, setScale] = useState(0.45);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const [currentSlide, setCurrentSlide] = useState(0);

  // Latest-value refs so synchronous window pointer listeners never see stale React closures
  const latestProjectRef = useRef(project);
  latestProjectRef.current = project;
  const latestScaleRef = useRef(scale);
  latestScaleRef.current = scale;
  const latestSlideWidthRef = useRef(slideWidth);
  latestSlideWidthRef.current = slideWidth;
  const latestTotalHeightRef = useRef(totalHeight);
  latestTotalHeightRef.current = totalHeight;
  const onUpdateLayerRef = useRef(onUpdateLayer);
  onUpdateLayerRef.current = onUpdateLayer;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  // Smart Magnetic Visual Guides
  const [activeSnapGuides, setActiveSnapGuides] = useState<{
    x?: { pos: number; label: string };
    y?: { pos: number; label: string };
  }>({});

  const scrollToSlide = useCallback(
    (slideIndex: number) => {
      if (!containerRef.current) return;
      const safeIndex = Math.min(effectiveSlides - 1, Math.max(0, slideIndex));
      setCurrentSlide(safeIndex);
      onActiveSlideChange?.(safeIndex);
      const targetX = safeIndex * slideWidth * scale;
      const containerW = containerRef.current.clientWidth;
      const centeredScroll = targetX - (containerW - slideWidth * scale) / 2;
      containerRef.current.scrollTo({
        left: Math.max(0, centeredScroll),
        behavior: 'smooth',
      });
    },
    [effectiveSlides, slideWidth, scale, onActiveSlideChange]
  );

  const handleContainerScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    const containerW = e.currentTarget.clientWidth;
    const slidePixelW = slideWidth * scale;
    if (slidePixelW > 0) {
      const centerScroll = scrollLeft + containerW / 2 - slidePixelW / 2;
      const idx = Math.min(
        effectiveSlides - 1,
        Math.max(0, Math.round(centerScroll / slidePixelW))
      );
      if (idx !== currentSlide) {
        setCurrentSlide(idx);
        onActiveSlideChange?.(idx);
      }
    }
  };

  const handleFitToSlide = useCallback(
    (layer: Layer) => {
      const targetSlide = Math.min(
        effectiveSlides - 1,
        Math.max(0, Math.floor((layer.x + layer.width / 2) / slideWidth))
      );
      onUpdateLayer(
        layer.id,
        {
          x: targetSlide * slideWidth,
          y: 0,
          width: slideWidth,
          height: slideHeight,
        },
        true
      );
    },
    [effectiveSlides, slideWidth, slideHeight, onUpdateLayer]
  );

  const dragRef = useRef<{
    layerId: string;
    startX: number;
    startY: number;
    layerStartX: number;
    layerStartY: number;
    action: 'move' | 'resize' | 'rotate';
    handle?: string;
    initialW?: number;
    initialH?: number;
    initialRotation?: number;
    hasMoved?: boolean;
    capturedTarget?: HTMLElement;
    pointerId?: number;
  } | null>(null);

  // Auto-fit scale on mount, aspect ratio, container resize, or overview mode change
  const fitToScreen = useCallback(
    (overview?: boolean) => {
      if (!containerRef.current) return;
      const useOverview = overview !== undefined ? overview : isOverviewMode;
      const isMobile = window.innerWidth < 640;

      if (isMobile && !useOverview) {
        // Reserve 36px width & 124px vertical headroom (Floating Menu / Rotate+Delete top + Add Photos bottom) so single slide fits in 1 screen with 0 vertical scrollbar
        const safeW = Math.max(200, containerRef.current.clientWidth - 36);
        const safeH = Math.max(220, containerRef.current.clientHeight - 124);
        const fitScale = Math.min(safeW / slideWidth, safeH / totalHeight, 0.55);
        setScale(Math.max(0.1, fitScale));
      } else {
        const safeW = Math.max(220, containerRef.current.clientWidth - (isMobile ? 36 : 196));
        const safeH = Math.max(220, containerRef.current.clientHeight - (isMobile ? 124 : 96));
        const fitScale = Math.min(safeW / totalWidth, safeH / totalHeight, 0.75);
        setScale(Math.max(0.08, fitScale));
      }
    },
    [totalWidth, totalHeight, slideWidth, isOverviewMode]
  );

  useEffect(() => {
    if (currentSlide >= effectiveSlides) {
      setCurrentSlide(Math.max(0, effectiveSlides - 1));
    }
    fitToScreen();
  }, [project.aspectRatio, project.slideCount, project.canvasWidth, project.canvasHeight, effectiveSlides, fitToScreen, currentSlide]);

  // Re-fit smoothly on phone rotation, browser address bar show/hide, or sidebar toggle
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastW = el.clientWidth;
    let lastH = el.clientHeight;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      if (Math.abs(rect.width - lastW) > 4 || Math.abs(rect.height - lastH) > 4) {
        lastW = rect.width;
        lastH = rect.height;
        fitToScreen();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitToScreen]);

  // Desktop Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        setIsSpacePressed(true);
      }

      if (project.selectedLayerId) {
        const layer = project.layers.find((l) => l.id === project.selectedLayerId);
        if (!layer) return;

        if (e.key === '[') {
          e.preventDefault();
          onReorderLayer?.(layer.id, e.shiftKey ? 'bottom' : 'down');
        } else if (e.key === ']') {
          e.preventDefault();
          onReorderLayer?.(layer.id, e.shiftKey ? 'top' : 'up');
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          onDeleteLayer(layer.id);
        }

        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
          e.preventDefault();
          onDuplicateLayer(layer.id);
        }

        if (e.key === 'Escape') {
          onSelectLayer(null);
        }

        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onUpdateLayer(layer.id, { x: layer.x - step });
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          onUpdateLayer(layer.id, { x: layer.x + step });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          onUpdateLayer(layer.id, { y: layer.y - step });
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          onUpdateLayer(layer.id, { y: layer.y + step });
        }
      }

      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        onUndo?.();
      }
      if (
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y')
      ) {
        e.preventDefault();
        onRedo?.();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    project.selectedLayerId,
    project.layers,
    onDeleteLayer,
    onDuplicateLayer,
    onSelectLayer,
    onUpdateLayer,
    onReorderLayer,
    onUndo,
    onRedo,
  ]);

  // Desktop Mouse Wheel Zoom (Ctrl/Cmd + Wheel)
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
      setScale((s) => Math.min(2.0, Math.max(0.08, s * zoomFactor)));
    }
  };

  // Multi-touch Pinch-to-Zoom OR Pinch-to-Resize/Rotate Selected Layer
  const touchStateRef = useRef<{
    mode: 'canvas' | 'layer';
    initialDistance: number;
    initialAngle: number;
    initialScale: number;
    layerId?: string;
    initialW?: number;
    initialH?: number;
    initialX?: number;
    initialY?: number;
    initialRotation?: number;
    hasChanged?: boolean;
  } | null>(null);

  const selectedLayer = project.layers.find((l) => l.id === project.selectedLayerId);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Cancel any 1-finger move when second finger touches down
      dragRef.current = null;
      isPanningRef.current = false;
      setIsPanning(false);

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;

      // Check if 2-finger pinch midpoint is on the currently selected layer
      let pinchOnLayer = false;
      if (selectedLayer && !selectedLayer.locked && canvasBoxRef.current) {
        const box = canvasBoxRef.current.getBoundingClientRect();
        const midCanvasX = ((t0.clientX + t1.clientX) / 2 - box.left) / scale;
        const midCanvasY = ((t0.clientY + t1.clientY) / 2 - box.top) / scale;
        const pad = 40 / scale;
        if (
          midCanvasX >= selectedLayer.x - pad &&
          midCanvasX <= selectedLayer.x + selectedLayer.width + pad &&
          midCanvasY >= selectedLayer.y - pad &&
          midCanvasY <= selectedLayer.y + selectedLayer.height + pad
        ) {
          pinchOnLayer = true;
        }
      }

      if (pinchOnLayer && selectedLayer) {
        touchStateRef.current = {
          mode: 'layer',
          initialDistance: dist,
          initialAngle: angle,
          initialScale: scale,
          layerId: selectedLayer.id,
          initialW: selectedLayer.width,
          initialH: selectedLayer.height,
          initialX: selectedLayer.x,
          initialY: selectedLayer.y,
          initialRotation: selectedLayer.rotation || 0,
          hasChanged: false,
        };
      } else {
        touchStateRef.current = {
          mode: 'canvas',
          initialDistance: dist,
          initialAngle: angle,
          initialScale: scale,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchStateRef.current) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
      const state = touchStateRef.current;

      if (state.initialDistance <= 0) return;
      const factor = dist / state.initialDistance;

      if (state.mode === 'layer' && state.layerId && state.initialW && state.initialH) {
        const newW = Math.max(60, Math.round(state.initialW * factor));
        const newH = Math.max(60, Math.round(state.initialH * factor));
        const newX = Math.round((state.initialX || 0) - (newW - state.initialW) / 2);
        const newY = Math.round((state.initialY || 0) - (newH - state.initialH) / 2);

        let rotDelta = angle - state.initialAngle;
        let newRot = Math.round(((state.initialRotation || 0) + rotDelta + 360) % 360);
        if (Math.abs(newRot % 90) < 4) newRot = Math.round(newRot / 90) * 90;

        state.hasChanged = true;
        onUpdateLayer(
          state.layerId,
          { x: newX, y: newY, width: newW, height: newH, rotation: newRot },
          false
        );
      } else {
        const newScale = Math.min(1.8, Math.max(0.08, state.initialScale * factor));
        setScale(newScale);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2 && touchStateRef.current) {
      if (touchStateRef.current.mode === 'layer' && touchStateRef.current.hasChanged) {
        onCommit?.();
      }
      touchStateRef.current = null;
    }
  };

  // Desktop Canvas Pan with Spacebar or Middle Mouse Click (Mobile uses native overflow-auto momentum)
  const handleContainerPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (isSpacePressed || e.button === 1) {
      e.preventDefault();
      isPanningRef.current = true;
      setIsPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: containerRef.current?.scrollLeft || 0,
        scrollTop: containerRef.current?.scrollTop || 0,
      };
    }
  };

  // Handle Layer Drag / Resize / Rotate (stored synchronously in ref so 0ms/120Hz touch moves never drop)
  const handlePointerDown = (
    e: React.PointerEvent,
    layer: Layer,
    action: 'move' | 'resize' | 'rotate' = 'move',
    handle?: string
  ) => {
    if (isSpacePressed) return;
    e.stopPropagation();

    onSelectLayer(layer.id);

    if (layer.locked && action === 'move') return;

    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {}

    dragRef.current = {
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      layerStartX: layer.x,
      layerStartY: layer.y,
      action,
      handle,
      initialW: layer.width,
      initialH: layer.height,
      initialRotation: layer.rotation || 0,
      hasMoved: false,
      capturedTarget: targetEl,
      pointerId: e.pointerId,
    };
  };

  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      if (touchStateRef.current?.mode === 'layer') return;

      if (isPanningRef.current && containerRef.current) {
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        containerRef.current.scrollLeft = panStartRef.current.scrollLeft - dx;
        containerRef.current.scrollTop = panStartRef.current.scrollTop - dy;
        return;
      }

      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;

      const curScale = latestScaleRef.current || 0.45;
      const curProject = latestProjectRef.current;
      const curSlideWidth = latestSlideWidthRef.current;
      const curTotalHeight = latestTotalHeightRef.current;

      const rawDx = e.clientX - drag.startX;
      const rawDy = e.clientY - drag.startY;
      if (Math.hypot(rawDx, rawDy) > 2) {
        drag.hasMoved = true;
      }

      // Auto-Edge-Pan horizontally when dragging near left/right edge of mobile/desktop viewport
      if (drag.action === 'move' && containerRef.current) {
        const cEl = containerRef.current;
        const rect = cEl.getBoundingClientRect();
        const edgeThreshold = 42;
        if (e.clientX > rect.right - edgeThreshold && cEl.scrollLeft < cEl.scrollWidth - cEl.clientWidth) {
          const prevScroll = cEl.scrollLeft;
          cEl.scrollLeft = Math.min(cEl.scrollWidth - cEl.clientWidth, prevScroll + 12);
          const scrolledPx = cEl.scrollLeft - prevScroll;
          drag.layerStartX += scrolledPx / curScale;
        } else if (e.clientX < rect.left + edgeThreshold && cEl.scrollLeft > 0) {
          const prevScroll = cEl.scrollLeft;
          cEl.scrollLeft = Math.max(0, prevScroll - 12);
          const scrolledPx = cEl.scrollLeft - prevScroll;
          drag.layerStartX += scrolledPx / curScale;
        }
      }

      const dx = (e.clientX - drag.startX) / curScale;
      const dy = (e.clientY - drag.startY) / curScale;

      const layer = curProject.layers.find((l) => l.id === drag.layerId);
      if (!layer) return;

      if (drag.action === 'move') {
        let newX = Math.round(drag.layerStartX + dx);
        let newY = Math.round(drag.layerStartY + dy);
        let snapX: { pos: number; label: string } | undefined;
        let snapY: { pos: number; label: string } | undefined;

        const SNAP_DIST = 16;
        const curEffectiveSlides = curProject.slideCount === 0 ? 1 : Math.min(10, Math.max(1, curProject.slideCount));
        const curDirect = curProject.slideCount === 0;

        for (let i = 0; i <= curEffectiveSlides; i++) {
          const divX = i * curSlideWidth;
          if (Math.abs(newX - divX) < SNAP_DIST) {
            newX = divX;
            snapX = { pos: divX, label: i === 0 ? 'Start' : i === curEffectiveSlides ? 'End' : `Slide ${i} Seam` };
          } else if (Math.abs(newX + layer.width - divX) < SNAP_DIST) {
            newX = divX - layer.width;
            snapX = { pos: divX, label: curDirect ? 'Right Edge' : `Slide ${i} Boundary` };
          } else if (Math.abs(newX + layer.width / 2 - divX) < SNAP_DIST) {
            newX = divX - layer.width / 2;
            snapX = { pos: divX, label: curDirect ? 'Edge' : `Slide ${i} Seam Center` };
          }
        }

        for (let i = 0; i < curEffectiveSlides; i++) {
          const slideMidX = i * curSlideWidth + curSlideWidth / 2;
          if (Math.abs(newX + layer.width / 2 - slideMidX) < SNAP_DIST) {
            newX = slideMidX - layer.width / 2;
            snapX = { pos: slideMidX, label: curDirect ? 'Center X' : `Slide ${i + 1} Center` };
          }
        }

        const midY = curTotalHeight / 2;
        if (Math.abs(newY + layer.height / 2 - midY) < SNAP_DIST) {
          newY = midY - layer.height / 2;
          snapY = { pos: midY, label: 'Center Y' };
        }

        setActiveSnapGuides({ x: snapX, y: snapY });
        onUpdateLayerRef.current(layer.id, { x: newX, y: newY }, false);
      } else if (drag.action === 'resize' && drag.handle) {
        const initW = drag.initialW || 100;
        const initH = drag.initialH || 100;
        const isCorner = ['nw', 'ne', 'se', 'sw'].includes(drag.handle);
        const aspect = initW / initH;
        let newW = initW;
        let newH = initH;
        let newX = drag.layerStartX;
        let newY = drag.layerStartY;

        if (isCorner) {
          if (drag.handle === 'se') {
            newW = Math.max(50, initW + dx);
            newH = Math.round(newW / aspect);
          } else if (drag.handle === 'sw') {
            newW = Math.max(50, initW - dx);
            newH = Math.round(newW / aspect);
            newX = drag.layerStartX + (initW - newW);
          } else if (drag.handle === 'ne') {
            newW = Math.max(50, initW + dx);
            newH = Math.round(newW / aspect);
            newY = drag.layerStartY + (initH - newH);
          } else if (drag.handle === 'nw') {
            newW = Math.max(50, initW - dx);
            newH = Math.round(newW / aspect);
            newX = drag.layerStartX + (initW - newW);
            newY = drag.layerStartY + (initH - newH);
          }
        } else {
          if (drag.handle.includes('e')) newW = Math.max(50, initW + dx);
          if (drag.handle.includes('s')) newH = Math.max(50, initH + dy);
          if (drag.handle.includes('w')) {
            const w = Math.max(50, initW - dx);
            newX = drag.layerStartX + (initW - w);
            newW = w;
          }
          if (drag.handle.includes('n')) {
            const h = Math.max(50, initH - dy);
            newY = drag.layerStartY + (initH - h);
            newH = h;
          }
        }

        onUpdateLayerRef.current(
          layer.id,
          {
            x: Math.round(newX),
            y: Math.round(newY),
            width: Math.round(newW),
            height: Math.round(newH),
          },
          false
        );
      } else if (drag.action === 'rotate') {
        const cx = layer.x + layer.width / 2;
        const cy = layer.y + layer.height / 2;
        const box = canvasBoxRef.current?.getBoundingClientRect();
        if (box) {
          const pointerCanvasX = (e.clientX - box.left) / curScale;
          const pointerCanvasY = (e.clientY - box.top) / curScale;
          const angleRad = Math.atan2(pointerCanvasY - cy, pointerCanvasX - cx);
          let angleDeg = Math.round((angleRad * 180) / Math.PI) + 90;
          if (angleDeg < 0) angleDeg += 360;
          if (Math.abs(angleDeg % 90) < 5) angleDeg = Math.round(angleDeg / 90) * 90;
          onUpdateLayerRef.current(layer.id, { rotation: angleDeg }, false);
        }
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag && (drag.pointerId === undefined || e.pointerId === drag.pointerId || e.type === 'pointercancel')) {
        if (drag.capturedTarget && drag.pointerId !== undefined) {
          try {
            drag.capturedTarget.releasePointerCapture(drag.pointerId);
          } catch {}
        }
        if (drag.hasMoved) {
          onCommitRef.current?.();
        }
        dragRef.current = null;
        setActiveSnapGuides({});
      }

      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
    };

    const handleGestureInterruption = () => {
      const drag = dragRef.current;
      if (drag) {
        if (drag.capturedTarget && drag.pointerId !== undefined) {
          try {
            drag.capturedTarget.releasePointerCapture(drag.pointerId);
          } catch {}
        }
        if (drag.hasMoved) {
          onCommitRef.current?.();
        }
        dragRef.current = null;
        setActiveSnapGuides({});
      }

      if (touchStateRef.current) {
        if (touchStateRef.current.mode === 'layer' && touchStateRef.current.hasChanged) {
          onCommitRef.current?.();
        }
        touchStateRef.current = null;
      }

      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
    };

    const handleVisibilityInterrupt = () => {
      if (document.visibilityState === 'hidden') {
        handleGestureInterruption();
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('blur', handleGestureInterruption);
    document.addEventListener('visibilitychange', handleVisibilityInterrupt);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('blur', handleGestureInterruption);
      document.removeEventListener('visibilitychange', handleVisibilityInterrupt);
    };
  }, []);

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden relative">
      {/* Top Slide Navigator & Canvas Sub-Header Bar (clean, docked, zero-overlap) */}
      <div
        data-doomsday-surface="panel"
        className="w-full flex items-center justify-between px-2.5 sm:px-3 py-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shrink-0 z-20 transition-colors gap-1.5"
      >
        {isDirectPhoto ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent text-[11px] sm:text-xs font-extrabold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-scrl-primary inline-block" />
              <span>Direct Photo</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400 truncate hidden min-[420px]:inline">
              {slideWidth} × {slideHeight} px · No Slides
            </span>
          </div>
        ) : (
          <>
            {/* Left: Slide Selector & Step Navigator */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-scrl-primary inline-block" />
                <span>
                  {currentSlide + 1}/{project.slideCount}
                </span>
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => scrollToSlide(currentSlide - 1)}
                  disabled={currentSlide === 0}
                  title="Previous Slide"
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 disabled:opacity-20 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => scrollToSlide(currentSlide + 1)}
                  disabled={currentSlide >= project.slideCount - 1}
                  title="Next Slide"
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 disabled:opacity-20 transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Center: Direct Slide Jump Pills + Clearly Visible Add / Delete Slide Actions */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 min-w-0">
              {Array.from({ length: project.slideCount }).map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setIsOverviewMode(false);
                    scrollToSlide(idx);
                  }}
                  title={`Scroll directly to Slide ${idx + 1}`}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all shrink-0 ${
                    currentSlide === idx
                      ? 'bg-scrl-primary text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Slide {idx + 1}
                </button>
              ))}
              {project.slideCount < 10 && (
                <button
                  onClick={() => onAddSlide('right')}
                  data-action="add-slide"
                  title="Add another slide (Turn into a multi-slide carousel)"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent border border-scrl-primary/25 hover:bg-scrl-primary hover:text-white transition-all text-[11px] font-bold shrink-0 active:scale-95"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Slide</span>
                </button>
              )}
              {onDeleteSlide && project.slideCount > 1 && (
                <button
                  onClick={() => onDeleteSlide(currentSlide)}
                  data-action="delete-slide"
                  title={`Delete Slide ${currentSlide + 1}`}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-500 hover:text-white transition-all text-[11px] font-bold shrink-0 active:scale-95"
                >
                  <Trash2 className="w-3 h-3" />
                  <span className="sm:hidden">Delete</span>
                  <span className="hidden sm:inline">Delete Slide</span>
                </button>
              )}
            </div>
          </>
        )}

        {/* Right: Overview Toggle, Safe Grid, Scale & Fit */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Mobile Panorama All-Slides Overview Toggle */}
          {!isDirectPhoto && project.slideCount > 1 && (
            <button
              onClick={() => {
                const next = !isOverviewMode;
                setIsOverviewMode(next);
                fitToScreen(next);
              }}
              title={isOverviewMode ? 'Zoom to 1 Slide' : 'View All Slides Together (Span across slides)'}
              className={`sm:hidden flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold transition-colors ${
                isOverviewMode
                  ? 'bg-scrl-primary text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Columns3 className="w-3 h-3" />
              <span>{isOverviewMode ? '1x' : 'All'}</span>
            </button>
          )}
          <button
            onClick={() => setShowSafeGrid((g) => !g)}
            title="Toggle Rule-of-Thirds & Safe Zone Grid"
            className={`p-1 rounded transition-colors ${
              showSafeGrid
                ? 'bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] sm:text-xs font-semibold text-scrl-primary dark:text-scrl-accent px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => {
              setIsOverviewMode(false);
              fitToScreen(false);
            }}
            title="Fit to Screen"
            className="hidden sm:flex items-center gap-1 px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-600 dark:text-slate-300 font-semibold text-xs transition-colors"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Active Eyedropper Mode Banner */}
      {isChromaPicking && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-12 sm:top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-2 rounded-full shadow-xl border border-emerald-400/50 text-xs font-semibold max-w-[94vw] animate-in fade-in duration-150"
        >
          <Pipette className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">Tap backdrop color on photo to key out</span>
          {onCancelChromaPick && (
            <button
              onClick={onCancelChromaPick}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-[11px] shrink-0"
            >
              <X className="w-3 h-3" />
              Cancel
            </button>
          )}
        </div>
      )}

      {/* Floating Action Menu for Selected Layer (Docked cleanly OUTSIDE containerRef so it NEVER scrolls offscreen!) */}
      {selectedLayer && !isChromaPicking && (
        <div
          data-doomsday-chrome
          onClick={(e) => e.stopPropagation()}
          className="absolute top-12 sm:top-14 left-1/2 -translate-x-1/2 z-40 max-w-[96vw] overflow-x-auto scrollbar-none flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full shadow-tool border border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-1.5 sm:py-2 gap-1.5 sm:gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 animate-in fade-in slide-in-from-top-2 duration-150 transition-colors shrink-0"
        >
          <span className="font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800 pr-2 sm:pr-3 truncate max-w-[80px] sm:max-w-[150px] shrink-0 text-[11px] sm:text-xs">
            {selectedLayer.name}
          </span>

          {/* Fit to Slide button */}
          <button
            onClick={() => handleFitToSlide(selectedLayer)}
            className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs shrink-0"
            title="Fit layer to active slide"
          >
            <Maximize className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
            <span className="hidden sm:inline">Fit Slide</span>
          </button>

          {/* Image quick actions */}
          {selectedLayer.type === 'image' && (
            <div className="flex items-center gap-1 border-r border-slate-200 dark:border-slate-800 pr-1.5 sm:pr-2 shrink-0">
              {onOpenCrop && (
                <button
                  onClick={() => onOpenCrop(selectedLayer.id)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-scrl-primary text-white font-bold transition-colors text-[11px] sm:text-xs shrink-0 shadow-xs"
                  title="Crop Photo"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Crop</span>
                </button>
              )}

              <input
                ref={replaceInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  const targetLayer = selectedLayer;
                  e.target.value = '';
                  if (!file || !targetLayer) return;
                  const asset = await readImageFileAsset(file);
                  if (asset) {
                    onUpdateLayer(targetLayer.id, {
                      src: asset.src,
                      originalWidth: asset.width || targetLayer.width,
                      originalHeight: asset.height || targetLayer.height,
                    });
                  }
                }}
              />
              <button
                onClick={() => replaceInputRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs shrink-0"
                title="Replace Photo (Great for Collage Slots)"
              >
                <RefreshCw className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                <span>Replace</span>
              </button>

              <button
                onClick={() =>
                  onUpdateLayer(selectedLayer.id, {
                    flipH: !(selectedLayer as ImageLayer).flipH,
                  })
                }
                className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors text-[11px] sm:text-xs shrink-0"
                title="Flip Horizontally"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() =>
                  onUpdateLayer(selectedLayer.id, {
                    flipV: !(selectedLayer as ImageLayer).flipV,
                  })
                }
                className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors text-[11px] sm:text-xs shrink-0"
                title="Flip Vertically"
              >
                <FlipVertical className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() =>
                  onUpdateLayer(selectedLayer.id, {
                    rotation: ((selectedLayer.rotation || 0) + 90) % 360,
                  })
                }
                className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors text-[11px] sm:text-xs shrink-0"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>

              <button
                onPointerDown={() => setCompareOriginal(true)}
                onPointerUp={() => setCompareOriginal(false)}
                onPointerLeave={() => setCompareOriginal(false)}
                onClick={() => setCompareOriginal((v) => !v)}
                className={`flex items-center gap-1 px-2 py-1 rounded-full transition-colors text-[11px] sm:text-xs shrink-0 ${
                  compareOriginal
                    ? 'bg-amber-500 text-white font-bold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
                title="Hold or Tap to Compare Before / After"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>

              {onSwitchTab && (
                <>
                  <button
                    onClick={() => onSwitchTab('filters')}
                    className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                    title="Open Filters"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                    <span className="hidden sm:inline">Filters</span>
                  </button>

                  <button
                    onClick={() => onSwitchTab('adjust')}
                    className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                    title="Open Adjustments"
                  >
                    <Sliders className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                    <span className="hidden sm:inline">Adjust</span>
                  </button>

                  <button
                    onClick={() => onSwitchTab('frames')}
                    className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                    title="Open Polaroid & Frames"
                  >
                    <Frame className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                    <span className="hidden sm:inline">Frame</span>
                  </button>

                  <button
                    onClick={() => onSwitchTab('photos')}
                    className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                    title="Add Another Photo"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                    <span>Add Photo</span>
                  </button>
                </>
              )}
            </div>
          )}

          {selectedLayer.type === 'text' && onSwitchTab && (
            <div className="flex items-center gap-1 border-r border-slate-200 dark:border-slate-800 pr-1.5 sm:pr-2 shrink-0">
              <button
                onClick={() => onSwitchTab('text')}
                className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                title="Edit Text"
              >
                <Type className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                <span>Edit Text</span>
              </button>
            </div>
          )}

          {selectedLayer.type === 'shape' && onSwitchTab && (
            <div className="flex items-center gap-1 border-r border-slate-200 dark:border-slate-800 pr-1.5 sm:pr-2 shrink-0">
              <button
                onClick={() => onSwitchTab('shapes')}
                className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-scrl-light dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent font-semibold transition-colors text-[11px] sm:text-xs"
                title="Style Shape"
              >
                <Shapes className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
                <span>Edit Shape</span>
              </button>
            </div>
          )}

          {onReorderLayer && (
            <div className="flex items-center gap-0.5 border-r border-slate-200 dark:border-slate-800 pr-1.5 sm:pr-2 shrink-0">
              <button
                onClick={() => onReorderLayer(selectedLayer.id, 'up')}
                title="Bring Forward (])"
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onReorderLayer(selectedLayer.id, 'down')}
                title="Send Backward ([)"
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={() => {
              const current = selectedLayer.opacity ?? 1;
              const next = current <= 0.35 ? 1 : current <= 0.6 ? 0.25 : current <= 0.85 ? 0.5 : 0.75;
              onUpdateLayer(selectedLayer.id, { opacity: next });
            }}
            title="Cycle Layer Opacity"
            className="flex items-center gap-1 px-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px] sm:text-[11px] shrink-0"
          >
            <span>{Math.round((selectedLayer.opacity ?? 1) * 100)}%</span>
          </button>

          <button
            onClick={() => onDuplicateLayer(selectedLayer.id)}
            title="Duplicate Layer (Cmd+D)"
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-700 dark:text-slate-300 font-semibold shrink-0 text-[11px] sm:text-xs"
          >
            <Copy className="w-3.5 h-3.5 text-scrl-primary dark:text-scrl-accent" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            onClick={() => onUpdateLayer(selectedLayer.id, { locked: !selectedLayer.locked })}
            title={selectedLayer.locked ? 'Unlock Layer' : 'Lock Layer'}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-700 dark:text-slate-300 font-semibold shrink-0 text-[11px] sm:text-xs"
          >
            {selectedLayer.locked ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Unlock</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span className="hidden sm:inline">Lock</span>
              </>
            )}
          </button>

          <button
            onClick={() => onDeleteLayer(selectedLayer.id)}
            title="Delete Layer (Delete/Backspace)"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-full transition-colors font-semibold shrink-0 text-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Main Scrollable Canvas Workspace (native momentum panning on mobile background!) */}
      <div
        ref={containerRef}
        data-doomsday-surface="canvas"
        onScroll={handleContainerScroll}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handleContainerPointerDown}
        className={`relative flex-1 h-full overflow-auto touch-pan-x touch-pan-y bg-[#f1f5f9] dark:bg-slate-950 select-none transition-colors ${
          isSpacePressed ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onSelectLayer(null);
          }
        }}
      >
        {/* Desktop-only secondary Zoom toolbar */}
        <div
          data-doomsday-chrome
          className="hidden sm:flex fixed bottom-6 right-6 z-30 items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full shadow-tool border border-slate-200 dark:border-slate-800 px-3 py-1.5 gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setScale((s) => Math.max(0.08, s - 0.05));
            }}
            title="Zoom Out (Ctrl+Minus)"
            className="w-6 h-6 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-600 dark:text-slate-300 font-bold"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-12 text-center font-semibold text-scrl-primary dark:text-scrl-accent font-mono">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setScale((s) => Math.min(1.8, s + 0.05));
            }}
            title="Zoom In (Ctrl+Plus)"
            className="w-6 h-6 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-600 dark:text-slate-300 font-bold"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Desktop Canvas Help Hint */}
        <div
          data-doomsday-chrome
          className="hidden lg:flex fixed bottom-6 left-96 z-20 items-center gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm border border-slate-200/80 dark:border-slate-800 px-3.5 py-1.5 rounded-full text-[11px] text-slate-500 dark:text-slate-400 font-medium shadow-sm transition-colors"
        >
          <span>
            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300">
              Space
            </kbd>{' '}
            + Drag to Pan
          </span>
          <span>•</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300">
              Ctrl
            </kbd>{' '}
            + Wheel to Zoom
          </span>
          <span>•</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300">
              [ / ]
            </kbd>{' '}
            Reorder
          </span>
        </div>

        {/* Safe non-clipping flex centering wrapper inside scroll container */}
        <div
          className="w-max min-w-full min-h-full flex items-center justify-center px-4 pt-12 pb-14 sm:px-8 sm:py-10"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onSelectLayer(null);
            }
          }}
        >
          {/* Left Add Slide Button (desktop, Carousel Mode only) */}
          {!isDirectPhoto && (
            <button
              data-doomsday-chrome
              onClick={(e) => {
                e.stopPropagation();
                onAddSlide('left');
              }}
              title="Add Slide to Left"
              className="hidden sm:flex flex-col items-center justify-center w-8 md:w-10 h-24 md:h-32 mr-3 rounded-xl md:rounded-2xl bg-white/80 dark:bg-slate-900/80 hover:bg-scrl-primary hover:text-white dark:hover:bg-scrl-primary text-scrl-primary dark:text-scrl-accent border border-slate-200 dark:border-slate-800 shadow-sm transition-all duration-200 shrink-0"
            >
              <Plus className="w-4 md:w-5 h-4 md:h-5 group-hover:scale-110 transition-transform" />
              <span className="text-[9px] md:text-[10px] font-bold mt-1 uppercase tracking-wider">Add</span>
            </button>
          )}

          {/* Outer Interactive Canvas Frame (overflow-visible so handles NEVER clip at slide boundaries!) */}
          <div
            ref={canvasBoxRef}
            className="relative shadow-canvas rounded-lg border border-slate-200/80 dark:border-slate-800 shrink-0"
            style={{
              width: `${totalWidth * scale}px`,
              height: `${totalHeight * scale}px`,
            }}
          >
            {/* Clipped Content Surface (Background, Grid Lines, Photos, Text, Shapes) */}
            <div
              className="absolute inset-0 rounded-lg overflow-hidden"
              style={{ background: project.backgroundColor }}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  onSelectLayer(null);
                }
              }}
            >
              {/* Scaled Virtual Canvas */}
              <div
                className="absolute top-0 left-0 origin-top-left"
                style={{
                  width: `${totalWidth}px`,
                  height: `${totalHeight}px`,
                  transform: `scale(${scale})`,
                }}
              >
                {/* Visual Smart Snap Guide Lines */}
                {activeSnapGuides.x && (
                  <div
                    className="absolute top-0 bottom-0 pointer-events-none z-50 border-l-2 border-scrl-primary flex flex-col items-center"
                    style={{ left: `${activeSnapGuides.x.pos}px` }}
                  >
                    <span className="bg-scrl-primary text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shadow-lg mt-3 tracking-wider uppercase whitespace-nowrap">
                      {activeSnapGuides.x.label}
                    </span>
                  </div>
                )}
                {activeSnapGuides.y && (
                  <div
                    className="absolute left-0 right-0 pointer-events-none z-50 border-t-2 border-scrl-primary flex items-center justify-center"
                    style={{ top: `${activeSnapGuides.y.pos}px` }}
                  >
                    <span className="bg-scrl-primary text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shadow-lg ml-3 tracking-wider uppercase whitespace-nowrap">
                      {activeSnapGuides.y.label}
                    </span>
                  </div>
                )}

                {/* Empty Direct Photo Prompt (when 0 slides & 0 layers yet) */}
                {isDirectPhoto && project.layers.length === 0 && (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      ref={directUploadInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file || !onAddDirectImage) return;
                        const asset = await readImageFileAsset(file);
                        if (asset) onAddDirectImage(asset.src, asset.width, asset.height);
                      }}
                    />
                    <button
                      type="button"
                      data-action="canvas-pick-direct-photo"
                      onClick={() => directUploadInputRef.current?.click()}
                      style={{ transform: `scale(${Math.min(2.2, 1 / Math.max(0.25, scale))})` }}
                      className="flex flex-col items-center gap-2.5 px-6 py-5 rounded-3xl border-2 border-dashed border-scrl-primary/50 bg-white/90 dark:bg-slate-900/90 hover:border-scrl-primary shadow-xl transition-all"
                    >
                      <ImagePlus className="w-8 h-8 text-scrl-primary" />
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Choose Photo From Gallery
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Canvas resizes automatically to your photo
                      </span>
                    </button>
                  </div>
                )}

                {/* Slide Divider Seams & Rule-of-Thirds Safe Grid */}
                {Array.from({ length: effectiveSlides }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`absolute top-0 pointer-events-none h-full ${
                      !isDirectPhoto ? 'border-r-2 border-dashed border-scrl-primary/40' : ''
                    }`}
                    style={{
                      left: `${idx * slideWidth}px`,
                      width: `${slideWidth}px`,
                    }}
                  >
                    {showSafeGrid && (
                      <div className="relative w-full h-full">
                        <div className="absolute inset-y-0 left-1/3 border-l border-scrl-primary/30" />
                        <div className="absolute inset-y-0 left-2/3 border-l border-scrl-primary/30" />
                        <div className="absolute inset-x-0 top-1/3 border-t border-scrl-primary/30" />
                        <div className="absolute inset-x-0 top-2/3 border-t border-scrl-primary/30" />
                        <div className="absolute inset-12 border border-dashed border-amber-400/50 rounded-lg" />
                      </div>
                    )}
                  </div>
                ))}

                {/* Render Layers in zIndex order (with touch-none so finger dragging NEVER gets hijacked by scroll!) */}
                {[...project.layers]
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((layer) => {
                    if (layer.visible === false) return null;
                    const isSelected = layer.id === project.selectedLayerId;

                    return (
                      <div
                        key={layer.id}
                        data-layer-id={layer.id}
                        onPointerDown={async (e) => {
                          if (isChromaPicking && layer.type === 'image' && canvasBoxRef.current) {
                            e.preventDefault();
                            e.stopPropagation();
                            const boxRect = canvasBoxRef.current.getBoundingClientRect();
                            const cx = (e.clientX - boxRect.left) / scale;
                            const cy = (e.clientY - boxRect.top) / scale;
                            const centerX = layer.x + layer.width / 2;
                            const centerY = layer.y + layer.height / 2;
                            const dx = cx - centerX;
                            const dy = cy - centerY;
                            const rad = -((layer.rotation || 0) * Math.PI) / 180;
                            const localX = layer.width / 2 + dx * Math.cos(rad) - dy * Math.sin(rad);
                            const localY = layer.height / 2 + dx * Math.sin(rad) + dy * Math.cos(rad);
                            const imgLayer = layer as ImageLayer;
                            const hex = await sampleCoverColorAtLayerPoint(
                              imgLayer.src,
                              imgLayer.width,
                              imgLayer.height,
                              localX,
                              localY,
                              imgLayer.flipH,
                              imgLayer.flipV,
                              imgLayer.isPolaroid
                            );
                            if (hex) {
                              onPickChromaColor?.(layer.id, hex);
                            } else {
                              onCancelChromaPick?.();
                            }
                            return;
                          }
                          handlePointerDown(e, layer, 'move');
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isChromaPicking) onSelectLayer(layer.id);
                        }}
                        className={`absolute select-none touch-none group transition-shadow ${
                          isChromaPicking && layer.type === 'image'
                            ? 'cursor-crosshair ring-2 ring-emerald-400'
                            : isSelected
                            ? 'cursor-move shadow-lg'
                            : 'cursor-move hover:ring-2 hover:ring-scrl-primary/50'
                        }`}
                        style={{
                          left: `${layer.x}px`,
                          top: `${layer.y}px`,
                          width: `${layer.width}px`,
                          height: `${layer.height}px`,
                          transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
                          opacity: layer.opacity ?? 1,
                          mixBlendMode: layer.blendMode || 'normal',
                          zIndex: layer.zIndex,
                        }}
                      >
                        {/* Image Layer Content */}
                        {layer.type === 'image' && (
                          <div
                            className="w-full h-full relative"
                            style={{
                              borderRadius: `${(layer as ImageLayer).borderRadius || 0}px`,
                              borderWidth: `${(layer as ImageLayer).borderWidth || 0}px`,
                              borderColor: (layer as ImageLayer).borderColor || 'transparent',
                              borderStyle: (layer as ImageLayer).borderStyle || 'solid',
                              overflow: 'hidden',
                              boxShadow:
                                (layer as ImageLayer).shadowBlur > 0
                                  ? `${(layer as ImageLayer).shadowOffsetX || 0}px ${
                                      (layer as ImageLayer).shadowOffsetY || 4
                                    }px ${(layer as ImageLayer).shadowBlur}px ${
                                      (layer as ImageLayer).shadowColor || 'rgba(0,0,0,0.2)'
                                    }`
                                  : undefined,
                            }}
                          >
                            {(layer as ImageLayer).isPolaroid ? (
                              <div className="w-full h-full bg-white p-5 pb-14 flex flex-col items-center justify-between shadow-md">
                                <div className="w-full h-full overflow-hidden rounded-sm">
                                  <LiveLutImage
                                    src={(layer as ImageLayer).src}
                                    alt="polaroid"
                                    className="w-full h-full object-cover pointer-events-none select-none"
                                    adjustments={(layer as ImageLayer).adjustments}
                                    flipH={(layer as ImageLayer).flipH}
                                    flipV={(layer as ImageLayer).flipV}
                                    compareOriginal={isSelected && compareOriginal}
                                  />
                                </div>
                                {(layer as ImageLayer).polaroidCaption && (
                                  <p className="font-serif text-slate-800 text-xl mt-3 italic text-center font-medium">
                                    {(layer as ImageLayer).polaroidCaption}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <LiveLutImage
                                src={(layer as ImageLayer).src}
                                alt="layer"
                                className="w-full h-full object-cover pointer-events-none select-none"
                                adjustments={(layer as ImageLayer).adjustments}
                                flipH={(layer as ImageLayer).flipH}
                                flipV={(layer as ImageLayer).flipV}
                                compareOriginal={isSelected && compareOriginal}
                              />
                            )}
                          </div>
                        )}

                        {/* Text Layer Content */}
                        {layer.type === 'text' && (
                          <div
                            className="w-full h-full flex flex-col justify-center"
                            style={{
                              fontFamily: (layer as TextLayer).fontFamily || 'Inter',
                              fontSize: `${(layer as TextLayer).fontSize}px`,
                              fontWeight: (layer as TextLayer).fontWeight || 'bold',
                              fontStyle: (layer as TextLayer).fontStyle || 'normal',
                              textDecoration: (layer as TextLayer).textDecoration || 'none',
                              color: (layer as TextLayer).color || '#000',
                              textAlign: (layer as TextLayer).textAlign || 'left',
                              letterSpacing: `${(layer as TextLayer).letterSpacing || 0}px`,
                              lineHeight: (layer as TextLayer).lineHeight || 1.2,
                              backgroundColor: (layer as TextLayer).backgroundColor || 'transparent',
                              borderRadius: `${(layer as TextLayer).borderRadius || 0}px`,
                              padding: `${(layer as TextLayer).backgroundPadding || 0}px`,
                              whiteSpace: 'pre-wrap',
                            }}
                          >
                            {(layer as TextLayer).text}
                          </div>
                        )}

                        {/* Shape Layer Content */}
                        {layer.type === 'shape' && (() => {
                          const shape = layer as ShapeLayer;
                          return (
                            <ShapeGraphic
                              shapeKind={shape.shapeKind}
                              fill={shape.fill || '#0492c2'}
                              stroke={shape.stroke || 'transparent'}
                              strokeWidth={shape.strokeWidth || 0}
                              strokeStyle={shape.strokeStyle || 'solid'}
                              borderRadius={shape.borderRadius || 0}
                            />
                          );
                        })()}
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Crisp Screen-Pixel Selection & Unclipped Touch Handle Overlay */}
            {selectedLayer && selectedLayer.visible !== false && (
              <div
                className="absolute pointer-events-none border-2 border-scrl-primary shadow-[0_0_0_1px_rgba(255,255,255,0.85)] z-30"
                style={{
                  left: `${selectedLayer.x * scale}px`,
                  top: `${selectedLayer.y * scale}px`,
                  width: `${selectedLayer.width * scale}px`,
                  height: `${selectedLayer.height * scale}px`,
                  transform: selectedLayer.rotation ? `rotate(${selectedLayer.rotation}deg)` : undefined,
                }}
              >
                {!selectedLayer.locked && (
                  <>
                    {/* 8 Screen-Resolution Touch Resize Handles */}
                    {['nw', 'ne', 'se', 'sw', 'n', 's', 'e', 'w'].map((h) => {
                      const isTop = h.includes('n');
                      const isBottom = h.includes('s');
                      const isLeft = h.includes('w');
                      const isRight = h.includes('e');

                      return (
                        <div
                          key={h}
                          data-handle={h}
                          onPointerDown={(e) => handlePointerDown(e, selectedLayer, 'resize', h)}
                          onClick={(e) => e.stopPropagation()}
                          className="pointer-events-auto absolute w-5 h-5 sm:w-4 sm:h-4 bg-white border-2 border-scrl-primary rounded-full shadow-md z-40 transition-transform active:scale-125 hover:scale-125 touch-none before:absolute before:-inset-3.5 before:content-['']"
                          style={{
                            top: isTop ? '-10px' : isBottom ? 'calc(100% - 10px)' : 'calc(50% - 10px)',
                            left: isLeft ? '-10px' : isRight ? 'calc(100% - 10px)' : 'calc(50% - 10px)',
                            cursor: `${h}-resize`,
                          }}
                        />
                      );
                    })}

                    {/* Unclipped Screen-Resolution Rotate + Delete Handle Cluster */}
                    <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center z-40">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-handle="rotate"
                          onPointerDown={(e) => handlePointerDown(e, selectedLayer, 'rotate')}
                          onClick={(e) => e.stopPropagation()}
                          title="Drag to Rotate"
                          aria-label="Rotate Layer"
                          className="pointer-events-auto relative w-7 h-7 sm:w-6 sm:h-6 rounded-full bg-scrl-primary text-white flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform cursor-grab active:cursor-grabbing touch-none before:absolute before:-inset-2 before:content-['']"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-action="delete-layer"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLayer(selectedLayer.id);
                          }}
                          title="Delete Layer"
                          aria-label="Delete Layer"
                          className="pointer-events-auto relative w-7 h-7 sm:w-6 sm:h-6 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform touch-none before:absolute before:-inset-2 before:content-['']"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="w-0.5 h-4 bg-scrl-primary" />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Add / Delete Slide Stack (desktop, Carousel Mode only) */}
          {!isDirectPhoto && (
            <div className="hidden sm:flex flex-col items-center gap-2 ml-3 shrink-0">
              {project.slideCount < 10 && (
                <button
                  data-doomsday-chrome
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddSlide('right');
                  }}
                  title="Add Slide to Right"
                  className="flex flex-col items-center justify-center w-10 md:w-12 h-20 md:h-24 rounded-xl md:rounded-2xl bg-white/85 dark:bg-slate-900/85 hover:bg-scrl-primary hover:text-white dark:hover:bg-scrl-primary text-scrl-primary dark:text-scrl-accent border border-slate-200 dark:border-slate-800 shadow-sm transition-all duration-200"
                >
                  <Plus className="w-4 md:w-5 h-4 md:h-5" />
                  <span className="text-[9px] font-bold mt-1 uppercase tracking-wider leading-tight text-center">
                    Add
                    <br />
                    Slide
                  </span>
                </button>
              )}
              {onDeleteSlide && project.slideCount > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSlide(currentSlide);
                  }}
                  title={`Delete Slide ${currentSlide + 1}`}
                  className="flex flex-col items-center justify-center w-10 md:w-12 h-14 rounded-xl md:rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 hover:bg-rose-500 hover:text-white text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 shadow-sm transition-all duration-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="text-[8px] font-bold mt-0.5 uppercase tracking-wider">Del</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

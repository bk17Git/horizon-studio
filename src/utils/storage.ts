import { ProjectState } from '../types/scrl';
import { isSafeProjectState, sanitizeBackground } from './validation';

const STORAGE_KEY = 'horizon_recent_projects_v1';
const TUTORIAL_SEEN_KEY = 'horizon_tutorial_seen_v1';
const MAX_SAVED_PROJECTS = 6;

export function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

export function markTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export interface SavedProjectMeta {
  id: string;
  title: string;
  aspectRatio: ProjectState['aspectRatio'];
  slideCount: number;
  backgroundColor: string;
  layerCount: number;
  updatedAt: number;
  state: ProjectState;
}

export function getSavedProjects(): SavedProjectMeta[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedProjectMeta =>
        Boolean(item && typeof item === 'object' && isSafeProjectState((item as SavedProjectMeta).state))
    ).map((item) => ({
      ...item,
      backgroundColor: sanitizeBackground(item.backgroundColor),
      state: {
        ...item.state,
        backgroundColor: sanitizeBackground(item.state.backgroundColor),
      },
    }));
  } catch {
    return [];
  }
}

export function getSavedProjectById(id: string): ProjectState | null {
  const list = getSavedProjects();
  return list.find((p) => p.id === id)?.state || null;
}

export function saveProjectToStorage(project: ProjectState): void {
  try {
    // Only auto-save if user has at least 1 layer or customized background/slides
    if (project.layers.length === 0) return;

    const existing = getSavedProjects().filter((p) => p.id !== project.id);
    const entry: SavedProjectMeta = {
      id: project.id,
      title: project.title || 'Untitled Carousel',
      aspectRatio: project.aspectRatio,
      slideCount: project.slideCount,
      backgroundColor: project.backgroundColor,
      layerCount: project.layers.length,
      updatedAt: Date.now(),
      state: project,
    };
    const next = [entry, ...existing].slice(0, MAX_SAVED_PROJECTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Gracefully ignore storage quota errors on large base64 uploads
  }
}

export function deleteSavedProject(id: string): SavedProjectMeta[] {
  try {
    const next = getSavedProjects().filter((p) => p.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export interface LoadedImageAsset {
  src: string;
  width: number;
  height: number;
}

let pendingDirectPhotoAsset: LoadedImageAsset | null = null;

/**
 * Stage a gallery-picked photo across SPA route transitions without exceeding URL or sessionStorage limits.
 */
export function setPendingDirectPhoto(asset: LoadedImageAsset | null): void {
  pendingDirectPhotoAsset = asset;
}

export function consumePendingDirectPhoto(): LoadedImageAsset | null {
  const asset = pendingDirectPhotoAsset;
  pendingDirectPhotoAsset = null;
  return asset;
}

/**
 * Validate and load a local image File as a data URL with natural dimensions.
 * Isolated here so native mobile bridges can later read via Capacitor Filesystem/Camera URIs.
 */
export function readImageFileAsset(file: File): Promise<LoadedImageAsset | null> {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result;
      if (typeof src !== 'string' || !src.startsWith('data:image/')) {
        resolve(null);
        return;
      }

      const img = new Image();
      img.onload = () => {
        resolve({
          src,
          width: img.naturalWidth || 600,
          height: img.naturalHeight || 600,
        });
      };
      img.onerror = () => resolve(null);
      img.src = src;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/**
 * Load natural dimensions for a remote or pre-validated image source.
 */
export function loadImageDimensions(src: string): Promise<LoadedImageAsset | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      resolve({
        src,
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 800,
      });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Download or save a binary Blob onto the user's device.
 * On native iOS/Android builds, swap this adapter to write directly to Camera Roll / Gallery.
 */
export function saveBlobToDevice(blob: Blob, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Share rendered File objects via the device's native share sheet when supported.
 */
export async function shareFilesOnDevice(
  files: File[],
  title: string
): Promise<'shared' | 'aborted' | 'unsupported'> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    (typeof navigator.canShare === 'function' && !navigator.canShare({ files }))
  ) {
    return 'unsupported';
  }

  const startedAt = Date.now();
  try {
    await navigator.share({ files, title });
    return 'shared';
  } catch (err: unknown) {
    const elapsed = Date.now() - startedAt;
    if (err instanceof Error && err.name === 'AbortError' && elapsed > 200) {
      return 'aborted';
    }
    // Some Android OEM share sheets reject metadata alongside image files; retry with files only
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (retryErr: unknown) {
      if (retryErr instanceof Error && retryErr.name === 'AbortError') {
        return 'aborted';
      }
      return 'unsupported';
    }
  }
}

import { sanitizeSafeMediaUrl } from '../utils/validation';

export interface LoadedImageAsset {
  src: string;
  width: number;
  height: number;
}

export const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB safety cap
const ALLOWED_RASTER_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
]);

/**
 * Verify binary file header bytes match a known raster image format (blocks spoofed SVG/HTML/script files).
 */
export function hasValidRasterImageMagicBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 12) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // GIF: GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  // AVIF / HEIC / HEIF (ISO BMFF): ....ftyp
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return true;
  }
  return false;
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
 * Validate and load a local raster image File as a data URL with natural dimensions.
 * Rejects SVG/script uploads, spoofed headers, and oversized files before decoding.
 * Isolated here so native mobile bridges can later read via Capacitor Filesystem/Camera URIs.
 */
export async function readImageFileAsset(file: File): Promise<LoadedImageAsset | null> {
  if (!file || !ALLOWED_RASTER_MIMES.has(file.type.toLowerCase())) {
    return null;
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    return null;
  }
  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    if (!hasValidRasterImageMagicBytes(new Uint8Array(headerBuf))) {
      return null;
    }
  } catch {
    return null;
  }

  return new Promise((resolve) => {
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
  const safeSrc = sanitizeSafeMediaUrl(src);
  if (!safeSrc) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    if (!safeSrc.startsWith('data:') && !safeSrc.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      resolve({
        src: safeSrc,
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 800,
      });
    };
    img.onerror = () => resolve(null);
    img.src = safeSrc;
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

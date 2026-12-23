/**
 * Utility functions for client-side image compression and conversion
 */

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = (e) => reject(e);
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

async function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void; fallbackDataUrl?: string }> {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      return {
        img,
        cleanup: () => {
          try {
            URL.revokeObjectURL(objectUrl);
          } catch {
            // ignore
          }
        },
      };
    } catch {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  return {
    img,
    cleanup: () => {},
    fallbackDataUrl: dataUrl,
  };
}

/**
 * Estimates approximate decoded byte size of a base64 data URL.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl || !dataUrl.startsWith('data:')) return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.round((base64Len * 3) / 4);
}

/**
 * Normalizes user-entered image URLs (trims whitespace and converts Google Drive
 * share links into direct embeddable image URLs).
 */
export function normalizeImageUrl(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  // Convert Google Drive sharing links to direct image links
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (driveFileMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveFileMatch[1]}`;
  }
  const driveIdMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([a-zA-Z0-9_-]+)/i);
  if (driveIdMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveIdMatch[1]}`;
  }
  return trimmed;
}

function renderCanvasToJpegDataUrl(
  img: HTMLImageElement,
  width: number,
  height: number,
  quality: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return dataUrl && dataUrl !== 'data:,' ? dataUrl : '';
}

function compressLoadedImageAdaptively(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  initialQuality: number,
  maxBytes: number = 0
): string {
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) return '';

  const ratio = Math.min(1, maxWidth / width, maxHeight / height);
  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  let quality = initialQuality;
  let dataUrl = renderCanvasToJpegDataUrl(img, width, height, quality);
  if (!dataUrl || maxBytes <= 0) return dataUrl;

  let attempts = 0;
  while (estimateDataUrlBytes(dataUrl) > maxBytes && attempts < 8) {
    attempts += 1;
    if (quality > 0.46) {
      quality = Math.max(0.42, quality - 0.12);
    } else {
      width = Math.max(240, Math.round(width * 0.82));
      height = Math.max(240, Math.round(height * 0.82));
    }
    const nextUrl = renderCanvasToJpegDataUrl(img, width, height, quality);
    if (!nextUrl) break;
    dataUrl = nextUrl;
  }

  return dataUrl;
}

export async function compressDataUrlIfOversized(
  dataUrl: string,
  maxWidth: number = 1000,
  maxHeight: number = 750,
  maxBytes: number = 140 * 1024
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.startsWith('data:image/svg+xml')) return dataUrl;
  if (estimateDataUrlBytes(dataUrl) <= maxBytes) return dataUrl;
  if (typeof document === 'undefined') return dataUrl;

  try {
    const img = await loadImageElement(dataUrl);
    const compressed = compressLoadedImageAdaptively(img, maxWidth, maxHeight, 0.72, maxBytes);
    if (compressed && estimateDataUrlBytes(compressed) < estimateDataUrlBytes(dataUrl)) {
      return compressed;
    }
    return dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function compressImageFile(
  file: File,
  maxWidth: number = 480,
  maxHeight: number = 480,
  quality: number = 0.82,
  maxBytes: number = 0
): Promise<string> {
  if (!file) {
    throw new Error('কোনো ছবি নির্বাচন করা হয়নি');
  }

  try {
    const { img, cleanup, fallbackDataUrl } = await loadImageFromFile(file);
    try {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;

      if (!width || !height) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }

      const dataUrl = compressLoadedImageAdaptively(img, maxWidth, maxHeight, quality, maxBytes);
      if (!dataUrl) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }
      return dataUrl;
    } finally {
      cleanup();
    }
  } catch (err) {
    // Fallback for formats canvas cannot decode if file is reasonably sized (< 1.5MB)
    if (file.size <= 1.5 * 1024 * 1024) {
      return await readFileAsDataUrl(file);
    }
    throw err;
  }
}

export async function compressSignatureImage(
  file: File,
  maxWidth: number = 400,
  maxHeight: number = 160
): Promise<string> {
  if (!file) {
    throw new Error('কোনো স্বাক্ষরের ছবি নির্বাচন করা হয়নি');
  }

  try {
    const { img, cleanup, fallbackDataUrl } = await loadImageFromFile(file);
    try {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (!width || !height) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }

      if (width > maxWidth) {
        height = Math.max(1, Math.round((height * maxWidth) / width));
        width = maxWidth;
      }
      if (height > maxHeight) {
        width = Math.max(1, Math.round((width * maxHeight) / height));
        height = maxHeight;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/png');
      if (!dataUrl || dataUrl === 'data:,') {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }
      return dataUrl;
    } finally {
      cleanup();
    }
  } catch (err) {
    if (file.size <= 1.5 * 1024 * 1024) {
      return await readFileAsDataUrl(file);
    }
    throw err;
  }
}

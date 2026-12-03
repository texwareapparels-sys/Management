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

export async function compressImageFile(
  file: File,
  maxWidth: number = 480,
  maxHeight: number = 480,
  quality: number = 0.82
): Promise<string> {
  if (!file) {
    throw new Error('কোনো ছবি নির্বাচন করা হয়নি');
  }

  try {
    const { img, cleanup, fallbackDataUrl } = await loadImageFromFile(file);
    try {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (!width || !height) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }

      if (width > height) {
        if (width > maxWidth) {
          height = Math.max(1, Math.round((height * maxWidth) / width));
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.max(1, Math.round((width * maxHeight) / height));
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return fallbackDataUrl || (await readFileAsDataUrl(file));
      }

      // Fill white background so transparent PNGs convert cleanly to JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (!dataUrl || dataUrl === 'data:,') {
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

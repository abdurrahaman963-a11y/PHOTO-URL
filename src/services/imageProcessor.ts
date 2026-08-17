import { CompressedImageResult } from '../types';

/**
 * Optimizes an image for student identification (resizing, JPEG compression, portrait optimization)
 */
export async function processAndCompressImage(
  imageSource: File | Blob | string,
  options: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    forcePortraitAspect?: boolean;
  } = {}
): Promise<CompressedImageResult> {
  const maxWidth = options.maxWidth || 1080;
  const maxHeight = options.maxHeight || 1440;
  const quality = options.quality ?? 0.82;
  const forcePortrait = options.forcePortraitAspect ?? false;

  return new Promise((resolve, reject) => {
    const img = new Image();
    let originalSize = 0;

    if (imageSource instanceof Blob) {
      originalSize = imageSource.size;
      img.src = URL.createObjectURL(imageSource);
    } else if (typeof imageSource === 'string') {
      originalSize = Math.round(imageSource.length * 0.75); // approx base64 size
      img.src = imageSource;
    }

    img.onload = () => {
      if (imageSource instanceof Blob) {
        URL.revokeObjectURL(img.src);
      }

      let sourceX = 0;
      let sourceY = 0;
      let sourceWidth = img.width;
      let sourceHeight = img.height;

      // If portrait aspect ratio (3:4) is forced, crop center
      if (forcePortrait) {
        const targetAspect = 3 / 4;
        const currentAspect = sourceWidth / sourceHeight;

        if (currentAspect > targetAspect) {
          // Source is wider than 3:4, crop sides
          const newWidth = sourceHeight * targetAspect;
          sourceX = (sourceWidth - newWidth) / 2;
          sourceWidth = newWidth;
        } else if (currentAspect < targetAspect) {
          // Source is taller than 3:4, crop top/bottom slightly
          const newHeight = sourceWidth / targetAspect;
          sourceY = (sourceHeight - newHeight) / 2;
          sourceHeight = newHeight;
        }
      }

      // Calculate output scaled dimensions
      let destWidth = sourceWidth;
      let destHeight = sourceHeight;

      if (destWidth > maxWidth || destHeight > maxHeight) {
        const ratio = Math.min(maxWidth / destWidth, maxHeight / destHeight);
        destWidth = Math.round(destWidth * ratio);
        destHeight = Math.round(destHeight * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = destWidth;
      canvas.height = destHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to create canvas 2D context'));
        return;
      }

      // Fill background with clean neutral white (for any transparent source images)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, destWidth, destHeight);

      // Smooth scaling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(
        img,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        destWidth,
        destHeight
      );

      // Convert to JPEG data URL
      const dataUrl = canvas.toDataURL('image/jpeg', quality);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to generate image blob'));
            return;
          }

          resolve({
            dataUrl,
            blob,
            originalSize: originalSize || blob.size,
            compressedSize: blob.size,
            width: destWidth,
            height: destHeight,
          });
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = (err) => {
      reject(new Error('Failed to load image for processing: ' + err));
    };
  });
}

/**
 * Format bytes to readable string (e.g., 245 KB, 1.2 MB)
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

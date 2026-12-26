/**
 * Detects whether a media cover image is widescreen (16:9 / 16:10 / 4:3 YouTube)
 * either by raw dimensions or by symmetric top/bottom letterbox bars inside a
 * square-padded Windows SMTC thumbnail (e.g. Chrome/Edge YouTube video thumbs).
 */
export function detectLetterboxWideFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): boolean {
  if (width < 16 || height < 16) return false;

  const xStart = Math.max(1, Math.floor(width * 0.08));
  const xEnd = Math.min(width - 1, Math.ceil(width * 0.92));
  const sampleCount = Math.max(1, xEnd - xStart);

  const isLetterboxRow = (y: number): boolean => {
    let sumLuma = 0;
    let sumAlpha = 0;
    let maxLuma = 0;
    let minLuma = 255;

    for (let x = xStart; x < xEnd; x++) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const a = rgba[idx + 3];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      sumLuma += luma;
      sumAlpha += a;
      if (luma > maxLuma) maxLuma = luma;
      if (luma < minLuma) minLuma = luma;
    }

    const avgAlpha = sumAlpha / sampleCount;
    if (avgAlpha < 20) return true; // transparent padding bar

    const avgLuma = sumLuma / sampleCount;
    const spread = maxLuma - minLuma;
    return avgLuma < 18 && spread < 26; // uniform near-black letterbox bar
  };

  let topBar = 0;
  while (topBar < height && isLetterboxRow(topBar)) {
    topBar++;
  }

  let bottomBar = 0;
  while (bottomBar < height - topBar && isLetterboxRow(height - 1 - bottomBar)) {
    bottomBar++;
  }

  const minBar = Math.floor(height * 0.08);
  if (topBar < minBar || bottomBar < minBar) return false;

  // Must be reasonably symmetric so dark top-only album covers stay 1:1.
  if (Math.abs(topBar - bottomBar) > Math.ceil(height * 0.12)) return false;

  const contentHeight = height - topBar - bottomBar;
  if (contentHeight < Math.floor(height * 0.35)) return false;

  return width / contentHeight >= 1.35;
}

export function detectWideArtwork(img: HTMLImageElement): boolean {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0) return false;

  // 1. Direct aspect ratio check (covers 16:9, 16:10, 3:2, and YouTube 4:3 hqdefault.jpg).
  if (nw / nh >= 1.25) return true;

  // 2. Canvas letterbox detection for 1:1 square-padded widescreen thumbnails.
  try {
    const sampleW = 64;
    const sampleH = Math.max(16, Math.round((nh / nw) * sampleW));
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    return detectLetterboxWideFromRgba(data, sampleW, sampleH);
  } catch {
    return false;
  }
}

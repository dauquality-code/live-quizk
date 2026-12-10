import type { SampleAndroidScreen } from '../data/sampleScreens';
import type { CropRegion } from '../types/overlay';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function cropCanvasIfNeeded(
  sourceCanvas: HTMLCanvasElement,
  crop?: CropRegion | null
): HTMLCanvasElement {
  if (!crop) return sourceCanvas;
  const sx = Math.max(0, Math.round(crop.x * sourceCanvas.width));
  const sy = Math.max(0, Math.round(crop.y * sourceCanvas.height));
  const sw = Math.max(40, Math.round(crop.w * sourceCanvas.width));
  const sh = Math.max(40, Math.round(crop.h * sourceCanvas.height));

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return out;
}

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh nguồn để quét.'));
    img.src = src;
  });
}

export async function captureSampleScreenToBase64(
  screen: SampleAndroidScreen,
  crop?: CropRegion | null
): Promise<{ imageBase64: string; mimeType: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý khung hình Canvas.');
  }

  // Background
  ctx.fillStyle = screen.category === 'photo' ? '#111315' : '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (screen.category === 'photo' && screen.imageUrl) {
    const img = await loadImageElement(screen.imageUrl);
    const scale = Math.min(canvas.width / img.width, (canvas.height - 260) / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (canvas.width - drawW) / 2;
    const dy = (canvas.height - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const finalCanvas = cropCanvasIfNeeded(canvas, crop);
    return {
      imageBase64: finalCanvas.toDataURL('image/jpeg', 0.9),
      mimeType: 'image/jpeg',
    };
  }

  // Crisp text rendering for OCR / Exam / Document screens
  ctx.fillStyle = '#F6F7F8';
  ctx.fillRect(0, 0, canvas.width, 128);
  ctx.fillStyle = '#101828';
  ctx.font = '600 30px sans-serif';
  ctx.fillText(screen.appHeader, 44, 82);

  let y = 180;
  if (screen.examBanner) {
    ctx.fillStyle = '#B45309';
    ctx.font = '700 24px sans-serif';
    const bannerLines = wrapCanvasText(ctx, screen.examBanner, canvas.width - 88);
    for (const line of bannerLines) {
      ctx.fillText(line, 44, y);
      y += 34;
    }
    y += 18;
  }

  if (screen.questions && screen.questions.length > 0) {
    for (const q of screen.questions) {
      ctx.fillStyle = '#101828';
      ctx.font = '700 28px sans-serif';
      ctx.fillText(`Câu ${q.number}`, 44, y);
      y += 38;

      ctx.fillStyle = '#1F2937';
      ctx.font = '400 25px sans-serif';
      const promptLines = wrapCanvasText(ctx, q.prompt, canvas.width - 88);
      for (const line of promptLines) {
        ctx.fillText(line, 44, y);
        y += 34;
      }
      y += 10;

      for (const choice of q.choices) {
        ctx.fillStyle = '#101828';
        ctx.font = '500 25px sans-serif';
        ctx.fillText(`${choice.key}. ${choice.text}`, 64, y);
        y += 36;
      }
      y += 28;
    }

    const finalCanvas = cropCanvasIfNeeded(canvas, crop);
    return {
      imageBase64: finalCanvas.toDataURL('image/png'),
      mimeType: 'image/png',
    };
  }

  if (screen.questionMeta) {
    ctx.fillStyle = '#475467';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(screen.questionMeta, 44, y);
    y += 56;
  }

  if (screen.heading) {
    ctx.fillStyle = '#101828';
    ctx.font = '700 34px sans-serif';
    const headingLines = wrapCanvasText(ctx, screen.heading, canvas.width - 88);
    for (const line of headingLines) {
      ctx.fillText(line, 44, y);
      y += 48;
    }
    y += 24;
  }

  if (screen.bodyParagraphs) {
    ctx.fillStyle = '#344054';
    ctx.font = '400 28px sans-serif';
    for (const para of screen.bodyParagraphs) {
      const lines = wrapCanvasText(ctx, para, canvas.width - 88);
      for (const line of lines) {
        ctx.fillText(line, 44, y);
        y += 40;
      }
      y += 22;
    }
  }

  if (screen.choices) {
    for (const choice of screen.choices) {
      ctx.fillStyle = '#F9FAFB';
      ctx.fillRect(44, y - 34, canvas.width - 88, 72);
      ctx.strokeStyle = '#D0D5DD';
      ctx.lineWidth = 2;
      ctx.strokeRect(44, y - 34, canvas.width - 88, 72);

      ctx.fillStyle = '#101828';
      ctx.font = '600 28px sans-serif';
      ctx.fillText(`${choice.key}.  ${choice.text}`, 68, y + 12);
      y += 94;
    }
  }

  const finalCanvas = cropCanvasIfNeeded(canvas, crop);
  return {
    imageBase64: finalCanvas.toDataURL('image/png'),
    mimeType: 'image/png',
  };
}

export async function captureImageDataUrlWithCrop(
  imageDataUrl: string,
  crop?: CropRegion | null
): Promise<{ imageBase64: string; mimeType: string }> {
  const img = await loadImageElement(imageDataUrl);
  const maxDim = 1440;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể xử lý ảnh tải lên.');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const finalCanvas = cropCanvasIfNeeded(canvas, crop);
  return {
    imageBase64: finalCanvas.toDataURL('image/jpeg', 0.9),
    mimeType: 'image/jpeg',
  };
}

export function captureVideoFrameToBase64(
  video: HTMLVideoElement,
  crop?: CropRegion | null
): { imageBase64: string; mimeType: string } {
  const vw = video.videoWidth || 720;
  const vh = video.videoHeight || 1280;
  const canvas = document.createElement('canvas');
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể trích xuất khung hình trực tiếp.');
  }
  ctx.drawImage(video, 0, 0, vw, vh);
  const finalCanvas = cropCanvasIfNeeded(canvas, crop);
  return {
    imageBase64: finalCanvas.toDataURL('image/jpeg', 0.9),
    mimeType: 'image/jpeg',
  };
}

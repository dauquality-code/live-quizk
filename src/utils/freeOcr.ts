import type { Worker } from 'tesseract.js';
import { cleanOcrText } from './freeAnswerEngine';

export interface FreeOcrOutput {
  text: string;
  confidence: number;
}

let cachedWorkerPromise: Promise<Worker> | null = null;
let progressListener: ((percent: number, statusLabel: string) => void) | null = null;

async function getReusableOcrWorker(): Promise<Worker> {
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('vie+eng', 1, {
        logger: (msg: { status?: string; progress?: number }) => {
          if (progressListener && typeof msg.progress === 'number') {
            const pct = Math.max(12, Math.min(96, Math.round(msg.progress * 100)));
            const label =
              msg.status === 'recognizing text'
                ? `Đang nhận diện chữ trên ảnh (${pct}%)...`
                : `Đang tải dữ liệu chữ miễn phí (${pct}%)...`;
            progressListener(pct, label);
          }
        },
      });
      return worker;
    })().catch((err) => {
      cachedWorkerPromise = null;
      throw err;
    });
  }
  return cachedWorkerPromise;
}

/**
 * Runs real on-device OCR using a single reusable Tesseract.js worker (100% free, zero API key).
 */
export async function runOnDeviceFreeOcr(
  imageDataUrl: string,
  onProgress?: (percent: number, statusLabel: string) => void,
  timeoutMs = 16000
): Promise<FreeOcrOutput> {
  progressListener = onProgress ?? null;
  onProgress?.(10, 'Đang khởi tạo bộ đọc chữ miễn phí...');

  try {
    const worker = await getReusableOcrWorker();
    const recognizePromise = worker.recognize(imageDataUrl);
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error('OCR_TIMEOUT')), timeoutMs);
    });

    const result = await Promise.race([recognizePromise, timeoutPromise]);
    onProgress?.(100, 'Hoàn tất nhận diện chữ');

    return {
      text: cleanOcrText(result.data.text || ''),
      confidence: Math.round(result.data.confidence || 0),
    };
  } finally {
    progressListener = null;
  }
}

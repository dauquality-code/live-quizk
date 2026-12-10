import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type ScanMode = 'solve' | 'ocr' | 'translate' | 'summarize';
const VALID_SCAN_MODES = new Set<ScanMode>(['solve', 'ocr', 'translate', 'summarize']);

const GEMINI_LENS_MODEL = 'gemini-4-hydrogen';

function hasValidGeminiApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes('MY_GEMINI_API_KEY'));
}

let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

interface AiLensStructuredOutput {
  answer: string;
  compactAnswer: string;
  extractedText?: string;
  explanation: string;
  detectedType: string;
  googleLensQuery?: string;
}

function buildAiModePrompt(mode: ScanMode): string {
  switch (mode) {
    case 'ocr':
      return 'Hãy đọc và trích xuất chính xác toàn bộ nội dung văn bản xuất hiện trong hình ảnh màn hình này. Trả về JSON đúng lược đồ.';
    case 'translate':
      return 'Hãy đọc toàn bộ văn bản trong hình ảnh màn hình này và dịch tự nhiên, chính xác sang tiếng Việt. Nếu là đoạn đọc hiểu tiếng Anh kèm câu hỏi, hãy dịch rõ cả ý chính và câu hỏi. Trả về JSON đúng lược đồ.';
    case 'summarize':
      return 'Hãy đọc hình ảnh màn hình này và tóm tắt nội dung quan trọng nhất thành 1-2 câu tiếng Việt ngắn gọn, rõ ý. Trả về JSON đúng lược đồ.';
    case 'solve':
    default:
      return [
        'Hãy phân tích kỹ toàn bộ hình ảnh màn hình Android này giống như trợ lý AI tích hợp Google Ống kính.',
        '- Nếu là bài đọc hiểu tiếng Anh, câu hỏi từ vựng theo ngữ cảnh hoặc trắc nghiệm: đọc kỹ ngữ cảnh đoạn văn, đối chiếu từng phương án A/B/C/D rồi chọn đáp án chính xác nhất.',
        '- Nếu là đề nhiều câu hỏi (ví dụ Câu 1, Câu 2): giải tất cả các câu nhìn thấy, đặt compactAnswer dạng siêu gọn như "1A 2C". Nếu chỉ có 1 câu trắc nghiệm (ví dụ đáp án B), đặt compactAnswer là "1B" và answer là "Đáp án B: <nội dung đáp án>".',
        '- Nếu là ảnh địa danh, vật thể hoặc kiến thức tổng hợp: nhận diện chính xác tên và giải thích ngắn gọn bằng tiếng Việt.',
        'Trả về JSON đúng lược đồ.',
      ].join('\n');
  }
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      const retryable = status === 0 || status >= 500;
      if (!retryable || attempt >= maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

interface TempImageEntry {
  buffer: Buffer;
  mimeType: string;
  expiresAt: number;
}

const TEMP_IMAGE_TTL_MS = 5 * 60 * 1000;
const MAX_TEMP_IMAGES = 25;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const tempImageStore = new Map<string, TempImageEntry>();

function pruneExpiredImages() {
  const now = Date.now();
  for (const [key, entry] of tempImageStore.entries()) {
    if (entry.expiresAt <= now) {
      tempImageStore.delete(key);
    }
  }
  while (tempImageStore.size > MAX_TEMP_IMAGES) {
    const oldestKey = tempImageStore.keys().next().value;
    if (oldestKey) tempImageStore.delete(oldestKey);
    else break;
  }
}

function getPublicBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'LensFloat/1.0 (Free Overlay Lookup)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

async function queryFreeDictionaryEn(word: string): Promise<{
  word: string;
  definition: string;
  synonyms: string[];
} | null> {
  const cleaned = word.trim().toLowerCase();
  if (!/^[a-z-]{2,32}$/.test(cleaned)) return null;

  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`;
  const entries = await fetchJsonWithTimeout<
    Array<{
      word?: string;
      meanings?: Array<{
        synonyms?: string[];
        definitions?: Array<{
          definition?: string;
          synonyms?: string[];
        }>;
      }>;
    }>
  >(url, 3800);

  if (!Array.isArray(entries) || entries.length === 0) return null;
  const defs: string[] = [];
  const syns = new Set<string>();

  for (const entry of entries) {
    for (const meaning of entry.meanings || []) {
      for (const s of meaning.synonyms || []) {
        if (s) syns.add(s);
      }
      for (const d of meaning.definitions || []) {
        if (d.definition) defs.push(d.definition);
        for (const s of d.synonyms || []) {
          if (s) syns.add(s);
        }
      }
    }
  }

  if (defs.length === 0) return null;
  return {
    word: entries[0]?.word || cleaned,
    definition: defs.slice(0, 2).join(' '),
    synonyms: Array.from(syns).slice(0, 12),
  };
}

async function queryFreeWikipedia(query: string, lang: 'vi' | 'en'): Promise<{
  title: string;
  extract: string;
  url: string;
} | null> {
  const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=1&utf8=1&format=json`;
  const searchData = await fetchJsonWithTimeout<{
    query?: { search?: Array<{ title?: string; snippet?: string }> };
  }>(searchUrl, 4000);

  const topHit = searchData?.query?.search?.[0];
  const topTitle = topHit?.title?.trim();
  if (!topTitle) return null;

  const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    topTitle
  )}`;
  const summary = await fetchJsonWithTimeout<{
    title?: string;
    extract?: string;
    content_urls?: { desktop?: { page?: string } };
  }>(summaryUrl, 4000);

  const fallbackSnippet = (topHit?.snippet || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .trim();

  const extract = (summary?.extract || fallbackSnippet).trim();
  if (!extract) return null;

  return {
    title: summary?.title || topTitle,
    extract,
    url:
      summary?.content_urls?.desktop?.page ||
      `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(topTitle.replace(/\s+/g, '_'))}`,
  };
}

async function queryFreeDuckDuckGo(query: string): Promise<{
  heading: string;
  abstract: string;
} | null> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
    query
  )}&format=json&no_html=1&skip_disambig=1`;
  const data = await fetchJsonWithTimeout<{
    Heading?: string;
    AbstractText?: string;
    Answer?: string;
    Definition?: string;
    RelatedTopics?: Array<{ Text?: string }>;
  }>(url, 3800);

  if (!data) return null;
  const text =
    data.Answer ||
    data.AbstractText ||
    data.Definition ||
    data.RelatedTopics?.[0]?.Text ||
    '';
  if (!text.trim()) return null;
  return {
    heading: data.Heading || query,
    abstract: text.trim(),
  };
}

async function translateFreeToVietnamese(text: string): Promise<string | null> {
  const snippet = text.trim().slice(0, 460);
  if (!snippet) return null;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    snippet
  )}&langpair=en|vi`;
  const data = await fetchJsonWithTimeout<{
    responseStatus?: number;
    responseData?: { translatedText?: string };
  }>(url, 4200);
  const translated = data?.responseData?.translatedText?.trim();
  if (!translated || translated.toUpperCase().includes('MYMEMORY WARNING')) {
    return null;
  }
  return translated;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      freeModeReady: true,
      aiReady: hasValidGeminiApiKey(),
    });
  });

  // Server-side Gemini AI Vision + Reading Comprehension Lens Analysis
  app.post('/api/lens/ai-analyze', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      imageBase64?: string;
      mimeType?: string;
      mode?: ScanMode;
    };

    const raw = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && ALLOWED_MIME_TYPES.has(body.mimeType)
        ? body.mimeType
        : 'image/jpeg';
    const mode: ScanMode =
      body.mode && VALID_SCAN_MODES.has(body.mode) ? body.mode : 'solve';

    if (!raw) {
      res.status(400).json({ error: 'Thiếu dữ liệu ảnh màn hình để AI phân tích.' });
      return;
    }

    const base64Body = raw.includes(',') ? raw.split(',')[1] : raw;
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'Kích thước ảnh không hợp lệ (tối đa 8MB).' });
      return;
    }

    if (!hasValidGeminiApiKey()) {
      res.status(503).json({
        error:
          'Chưa tìm thấy khóa GEMINI_API_KEY trên máy chủ. Hãy kiểm tra trong Settings > Secrets hoặc chuyển sang chế độ Miễn phí.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const imagePart = {
        inlineData: {
          mimeType,
          data: base64Body,
        },
      };
      const textPart = {
        text: buildAiModePrompt(mode),
      };

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_LENS_MODEL,
          contents: { parts: [imagePart, textPart] },
          config: {
            systemInstruction:
              'Bạn là trợ lý phân tích hình ảnh màn hình Google Ống kính cho người dùng Việt Nam. Luôn đọc kỹ văn bản tiếng Anh/Việt và ngữ cảnh trong ảnh, trả lời chuẩn xác, ngắn gọn bằng tiếng Việt (giữ nguyên thuật ngữ/đáp án tiếng Anh khi là bài đọc hiểu Anh văn). Không dài dòng.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                answer: {
                  type: Type.STRING,
                  description:
                    'Đáp án chính ngắn gọn, rõ ràng (ví dụ "Đáp án B: Present everywhere" hoặc "1A 2C").',
                },
                compactAnswer: {
                  type: Type.STRING,
                  description:
                    'Mã đáp án cực gọn cho khung nổi thu gọn (ví dụ "1B", "1A 2C", hoặc 1-3 từ ngắn).',
                },
                extractedText: {
                  type: Type.STRING,
                  description: 'Văn bản chính trích xuất được từ ảnh (tối đa 300 ký tự).',
                },
                explanation: {
                  type: Type.STRING,
                  description:
                    'Giải thích súc tích 1-2 câu bằng tiếng Việt nêu căn cứ từ hình ảnh.',
                },
                detectedType: {
                  type: Type.STRING,
                  description:
                    'Phân loại ngắn (ví dụ "Đọc hiểu Anh văn", "Trắc nghiệm Toán 12", "Nhận diện ảnh").',
                },
                googleLensQuery: {
                  type: Type.STRING,
                  description: 'Từ khóa tìm kiếm tối ưu nhất trên Google (tối đa 80 ký tự).',
                },
              },
              required: ['answer', 'compactAnswer', 'explanation', 'detectedType'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'AI không trả về nội dung phản hồi. Vui lòng thử quét lại.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<AiLensStructuredOutput>;
      const answer = typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
      const compactAnswer =
        typeof parsed.compactAnswer === 'string' && parsed.compactAnswer.trim()
          ? parsed.compactAnswer.trim()
          : answer.slice(0, 32);

      if (!answer) {
        res.status(502).json({
          error: 'Phản hồi AI thiếu đáp án hợp lệ. Vui lòng thử lại.',
        });
        return;
      }

      res.json({
        answer,
        compactAnswer,
        extractedText:
          typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '',
        explanation:
          typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
        detectedType:
          typeof parsed.detectedType === 'string' && parsed.detectedType.trim()
            ? parsed.detectedType.trim()
            : 'AI Ống kính',
        confidenceLabel: 'AI Ống kính · Gemini',
        googleLensQuery:
          typeof parsed.googleLensQuery === 'string' && parsed.googleLensQuery.trim()
            ? parsed.googleLensQuery.trim()
            : answer.slice(0, 80),
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 500;
      const errMsg = err instanceof Error ? err.message : String(err);

      if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(errMsg)) {
        res.status(403).json({
          error:
            'Khóa API AI không hợp lệ hoặc chưa đủ quyền. Vui lòng kiểm tra trong Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(errMsg)) {
        res.status(429).json({
          error:
            'AI tạm đạt giới hạn lượt gọi. Hãy thử lại sau vài giây hoặc chuyển sang chế độ Miễn phí.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: 'Không thể kết nối phản hồi AI lúc này. Vui lòng thử lại hoặc dùng chế độ Miễn phí.',
      });
    }
  });

  // Temporary public image host (auto-expires in 5m) so Google Lens uploadbyurl works with zero API key
  app.post('/api/lens/temp-image', (req: Request, res: Response) => {
    const body = (req.body || {}) as { imageBase64?: string; mimeType?: string };
    const raw = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && ALLOWED_MIME_TYPES.has(body.mimeType)
        ? body.mimeType
        : 'image/jpeg';

    if (!raw) {
      res.status(400).json({ error: 'Thiếu dữ liệu ảnh để tạo liên kết Google Ống kính.' });
      return;
    }

    const base64Body = raw.includes(',') ? raw.split(',')[1] : raw;
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
      res.status(400).json({ error: 'Kích thước ảnh không hợp lệ (tối đa 6MB).' });
      return;
    }

    pruneExpiredImages();
    const id = crypto.randomBytes(10).toString('hex');
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    tempImageStore.set(id, {
      buffer,
      mimeType,
      expiresAt: Date.now() + TEMP_IMAGE_TTL_MS,
    });

    const publicImageUrl = `${getPublicBaseUrl(req)}/api/lens/temp/${id}.${ext}`;
    const googleLensUrl = `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(
      publicImageUrl
    )}`;

    res.json({
      imageUrl: publicImageUrl,
      googleLensUrl,
      expiresInSeconds: Math.round(TEMP_IMAGE_TTL_MS / 1000),
    });
  });

  app.get('/api/lens/temp/:file', (req: Request, res: Response) => {
    const fileParam = String(req.params.file || '');
    const id = fileParam.split('.')[0];
    if (!/^[a-f0-9]{16,32}$/.test(id)) {
      res.status(404).send('Not found');
      return;
    }
    const entry = tempImageStore.get(id);
    if (!entry || entry.expiresAt <= Date.now()) {
      tempImageStore.delete(id);
      res.status(404).send('Expired');
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(entry.buffer);
  });

  // Zero-API Free Lookup Endpoint (Wikipedia VI/EN + DuckDuckGo Instant Answer + Free Translation)
  app.post('/api/lens/free-search', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      query?: string;
      extractedText?: string;
      mode?: ScanMode;
    };
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 220) : '';
    const extractedText =
      typeof body.extractedText === 'string' ? body.extractedText.trim().slice(0, 1500) : '';
    const mode: ScanMode =
      body.mode && VALID_SCAN_MODES.has(body.mode) ? body.mode : 'solve';

    if (!query && !extractedText) {
      res.json({
        found: false,
        answer: '',
        explanation: '',
        source: 'none',
      });
      return;
    }

    if (mode === 'translate') {
      const translated = await translateFreeToVietnamese(extractedText || query);
      if (translated) {
        res.json({
          found: true,
          answer: translated,
          explanation: 'Dịch tự động miễn phí (không cần API key).',
          source: 'Dịch miễn phí',
        });
        return;
      }
    }

    const searchTarget = query || extractedText.slice(0, 120);
    const isSingleEnWord = /^[a-zA-Z-]{2,32}$/.test(searchTarget.trim());

    const [dictEn, wikiVi, wikiEn, ddg] = await Promise.all([
      isSingleEnWord ? queryFreeDictionaryEn(searchTarget) : Promise.resolve(null),
      queryFreeWikipedia(searchTarget, 'vi'),
      queryFreeWikipedia(searchTarget, 'en'),
      queryFreeDuckDuckGo(searchTarget),
    ]);

    if (dictEn) {
      const translatedDef = await translateFreeToVietnamese(dictEn.definition.slice(0, 260));
      res.json({
        found: true,
        answer: dictEn.word,
        definition: dictEn.definition,
        synonyms: dictEn.synonyms,
        explanation: translatedDef
          ? `${translatedDef} (${dictEn.definition.slice(0, 160)})`
          : dictEn.definition.slice(0, 280),
        source: 'Từ điển Anh miễn phí',
      });
      return;
    }

    if (wikiVi) {
      res.json({
        found: true,
        answer: wikiVi.title,
        explanation: wikiVi.extract.slice(0, 280),
        source: 'Wikipedia Tiếng Việt',
        sourceUrl: wikiVi.url,
      });
      return;
    }

    if (ddg) {
      const translatedAbstract = await translateFreeToVietnamese(ddg.abstract.slice(0, 260));
      res.json({
        found: true,
        answer: ddg.heading,
        definition: ddg.abstract.slice(0, 280),
        explanation: translatedAbstract || ddg.abstract.slice(0, 280),
        source: 'Tra cứu nhanh miễn phí',
      });
      return;
    }

    if (wikiEn) {
      const translatedExtract = await translateFreeToVietnamese(wikiEn.extract.slice(0, 260));
      res.json({
        found: true,
        answer: wikiEn.title,
        definition: wikiEn.extract.slice(0, 280),
        explanation: translatedExtract || wikiEn.extract.slice(0, 280),
        source: 'Wikipedia',
        sourceUrl: wikiEn.url,
      });
      return;
    }

    res.json({
      found: false,
      answer: '',
      explanation: '',
      source: 'none',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LensFloat server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

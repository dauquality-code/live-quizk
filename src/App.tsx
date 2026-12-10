import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crop,
  Maximize2,
  ShieldCheck,
  StopCircle,
} from 'lucide-react';
import { AndroidExportPanel } from './components/AndroidExportPanel';
import { AndroidStage } from './components/AndroidStage';
import { AnswerBoxCustomizer } from './components/AnswerBoxCustomizer';
import { HistoryPanel } from './components/HistoryPanel';
import { IconCustomizer } from './components/IconCustomizer';
import { TopBar, type StudioTab } from './components/TopBar';
import {
  INITIAL_SEED_HISTORY,
  SAMPLE_ANDROID_SCREENS,
} from './data/sampleScreens';
import type {
  AnswerBoxConfig,
  AnswerEngine,
  CropRegion,
  FloatingIconConfig,
  LensResult,
  OverlayPreset,
  PersistedStudioState,
  ScanMode,
} from './types/overlay';
import {
  buildGoogleLensUrls,
  cleanOcrText,
  extractSmartSearchQuery,
  matchMultipleChoiceByDefinition,
  solveMathFromText,
  summarizeTextLocally,
} from './utils/freeAnswerEngine';
import { runOnDeviceFreeOcr } from './utils/freeOcr';
import {
  DEFAULT_BOX_CONFIG,
  DEFAULT_ICON_CONFIG,
  FULL_SCREEN_CROP,
  applyPreset,
  getBoxAnchorPosition,
} from './utils/overlayLogic';
import {
  captureSampleScreenToBase64,
  captureVideoFrameToBase64,
} from './utils/screenCapture';

const STORAGE_KEY = 'lensfloat_android_studio_v2';

const SCAN_MODES: Array<{ id: ScanMode; label: string }> = [
  { id: 'solve', label: 'Giải nhanh' },
  { id: 'ocr', label: 'Trích xuất chữ' },
  { id: 'translate', label: 'Dịch Việt' },
  { id: 'summarize', label: 'Tóm tắt' },
];

const ANSWER_ENGINES: Array<{ id: AnswerEngine; label: string }> = [
  { id: 'ai', label: 'AI Ống kính' },
  { id: 'free', label: 'Miễn phí' },
];

const MOBILE_TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'icon', label: 'Biểu tượng' },
  { id: 'box', label: 'Khung đáp án' },
  { id: 'history', label: 'Lịch sử' },
  { id: 'android', label: 'Android' },
];

function loadInitialState(): PersistedStudioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        iconConfig: DEFAULT_ICON_CONFIG,
        boxConfig: DEFAULT_BOX_CONFIG,
        scanMode: 'solve',
        answerEngine: 'ai',
        activePresetId: 'stealth-exam',
        history: INITIAL_SEED_HISTORY,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedStudioState>;
    return {
      iconConfig: {
        ...DEFAULT_ICON_CONFIG,
        ...(parsed.iconConfig || {}),
        borderWidth: 0,
      },
      boxConfig: { ...DEFAULT_BOX_CONFIG, ...(parsed.boxConfig || {}) },
      scanMode: parsed.scanMode || 'solve',
      answerEngine: parsed.answerEngine === 'free' ? 'free' : 'ai',
      activePresetId:
        parsed.activePresetId !== undefined ? parsed.activePresetId : 'stealth-exam',
      history:
        Array.isArray(parsed.history) && parsed.history.length > 0
          ? parsed.history
          : INITIAL_SEED_HISTORY,
    };
  } catch {
    return {
      iconConfig: DEFAULT_ICON_CONFIG,
      boxConfig: DEFAULT_BOX_CONFIG,
      scanMode: 'solve',
      answerEngine: 'ai',
      activePresetId: 'stealth-exam',
      history: INITIAL_SEED_HISTORY,
    };
  }
}

export default function App() {
  const [initial] = useState<PersistedStudioState>(() => loadInitialState());

  const [activeTab, setActiveTab] = useState<StudioTab>('icon');
  const [iconConfig, setIconConfig] = useState<FloatingIconConfig>(initial.iconConfig);
  const [boxConfig, setBoxConfig] = useState<AnswerBoxConfig>(initial.boxConfig);
  const [scanMode, setScanMode] = useState<ScanMode>(initial.scanMode);
  const [answerEngine, setAnswerEngine] = useState<AnswerEngine>(
    initial.answerEngine ?? 'ai'
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initial.activePresetId
  );
  const [history, setHistory] = useState<LensResult[]>(initial.history);
  const [currentResult, setCurrentResult] = useState<LensResult | null>(
    initial.history[0] ?? null
  );

  // Screen source state
  const [selectedScreenId, setSelectedScreenId] = useState<string>(
    SAMPLE_ANDROID_SCREENS[0].id
  );
  const [liveStreamMode, setLiveStreamMode] = useState<'none' | 'screen'>('none');
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Crop & Scan state (default: full screen via phone permission)
  const [cropMode, setCropMode] = useState(false);
  const [cropRegion, setCropRegion] = useState<CropRegion>({
    ...FULL_SCREEN_CROP,
  });
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatusText, setScanStatusText] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const activeScreen =
    SAMPLE_ANDROID_SCREENS.find((s) => s.id === selectedScreenId) ??
    SAMPLE_ANDROID_SCREENS[0];

  // Persist user customizations & history in localStorage
  useEffect(() => {
    try {
      const payload: PersistedStudioState = {
        iconConfig,
        boxConfig,
        scanMode,
        answerEngine,
        activePresetId,
        history: history.slice(0, 30),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [iconConfig, boxConfig, scanMode, answerEngine, activePresetId, history]);

  const stopLiveStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLiveStreamMode('none');
  }, []);

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const requestFullScreenPermission = async () => {
    setMediaError(null);
    stopLiveStream();
    setCropMode(false);
    setCropRegion({ ...FULL_SCREEN_CROP });
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
        } as MediaTrackConstraints,
        audio: false,
      });

      mediaStreamRef.current = stream;
      setLiveStreamMode('screen');

      const firstTrack = stream.getVideoTracks()[0];
      if (firstTrack) {
        firstTrack.onended = () => stopLiveStream();
      }

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setMediaError(
        'Trình duyệt hiện tại chưa cho cấp quyền chụp toàn màn hình trực tiếp. Khi cài trên Android (tab Xuất Android), ứng dụng sẽ xin quyền MediaProjection để tự chụp toàn màn hình 100%.'
      );
    }
  };

  const handleSelectSampleScreen = (screenId: string) => {
    setMediaError(null);
    stopLiveStream();
    setSelectedScreenId(screenId);
  };

  const handleUpdateIcon = (patch: Partial<FloatingIconConfig>) => {
    setActivePresetId(null);
    setIconConfig((prev) => ({ ...prev, ...patch, borderWidth: 0 }));
  };

  const handleUpdateBox = (patch: Partial<AnswerBoxConfig>) => {
    setActivePresetId(null);
    setBoxConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (preset: OverlayPreset) => {
    const { iconConfig: nextIcon, boxConfig: nextBox } = applyPreset(
      iconConfig,
      boxConfig,
      preset
    );
    setIconConfig({ ...nextIcon, borderWidth: 0 });
    setBoxConfig(nextBox);
    setActivePresetId(preset.id);
  };

  const handleAnchorBox = (anchor: 'top' | 'middle' | 'bottom') => {
    const pos = getBoxAnchorPosition(anchor, boxConfig);
    setBoxConfig((prev) => ({ ...prev, x: pos.x, y: pos.y, visible: true }));
  };

  // === Core Scan Action (AI Lens or Free Zero-API Pipeline + 1-Tap Google Lens) ===
  const handleTriggerScan = useCallback(async () => {
    if (isScanning) return;
    setIsScanning(true);
    setScanError(null);
    setScanProgress(15);
    setScanStatusText('...(t1)');
    setBoxConfig((prev) => ({ ...prev, visible: true, collapsed: false }));

    try {
      let captured: { imageBase64: string; mimeType: string };
      let sourceTitle = activeScreen.title;
      const activeCrop = cropMode ? cropRegion : null;
      const isSampleMode = liveStreamMode === 'none';

      if (liveStreamMode !== 'none' && videoRef.current) {
        captured = captureVideoFrameToBase64(videoRef.current, activeCrop);
        sourceTitle = 'Chụp màn hình trực tiếp';
      } else {
        captured = await captureSampleScreenToBase64(activeScreen, activeCrop);
      }

      // Step 1: Create temporary public image link for direct 1-tap Google Lens uploadbyurl
      const tempImgPromise = fetch('/api/lens/temp-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: captured.imageBase64,
          mimeType: captured.mimeType,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{
        imageUrl?: string;
        googleLensUrl?: string;
      } | null>;

      // === PATH A: Server-Side AI Lens Response (Gemini 4 Hydrogen) ===
      if (answerEngine === 'ai') {
        setScanProgress(42);
        setScanStatusText('Đang phân tích bằng AI Ống kính...');

        const aiResp = await fetch('/api/lens/ai-analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: captured.imageBase64,
            mimeType: captured.mimeType,
            mode: scanMode,
          }),
        });

        const aiData = (await aiResp.json().catch(() => ({}))) as {
          error?: string;
          answer?: string;
          compactAnswer?: string;
          extractedText?: string;
          explanation?: string;
          detectedType?: string;
          confidenceLabel?: string;
          googleLensQuery?: string;
        };

        if (!aiResp.ok || !aiData.answer) {
          throw new Error(
            aiData.error ||
              'Không thể nhận phản hồi AI lúc này. Hãy thử lại hoặc chuyển sang chế độ Miễn phí.'
          );
        }

        const tempImgData = await tempImgPromise;
        const lensLinks = buildGoogleLensUrls(
          aiData.googleLensQuery || aiData.answer,
          tempImgData?.imageUrl
        );

        const newResult: LensResult = {
          id: `scan-${Date.now()}`,
          timestamp: Date.now(),
          sourceTitle,
          mode: scanMode,
          answer: aiData.answer,
          compactAnswer: aiData.compactAnswer || aiData.answer,
          extractedText: aiData.extractedText || '',
          explanation: aiData.explanation || '',
          detectedType: aiData.detectedType || 'AI Ống kính',
          confidenceLabel: aiData.confidenceLabel || 'AI Ống kính · Gemini',
          googleLensQuery: aiData.googleLensQuery || aiData.answer,
          googleLensImageUrl: tempImgData?.googleLensUrl || lensLinks.lensUrl,
        };

        setScanProgress(100);
        setCurrentResult(newResult);
        setHistory((prev) => [newResult, ...prev].slice(0, 30));
        return;
      }

      // === PATH B: 100% Free Zero-API Pipeline ===
      let extractedText = '';
      let ocrConfidence = 0;

      const isPurePhotoSample = isSampleMode && activeScreen.category === 'photo';
      const canonicalSampleText =
        isSampleMode && activeScreen.category !== 'photo'
          ? activeScreen.questions && activeScreen.questions.length > 0
            ? cleanOcrText(
                activeScreen.questions
                  .map(
                    (q) =>
                      `Câu ${q.number}: ${q.prompt}\n` +
                      q.choices.map((c) => `${c.key}. ${c.text}`).join('\n')
                  )
                  .join('\n\n')
              )
            : cleanOcrText(
                [
                  activeScreen.heading || '',
                  ...(activeScreen.bodyParagraphs || []),
                  ...(activeScreen.choices?.map((c) => `${c.key}. ${c.text}`) || []),
                ]
                  .filter(Boolean)
                  .join('\n')
              )
          : '';

      if (!isPurePhotoSample) {
        try {
          const ocrRes = await runOnDeviceFreeOcr(
            captured.imageBase64,
            (pct, label) => {
              setScanProgress(Math.round(pct * 0.72));
              setScanStatusText(label);
            },
            14000
          );
          extractedText = canonicalSampleText || ocrRes.text;
          ocrConfidence = ocrRes.confidence;
        } catch {
          if (canonicalSampleText) {
            extractedText = canonicalSampleText;
            ocrConfidence = 95;
          }
        }
      } else {
        setScanProgress(58);
        setScanStatusText('Đang tạo liên kết Google Ống kính & tra cứu ảnh...');
      }

      const tempImgData = await tempImgPromise;
      const fallbackPhotoQuery = isPurePhotoSample
        ? activeScreen.visualSubject || activeScreen.title
        : '';
      const smartQuery = extractSmartSearchQuery(extractedText, fallbackPhotoQuery);
      const lensLinks = buildGoogleLensUrls(
        smartQuery || extractedText,
        tempImgData?.imageUrl
      );

      setScanProgress(84);
      setScanStatusText('Đang tra cứu đáp án miễn phí...');

      // Step 3: Local deterministic math solver (instant, 100% offline)
      const localMath =
        scanMode === 'solve' && extractedText
          ? solveMathFromText(extractedText)
          : null;

      let finalAnswer = '';
      let compactAnswer = '';
      let finalExplanation = '';
      let detectedType = isPurePhotoSample ? 'Ảnh thị giác' : 'OCR miễn phí';
      let confidenceLabel =
        ocrConfidence >= 75 ? 'OCR miễn phí · Rõ nét' : 'Miễn phí · Không cần API';

      if (localMath) {
        finalAnswer = localMath.answer;
        compactAnswer = localMath.compactAnswer || localMath.answer;
        finalExplanation = localMath.explanation;
        detectedType = localMath.detectedType;
        confidenceLabel = 'Giải trực tiếp · Không API';
      } else if (scanMode === 'ocr' && extractedText) {
        finalAnswer = extractedText.split('\n')[0] || extractedText.slice(0, 140);
        compactAnswer = finalAnswer.slice(0, 32);
        finalExplanation = `Đã trích xuất ${extractedText.length} ký tự trực tiếp trên máy mà không cần API key.`;
        detectedType = 'Trích xuất chữ (OCR)';
      } else if (scanMode === 'summarize' && extractedText) {
        finalAnswer = summarizeTextLocally(extractedText);
        compactAnswer = finalAnswer.slice(0, 36);
        finalExplanation = 'Tóm tắt trực tiếp trên thiết bị (miễn phí, không cần API).';
        detectedType = 'Tóm tắt nhanh';
      } else if (smartQuery || extractedText) {
        // Query free zero-API Dictionary + Wikipedia + DuckDuckGo + MyMemory endpoint
        const lookupResp = await fetch('/api/lens/free-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: smartQuery,
            extractedText,
            mode: scanMode,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null) as {
          found?: boolean;
          answer?: string;
          explanation?: string;
          definition?: string;
          synonyms?: string[];
          source?: string;
        } | null;

        if (lookupResp?.found && lookupResp.answer) {
          const vocabMatch =
            scanMode === 'solve' && extractedText
              ? matchMultipleChoiceByDefinition(
                  extractedText,
                  [lookupResp.definition || '', lookupResp.explanation || ''].join(' '),
                  lookupResp.synonyms || []
                )
              : null;

          if (vocabMatch) {
            finalAnswer = vocabMatch.answer;
            compactAnswer = vocabMatch.compactAnswer;
            finalExplanation =
              lookupResp.explanation ||
              `Từ "${smartQuery}" đồng nghĩa với "${vocabMatch.choiceText}".`;
            detectedType = 'Đọc hiểu Anh văn (Miễn phí)';
            confidenceLabel = 'Từ điển miễn phí · Không API';
          } else {
            finalAnswer = lookupResp.answer;
            compactAnswer = lookupResp.answer.slice(0, 36);
            finalExplanation = lookupResp.explanation || '';
            detectedType = lookupResp.source || 'Tra cứu miễn phí';
            confidenceLabel = 'Miễn phí · Không cần API';
          }
        } else if (extractedText) {
          finalAnswer = extractedText.split('\n')[0] || extractedText.slice(0, 140);
          compactAnswer = finalAnswer.slice(0, 32);
          finalExplanation =
            'Đã nhận diện văn bản miễn phí. Nhấn "Mở Google Ống kính" bên dưới để xem đầy đủ đáp án từ Google.';
          detectedType = 'Văn bản OCR';
        } else {
          finalAnswer = 'Đã chụp ảnh sẵn sàng gửi qua Google Ống kính';
          compactAnswer = 'Mở Ống kính';
          finalExplanation =
            'Ảnh không chứa chữ rõ ràng. Nhấn "Mở Google Ống kính" ngay bên dưới để Google nhận diện vật thể trực tiếp không cần API.';
          detectedType = 'Tìm kiếm hình ảnh';
        }
      } else {
        finalAnswer = 'Đã chụp ảnh sẵn sàng gửi qua Google Ống kính';
        compactAnswer = 'Mở Ống kính';
        finalExplanation =
          'Nhấn "Mở Google Ống kính" bên dưới để truy vấn trực tiếp hình ảnh vừa chụp mà không cần API key.';
        detectedType = 'Google Ống kính trực tiếp';
      }

      const newResult: LensResult = {
        id: `scan-${Date.now()}`,
        timestamp: Date.now(),
        sourceTitle,
        mode: scanMode,
        answer: finalAnswer,
        compactAnswer: compactAnswer || finalAnswer,
        extractedText:
          extractedText ||
          (isPurePhotoSample ? activeScreen.photoCaption || activeScreen.title : ''),
        explanation: finalExplanation,
        detectedType,
        confidenceLabel,
        googleLensQuery: smartQuery || finalAnswer,
        googleLensImageUrl: tempImgData?.googleLensUrl || lensLinks.lensUrl,
      };

      setScanProgress(100);
      setCurrentResult(newResult);
      setHistory((prev) => [newResult, ...prev].slice(0, 30));
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể hoàn tất quét ảnh. Vui lòng thử lại.';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  }, [
    isScanning,
    activeScreen,
    cropMode,
    cropRegion,
    liveStreamMode,
    scanMode,
    answerEngine,
  ]);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F6F7F8] text-[#101828]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickScan={handleTriggerScan}
        isScanning={isScanning}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-4 lg:py-5">
        {/* Compact Intro + Engine & Mode Bar */}
        <section className="mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E4E7EC]">
          <div className="max-w-xl">
            <h1
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#101828] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Ống kính đáp án nổi cho màn hình Android
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              Chạm biểu tượng nổi để quét toàn màn hình: phản hồi đáp án chuẩn xác bằng AI (đọc hiểu Anh văn, Toán, ảnh) hoặc chế độ Miễn phí, kèm mở trực tiếp Google Ống kính.
            </p>
          </div>

          {/* Answer Engine + Scan Mode Controls */}
          <div className="flex flex-wrap items-end gap-3 shrink-0">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#667085]">
                Nguồn phản hồi
              </span>
              <div
                role="group"
                aria-label="Nguồn phản hồi đáp án"
                className="inline-flex items-center gap-1 p-1 bg-white border border-[#E4E7EC] rounded-xl"
              >
                {ANSWER_ENGINES.map((engine) => {
                  const active = answerEngine === engine.id;
                  return (
                    <button
                      key={engine.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setAnswerEngine(engine.id);
                        setScanError(null);
                      }}
                      className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#111315] text-white'
                          : 'text-[#475467] hover:text-[#101828] hover:bg-[#F2F4F7]'
                      }`}
                    >
                      {engine.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#667085]">
                Chế độ trả kết quả Ống kính
              </span>
              <div
                role="group"
                aria-label="Chế độ quét Ống kính"
                className="inline-flex items-center gap-1 p-1 bg-white border border-[#E4E7EC] rounded-xl"
              >
                {SCAN_MODES.map((mode) => {
                  const active = scanMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setScanMode(mode.id)}
                      className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#111315] text-white'
                          : 'text-[#475467] hover:text-[#101828] hover:bg-[#F2F4F7]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Primary 2-Column Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN: Sticky Interactive Android Live Screen Stage */}
          <div className="lg:col-span-5 xl:col-span-5 lg:sticky lg:top-[72px] flex flex-col items-center space-y-4">
            {/* Interactive Android Frame (immediately visible above the fold) */}
            <AndroidStage
              activeScreen={activeScreen}
              liveStreamMode={liveStreamMode}
              videoRef={videoRef}
              iconConfig={iconConfig}
              boxConfig={boxConfig}
              currentResult={currentResult}
              isScanning={isScanning}
              scanStatusText={scanStatusText}
              scanProgress={scanProgress}
              scanError={scanError}
              cropMode={cropMode}
              cropRegion={cropRegion}
              onUpdateCropRegion={setCropRegion}
              onMoveIcon={(x, y) => setIconConfig((prev) => ({ ...prev, x, y }))}
              onMoveBox={(x, y) => setBoxConfig((prev) => ({ ...prev, x, y }))}
              onResizeBox={(width, maxHeight) =>
                setBoxConfig((prev) => ({ ...prev, width, maxHeight }))
              }
              onToggleCollapseBox={() =>
                setBoxConfig((prev) => ({ ...prev, collapsed: !prev.collapsed }))
              }
              onHideBox={() => setBoxConfig((prev) => ({ ...prev, visible: false }))}
              onShowBox={() => setBoxConfig((prev) => ({ ...prev, visible: true }))}
              onTriggerScan={handleTriggerScan}
            />

            {/* Compact Full-Screen Permission & Screen Source Toolbar below Android frame */}
            <div className="w-full max-w-[376px] pt-3 border-t border-[#E4E7EC] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#344054]">
                  Vùng quét mặc định
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 bg-[#F2F4F7] rounded-lg">
                  <button
                    type="button"
                    aria-pressed={!cropMode}
                    onClick={() => {
                      setCropMode(false);
                      setCropRegion({ ...FULL_SCREEN_CROP });
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      !cropMode
                        ? 'bg-white text-[#101828] shadow-xs'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    <Maximize2 className="w-3 h-3" aria-hidden="true" />
                    <span>Toàn màn hình</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={cropMode}
                    onClick={() => {
                      setCropMode(true);
                      if (cropRegion.w >= 0.99 && cropRegion.h >= 0.99) {
                        setCropRegion({ x: 0.08, y: 0.14, w: 0.84, h: 0.44 });
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      cropMode
                        ? 'bg-white text-[#101828] shadow-xs'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    <Crop className="w-3 h-3" aria-hidden="true" />
                    <span>Chọn vùng</span>
                  </button>
                </div>
              </div>

              {/* Phone Full-Screen Capture Permission Button */}
              <div>
                {liveStreamMode === 'screen' ? (
                  <button
                    type="button"
                    onClick={stopLiveStream}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#FEF3F2] text-[#B42318] border border-[#FECDCA] rounded-lg whitespace-nowrap"
                  >
                    <StopCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Đang quét toàn màn hình · Dừng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={requestFullScreenPermission}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#111315] text-white rounded-lg hover:bg-[#272A2E] transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cấp quyền quét toàn màn hình ĐT</span>
                  </button>
                )}
              </div>

              {/* Sample Android Screen Switcher */}
              <div className="grid grid-cols-2 gap-1.5">
                {SAMPLE_ANDROID_SCREENS.map((screen) => {
                  const isActive =
                    liveStreamMode === 'none' && selectedScreenId === screen.id;
                  return (
                    <button
                      key={screen.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleSelectSampleScreen(screen.id)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border text-left truncate transition-colors ${
                        isActive
                          ? 'bg-[#111315] text-white border-[#111315]'
                          : 'bg-white text-[#475467] border-[#E4E7EC] hover:border-[#98A2B3] hover:text-[#101828]'
                      }`}
                    >
                      {screen.title}
                    </button>
                  );
                })}
              </div>

              {mediaError && (
                <p role="alert" className="text-xs text-[#B42318]">
                  {mediaError}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Customization Studio & Android Export Panel */}
          <div className="lg:col-span-7 xl:col-span-7">
            {/* Mobile Section Switcher (visible on < md where top nav links are hidden) */}
            <div
              role="tablist"
              aria-label="Mục tùy chỉnh"
              className="md:hidden mb-4 grid grid-cols-4 gap-1 p-1 bg-white border border-[#E4E7EC] rounded-xl"
            >
              {MOBILE_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[42px] px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-[#111315] text-white'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Single-Elevation Crisp Studio Panel */}
            <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5 sm:p-6">

              {activeTab === 'icon' && (
                <IconCustomizer
                  config={iconConfig}
                  onChange={handleUpdateIcon}
                  onResetIcon={() => setIconConfig(DEFAULT_ICON_CONFIG)}
                />
              )}

              {activeTab === 'box' && (
                <AnswerBoxCustomizer
                  config={boxConfig}
                  activePresetId={activePresetId}
                  onChange={handleUpdateBox}
                  onSelectPreset={handleSelectPreset}
                  onAnchorPosition={handleAnchorBox}
                  onResetBox={() => {
                    setBoxConfig(DEFAULT_BOX_CONFIG);
                    setActivePresetId('amoled-mono');
                  }}
                />
              )}

              {activeTab === 'history' && (
                <HistoryPanel
                  history={history}
                  activeResultId={currentResult?.id ?? null}
                  onSelectResult={(result) => {
                    setCurrentResult(result);
                    setScanError(null);
                    setBoxConfig((prev) => ({
                      ...prev,
                      visible: true,
                      collapsed: false,
                    }));
                  }}
                  onDeleteResult={(id) => {
                    setHistory((prev) => prev.filter((item) => item.id !== id));
                    if (currentResult?.id === id) {
                      setCurrentResult(null);
                    }
                  }}
                  onClearHistory={() => {
                    setHistory([]);
                    setCurrentResult(null);
                  }}
                />
              )}

              {activeTab === 'android' && (
                <AndroidExportPanel
                  iconConfig={iconConfig}
                  boxConfig={boxConfig}
                  scanMode={scanMode}
                  onImportConfig={(iconPatch, boxPatch, mode) => {
                    setIconConfig((prev) => ({ ...prev, ...iconPatch }));
                    setBoxConfig((prev) => ({ ...prev, ...boxPatch }));
                    if (mode) setScanMode(mode);
                    setActivePresetId(null);
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

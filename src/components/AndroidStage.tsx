import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  RefreshCw,
  X,
} from 'lucide-react';
import type { SampleAndroidScreen } from '../data/sampleScreens';
import type {
  AnswerBoxConfig,
  CropRegion,
  FloatingIconConfig,
  LensResult,
} from '../types/overlay';
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  clamp,
  clampBoxDimensions,
  clampBoxPosition,
  clampIconPosition,
  hexToRgba,
} from '../utils/overlayLogic';
import { MonochromeIconSvg } from './MonochromeIconSvg';

interface AndroidStageProps {
  activeScreen: SampleAndroidScreen;
  liveStreamMode: 'none' | 'screen';
  videoRef: React.RefObject<HTMLVideoElement | null>;
  iconConfig: FloatingIconConfig;
  boxConfig: AnswerBoxConfig;
  currentResult: LensResult | null;
  isScanning: boolean;
  scanStatusText: string;
  scanProgress: number;
  scanError: string | null;
  cropMode: boolean;
  cropRegion: CropRegion;
  onUpdateCropRegion: (region: CropRegion) => void;
  onMoveIcon: (x: number, y: number) => void;
  onMoveBox: (x: number, y: number) => void;
  onResizeBox: (width: number, maxHeight: number) => void;
  onToggleCollapseBox: () => void;
  onHideBox: () => void;
  onShowBox: () => void;
  onTriggerScan: () => void;
}

export const AndroidStage: React.FC<AndroidStageProps> = ({
  activeScreen,
  liveStreamMode,
  videoRef,
  iconConfig,
  boxConfig,
  currentResult,
  isScanning,
  scanStatusText,
  scanProgress,
  scanError,
  cropMode,
  cropRegion,
  onUpdateCropRegion,
  onMoveIcon,
  onMoveBox,
  onResizeBox,
  onToggleCollapseBox,
  onHideBox,
  onShowBox,
  onTriggerScan,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: STAGE_WIDTH, height: STAGE_HEIGHT });
  const [copiedId, setCopiedId] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  // Drag state for monochrome floating icon (distinguishes tap vs drag)
  const iconDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Drag state for floating answer box (distinguishes 1-tap to hide vs drag to move)
  const boxDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Resize state for floating answer box
  const boxResizeRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Drag state for crop region
  const cropDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    mode: 'move' | 'resize';
    origW: number;
    origH: number;
  } | null>(null);

  const getStageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect();
    return {
      width: rect?.width || STAGE_WIDTH,
      height: rect?.height || STAGE_HEIGHT,
    };
  };

  // --- Floating Monochrome Icon Pointer Handlers ---
  const handleIconPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    iconDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: iconConfig.x,
      origY: iconConfig.y,
      moved: false,
    };
  };

  const handleIconPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = iconDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;
    if (Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      const { width, height } = getStageSize();
      const clamped = clampIconPosition(
        state.origX + dx,
        state.origY + dy,
        iconConfig.size,
        width,
        height,
        false
      );
      onMoveIcon(clamped.x, clamped.y);
    }
  };

  const handleIconPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = iconDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    iconDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }

    if (state.moved) {
      if (iconConfig.snapToEdge) {
        const { width, height } = getStageSize();
        const snapped = clampIconPosition(
          iconConfig.x,
          iconConfig.y,
          iconConfig.size,
          width,
          height,
          true
        );
        onMoveIcon(snapped.x, snapped.y);
      }
    } else {
      onTriggerScan();
    }
  };

  // --- Floating Answer Box Drag & 1-Tap-to-Hide Handlers ---
  const handleBoxDragStart = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    boxDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: boxConfig.x,
      origY: boxConfig.y,
      moved: false,
    };
  };

  const handleBoxDragMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = boxDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;
    if (Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      const { width, height } = getStageSize();
      const clamped = clampBoxPosition(
        state.origX + dx,
        state.origY + dy,
        boxConfig.width,
        boxConfig.collapsed ? 38 : boxConfig.maxHeight,
        width,
        height
      );
      onMoveBox(clamped.x, clamped.y);
    }
  };

  const handleBoxDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    const state = boxDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    boxDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!state.moved) {
      onHideBox();
    }
  };

  // --- Floating Answer Box Resize Handlers ---
  const handleBoxResizeStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    boxResizeRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: boxConfig.width,
      origH: boxConfig.maxHeight,
    };
  };

  const handleBoxResizeMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = boxResizeRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;
    const { width, height } = getStageSize();
    const nextDims = clampBoxDimensions(
      state.origW + dx,
      state.origH + dy,
      width,
      height
    );
    onResizeBox(nextDims.width, nextDims.maxHeight);
  };

  const handleBoxResizeEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = boxResizeRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    boxResizeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // --- Crop Viewfinder Pointer Handlers ---
  const handleCropStart = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    cropDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: cropRegion.x,
      origY: cropRegion.y,
      origW: cropRegion.w,
      origH: cropRegion.h,
      mode,
    };
  };

  const handleCropMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = cropDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const { width, height } = getStageSize();
    const dxNorm = (e.clientX - state.startClientX) / width;
    const dyNorm = (e.clientY - state.startClientY) / height;

    if (state.mode === 'move') {
      const nextX = clamp(state.origX + dxNorm, 0.04, 0.96 - state.origW);
      const nextY = clamp(state.origY + dyNorm, 0.08, 0.94 - state.origH);
      onUpdateCropRegion({ ...cropRegion, x: nextX, y: nextY });
    } else {
      const nextW = clamp(state.origW + dxNorm, 0.25, 0.96 - state.origX);
      const nextH = clamp(state.origH + dyNorm, 0.14, 0.94 - state.origY);
      onUpdateCropRegion({ ...cropRegion, w: nextW, h: nextH });
    }
  };

  const handleCropEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = cropDragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    cropDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleCopyAnswer = async () => {
    if (!currentResult) return;
    const textToCopy = [
      currentResult.compactAnswer || currentResult.answer,
      currentResult.explanation ? `\n${currentResult.explanation}` : '',
    ].join('');
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  // Compute floating monochrome icon style (strictly no white border)
  const iconBorderRadius =
    iconConfig.shape === 'circle'
      ? '9999px'
      : iconConfig.shape === 'squircle'
        ? `${Math.round(iconConfig.size * 0.3)}px`
        : '10px';

  const iconBackground =
    iconConfig.surfaceStyle === 'minimal'
      ? 'transparent'
      : iconConfig.surfaceStyle === 'solid'
        ? iconConfig.bgColor
        : iconConfig.surfaceStyle === 'frosted'
          ? hexToRgba(iconConfig.bgColor, 76)
          : hexToRgba(iconConfig.bgColor, 18);

  const boxBackground = hexToRgba(boxConfig.bgColor, boxConfig.bgOpacity);
  const boxOverallOpacity = clamp(boxConfig.opacity ?? 100, 0, 100) / 100;

  // Clamp rendered positions safely against live measured stage dimensions
  const minBoxWidth = boxConfig.compactMode ? 60 : 160;
  const renderedBoxWidth = Math.min(
    Math.max(minBoxWidth, boxConfig.width),
    Math.max(minBoxWidth, stageSize.width - 20)
  );
  const safeIconPos = clampIconPosition(
    iconConfig.x,
    iconConfig.y,
    iconConfig.size,
    stageSize.width,
    stageSize.height,
    false
  );
  const safeBoxPos = clampBoxPosition(
    boxConfig.x,
    boxConfig.y,
    renderedBoxWidth,
    boxConfig.collapsed ? 38 : boxConfig.maxHeight,
    stageSize.width,
    stageSize.height
  );

  const compactDisplayAnswer =
    currentResult?.compactAnswer || currentResult?.answer || '1A 2C';

  return (
    <div className="flex flex-col items-center w-full">
      {/* Matte Android Device Bezel */}
      <div className="relative w-full max-w-[376px] p-2 rounded-[34px] bg-[#16181C] shadow-[0_20px_50px_-20px_rgba(16,24,40,0.34)] border border-[#2B2F36]">
        {/* Inner Android Viewport */}
        <div
          ref={stageRef}
          data-testid="android-stage"
          className="relative w-full h-[584px] sm:h-[596px] rounded-[26px] overflow-hidden bg-white select-none"
        >
          {/* Android Status Bar */}
          <div
            className={`relative z-10 h-[34px] px-5 flex items-center justify-between text-[11px] font-medium font-mono tabular-nums ${
              activeScreen.category === 'photo' || liveStreamMode !== 'none'
                ? 'bg-[#111315]/90 text-white'
                : 'bg-[#1F242B] text-white'
            }`}
          >
            <span>12:05</span>
            <div className="w-16 h-3.5 rounded-full bg-black/80" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span>4G</span>
              <span className="inline-block w-4 h-2.5 border border-current rounded-[2px] p-[1px]">
                <span className="block w-full h-full bg-current" />
              </span>
            </div>
          </div>

          {/* Underlying Android Screen Content */}
          <div className="relative h-[calc(100%-34px)] w-full overflow-hidden">
            {liveStreamMode !== 'none' ? (
              <div className="w-full h-full bg-[#0D0F12] flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
            ) : activeScreen.category === 'photo' ? (
              <div className="w-full h-full bg-[#111315] flex flex-col">
                <div className="px-4 py-2.5 border-b border-white/10 text-xs font-medium text-white/80 flex items-center justify-between">
                  <span>{activeScreen.appHeader}</span>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center p-3">
                  {!imageFailed && activeScreen.imageUrl ? (
                    <img
                      src={activeScreen.imageUrl}
                      alt={activeScreen.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImageFailed(true)}
                      className="w-full h-[300px] object-cover rounded-xl"
                    />
                  ) : (
                    <div className="w-full h-[260px] rounded-xl bg-[#1F2329] flex flex-col items-center justify-center gap-2 text-white/60">
                      <ImageIcon className="w-8 h-8" aria-hidden="true" />
                      <span className="text-xs">{activeScreen.title}</span>
                    </div>
                  )}
                  {activeScreen.photoCaption && (
                    <p className="mt-3 text-[11px] text-white/60 text-center">
                      {activeScreen.photoCaption}
                    </p>
                  )}
                </div>
              </div>
            ) : activeScreen.questions && activeScreen.questions.length > 0 ? (
              <div className="w-full h-full bg-white flex flex-col">
                {/* Browser-style Top Bar */}
                <div className="px-3.5 py-2 bg-[#23272E] text-white flex items-center justify-between text-[11px]">
                  <span className="font-medium truncate">{activeScreen.appHeader}</span>
                  <span className="text-[10px] text-white/65 font-mono">trực tuyến</span>
                </div>

                {/* Multi-Question Exam Content */}
                <div className="flex-1 p-3.5 space-y-3 overflow-y-auto">
                  {activeScreen.examBanner && (
                    <div className="pb-2 border-b border-[#E4E7EC] text-center">
                      <p className="text-[12px] font-bold tracking-tight text-[#D97706] leading-snug uppercase">
                        {activeScreen.examBanner}
                      </p>
                    </div>
                  )}

                  {activeScreen.questions.map((q) => (
                    <div
                      key={q.number}
                      className="pb-3 border-b border-[#F2F4F7] last:border-b-0 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-[#101828]">
                          Câu {q.number}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-[#16A34A] text-white">
                          {q.tag}
                        </span>
                      </div>

                      <p className="text-[12.5px] leading-snug text-[#1F2937]">
                        {q.prompt}
                      </p>

                      <div className="space-y-1.5 pt-0.5">
                        {q.choices.map((c) => (
                          <div
                            key={c.key}
                            className="flex items-center gap-2.5 text-[12.5px] text-[#344054]"
                          >
                            <span
                              aria-hidden="true"
                              className="w-3.5 h-3.5 rounded-full border border-[#D0D5DD] shrink-0"
                            />
                            <span>
                              <strong className="font-semibold text-[#101828]">
                                {c.key}.
                              </strong>{' '}
                              {c.text}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full h-full bg-white flex flex-col">
                <div className="px-4 py-3 bg-[#F6F7F8] border-b border-[#E4E7EC]">
                  <p className="text-xs font-semibold text-[#101828]">
                    {activeScreen.appHeader}
                  </p>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto">
                  {activeScreen.questionMeta && (
                    <p className="text-[11px] font-medium text-[#667085] font-mono tabular-nums">
                      {activeScreen.questionMeta}
                    </p>
                  )}
                  {activeScreen.heading && (
                    <h3 className="text-[15px] font-bold leading-snug text-[#101828]">
                      {activeScreen.heading}
                    </h3>
                  )}
                  {activeScreen.bodyParagraphs?.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-[13px] leading-relaxed text-[#344054]"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {activeScreen.choices && (
                    <div className="pt-1 space-y-2">
                      {activeScreen.choices.map((choice) => (
                        <div
                          key={choice.key}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] text-[13px] text-[#101828]"
                        >
                          <span className="font-mono font-semibold text-[#475467]">
                            {choice.key}.
                          </span>
                          <span>{choice.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Optional Crop Viewfinder Overlay */}
            {cropMode && (
              <div
                aria-label="Khung chọn vùng quét"
                onPointerDown={(e) => handleCropStart(e, 'move')}
                onPointerMove={handleCropMove}
                onPointerUp={handleCropEnd}
                className="absolute z-20 border-2 border-dashed border-white shadow-[0_0_0_9999px_rgba(17,19,21,0.42)] rounded-xl cursor-move touch-none"
                style={{
                  left: `${cropRegion.x * 100}%`,
                  top: `${cropRegion.y * 100}%`,
                  width: `${cropRegion.w * 100}%`,
                  height: `${cropRegion.h * 100}%`,
                }}
              >
                <span className="absolute -top-6 left-0 px-2 py-0.5 text-[10px] font-medium bg-[#111315] text-white rounded">
                  Vùng gửi Ống kính
                </span>
                <div
                  onPointerDown={(e) => handleCropStart(e, 'resize')}
                  onPointerMove={handleCropMove}
                  onPointerUp={handleCropEnd}
                  className="absolute -right-2 -bottom-2 w-5 h-5 bg-white border-2 border-[#111315] rounded-full cursor-nwse-resize"
                  title="Kéo để đổi vùng quét"
                />
              </div>
            )}
          </div>

          {/* === FLOATING MONOCHROME ICON TRIGGER (NO WHITE BORDER, 0-100% OPACITY) === */}
          <button
            type="button"
            data-testid="floating-monochrome-icon"
            aria-label="Quét màn hình qua Ống kính"
            title="Chạm để gửi ảnh qua Google Ống kính · Kéo để di chuyển"
            onPointerDown={handleIconPointerDown}
            onPointerMove={handleIconPointerMove}
            onPointerUp={handleIconPointerUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTriggerScan();
              }
            }}
            className={`absolute top-0 left-0 z-30 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              iconConfig.surfaceStyle === 'frosted' ? 'backdrop-blur-md' : ''
            }`}
            style={{
              width: `${iconConfig.size}px`,
              height: `${iconConfig.size}px`,
              transform: `translate3d(${safeIconPos.x}px, ${safeIconPos.y}px, 0)`,
              opacity: clamp(iconConfig.opacity, 0, 100) / 100,
              backgroundColor: iconBackground,
              borderRadius: iconBorderRadius,
              border: 'none',
              boxShadow:
                iconConfig.surfaceStyle === 'minimal' || iconConfig.opacity === 0
                  ? 'none'
                  : '0 4px 14px rgba(16, 24, 40, 0.18)',
            }}
          >
            <MonochromeIconSvg
              glyph={iconConfig.glyph}
              color={iconConfig.fgColor}
              size={iconConfig.size}
            />
            {iconConfig.showLabel && (
              <span
                className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none"
                style={{
                  backgroundColor: iconConfig.bgColor,
                  color: iconConfig.fgColor,
                }}
              >
                Ống kính
              </span>
            )}
          </button>

          {/* === FLOATING ANSWER BOX OVERLAY (1-TAP TO HIDE, DRAG TO MOVE, 0-100% OPACITY) === */}
          {boxConfig.visible &&
            (boxConfig.compactMode ? (
              <section
                data-testid="floating-answer-box"
                aria-label="Khung đáp án nổi — Chạm 1 lần để ẩn"
                onPointerDown={handleBoxDragStart}
                onPointerMove={handleBoxDragMove}
                onPointerUp={handleBoxDragEnd}
                title="Chạm 1 lần để ẩn khung đáp án · Kéo để di chuyển"
                className={`absolute top-0 left-0 z-30 flex flex-col items-center justify-center cursor-pointer active:cursor-grabbing touch-none overflow-hidden ${
                  boxConfig.backdropBlur && boxConfig.bgOpacity > 0
                    ? 'backdrop-blur-sm'
                    : ''
                }`}
                style={{
                  minWidth: `${renderedBoxWidth}px`,
                  maxWidth: `${Math.max(renderedBoxWidth, 320)}px`,
                  maxHeight: `${boxConfig.maxHeight}px`,
                  transform: `translate3d(${safeBoxPos.x}px, ${safeBoxPos.y}px, 0)`,
                  opacity: boxOverallOpacity,
                  backgroundColor: boxBackground,
                  color: boxConfig.textColor,
                  borderRadius: `${boxConfig.borderRadius}px`,
                  border: boxConfig.hideBorder
                    ? 'none'
                    : `1px solid ${boxConfig.borderColor}`,
                  boxShadow:
                    boxConfig.hideBorder || boxConfig.bgOpacity === 0
                      ? 'none'
                      : '0 6px 18px rgba(0, 0, 0, 0.14)',
                  padding: `${boxConfig.padding}px ${Math.max(
                    10,
                    boxConfig.padding + 4
                  )}px`,
                  fontSize: `${boxConfig.fontSize}px`,
                  lineHeight: boxConfig.lineHeight,
                  fontWeight: boxConfig.fontWeight,
                }}
              >
                {isScanning ? (
                  <span
                    data-testid="floating-answer-loading"
                    role="status"
                    aria-live="polite"
                    className="font-mono tracking-tight whitespace-nowrap"
                    style={{ color: boxConfig.textColor }}
                  >
                    ...(t1)
                  </span>
                ) : scanError ? (
                  <span
                    role="alert"
                    className="font-mono text-xs whitespace-nowrap"
                    style={{ color: '#DC2626' }}
                  >
                    !(lỗi)
                  </span>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <span
                      data-testid="floating-answer-text"
                      className="font-mono tracking-wide whitespace-nowrap"
                      style={{
                        color: boxConfig.accentColor || boxConfig.textColor,
                        fontWeight: boxConfig.fontWeight,
                      }}
                    >
                      {compactDisplayAnswer}
                    </span>
                    {boxConfig.showExplanation && currentResult?.explanation && (
                      <span
                        className="mt-1 line-clamp-2 opacity-85"
                        style={{
                          fontSize: `${Math.max(10, boxConfig.fontSize - 2)}px`,
                          fontWeight: 400,
                        }}
                      >
                        {currentResult.explanation}
                      </span>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <section
                data-testid="floating-answer-box"
                aria-label="Khung đáp án nổi — Chạm 1 lần để ẩn"
                onPointerDown={handleBoxDragStart}
                onPointerMove={handleBoxDragMove}
                onPointerUp={handleBoxDragEnd}
                title="Chạm 1 lần để ẩn khung đáp án · Kéo để di chuyển"
                className={`absolute top-0 left-0 z-30 flex flex-col overflow-hidden cursor-pointer touch-none transition-shadow ${
                  boxConfig.backdropBlur && boxConfig.bgOpacity > 0
                    ? 'backdrop-blur-md'
                    : ''
                }`}
                style={{
                  width: `${renderedBoxWidth}px`,
                  maxHeight: boxConfig.collapsed
                    ? '46px'
                    : `${boxConfig.maxHeight}px`,
                  transform: `translate3d(${safeBoxPos.x}px, ${safeBoxPos.y}px, 0)`,
                  opacity: boxOverallOpacity,
                  backgroundColor: boxBackground,
                  color: boxConfig.textColor,
                  borderRadius: `${boxConfig.borderRadius}px`,
                  border: boxConfig.hideBorder
                    ? 'none'
                    : `1px solid ${boxConfig.borderColor}`,
                  boxShadow:
                    boxConfig.hideBorder || boxConfig.bgOpacity === 0
                      ? 'none'
                      : '0 14px 36px rgba(0, 0, 0, 0.24)',
                }}
              >
                {/* Drag Handle & Compact Controls */}
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2 cursor-grab active:cursor-grabbing border-b"
                  style={{
                    borderColor: boxConfig.hideBorder
                      ? 'transparent'
                      : hexToRgba(boxConfig.borderColor, 65),
                  }}
                >
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] opacity-80">
                    <span className="font-semibold truncate">Ống kính</span>
                    {currentResult && !isScanning && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{currentResult.detectedType}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={onTriggerScan}
                      disabled={isScanning}
                      aria-label="Quét lại"
                      title="Quét lại màn hình"
                      className="p-1.5 rounded hover:bg-white/10 disabled:opacity-40 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyAnswer}
                      disabled={!currentResult}
                      aria-label="Sao chép đáp án"
                      title="Sao chép đáp án"
                      className="p-1.5 rounded hover:bg-white/10 disabled:opacity-40 transition-colors"
                    >
                      {copiedId ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleCollapseBox}
                      aria-label={
                        boxConfig.collapsed
                          ? 'Mở rộng khung đáp án'
                          : 'Thu gọn khung đáp án'
                      }
                      className="p-1.5 rounded hover:bg-white/10 transition-colors"
                    >
                      {boxConfig.collapsed ? (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onHideBox}
                      aria-label="Ẩn khung đáp án"
                      className="p-1.5 rounded hover:bg-white/10 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Floating Box Body */}
                {!boxConfig.collapsed && (
                  <>
                    <div
                      className="flex-1 min-h-0 overflow-y-auto space-y-2"
                      style={{
                        padding: `${boxConfig.padding}px`,
                        fontSize: `${boxConfig.fontSize}px`,
                        lineHeight: boxConfig.lineHeight,
                        fontWeight: boxConfig.fontWeight,
                      }}
                    >
                      {isScanning ? (
                        <div
                          data-testid="floating-answer-loading"
                          className="space-y-1.5 py-1"
                          role="status"
                          aria-live="polite"
                        >
                          <p className="font-mono" style={{ color: boxConfig.accentColor }}>
                            ...(t1) · {scanStatusText || 'Đang quét qua Ống kính...'}
                          </p>
                          <div className="h-1.5 w-full rounded-full bg-current/15 overflow-hidden">
                            <div
                              className="h-full bg-current opacity-75 rounded-full transition-all duration-200"
                              style={{
                                width: `${Math.max(18, Math.min(100, scanProgress))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ) : scanError ? (
                        <div className="space-y-2" role="alert">
                          <p className="font-semibold text-red-400">
                            Không thể nhận đáp án
                          </p>
                          <p
                            className="opacity-85"
                            style={{
                              fontSize: `${Math.max(11, boxConfig.fontSize - 2)}px`,
                            }}
                          >
                            {scanError}
                          </p>
                        </div>
                      ) : currentResult ? (
                        <>
                          <div
                            data-testid="floating-answer-text"
                            style={{
                              color: boxConfig.accentColor,
                              fontWeight: Math.min(700, boxConfig.fontWeight + 100),
                            }}
                          >
                            {currentResult.answer}
                          </div>

                          {boxConfig.showExplanation && currentResult.explanation && (
                            <p
                              className="opacity-90"
                              style={{
                                fontSize: `${Math.max(11, boxConfig.fontSize - 2)}px`,
                                fontWeight: 400,
                              }}
                            >
                              {currentResult.explanation}
                            </p>
                          )}

                          {boxConfig.showExtractedText &&
                            currentResult.extractedText && (
                              <div
                                className="pt-2 border-t opacity-75"
                                style={{
                                  borderColor: hexToRgba(boxConfig.borderColor, 65),
                                  fontSize: `${Math.max(11, boxConfig.fontSize - 3)}px`,
                                  fontWeight: 400,
                                }}
                              >
                                <p className="line-clamp-3">
                                  {currentResult.extractedText}
                                </p>
                              </div>
                            )}
                        </>
                      ) : (
                        <p className="opacity-80">
                          Nhấn biểu tượng đơn sắc để nhận đáp án.
                        </p>
                      )}
                    </div>

                    {/* Pinned Direct Google Lens & Google Search Footer */}
                    {!isScanning && !scanError && currentResult && (
                      <div
                        className="shrink-0 px-3 py-2 pr-7 border-t flex items-center justify-between gap-2 text-[11px]"
                        style={{
                          borderColor: boxConfig.hideBorder
                            ? 'transparent'
                            : hexToRgba(boxConfig.borderColor, 60),
                        }}
                      >
                        <span className="opacity-70 truncate">
                          {currentResult.confidenceLabel}
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {currentResult.googleLensImageUrl && (
                            <a
                              href={currentResult.googleLensImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-100 whitespace-nowrap"
                              style={{ color: boxConfig.accentColor }}
                            >
                              <span>Mở Google Ống kính</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Bottom-Right Resize Handle */}
                {!boxConfig.collapsed && (
                  <button
                    type="button"
                    aria-label="Kéo để đổi kích thước khung đáp án"
                    title="Kéo góc này để đổi kích thước khung đáp án"
                    onPointerDown={handleBoxResizeStart}
                    onPointerMove={handleBoxResizeMove}
                    onPointerUp={handleBoxResizeEnd}
                    className="absolute right-0 bottom-0 w-6 h-6 flex items-end justify-end p-1 cursor-nwse-resize touch-none opacity-60 hover:opacity-100"
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <line x1="9" y1="3" x2="3" y2="9" />
                      <line x1="9" y1="7" x2="7" y2="9" />
                    </svg>
                  </button>
                )}
              </section>
            ))}

          {/* Android Navigation Gesture Bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-28 h-1 rounded-full bg-current opacity-25 z-20"
          />
        </div>
      </div>

      {/* Live Numeric Readout & Direct Google Lens Action Bar below Android frame */}
      <div className="mt-2.5 w-full max-w-[376px] flex flex-wrap items-center justify-between gap-2 text-xs text-[#667085] font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>Nút {iconConfig.opacity}%</span>
          <span aria-hidden="true">·</span>
          <span>
            Khung {boxConfig.opacity ?? 100}% / nền {boxConfig.bgOpacity}%
          </span>
          <span aria-hidden="true">·</span>
          <span>{boxConfig.hideBorder ? 'Ẩn viền' : 'Có viền'}</span>
        </div>

        <div className="flex items-center gap-3 font-sans">
          {!boxConfig.visible && (
            <button
              type="button"
              onClick={onShowBox}
              className="text-xs font-semibold text-[#101828] underline underline-offset-2 hover:opacity-80"
            >
              Hiện lại khung
            </button>
          )}
          {currentResult?.googleLensImageUrl && (
            <a
              href={currentResult.googleLensImageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#101828] hover:underline underline-offset-2"
            >
              <span>Mở Google Ống kính</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {scanError && boxConfig.compactMode && (
        <p
          role="alert"
          className="mt-1.5 w-full max-w-[376px] text-xs text-[#B42318]"
        >
          {scanError}
        </p>
      )}
    </div>
  );
};

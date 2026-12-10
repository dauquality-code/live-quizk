import type {
  AnswerBoxConfig,
  FloatingIconConfig,
  OverlayPreset,
  ScanMode,
} from '../types/overlay';

export const STAGE_WIDTH = 360;
export const STAGE_HEIGHT = 596;
export const STAGE_SAFE_TOP = 34; // Android status bar height
export const STAGE_SAFE_BOTTOM = 22; // Android gesture bar height

export const FULL_SCREEN_CROP = {
  x: 0,
  y: 0,
  w: 1,
  h: 1,
} as const;

export const DEFAULT_ICON_CONFIG: FloatingIconConfig = {
  glyph: 'lens',
  shape: 'circle',
  surfaceStyle: 'solid',
  size: 40,
  opacity: 52,
  fgColor: '#FFFFFF',
  bgColor: '#1F242B',
  borderWidth: 0,
  snapToEdge: true,
  x: 310,
  y: 266,
  showLabel: false,
};

export const DEFAULT_BOX_CONFIG: AnswerBoxConfig = {
  width: 96,
  maxHeight: 48,
  fontSize: 13,
  lineHeight: 1.35,
  fontWeight: 600,
  bgColor: '#E5E7EB',
  textColor: '#4B5563',
  accentColor: '#374151',
  borderColor: '#D1D5DB',
  opacity: 82,
  bgOpacity: 74,
  hideBorder: true,
  compactMode: true,
  borderRadius: 10,
  padding: 6,
  backdropBlur: true,
  showExtractedText: false,
  showExplanation: false,
  x: 132,
  y: 418,
  collapsed: false,
  visible: true,
};

export const OVERLAY_PRESETS: OverlayPreset[] = [
  {
    id: 'stealth-exam',
    name: 'Tối giản Trắc nghiệm (1A 2C)',
    summary: 'Khung nhỏ không viền trả mã đáp án gọn (1A 2C), biểu tượng đơn sắc không viền trắng.',
    icon: {
      surfaceStyle: 'solid',
      fgColor: '#FFFFFF',
      bgColor: '#1F242B',
      opacity: 52,
      borderWidth: 0,
    },
    box: {
      width: 96,
      maxHeight: 48,
      fontSize: 13,
      bgColor: '#E5E7EB',
      textColor: '#4B5563',
      accentColor: '#374151',
      borderColor: '#D1D5DB',
      opacity: 82,
      bgOpacity: 74,
      hideBorder: true,
      compactMode: true,
      backdropBlur: true,
      borderRadius: 10,
      padding: 6,
    },
  },
  {
    id: 'stealth-ghost',
    name: 'Siêu ẩn Không nền (0% nền)',
    summary: 'Ẩn hoàn toàn nền và viền khung (0% nền), chỉ hiện chữ đáp án mờ trên màn hình.',
    icon: {
      surfaceStyle: 'minimal',
      fgColor: '#374151',
      bgColor: '#1F242B',
      opacity: 38,
      borderWidth: 0,
    },
    box: {
      width: 96,
      maxHeight: 48,
      fontSize: 13,
      bgColor: '#FFFFFF',
      textColor: '#6B7280',
      accentColor: '#4B5563',
      borderColor: '#D1D5DB',
      opacity: 68,
      bgOpacity: 0,
      hideBorder: true,
      compactMode: true,
      backdropBlur: false,
      borderRadius: 8,
      padding: 4,
    },
  },
  {
    id: 'amoled-mono',
    name: 'Đơn sắc AMOLED',
    summary: 'Nền đen sâu không viền trắng, chữ trắng sắc nét cho màn hình tối.',
    icon: {
      surfaceStyle: 'solid',
      fgColor: '#FFFFFF',
      bgColor: '#111315',
      opacity: 85,
      borderWidth: 0,
    },
    box: {
      bgColor: '#111315',
      textColor: '#F5F7FA',
      accentColor: '#FFFFFF',
      borderColor: '#2E3238',
      opacity: 94,
      bgOpacity: 88,
      hideBorder: true,
      backdropBlur: true,
      borderRadius: 12,
    },
  },
  {
    id: 'detailed-study',
    name: 'Khung giải chi tiết',
    summary: 'Mở rộng khung đáp án kèm lời giải thích đầy đủ và nút mở thẳng Google Ống kính.',
    icon: {
      surfaceStyle: 'solid',
      fgColor: '#FFFFFF',
      bgColor: '#111315',
      opacity: 88,
      borderWidth: 0,
    },
    box: {
      width: 304,
      maxHeight: 210,
      fontSize: 14,
      bgColor: '#111315',
      textColor: '#F5F7FA',
      accentColor: '#FFFFFF',
      borderColor: '#2E3238',
      opacity: 96,
      bgOpacity: 92,
      hideBorder: false,
      compactMode: false,
      showExplanation: true,
      backdropBlur: true,
      borderRadius: 14,
      padding: 12,
    },
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function clampIconPosition(
  x: number,
  y: number,
  iconSize: number,
  stageWidth = STAGE_WIDTH,
  stageHeight = STAGE_HEIGHT,
  snapToEdge = false
): { x: number; y: number } {
  const margin = 10;
  const maxX = Math.max(margin, stageWidth - iconSize - margin);
  const maxY = Math.max(STAGE_SAFE_TOP + margin, stageHeight - STAGE_SAFE_BOTTOM - iconSize - margin);

  let nextX = clamp(Math.round(x), margin, maxX);
  const nextY = clamp(Math.round(y), STAGE_SAFE_TOP + margin, maxY);

  if (snapToEdge) {
    const center = nextX + iconSize / 2;
    nextX = center < stageWidth / 2 ? margin : maxX;
  }

  return { x: nextX, y: nextY };
}

export function clampBoxDimensions(
  width: number,
  maxHeight: number,
  stageWidth = STAGE_WIDTH,
  stageHeight = STAGE_HEIGHT
): { width: number; maxHeight: number } {
  const safeMaxWidth = Math.max(60, stageWidth - 20);
  const safeMaxHeight = Math.max(32, stageHeight - STAGE_SAFE_TOP - STAGE_SAFE_BOTTOM - 40);
  return {
    width: clamp(Math.round(width), 60, safeMaxWidth),
    maxHeight: clamp(Math.round(maxHeight), 32, safeMaxHeight),
  };
}

export function clampBoxPosition(
  x: number,
  y: number,
  boxWidth: number,
  boxHeight: number,
  stageWidth = STAGE_WIDTH,
  stageHeight = STAGE_HEIGHT
): { x: number; y: number } {
  const margin = 10;
  const maxX = Math.max(margin, stageWidth - boxWidth - margin);
  const maxY = Math.max(STAGE_SAFE_TOP + margin, stageHeight - STAGE_SAFE_BOTTOM - Math.min(boxHeight, 120) - margin);

  return {
    x: clamp(Math.round(x), margin, maxX),
    y: clamp(Math.round(y), STAGE_SAFE_TOP + margin, maxY),
  };
}

export function normalizeHex(hex: string, fallback = '#111315'): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const valid = normalizeHex(hex);
  const num = parseInt(valid.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexToRgba(hex: string, opacityPercent: number): string {
  const { r, g, b } = hexToRgb(hex);
  const alpha = Number((clamp(opacityPercent, 0, 100) / 100).toFixed(2));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channels = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function applyPreset(
  currentIcon: FloatingIconConfig,
  currentBox: AnswerBoxConfig,
  preset: OverlayPreset
): { iconConfig: FloatingIconConfig; boxConfig: AnswerBoxConfig } {
  const nextIcon: FloatingIconConfig = {
    ...currentIcon,
    ...preset.icon,
  };
  const nextBox: AnswerBoxConfig = {
    ...currentBox,
    ...preset.box,
  };
  return { iconConfig: nextIcon, boxConfig: nextBox };
}

export function getBoxAnchorPosition(
  anchor: 'top' | 'middle' | 'bottom',
  boxConfig: AnswerBoxConfig,
  stageWidth = STAGE_WIDTH,
  stageHeight = STAGE_HEIGHT
): { x: number; y: number } {
  const centerX = Math.round((stageWidth - boxConfig.width) / 2);
  const effectiveHeight = boxConfig.collapsed ? 36 : Math.min(boxConfig.maxHeight, 240);

  if (anchor === 'top') {
    return clampBoxPosition(centerX, STAGE_SAFE_TOP + 14, boxConfig.width, effectiveHeight, stageWidth, stageHeight);
  }
  if (anchor === 'middle') {
    const midY = Math.round((stageHeight - effectiveHeight) / 2);
    return clampBoxPosition(centerX, midY, boxConfig.width, effectiveHeight, stageWidth, stageHeight);
  }
  const bottomY = stageHeight - STAGE_SAFE_BOTTOM - effectiveHeight - 16;
  return clampBoxPosition(centerX, bottomY, boxConfig.width, effectiveHeight, stageWidth, stageHeight);
}

export function validateConfigImport(
  rawJson: string
): { ok: true; iconConfig: Partial<FloatingIconConfig>; boxConfig: Partial<AnswerBoxConfig>; scanMode?: ScanMode } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Tệp cấu hình JSON không đúng định dạng đối tượng.' };
    }

    const iconRaw = (parsed.iconConfig ?? parsed.icon) as Record<string, unknown> | undefined;
    const boxRaw = (parsed.boxConfig ?? parsed.box) as Record<string, unknown> | undefined;

    if (!iconRaw && !boxRaw) {
      return { ok: false, error: 'Thiếu trường cấu hình iconConfig hoặc boxConfig.' };
    }

    const iconConfig: Partial<FloatingIconConfig> = {};
    if (iconRaw && typeof iconRaw === 'object') {
      if (typeof iconRaw.size === 'number') iconConfig.size = clamp(iconRaw.size, 28, 84);
      if (typeof iconRaw.opacity === 'number') iconConfig.opacity = clamp(iconRaw.opacity, 0, 100);
      if (typeof iconRaw.fgColor === 'string') iconConfig.fgColor = normalizeHex(iconRaw.fgColor, '#FFFFFF');
      if (typeof iconRaw.bgColor === 'string') iconConfig.bgColor = normalizeHex(iconRaw.bgColor, '#111315');
      if (typeof iconRaw.borderWidth === 'number') iconConfig.borderWidth = clamp(iconRaw.borderWidth, 0, 4);
      if (typeof iconRaw.snapToEdge === 'boolean') iconConfig.snapToEdge = iconRaw.snapToEdge;
      if (iconRaw.shape === 'circle' || iconRaw.shape === 'squircle' || iconRaw.shape === 'rounded') {
        iconConfig.shape = iconRaw.shape;
      }
      if (
        iconRaw.surfaceStyle === 'solid' ||
        iconRaw.surfaceStyle === 'outline' ||
        iconRaw.surfaceStyle === 'frosted' ||
        iconRaw.surfaceStyle === 'minimal'
      ) {
        iconConfig.surfaceStyle = iconRaw.surfaceStyle;
      }
      if (
        iconRaw.glyph === 'lens' ||
        iconRaw.glyph === 'scan' ||
        iconRaw.glyph === 'eye' ||
        iconRaw.glyph === 'target' ||
        iconRaw.glyph === 'aperture' ||
        iconRaw.glyph === 'text'
      ) {
        iconConfig.glyph = iconRaw.glyph;
      }
    }

    const boxConfig: Partial<AnswerBoxConfig> = {};
    if (boxRaw && typeof boxRaw === 'object') {
      if (typeof boxRaw.width === 'number') boxConfig.width = clamp(boxRaw.width, 60, 340);
      if (typeof boxRaw.maxHeight === 'number') boxConfig.maxHeight = clamp(boxRaw.maxHeight, 32, 420);
      if (typeof boxRaw.fontSize === 'number') boxConfig.fontSize = clamp(boxRaw.fontSize, 11, 28);
      if (typeof boxRaw.lineHeight === 'number') boxConfig.lineHeight = clamp(boxRaw.lineHeight, 1.2, 1.85);
      if (boxRaw.fontWeight === 400 || boxRaw.fontWeight === 500 || boxRaw.fontWeight === 600) {
        boxConfig.fontWeight = boxRaw.fontWeight;
      }
      if (typeof boxRaw.bgColor === 'string') boxConfig.bgColor = normalizeHex(boxRaw.bgColor, '#111315');
      if (typeof boxRaw.textColor === 'string') boxConfig.textColor = normalizeHex(boxRaw.textColor, '#F5F7FA');
      if (typeof boxRaw.accentColor === 'string') boxConfig.accentColor = normalizeHex(boxRaw.accentColor, '#FFFFFF');
      if (typeof boxRaw.borderColor === 'string') boxConfig.borderColor = normalizeHex(boxRaw.borderColor, '#2E3238');
      if (typeof boxRaw.opacity === 'number') boxConfig.opacity = clamp(boxRaw.opacity, 0, 100);
      if (typeof boxRaw.bgOpacity === 'number') boxConfig.bgOpacity = clamp(boxRaw.bgOpacity, 0, 100);
      if (typeof boxRaw.hideBorder === 'boolean') boxConfig.hideBorder = boxRaw.hideBorder;
      if (typeof boxRaw.compactMode === 'boolean') boxConfig.compactMode = boxRaw.compactMode;
      if (typeof boxRaw.borderRadius === 'number') boxConfig.borderRadius = clamp(boxRaw.borderRadius, 0, 28);
      if (typeof boxRaw.padding === 'number') boxConfig.padding = clamp(boxRaw.padding, 4, 24);
      if (typeof boxRaw.backdropBlur === 'boolean') boxConfig.backdropBlur = boxRaw.backdropBlur;
      if (typeof boxRaw.showExtractedText === 'boolean') boxConfig.showExtractedText = boxRaw.showExtractedText;
      if (typeof boxRaw.showExplanation === 'boolean') boxConfig.showExplanation = boxRaw.showExplanation;
    }

    const scanMode =
      parsed.scanMode === 'solve' ||
      parsed.scanMode === 'ocr' ||
      parsed.scanMode === 'translate' ||
      parsed.scanMode === 'summarize'
        ? parsed.scanMode
        : undefined;

    return { ok: true, iconConfig, boxConfig, scanMode };
  } catch {
    return { ok: false, error: 'Không thể phân tích cú pháp JSON. Vui lòng kiểm tra lại dữ liệu.' };
  }
}

export function generateAndroidKotlinCode(
  icon: FloatingIconConfig,
  box: AnswerBoxConfig,
  scanMode: ScanMode
): string {
  const iconRadiusDp =
    icon.shape === 'circle' ? Math.round(icon.size / 2) : icon.shape === 'squircle' ? Math.round(icon.size * 0.3) : 10;
  const boxAlphaHex = Math.round((clamp(box.bgOpacity, 0, 100) / 100) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  const boxBgArgb = `#${boxAlphaHex}${normalizeHex(box.bgColor).slice(1)}`;
  const iconAlphaFloat = (clamp(icon.opacity, 0, 100) / 100).toFixed(2);
  const boxAlphaFloat = (clamp(box.opacity ?? 100, 0, 100) / 100).toFixed(2);
  const boxStrokeLine = box.hideBorder
    ? '// Đã bật tùy chọn ẩn viền khung đáp án (hideBorder = true)'
    : `setStroke(dp(1), boxBorderColor)`;

  return `package com.lensfloat.overlay

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.IBinder
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * LensFloat Android Overlay Service (Tạo tự động từ cấu hình hiện tại)
 * Yêu cầu quyền: SYSTEM_ALERT_WINDOW & MediaProjection (chụp ảnh màn hình gửi Google Lens)
 */
class FloatingLensService : Service() {

    private lateinit var windowManager: WindowManager
    private lateinit var floatingIcon: ImageView
    private lateinit var answerBox: LinearLayout
    private lateinit var answerText: TextView

    // Cấu hình đồng bộ từ LensFloat Studio (Độ mờ 0-100%, không viền trắng)
    private val iconSizeDp = ${icon.size}
    private val iconCornerDp = ${iconRadiusDp}f
    private val iconAlpha = ${iconAlphaFloat}f
    private val iconFgColor = Color.parseColor("${normalizeHex(icon.fgColor)}")
    private val iconBgColor = Color.parseColor("${normalizeHex(icon.bgColor)}")
    private val iconSnapToEdge = ${icon.snapToEdge}

    private val boxWidthDp = ${box.width}
    private val boxMaxHeightDp = ${box.maxHeight}
    private val boxFontSizeSp = ${box.fontSize}f
    private val boxCornerDp = ${box.borderRadius}f
    private val boxPaddingDp = ${box.padding}
    private val boxAlpha = ${boxAlphaFloat}f
    private val boxBgColor = Color.parseColor("${boxBgArgb}")
    private val boxTextColor = Color.parseColor("${normalizeHex(box.textColor)}")
    private val boxAccentColor = Color.parseColor("${normalizeHex(box.accentColor)}")
    private val boxBorderColor = Color.parseColor("${normalizeHex(box.borderColor)}")
    private val defaultScanMode = "${scanMode}"
    private val defaultScanRegion = "FULL_SCREEN" // Mặc định quét toàn màn hình qua quyền điện thoại
    private var mediaProjection: MediaProjection? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        setupFloatingMonochromeIcon()
        setupFloatingAnswerBox()
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

    private fun overlayWindowType(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else
            @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

    private fun setupFloatingMonochromeIcon() {
        val sizePx = dp(iconSizeDp)
        floatingIcon = ImageView(this).apply {
            alpha = iconAlpha
            setColorFilter(iconFgColor) // Biểu tượng đơn sắc không viền trắng
            background = GradientDrawable().apply {
                setColor(iconBgColor)
                cornerRadius = dp(iconCornerDp.toInt()).toFloat()
            }
            setPadding(dp(8), dp(8), dp(8), dp(8))
            setOnClickListener { captureAndSendToLens(defaultScanMode) }
        }

        val params = WindowManager.LayoutParams(
            sizePx, sizePx,
            overlayWindowType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = ${Math.round(icon.x)}
            y = ${Math.round(icon.y)}
        }

        windowManager.addView(floatingIcon, params)
    }

    private fun setupFloatingAnswerBox() {
        answerText = TextView(this).apply {
            setTextColor(boxTextColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, boxFontSizeSp)
            text = "1A 2C"
        }

        answerBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            alpha = boxAlpha
            val pad = dp(boxPaddingDp)
            setPadding(pad, pad, pad, pad)
            background = GradientDrawable().apply {
                setColor(boxBgColor)
                cornerRadius = dp(boxCornerDp.toInt()).toFloat()
                ${boxStrokeLine}
            }
            setOnClickListener { visibility = View.GONE } // Chạm 1 lần để ẩn khung đáp án
            addView(answerText)
        }

        val params = WindowManager.LayoutParams(
            dp(boxWidthDp),
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayWindowType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = ${Math.round(box.x)}
            y = ${Math.round(box.y)}
        }

        windowManager.addView(answerBox, params)
    }

    /**
     * Chụp TOÀN MÀN HÌNH mặc định thông qua quyền MediaProjection do người dùng cấp trên điện thoại.
     * Trước khi gọi, Activity xin quyền bằng:
     *   val mgr = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
     *   startActivityForResult(mgr.createScreenCaptureIntent(), REQ_FULL_SCREEN_CAPTURE)
     */
    private fun captureAndSendToLens(mode: String) {
        val metrics = resources.displayMetrics
        val fullWidth = metrics.widthPixels
        val fullHeight = metrics.heightPixels
        val densityDpi = metrics.densityDpi

        // 1. Chụp toàn bộ màn hình điện thoại (0, 0, fullWidth, fullHeight) qua MediaProjection:
        val projection = mediaProjection ?: return
        val imageReader = ImageReader.newInstance(fullWidth, fullHeight, PixelFormat.RGBA_8888, 2)
        val virtualDisplay = projection.createVirtualDisplay(
            "LensFloatFullScreen",
            fullWidth,
            fullHeight,
            densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader.surface,
            null,
            null
        )

        // 2. Sau khi nhận ảnh toàn màn hình từ imageReader.acquireLatestImage() -> Bitmap:
        //    - Đọc chữ offline miễn phí bằng Google ML Kit Text Recognition hoặc
        //    - Gửi trực tiếp sang ứng dụng Google Ống kính (com.google.ar.lens) qua Intent.ACTION_SEND
        //    - Hiển thị đáp án lên answerText và đặt answerBox.visibility = View.VISIBLE
        virtualDisplay.release()
        imageReader.close()
    }

    override fun onDestroy() {
        super.onDestroy()
        mediaProjection?.stop()
        if (::floatingIcon.isInitialized) windowManager.removeView(floatingIcon)
        if (::answerBox.isInitialized) windowManager.removeView(answerBox)
    }
}
`;
}

import React from 'react';
import type { AnswerBoxConfig, OverlayPreset } from '../types/overlay';
import { OVERLAY_PRESETS, getContrastRatio } from '../utils/overlayLogic';

interface AnswerBoxCustomizerProps {
  config: AnswerBoxConfig;
  activePresetId: string | null;
  onChange: (patch: Partial<AnswerBoxConfig>) => void;
  onSelectPreset: (preset: OverlayPreset) => void;
  onAnchorPosition: (anchor: 'top' | 'middle' | 'bottom') => void;
  onResetBox: () => void;
}

const WEIGHT_OPTIONS: Array<{ value: 400 | 500 | 600; label: string }> = [
  { value: 400, label: 'Thường' },
  { value: 500, label: 'Trung bình' },
  { value: 600, label: 'Đậm rõ' },
];

export const AnswerBoxCustomizer: React.FC<AnswerBoxCustomizerProps> = ({
  config,
  activePresetId,
  onChange,
  onSelectPreset,
  onAnchorPosition,
  onResetBox,
}) => {
  const contrastRatio = getContrastRatio(config.textColor, config.bgColor);
  const lowContrast = contrastRatio < 4.5;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#101828]">
            Khung đáp án nổi
          </h2>
          <p className="mt-1 text-xs text-[#667085] leading-relaxed">
            Chạm 1 lần vào khung đáp án để ẩn nhanh, kéo để di chuyển vị trí, hoặc tùy chỉnh độ mờ 0–100%, cỡ chữ và ẩn viền bên dưới.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetBox}
          className="text-xs font-medium text-[#475467] hover:text-[#101828] underline underline-offset-4 whitespace-nowrap shrink-0"
        >
          Đặt lại
        </button>
      </div>

      {/* Primary Opacity (0-100%) & Border/Compact Options */}
      <div className="pt-4 border-t border-[#E4E7EC] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-opacity-slider"
                className="text-xs font-semibold text-[#344054]"
              >
                Độ mờ khung đáp án (0 – 100%)
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#101828]">
                {config.opacity ?? 100}%
              </span>
            </div>
            <input
              id="box-opacity-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={config.opacity ?? 100}
              onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              className="w-full studio-slider"
            />
            <div className="flex items-center justify-between text-[11px] text-[#667085] font-mono">
              <span>0% (Tàng hình)</span>
              <span>50% (Mờ)</span>
              <span>100% (Rõ)</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-bg-opacity-slider"
                className="text-xs font-semibold text-[#344054]"
              >
                Độ mờ nền khung (0 – 100%)
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#101828]">
                {config.bgOpacity}%
              </span>
            </div>
            <input
              id="box-bg-opacity-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={config.bgOpacity}
              onChange={(e) => onChange({ bgOpacity: Number(e.target.value) })}
              className="w-full studio-slider"
            />
            <div className="flex items-center justify-between text-[11px] text-[#667085] font-mono">
              <span>0% (Không nền)</span>
              <span>50% (Trong mờ)</span>
              <span>100% (Nền đặc)</span>
            </div>
          </div>
        </div>

        {/* Hide Border & Compact Mode Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] cursor-pointer">
            <div>
              <span className="block text-xs font-semibold text-[#101828]">
                Ẩn viền khung đáp án
              </span>
              <span className="block text-[11px] text-[#667085]">
                Tắt đường viền và bóng đổ quanh khung nổi
              </span>
            </div>
            <input
              type="checkbox"
              aria-label="Ẩn viền khung đáp án"
              checked={config.hideBorder}
              onChange={(e) => onChange({ hideBorder: e.target.checked })}
              className="w-5 h-5 accent-[#111315] rounded cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] cursor-pointer">
            <div>
              <span className="block text-xs font-semibold text-[#101828]">
                Giao diện gọn (1A 2C)
              </span>
              <span className="block text-[11px] text-[#667085]">
                Hiện ...(t1) khi quét và trả mã gọn 1A 2C
              </span>
            </div>
            <input
              type="checkbox"
              aria-label="Giao diện gọn (1A 2C)"
              checked={config.compactMode}
              onChange={(e) => onChange({ compactMode: e.target.checked })}
              className="w-5 h-5 accent-[#111315] rounded cursor-pointer shrink-0"
            />
          </label>
        </div>
      </div>

      {/* Quick Theme Presets */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-3">
        <span className="block text-xs font-semibold text-[#344054]">
          Bộ giao diện cài sẵn
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OVERLAY_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(preset)}
                className={`text-left p-3 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'border-[#111315] bg-[#F2F4F7]'
                    : 'border-[#E4E7EC] bg-white hover:border-[#98A2B3]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#101828]">
                    {preset.name}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 rounded-md border border-black/15 shrink-0 flex items-center justify-center text-[10px] font-bold"
                    style={{
                      backgroundColor: preset.box.bgColor,
                      color: preset.box.accentColor || preset.box.textColor,
                    }}
                  >
                    A
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#667085] leading-snug">
                  {preset.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography Section */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-4">
        <span className="block text-xs font-semibold text-[#344054]">
          Cỡ chữ &amp; Kiểu chữ
        </span>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="box-fontsize-slider"
              className="text-xs font-medium text-[#344054]"
            >
              Cỡ chữ hiển thị
            </label>
            <span className="text-xs font-mono tabular-nums text-[#101828]">
              {config.fontSize} px
            </span>
          </div>
          <input
            id="box-fontsize-slider"
            type="range"
            min={11}
            max={28}
            step={1}
            value={config.fontSize}
            onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-lineheight-slider"
                className="text-xs font-medium text-[#344054]"
              >
                Giãn dòng
              </label>
              <span className="text-xs font-mono tabular-nums text-[#101828]">
                {config.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              id="box-lineheight-slider"
              type="range"
              min={1.2}
              max={1.85}
              step={0.05}
              value={config.lineHeight}
              onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#344054]">
              Độ đậm chữ
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
              {WEIGHT_OPTIONS.map((opt) => {
                const active = config.fontWeight === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ fontWeight: opt.value })}
                    className={`min-h-[34px] px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#101828] shadow-xs'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dimensions & Position */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#344054]">
            Kích thước &amp; Vị trí khung
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-[#F2F4F7] rounded-lg">
            {(
              [
                { id: 'top', label: 'Trên' },
                { id: 'middle', label: 'Giữa' },
                { id: 'bottom', label: 'Dưới' },
              ] as const
            ).map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => onAnchorPosition(pos.id)}
                className="px-2.5 py-1 text-[11px] font-medium text-[#475467] hover:text-[#101828] hover:bg-white rounded-md transition-colors whitespace-nowrap"
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-width-slider"
                className="text-xs font-medium text-[#344054]"
              >
                Chiều rộng khung
              </label>
              <span className="text-xs font-mono tabular-nums text-[#101828]">
                {config.width} px
              </span>
            </div>
            <input
              id="box-width-slider"
              type="range"
              min={60}
              max={340}
              step={4}
              value={config.width}
              onChange={(e) => onChange({ width: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-height-slider"
                className="text-xs font-medium text-[#344054]"
              >
                Chiều cao tối đa
              </label>
              <span className="text-xs font-mono tabular-nums text-[#101828]">
                {config.maxHeight} px
              </span>
            </div>
            <input
              id="box-height-slider"
              type="range"
              min={32}
              max={420}
              step={4}
              value={config.maxHeight}
              onChange={(e) => onChange({ maxHeight: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-radius-slider"
                className="text-xs font-medium text-[#344054]"
              >
                Bo góc khung
              </label>
              <span className="text-xs font-mono tabular-nums text-[#101828]">
                {config.borderRadius} px
              </span>
            </div>
            <input
              id="box-radius-slider"
              type="range"
              min={0}
              max={28}
              step={2}
              value={config.borderRadius}
              onChange={(e) => onChange({ borderRadius: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="box-padding-slider"
                className="text-xs font-medium text-[#344054]"
              >
                Khoảng đệm trong
              </label>
              <span className="text-xs font-mono tabular-nums text-[#101828]">
                {config.padding} px
              </span>
            </div>
            <input
              id="box-padding-slider"
              type="range"
              min={4}
              max={24}
              step={1}
              value={config.padding}
              onChange={(e) => onChange({ padding: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#344054]">
            Màu sắc khung đáp án
          </span>
          <span
            className={`text-[11px] font-mono tabular-nums ${
              lowContrast ? 'text-[#B45309]' : 'text-[#475467]'
            }`}
          >
            Tương phản {contrastRatio}:1 {lowContrast ? '· Hơi thấp' : '· Dễ đọc'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { key: 'bgColor', label: 'Màu nền khung' },
              { key: 'textColor', label: 'Màu chữ nội dung' },
              { key: 'accentColor', label: 'Màu đáp án chính' },
              { key: 'borderColor', label: 'Màu đường viền' },
            ] as const
          ).map((field) => (
            <label
              key={field.key}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] cursor-pointer"
            >
              <span className="text-xs font-medium text-[#344054] truncate">
                {field.label}
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-mono text-[#667085] hidden sm:inline">
                  {config[field.key]}
                </span>
                <input
                  type="color"
                  aria-label={`Chọn ${field.label.toLowerCase()}`}
                  value={config[field.key]}
                  onChange={(e) =>
                    onChange({ [field.key]: e.target.value.toUpperCase() })
                  }
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </span>
            </label>
          ))}
        </div>

        {/* Display Options */}
        <div className="pt-2 space-y-2.5">
          <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[36px]">
            <span className="text-xs font-medium text-[#344054]">
              Làm mờ hậu cảnh (Backdrop Blur)
            </span>
            <input
              type="checkbox"
              checked={config.backdropBlur}
              onChange={(e) => onChange({ backdropBlur: e.target.checked })}
              className="w-5 h-5 accent-[#111315] rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[36px]">
            <span className="text-xs font-medium text-[#344054]">
              Hiển thị lời giải thích ngắn
            </span>
            <input
              type="checkbox"
              checked={config.showExplanation}
              onChange={(e) => onChange({ showExplanation: e.target.checked })}
              className="w-5 h-5 accent-[#111315] rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[36px]">
            <span className="text-xs font-medium text-[#344054]">
              Hiển thị văn bản gốc trích xuất (OCR)
            </span>
            <input
              type="checkbox"
              checked={config.showExtractedText}
              onChange={(e) => onChange({ showExtractedText: e.target.checked })}
              className="w-5 h-5 accent-[#111315] rounded cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

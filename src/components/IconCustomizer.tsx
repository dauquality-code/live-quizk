import React from 'react';
import type {
  FloatingIconConfig,
  IconShape,
  IconSurfaceStyle,
  MonochromeGlyph,
} from '../types/overlay';
import { MonochromeIconSvg } from './MonochromeIconSvg';

interface IconCustomizerProps {
  config: FloatingIconConfig;
  onChange: (patch: Partial<FloatingIconConfig>) => void;
  onResetIcon: () => void;
}

const GLYPHS: Array<{ id: MonochromeGlyph; label: string }> = [
  { id: 'lens', label: 'Ống kính' },
  { id: 'scan', label: 'Khung quét' },
  { id: 'eye', label: 'Thị giác' },
  { id: 'target', label: 'Kính ngắm' },
  { id: 'aperture', label: 'Khẩu độ' },
  { id: 'text', label: 'Chữ OCR' },
];

const SHAPES: Array<{ id: IconShape; label: string }> = [
  { id: 'circle', label: 'Hình tròn' },
  { id: 'squircle', label: 'Bo góc mềm' },
  { id: 'rounded', label: 'Vuông tối giản' },
];

const SURFACE_STYLES: Array<{ id: IconSurfaceStyle; label: string }> = [
  { id: 'solid', label: 'Nền đơn sắc' },
  { id: 'frosted', label: 'Kính mờ' },
  { id: 'minimal', label: 'Không nền' },
];

const MONOCHROME_TONES: Array<{
  name: string;
  fg: string;
  bg: string;
}> = [
  { name: 'Xám than', fg: '#FFFFFF', bg: '#1F242B' },
  { name: 'Đen tuyền', fg: '#FFFFFF', bg: '#111315' },
  { name: 'Bạc mờ', fg: '#374151', bg: '#E5E7EB' },
  { name: 'Trắng sạch', fg: '#111315', bg: '#FFFFFF' },
  { name: 'Xanh mực', fg: '#FFFFFF', bg: '#1E293B' },
];

export const IconCustomizer: React.FC<IconCustomizerProps> = ({
  config,
  onChange,
  onResetIcon,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#101828]">
            Biểu tượng nổi đơn sắc (Không viền trắng)
          </h2>
          <p className="mt-1 text-xs text-[#667085] leading-relaxed">
            Biểu tượng màu đơn sắc hoàn toàn không có viền trắng, hỗ trợ chỉnh độ mờ từ 0% (ẩn hẳn nhưng vẫn chạm quét được) đến 100%.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetIcon}
          className="text-xs font-medium text-[#475467] hover:text-[#101828] underline underline-offset-4 whitespace-nowrap shrink-0"
        >
          Đặt lại
        </button>
      </div>

      {/* Sliders: Opacity (0-100%) & Size */}
      <div className="pt-4 border-t border-[#E4E7EC] space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="icon-opacity-slider"
              className="text-xs font-semibold text-[#344054]"
            >
              Độ mờ biểu tượng (0 – 100%)
            </label>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#101828]">
              {config.opacity}%
            </span>
          </div>
          <input
            id="icon-opacity-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={config.opacity}
            onChange={(e) =>
              onChange({ opacity: Number(e.target.value), borderWidth: 0 })
            }
            className="w-full studio-slider"
          />
          <div className="flex items-center justify-between text-[11px] text-[#667085] font-mono">
            <span>0% (Tàng hình)</span>
            <span>50% (Mờ nhẹ)</span>
            <span>100% (Rõ nét)</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="icon-size-slider"
              className="text-xs font-semibold text-[#344054]"
            >
              Kích thước biểu tượng
            </label>
            <span className="text-xs font-mono tabular-nums text-[#101828]">
              {config.size} px
            </span>
          </div>
          <input
            id="icon-size-slider"
            type="range"
            min={28}
            max={84}
            step={2}
            value={config.size}
            onChange={(e) =>
              onChange({ size: Number(e.target.value), borderWidth: 0 })
            }
            className="w-full studio-slider"
          />
        </div>
      </div>

      {/* Glyph Selection */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-3">
        <span className="block text-xs font-semibold text-[#344054]">
          Kiểu biểu tượng đơn sắc
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {GLYPHS.map((item) => {
            const active = config.glyph === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ glyph: item.id, borderWidth: 0 })}
                className={`flex flex-col items-center justify-center gap-1.5 min-h-[68px] px-2 py-2.5 rounded-xl border text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'border-[#111315] bg-[#111315] text-white font-semibold'
                    : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#98A2B3] hover:text-[#101828]'
                }`}
              >
                <MonochromeIconSvg
                  glyph={item.id}
                  color={active ? '#FFFFFF' : '#101828'}
                  size={38}
                />
                <span className="text-[11px] whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shape & Surface Style */}
      <div className="pt-5 border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#344054]">
            Hình dáng nút nổi
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
            {SHAPES.map((shape) => {
              const active = config.shape === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ shape: shape.id, borderWidth: 0 })}
                  className={`min-h-[36px] px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#667085] hover:text-[#101828]'
                  }`}
                >
                  {shape.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#344054]">
            Chất liệu hiển thị (Không viền trắng)
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
            {SURFACE_STYLES.map((style) => {
              const active = config.surfaceStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({ surfaceStyle: style.id, borderWidth: 0 })
                  }
                  className={`min-h-[36px] px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#667085] hover:text-[#101828]'
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Monochrome Palette & Custom Pickers */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#344054]">
            Tông màu đơn sắc
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#667085]">
            {config.bgColor} / {config.fgColor}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {MONOCHROME_TONES.map((tone) => {
            const active =
              config.fgColor.toUpperCase() === tone.fg &&
              config.bgColor.toUpperCase() === tone.bg;
            return (
              <button
                key={tone.name}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    fgColor: tone.fg,
                    bgColor: tone.bg,
                    borderWidth: 0,
                  })
                }
                className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#111315] bg-[#F2F4F7] text-[#101828]'
                    : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#98A2B3]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: tone.bg }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: tone.fg }}
                  />
                </span>
                <span>{tone.name}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-4 pt-1">
          <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] cursor-pointer">
            <span className="text-xs font-medium text-[#344054]">Màu nền nút</span>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#667085]">
                {config.bgColor}
              </span>
              <input
                type="color"
                aria-label="Chọn màu nền nút nổi"
                value={config.bgColor}
                onChange={(e) =>
                  onChange({
                    bgColor: e.target.value.toUpperCase(),
                    borderWidth: 0,
                  })
                }
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </span>
          </label>

          <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] cursor-pointer">
            <span className="text-xs font-medium text-[#344054]">Màu nét biểu tượng</span>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#667085]">
                {config.fgColor}
              </span>
              <input
                type="color"
                aria-label="Chọn màu nét biểu tượng nổi"
                value={config.fgColor}
                onChange={(e) =>
                  onChange({
                    fgColor: e.target.value.toUpperCase(),
                    borderWidth: 0,
                  })
                }
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </span>
          </label>
        </div>
      </div>

      {/* Behavior Toggles */}
      <div className="pt-5 border-t border-[#E4E7EC] space-y-3">
        <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[40px]">
          <div>
            <span className="block text-xs font-semibold text-[#344054]">
              Tự động hít vào cạnh màn hình
            </span>
            <span className="block text-[11px] text-[#667085]">
              Giữ nút nổi gọn ở mép trái hoặc phải sau khi kéo thả.
            </span>
          </div>
          <input
            type="checkbox"
            checked={config.snapToEdge}
            onChange={(e) => onChange({ snapToEdge: e.target.checked })}
            className="w-5 h-5 accent-[#111315] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[40px]">
          <div>
            <span className="block text-xs font-semibold text-[#344054]">
              Hiện nhãn phụ dưới nút nổi
            </span>
            <span className="block text-[11px] text-[#667085]">
              Hiển thị chữ &ldquo;Ống kính&rdquo; nhỏ bên dưới biểu tượng đơn sắc.
            </span>
          </div>
          <input
            type="checkbox"
            checked={config.showLabel}
            onChange={(e) => onChange({ showLabel: e.target.checked })}
            className="w-5 h-5 accent-[#111315] rounded cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
};

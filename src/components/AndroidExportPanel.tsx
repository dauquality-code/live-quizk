import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import type {
  AnswerBoxConfig,
  FloatingIconConfig,
  ScanMode,
} from '../types/overlay';
import {
  generateAndroidKotlinCode,
  validateConfigImport,
} from '../utils/overlayLogic';

interface AndroidExportPanelProps {
  iconConfig: FloatingIconConfig;
  boxConfig: AnswerBoxConfig;
  scanMode: ScanMode;
  onImportConfig: (
    iconPatch: Partial<FloatingIconConfig>,
    boxPatch: Partial<AnswerBoxConfig>,
    mode?: ScanMode
  ) => void;
}

export const AndroidExportPanel: React.FC<AndroidExportPanelProps> = ({
  iconConfig,
  boxConfig,
  scanMode,
  onImportConfig,
}) => {
  const [viewFormat, setViewFormat] = useState<'kotlin' | 'json'>('kotlin');
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const kotlinCode = useMemo(
    () => generateAndroidKotlinCode(iconConfig, boxConfig, scanMode),
    [iconConfig, boxConfig, scanMode]
  );

  const jsonConfig = useMemo(
    () =>
      JSON.stringify(
        {
          app: 'LensFloat Android Overlay',
          scanRegion: 'fullscreen',
          scanMode,
          iconConfig,
          boxConfig,
        },
        null,
        2
      ),
    [iconConfig, boxConfig, scanMode]
  );

  const activeOutput = viewFormat === 'kotlin' ? kotlinCode : jsonConfig;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const filename =
      viewFormat === 'kotlin'
        ? 'FloatingLensService.kt'
        : 'lensfloat-android-config.json';
    const blob = new Blob([activeOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
    if (!importText.trim()) {
      setImportStatus({
        type: 'error',
        message: 'Vui lòng dán chuỗi JSON cấu hình trước khi áp dụng.',
      });
      return;
    }
    const result = validateConfigImport(importText);
    if (!result.ok) {
      setImportStatus({ type: 'error', message: result.error });
      return;
    }
    onImportConfig(result.iconConfig, result.boxConfig, result.scanMode);
    setImportStatus({
      type: 'success',
      message: 'Đã nạp cấu hình biểu tượng nổi và khung đáp án thành công.',
    });
    setImportText('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-[#101828]">
          Đồng bộ &amp; Xuất cấu hình Android
        </h2>
        <p className="mt-1 text-xs text-[#667085] leading-relaxed">
          Mọi thông số bạn đang tùy biến (cỡ chữ {boxConfig.fontSize}px, khung{' '}
          {boxConfig.width}×{boxConfig.maxHeight}px, nút đơn sắc {iconConfig.size}px) được cập nhật trực tiếp vào dịch vụ cửa sổ nổi Android.
        </p>
      </div>

      {/* Checklist of Android permissions */}
      <div className="pt-4 border-t border-[#E4E7EC] space-y-2.5">
        <span className="block text-xs font-semibold text-[#344054]">
          Quy trình chạy miễn phí không cần API trên Android
        </span>
        <ol className="space-y-1.5 text-xs text-[#475467] list-decimal list-inside">
          <li>
            Cấp quyền điện thoại <span className="font-mono text-[#101828]">MediaProjection</span> (Chụp toàn màn hình 100% mặc định) và <span className="font-mono text-[#101828]">SYSTEM_ALERT_WINDOW</span> (Hiển thị trên ứng dụng khác).
          </li>
          <li>
            Khi nhấn biểu tượng nổi đơn sắc, dịch vụ chụp toàn bộ màn hình điện thoại (<span className="font-mono text-[#101828]">widthPixels × heightPixels</span>) mà không cần kéo chọn vùng thủ công.
          </li>
          <li>
            Gửi ảnh qua Google ML Kit offline hoặc ứng dụng Google Ống kính (<span className="font-mono text-[#101828]">com.google.ar.lens</span>) và chạm 1 lần vào khung đáp án để ẩn nhanh.
          </li>
        </ol>
      </div>

      {/* Format Switch + Export Actions */}
      <div className="pt-4 border-t border-[#E4E7EC] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
            <button
              type="button"
              aria-pressed={viewFormat === 'kotlin'}
              onClick={() => setViewFormat('kotlin')}
              className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewFormat === 'kotlin'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#667085] hover:text-[#101828]'
              }`}
            >
              Kotlin Overlay Service
            </button>
            <button
              type="button"
              aria-pressed={viewFormat === 'json'}
              onClick={() => setViewFormat('json')}
              className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewFormat === 'json'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#667085] hover:text-[#101828]'
              }`}
            >
              Cấu hình JSON
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#101828] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-[#111315] rounded-lg hover:bg-[#272A2E] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải xuống</span>
            </button>
          </div>
        </div>

        <pre
          data-testid="android-export-code"
          className="p-3.5 rounded-xl bg-[#111315] text-[#E5E7EB] text-[11px] leading-relaxed font-mono overflow-x-auto max-h-[260px] overflow-y-auto"
        >
          <code>{activeOutput}</code>
        </pre>
      </div>

      {/* Import Config JSON */}
      <div className="pt-4 border-t border-[#E4E7EC] space-y-2.5">
        <label
          htmlFor="import-json-input"
          className="block text-xs font-semibold text-[#344054]"
        >
          Khôi phục cấu hình từ JSON
        </label>
        <textarea
          id="import-json-input"
          rows={3}
          value={importText}
          onChange={(e) => {
            setImportText(e.target.value);
            if (importStatus) setImportStatus(null);
          }}
          placeholder='Dán nội dung JSON đã xuất từ LensFloat (ví dụ: {"iconConfig": {...}, "boxConfig": {...}})'
          className="w-full p-3 text-xs font-mono bg-[#F9FAFB] border border-[#E4E7EC] rounded-xl text-[#101828] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#111315]"
        />
        <div className="flex items-center justify-between gap-3">
          {importStatus ? (
            <p
              role="status"
              className={`text-xs ${
                importStatus.type === 'error' ? 'text-[#B42318]' : 'text-[#15803D]'
              }`}
            >
              {importStatus.message}
            </p>
          ) : (
            <span className="text-[11px] text-[#667085]">
              Tự động kiểm tra và giới hạn kích thước an toàn.
            </span>
          )}
          <button
            type="button"
            onClick={handleApplyImport}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#101828] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Áp dụng JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
};

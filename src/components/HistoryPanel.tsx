import React, { useState } from 'react';
import { Check, Copy, Search, Trash2 } from 'lucide-react';
import type { LensResult, ScanMode } from '../types/overlay';

interface HistoryPanelProps {
  history: LensResult[];
  activeResultId: string | null;
  onSelectResult: (result: LensResult) => void;
  onDeleteResult: (id: string) => void;
  onClearHistory: () => void;
}

const MODE_LABELS: Record<ScanMode, string> = {
  solve: 'Giải nhanh',
  ocr: 'Trích xuất chữ',
  translate: 'Dịch Việt',
  summarize: 'Tóm tắt',
};

function formatRelativeTime(timestamp: number): string {
  const diffMin = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  return new Date(timestamp).toLocaleDateString('vi-VN');
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  activeResultId,
  onSelectResult,
  onDeleteResult,
  onClearHistory,
}) => {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | ScanMode>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = history.filter((item) => {
    const matchesMode = modeFilter === 'all' || item.mode === modeFilter;
    const q = query.trim().toLowerCase();
    const matchesText =
      !q ||
      item.answer.toLowerCase().includes(q) ||
      item.extractedText.toLowerCase().includes(q) ||
      item.sourceTitle.toLowerCase().includes(q);
    return matchesMode && matchesText;
  });

  const handleCopy = async (item: LensResult) => {
    try {
      await navigator.clipboard.writeText(item.answer);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#101828]">
            Lịch sử quét Ống kính
          </h2>
          <p className="mt-1 text-xs text-[#667085]">
            Chạm vào một mục bất kỳ để nạp lại đáp án lên khung nổi trên màn hình Android.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="text-xs font-medium text-[#B42318] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Xóa tất cả
          </button>
        )}
      </div>

      {/* Search & Mode Filter */}
      <div className="space-y-3 pt-4 border-t border-[#E4E7EC]">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong đáp án hoặc văn bản đã quét..."
            aria-label="Tìm lịch sử quét"
            className="w-full h-10 pl-9 pr-3 text-xs bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#111315]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'solve', label: 'Giải nhanh' },
              { id: 'ocr', label: 'OCR' },
              { id: 'translate', label: 'Dịch' },
              { id: 'summarize', label: 'Tóm tắt' },
            ] as const
          ).map((tab) => {
            const active = modeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setModeFilter(tab.id)}
                className={`flex-1 min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* History List */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-[#D0D5DD] rounded-xl">
          <p className="text-sm font-semibold text-[#344054]">
            Chưa có bản ghi phù hợp
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Nhấn vào biểu tượng nổi đơn sắc trên màn hình Android để quét ảnh mới.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E4E7EC] border-t border-b border-[#E4E7EC]">
          {filtered.map((item) => {
            const isSelected = activeResultId === item.id;
            return (
              <li
                key={item.id}
                className={`py-3.5 transition-colors ${
                  isSelected ? 'bg-[#F9FAFB] -mx-3 px-3 rounded-lg' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectResult(item)}
                    className="flex-1 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <p className="text-xs font-medium text-[#667085] font-mono tabular-nums">
                      <span>{item.sourceTitle}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{MODE_LABELS[item.mode]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatRelativeTime(item.timestamp)}</span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#101828] line-clamp-2">
                      {item.answer}
                    </p>
                    {item.extractedText && (
                      <p className="mt-1 text-xs text-[#667085] line-clamp-1">
                        {item.extractedText}
                      </p>
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      aria-label={`Sao chép đáp án "${item.sourceTitle}"`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#667085] hover:text-[#101828] hover:bg-[#F2F4F7] transition-colors"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteResult(item.id)}
                      aria-label={`Xóa mục "${item.sourceTitle}"`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#667085] hover:text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

import React, { useRef, useState, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  CalendarCheck,
  Clock,
  ArrowsClockwise,
  Trash,
  ShieldCheck,
  ShieldWarning,
  TreeStructure,
  CaretDown,
  CaretRight,
  Info,
  Calendar,
  TerminalWindow
} from '@phosphor-icons/react';
import type { DeviceScheduleHistoryItem } from '../../types/schedule';
import {
  getScheduleStatusInfo,
  parseWeekdaysBitmask,
  formatWallClockDateTime,
  formatDurationSeconds,
  formatDurationMinutes,
  getScheduleTypeBadge,
  translateDeviceAction,
  formatSlotIndex,
  isOvernightSchedule,
  getEffectiveRunSeconds
} from '../../lib/scheduleHelpers';
import { useToast } from '../../contexts/ToastContext';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

interface ScheduleDetailDrawerProps {
  item: DeviceScheduleHistoryItem | null;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Custom Minimal Dark Terminal JSON Syntax Highlighter
 */
const DarkTerminalJsonViewer: React.FC<{
  title: string;
  data: any;
  onCopy: (text: string, label: string) => void;
  isCopied: boolean;
}> = ({ title, data, onCopy, isCopied }) => {
  const { rawText, htmlOutput } = useMemo(() => {
    if (!data) return { rawText: '', htmlOutput: '' };
    const formatted = JSON.stringify(data, null, 2);
    const escaped = formatted
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const highlighted = escaped.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        if (/^"/.test(match)) {
          if (/:$/.test(match)) {
            return `<span class="text-[#7ee787] font-medium">${match}</span>`;
          }
          return `<span class="text-[#a5d6ff] font-normal">${match}</span>`;
        }
        if (/true|false/.test(match)) {
          return `<span class="text-[#ff7b72] font-medium">${match}</span>`;
        }
        if (/null/.test(match)) {
          return `<span class="text-[#d2a8ff] italic font-normal">${match}</span>`;
        }
        return `<span class="text-[#ffa657] font-mono font-normal">${match}</span>`;
      }
    );

    return { rawText: formatted, htmlOutput: highlighted };
  }, [data]);

  return (
    <div className="rounded-xl bg-[#0d1117] border border-white/[0.08] overflow-hidden shadow-2xs">
      <div className="px-3.5 py-2 bg-[#161b22] border-b border-white/5 flex items-center justify-between text-xs select-none">
        <span className="font-mono text-[11px] font-medium text-slate-300">
          {title}
        </span>
        {rawText && (
          <button
            type="button"
            onClick={() => onCopy(rawText, title)}
            className="flex items-center gap-1 text-[11px] font-mono font-normal text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 px-2 py-0.5 rounded transition-all active:scale-95 cursor-pointer ring-1 ring-white/10"
            title={`Sao chép ${title}`}
          >
            {isCopied ? <Check size={12} weight="bold" className="text-emerald-400" /> : <Copy size={12} />}
            <span>{isCopied ? 'Đã chép' : 'Sao chép'}</span>
          </button>
        )}
      </div>
      <pre
        className="p-3.5 text-[12px] font-mono leading-relaxed text-[#c9d1d9] overflow-x-auto max-h-80 select-text scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
        dangerouslySetInnerHTML={{ __html: htmlOutput }}
      />
    </div>
  );
};

export const ScheduleDetailDrawer: React.FC<ScheduleDetailDrawerProps> = ({
  item,
  isOpen,
  onClose
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isJsonOpen, setIsJsonOpen] = useState(false);
  const { showToast } = useToast();

  useGSAP(() => {
    if (isOpen && item) {
      gsap.fromTo(
        '.drawer-backdrop',
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: 'power2.out' }
      );
      gsap.fromTo(
        '.drawer-content',
        { x: '100%', opacity: 0.8 },
        { x: '0%', opacity: 1, duration: 0.45, ease: 'power3.out' }
      );
    }
  }, { dependencies: [isOpen, item], scope: drawerRef });

  if (!isOpen || !item) return null;

  const statusInfo = getScheduleStatusInfo(item);
  const weekdaysInfo = parseWeekdaysBitmask(item.weekdays);
  const typeBadge = getScheduleTypeBadge(item.scheduleType);
  const isOvernight = isOvernightSchedule(item.startTime, item.endTime);
  const isDeleted = item.isScheduleDeleted || item.isScheduleTimeDeleted || item.isOccurrenceDeleted;
  const isFinishedSynced = Boolean(item.occurrenceFinishedSyncedAt);
  const isPublished = Boolean(item.occurrencePublishedAt);
  const isAttempted = Boolean(item.occurrenceLastAttemptAt);
  const isRetryHigh = (item.occurrenceRetryCount ?? 0) > 1;

  const copyToClipboard = (text: string, label: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(`Đã sao chép ${label}`, 'info');
    setTimeout(() => {
      setCopiedKey(prev => (prev === key ? null : prev));
    }, 2000);
  };

  const handleCopyJson = () => {
    copyToClipboard(JSON.stringify(item, null, 2), 'toàn bộ JSON', 'raw_json');
  };

  return (
    <div ref={drawerRef} className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="drawer-backdrop fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content Panel: Rộng rãi, đồng bộ phong cách với IoT Trace Drawer */}
      <div className="drawer-content relative z-10 w-full md:w-[76vw] lg:w-[68vw] xl:w-[62vw] min-w-[500px] max-w-[1360px] bg-surface-panel shadow-2xl border-l border-black/[0.06] flex flex-col h-full overflow-hidden">
        
        {/* 1. Header Area */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/[0.04] bg-surface-base/60 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-brand-blue/10 text-brand-blue flex items-center justify-center ring-1 ring-brand-blue/20 shrink-0 shadow-2xs">
              <CalendarCheck size={24} weight="bold" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-text-main tracking-tight font-sans">
                  Chi Tiết Lịch Trình
                </h2>
                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium ${typeBadge.badgeClass}`}>
                  {typeBadge.label}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-black/[0.04] text-slate-700 border border-black/[0.05]">
                  Slot {formatSlotIndex(item.scheduleIotIndex)}
                </span>
              </div>

              {/* Copyable Schedule ID */}
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-text-muted font-normal">Schedule ID:</span>
                <span className="text-xs font-mono font-medium text-brand-blue bg-blue-50/80 px-2 py-0.5 rounded-md border border-brand-blue/20 select-all truncate">
                  {item.scheduleId}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(item.scheduleId, 'Schedule ID', 'schedule_id')}
                  className="p-1 text-slate-400 hover:text-brand-blue rounded hover:bg-black/5 transition-colors cursor-pointer"
                  title="Sao chép Schedule ID"
                >
                  {copiedKey === 'schedule_id' ? (
                    <Check size={12} weight="bold" className="text-emerald-600" />
                  ) : (
                    <Copy size={12} />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopyJson}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-main bg-surface-input hover:bg-white rounded-xl ring-1 ring-black/5 transition-all active:scale-95 shadow-2xs cursor-pointer"
              title="Sao chép toàn bộ JSON"
            >
              {copiedKey === 'raw_json' ? (
                <Check size={14} weight="bold" className="text-emerald-600" />
              ) : (
                <Copy size={14} />
              )}
              <span>{copiedKey === 'raw_json' ? 'Đã chép' : 'Copy JSON'}</span>
            </button>

            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-text-muted hover:text-text-main hover:bg-black/5 transition-all active:scale-95 cursor-pointer"
              title="Đóng Drawer"
            >
              <X size={20} weight="bold" />
            </button>
          </div>
        </div>

        {/* 2. Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">

          {/* HERO BANNER: Trạng Thái Vận Hành & Lệnh Điều Khiển */}
          <div className="p-4.5 rounded-2xl bg-surface-base border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.02)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Trạng thái chính */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium ring-1 shadow-2xs ${statusInfo.badgeClass}`}>
                  <div className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotColorClass}`} />
                  <span>{statusInfo.label}</span>
                </div>

                {/* Trạng thái kích hoạt parent */}
                {isDeleted ? (
                  <span className="inline-flex items-center gap-1 text-xs text-rose-600 font-medium px-2.5 py-1 rounded-lg bg-rose-50 ring-1 ring-rose-200/80">
                    <Trash size={13} weight="bold" />
                    Đã xóa
                  </span>
                ) : item.isActive ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium px-2.5 py-1 rounded-lg bg-emerald-50 ring-1 ring-emerald-200/80">
                    <ShieldCheck size={14} weight="bold" />
                    Đang kích hoạt
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600 font-medium px-2.5 py-1 rounded-lg bg-slate-100 ring-1 ring-slate-200/80">
                    <ShieldWarning size={14} weight="bold" />
                    Tạm dừng
                  </span>
                )}
              </div>

              {/* Lệnh & Slot */}
              <div className="flex items-center gap-2">
                <div className="text-left sm:text-right">
                  <span className="text-[11px] text-text-muted block font-normal">Lệnh Điều Khiển</span>
                  <span className="text-xs sm:text-sm font-semibold text-brand-blue font-sans">
                    {translateDeviceAction(item.iotActionCode || item.deviceAction)}
                  </span>
                </div>
              </div>
            </div>

            {/* Chi tiết ý nghĩa trạng thái */}
            <div className="pt-2.5 border-t border-black/[0.04] text-xs text-slate-600 font-normal flex items-start gap-2 leading-relaxed">
              <Info size={15} weight="bold" className="text-brand-blue shrink-0 mt-0.5" />
              <span>{statusInfo.detailMessage}</span>
            </div>
          </div>

          {/* KHỐI A: Cấu Hình Khung Giờ & Chu Kỳ Lặp */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 flex items-center gap-2">
              <Clock size={15} weight="bold" className="text-brand-blue" />
              <span>Cấu hình khung giờ & chu kỳ lặp</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Khung giờ chạy */}
              <div className="p-4 rounded-xl bg-blue-50/30 border border-blue-100/60 flex flex-col justify-between">
                <span className="text-[11px] font-normal text-text-muted block">Khung Giờ Chạy</span>
                <div className="text-sm sm:text-base font-semibold text-slate-800 font-mono mt-1 flex items-center gap-1.5 flex-wrap">
                  <span>{item.startTime || '--:--'}</span>
                  <span className="text-slate-400 font-normal text-xs">→</span>
                  <span>{item.endTime || '--:--'}</span>
                  {isOvernight && (
                    <span className="text-[10px] font-sans font-medium px-1.5 py-0.5 rounded bg-brand-orange/10 text-brand-orange ring-1 ring-brand-orange/20">
                      +1 ngày
                    </span>
                  )}
                </div>
              </div>

              {/* Thời lượng chạy / nghỉ */}
              <div className="p-4 rounded-xl bg-emerald-50/30 border border-emerald-100/60 flex flex-col justify-between">
                <span className="text-[11px] font-normal text-text-muted block">Thời Lượng (Chạy / Nghỉ)</span>
                <p className="text-sm sm:text-base font-semibold text-emerald-800 font-mono mt-1">
                  {formatDurationSeconds(getEffectiveRunSeconds(item))} <span className="text-slate-400 font-normal text-xs">/</span> {formatDurationMinutes(item.stopMinutes || item.pauseTime)}
                </p>
              </div>

              {/* Chu kỳ áp dụng */}
              <div className="p-4 rounded-xl bg-indigo-50/30 border border-indigo-100/60 sm:col-span-2 lg:col-span-1 flex flex-col justify-between">
                <span className="text-[11px] font-normal text-text-muted block">Ngày Bắt Đầu / Kết Thúc</span>
                <p className="text-xs sm:text-sm font-medium text-slate-800 font-mono mt-1">
                  {item.runDate || '--'} <span className="text-slate-400 font-normal">→</span> {item.repeatEndDate || 'Vô hạn'}
                </p>
              </div>
            </div>

            {/* Weekdays Bitmask Panel (Nếu lặp hàng tuần) */}
            {item.scheduleType === 'Weekly' && (
              <div className="p-4 rounded-xl bg-surface-base/80 border border-black/[0.04] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 flex items-center gap-1.5">
                    <Calendar size={14} weight="bold" className="text-brand-blue" />
                    <span>Ngày lặp trong tuần (Bitmask: {item.weekdays})</span>
                  </span>
                  <span className="font-medium text-brand-blue">{weekdaysInfo.summaryText}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {weekdaysInfo.days.map(d => (
                    <span
                      key={d.bit}
                      className={`px-3 py-1 rounded-lg text-xs transition-all ${
                        d.isActive
                          ? 'bg-brand-blue text-white font-medium shadow-2xs'
                          : 'bg-black/[0.03] text-slate-400 font-normal'
                      }`}
                      title={`${d.label}: ${d.isActive ? 'Bật lặp' : 'Không lặp'}`}
                    >
                      {d.label} ({d.short})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* KHỐI B: Tiến Trình Đồng Bộ & Vận Hành IoT */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 flex items-center gap-2">
              <ArrowsClockwise size={15} weight="bold" className="text-brand-blue" />
              <span>Tiến trình đồng bộ & vận hành IoT (Occurrence Telemetry)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Occurrence ID */}
              <div className="p-3.5 rounded-xl bg-surface-input border border-black/[0.03] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-normal text-text-muted">Occurrence ID</span>
                  {item.occurrenceId && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.occurrenceId!, 'Occurrence ID', 'occ_id')}
                      className="p-1 text-slate-400 hover:text-brand-blue rounded hover:bg-black/5 transition-colors cursor-pointer"
                      title="Sao chép Occurrence ID"
                    >
                      {copiedKey === 'occ_id' ? <Check size={12} weight="bold" className="text-emerald-600" /> : <Copy size={12} />}
                    </button>
                  )}
                </div>
                <p className="text-xs font-mono font-medium text-brand-blue truncate mt-1 select-all" title={item.occurrenceId || 'Chưa materialize'}>
                  {item.occurrenceId || 'Chưa materialize (Chưa đến giờ sinh)'}
                </p>
              </div>

              {/* Khung giờ Occurrence Thực Tế */}
              <div className="p-3.5 rounded-xl bg-surface-input border border-black/[0.03] flex flex-col justify-between">
                <span className="text-[11px] font-normal text-text-muted block">Ngày & Giờ Lần Chạy Thực Tế</span>
                <p className="text-xs sm:text-sm font-mono font-semibold text-slate-800 mt-1">
                  {item.occurrenceDate || item.runDate} &bull; {item.startTime} → {item.endTime}
                </p>
              </div>

              {/* Mốc thời gian xuất bản */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isPublished ? 'bg-blue-50/40 border-blue-100/60' : 'bg-surface-input border-black/[0.03]'
              }`}>
                <span className="text-[11px] font-normal text-text-muted block">Thời Điểm Xuất Bản (Published)</span>
                <p className={`text-xs font-mono mt-1 ${isPublished ? 'font-medium text-blue-900' : 'text-slate-400 italic'}`}>
                  {formatWallClockDateTime(item.occurrencePublishedAt)}
                </p>
              </div>

              {/* Hoàn tất đồng bộ */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isFinishedSynced ? 'bg-emerald-50/40 border-emerald-100/60' : 'bg-surface-input border-black/[0.03]'
              }`}>
                <span className="text-[11px] font-normal text-text-muted block">Hoàn Tất Đồng Bộ (Finished)</span>
                <p className={`text-xs font-mono mt-1 ${isFinishedSynced ? 'font-semibold text-emerald-800' : 'text-slate-400 italic'}`}>
                  {formatWallClockDateTime(item.occurrenceFinishedSyncedAt)}
                </p>
              </div>

              {/* Lần thử cuối */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isAttempted ? 'bg-slate-50 border-black/[0.04]' : 'bg-surface-input border-black/[0.03]'
              }`}>
                <span className="text-[11px] font-normal text-text-muted block">Lần Thử Cuối (Last Attempt)</span>
                <p className={`text-xs font-mono mt-1 ${isAttempted ? 'font-medium text-slate-700' : 'text-slate-400 italic'}`}>
                  {formatWallClockDateTime(item.occurrenceLastAttemptAt)}
                </p>
              </div>

              {/* Số lần thử lại */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isRetryHigh ? 'bg-amber-50/40 border-amber-200/60' : 'bg-surface-input border-black/[0.03]'
              }`}>
                <span className="text-[11px] font-normal text-text-muted block">Số Lần Thử Lại (Retry Count)</span>
                <div className="flex items-center gap-2 mt-1">
                  <p className={`text-xs font-mono ${isRetryHigh ? 'font-semibold text-amber-800' : 'font-medium text-slate-700'}`}>
                    {item.occurrenceRetryCount ?? 0} lần
                  </p>
                  {isRetryHigh && (
                    <span className="text-[10px] font-medium text-amber-700 bg-amber-50 ring-1 ring-amber-200/80 px-2 py-0.5 rounded-md">
                      Đã thử nhiều lần
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* KHỐI C: Cây Vòng Đời & Lịch Sử Audit (3 Tầng Stepper) */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 flex items-center gap-2">
              <TreeStructure size={15} weight="bold" className="text-brand-blue" />
              <span>Cây vòng đời & lịch sử audit (3 tầng)</span>
            </h3>

            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-black/[0.06]">
              
              {/* Tầng 1: Cấu hình Lịch (Schedule Definition) */}
              <div className="relative p-4 rounded-2xl bg-indigo-50/20 border border-indigo-100/50 space-y-2">
                <div className="absolute -left-6 top-4 w-3.5 h-3.5 rounded-full bg-indigo-500 ring-4 ring-indigo-50 flex items-center justify-center" />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">1. Cấu Hình Lịch (Schedule)</span>
                    <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-black/5 select-all">
                      {item.scheduleId}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.scheduleId, 'Schedule ID', 'sched_id_step')}
                      className="text-slate-400 hover:text-brand-blue p-0.5 cursor-pointer"
                      title="Sao chép ID"
                    >
                      {copiedKey === 'sched_id_step' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                    </button>
                  </div>
                  {item.isScheduleDeleted ? (
                    <span className="text-rose-600 font-medium text-xs flex items-center gap-1 bg-rose-50 px-2 py-0.5 rounded ring-1 ring-rose-200">
                      <Trash size={12} weight="bold" /> Đã xóa
                    </span>
                  ) : (
                    <span className="text-emerald-700 font-medium text-xs flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded ring-1 ring-emerald-200/70">
                      <Check size={13} weight="bold" /> Đang tồn tại
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-text-muted font-mono leading-relaxed space-y-0.5">
                  <p>Tạo lúc: {formatWallClockDateTime(item.scheduleCreatedAt)}{item.scheduleCreatedBy ? ` • Bởi: ${item.scheduleCreatedBy.slice(0, 8)}...` : ''}</p>
                  {item.scheduleUpdatedAt && <p>Cập nhật: {formatWallClockDateTime(item.scheduleUpdatedAt)}{item.scheduleUpdatedBy ? ` • Bởi: ${item.scheduleUpdatedBy.slice(0, 8)}...` : ''}</p>}
                  {item.isScheduleDeleted && <p className="text-rose-600">Xóa lúc: {formatWallClockDateTime(item.scheduleDeletedAt)}{item.scheduleDeletedBy ? ` • Bởi: ${item.scheduleDeletedBy.slice(0, 8)}...` : ''}</p>}
                </div>
              </div>

              {/* Tầng 2: Khung Giờ (ScheduleTime Slot) */}
              <div className="relative p-4 rounded-2xl bg-blue-50/20 border border-blue-100/50 space-y-2">
                <div className="absolute -left-6 top-4 w-3.5 h-3.5 rounded-full bg-brand-blue ring-4 ring-blue-50 flex items-center justify-center" />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">2. Khung Giờ Cấu Hình (ScheduleTime)</span>
                    <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-black/5 select-all">
                      {item.scheduleTimeId}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.scheduleTimeId, 'ScheduleTime ID', 'sched_time_id')}
                      className="text-slate-400 hover:text-brand-blue p-0.5 cursor-pointer"
                      title="Sao chép ID"
                    >
                      {copiedKey === 'sched_time_id' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                    </button>
                  </div>
                  {item.isScheduleTimeDeleted ? (
                    <span className="text-rose-600 font-medium text-xs flex items-center gap-1 bg-rose-50 px-2 py-0.5 rounded ring-1 ring-rose-200">
                      <Trash size={12} weight="bold" /> Đã xóa
                    </span>
                  ) : (
                    <span className="text-emerald-700 font-medium text-xs flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded ring-1 ring-emerald-200/70">
                      <Check size={13} weight="bold" /> Đang tồn tại
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-text-muted font-mono leading-relaxed space-y-0.5">
                  <p>Tạo lúc: {formatWallClockDateTime(item.scheduleTimeCreatedAt)}{item.scheduleTimeDeletedBy ? ` • Bởi: ${item.scheduleTimeDeletedBy.slice(0, 8)}...` : ''}</p>
                  {item.scheduleTimeUpdatedAt && <p>Cập nhật: {formatWallClockDateTime(item.scheduleTimeUpdatedAt)}</p>}
                  {item.isScheduleTimeDeleted && <p className="text-rose-600">Xóa lúc: {formatWallClockDateTime(item.scheduleTimeDeletedAt)}</p>}
                </div>
              </div>

              {/* Tầng 3: Lần Chạy Thực Tế (Occurrence Instance) */}
              <div className="relative p-4 rounded-2xl bg-emerald-50/20 border border-emerald-100/50 space-y-2">
                <div className="absolute -left-6 top-4 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50 flex items-center justify-center" />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">3. Lần Chạy Thực Tế (Occurrence)</span>
                    {item.occurrenceId ? (
                      <>
                        <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-black/5 select-all">
                          {item.occurrenceId}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(item.occurrenceId!, 'Occurrence ID', 'occ_id_step')}
                          className="text-slate-400 hover:text-brand-blue p-0.5 cursor-pointer"
                          title="Sao chép ID"
                        >
                          {copiedKey === 'occ_id_step' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic font-normal">Chưa sinh lần chạy</span>
                    )}
                  </div>
                  {item.isOccurrenceDeleted ? (
                    <span className="text-rose-600 font-medium text-xs flex items-center gap-1 bg-rose-50 px-2 py-0.5 rounded ring-1 ring-rose-200">
                      <Trash size={12} weight="bold" /> Đã xóa
                    </span>
                  ) : item.occurrenceId ? (
                    <span className="text-emerald-700 font-medium text-xs flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded ring-1 ring-emerald-200/70">
                      <Check size={13} weight="bold" /> Đã sinh lần chạy
                    </span>
                  ) : (
                    <span className="text-slate-400 font-normal text-xs">Chưa tạo</span>
                  )}
                </div>
                <div className="text-[11px] text-text-muted font-mono leading-relaxed space-y-0.5">
                  <p>Tạo lúc: {item.occurrenceCreatedAt ? formatWallClockDateTime(item.occurrenceCreatedAt) : 'Chưa có mốc thời gian'}</p>
                  {item.occurrenceUpdatedAt && <p>Cập nhật: {formatWallClockDateTime(item.occurrenceUpdatedAt)}</p>}
                  {item.isOccurrenceDeleted && <p className="text-rose-600">Xóa lúc: {formatWallClockDateTime(item.occurrenceDeletedAt)}</p>}
                </div>
              </div>

            </div>
          </div>

          {/* KHỐI D: Dữ Liệu JSON Gốc (Raw Payload Terminal) */}
          <div className="border border-black/[0.05] rounded-xl overflow-hidden shadow-2xs bg-surface-base/50">
            <button
              type="button"
              onClick={() => setIsJsonOpen(!isJsonOpen)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 bg-black/[0.02] hover:bg-black/[0.04] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <TerminalWindow size={16} weight="bold" className="text-brand-blue" />
                <span>Dữ Liệu JSON Gốc (Raw Payload)</span>
              </span>
              {isJsonOpen ? <CaretDown size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
            </button>

            {isJsonOpen && (
              <div className="p-4 bg-surface-panel border-t border-black/[0.04]">
                <DarkTerminalJsonViewer
                  title="Schedule Occurrence Payload"
                  data={item}
                  onCopy={(text) => copyToClipboard(text, 'toàn bộ JSON', 'raw_json')}
                  isCopied={copiedKey === 'raw_json'}
                />
              </div>
            )}
          </div>

        </div>

        {/* 3. Footer */}
        <div className="p-4 px-6 border-t border-black/[0.06] bg-surface-base/80 backdrop-blur-md flex items-center justify-between shrink-0">
          <span className="text-xs text-text-muted font-mono">
            Device Schedule Occurrence Explorer
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-xs font-medium shadow-volume-btn hover:shadow-volume-btn-hover transition-all active:scale-95 cursor-pointer"
          >
            Đóng Panel
          </button>
        </div>

      </div>
    </div>
  );
};

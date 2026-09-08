import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Cpu,
  Clock,
  WarningCircle,
  CheckCircle,
  Info,
  ArrowsClockwise,
  Broadcast,
  CaretDown,
  CaretRight,
  MapPin,
  User,
  CalendarCheck,
  TerminalWindow
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { DeviceActivityLog, IoTInteraction } from '../../types/activityLogTypes';
import { activityLogApi } from '../../api/activityLogApi';
import { useToast } from '../../contexts/ToastContext';
import { parseAndExplainLog } from '../../lib/logTranslationHelper';

interface IoTTraceDrawerProps {
  log: DeviceActivityLog | null;
  zoneName?: string;
  isOpen: boolean;
  onClose: () => void;
}

const formatPhase = (phase: string) => {
  switch (phase?.toLowerCase()) {
    case 'toggle-device':
      return 'Bật/Tắt thiết bị';
    case 'sync-schedule':
      return 'Đồng bộ lịch trình';
    case 'pause-schedule':
      return 'Tạm dừng lịch trình';
    case 'resume-schedule':
      return 'Tiếp tục lịch trình';
    case 'delete-force-off':
      return 'Xóa & Tắt thiết bị';
    default:
      return phase || 'Không xác định';
  }
};

const getOutcomeInfo = (outcome: string) => {
  const o = outcome?.toLowerCase();
  switch (o) {
    case 'acknowledged':
      return {
        label: 'Đã tiếp nhận',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/90',
        icon: <CheckCircle size={14} weight="bold" className="text-emerald-600" />
      };
    case 'device-rejected':
      return {
        label: 'Thiết bị từ chối',
        badgeClass: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/90',
        icon: <WarningCircle size={14} weight="bold" className="text-rose-500" />
      };
    case 'http-failure':
      return {
        label: 'Lỗi HTTP',
        badgeClass: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/90',
        icon: <WarningCircle size={14} weight="bold" className="text-rose-500" />
      };
    case 'timeout':
      return {
        label: 'Hết thời gian (Timeout)',
        badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/90',
        icon: <Clock size={14} weight="bold" className="text-amber-600" />
      };
    case 'cancelled':
      return {
        label: 'Đã hủy',
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/90',
        icon: <WarningCircle size={14} weight="bold" className="text-slate-500" />
      };
    case 'parse-failure':
      return {
        label: 'Lỗi cú pháp',
        badgeClass: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/90',
        icon: <WarningCircle size={14} weight="bold" className="text-rose-500" />
      };
    case 'transport-failure':
      return {
        label: 'Lỗi đường truyền',
        badgeClass: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/90',
        icon: <WarningCircle size={14} weight="bold" className="text-rose-500" />
      };
    default:
      return {
        label: outcome || 'Chưa xác định',
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/90',
        icon: <Info size={14} weight="bold" className="text-slate-500" />
      };
  }
};

const formatUtcTime = (isoString?: string) => {
  if (!isoString) return '--:--:--';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${d.getMilliseconds().toString().padStart(3, '0')}`;
};

const calculateDuration = (start?: string, end?: string) => {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (isNaN(s) || isNaN(e) || e < s) return null;
  const diffMs = e - s;
  if (diffMs < 1000) return `${diffMs} ms`;
  return `${(diffMs / 1000).toFixed(2)} s`;
};

/**
 * Custom Dark Terminal JSON Syntax Highlighter
 */
interface DarkTerminalJsonViewerProps {
  title: string;
  data: any;
  isTruncated?: boolean;
  onCopy: (text: string, label: string) => void;
  isCopied: boolean;
  emptyFallbackText?: string;
}

const DarkTerminalJsonViewer: React.FC<DarkTerminalJsonViewerProps> = ({
  title,
  data,
  isTruncated,
  onCopy,
  isCopied,
  emptyFallbackText = '(Không có dữ liệu)'
}) => {
  const { rawText, htmlOutput } = useMemo(() => {
    if (!data) return { rawText: '', htmlOutput: '' };

    let formatted = '';
    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data);
        formatted = JSON.stringify(parsed, null, 2);
      } catch {
        formatted = data;
      }
    } else {
      formatted = JSON.stringify(data, null, 2);
    }

    const escaped = formatted
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const highlighted = escaped.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        if (/^"/.test(match)) {
          if (/:$/.test(match)) {
            // Key name (Emerald green)
            return `<span class="text-[#7ee787] font-medium">${match}</span>`;
          }
          // String value (Soft Sky Blue)
          return `<span class="text-[#a5d6ff] font-normal">${match}</span>`;
        }
        if (/true|false/.test(match)) {
          // Boolean (Coral Red)
          return `<span class="text-[#ff7b72] font-medium">${match}</span>`;
        }
        if (/null/.test(match)) {
          // Null (Lavender Purple)
          return `<span class="text-[#d2a8ff] italic font-normal">${match}</span>`;
        }
        // Number (Warm Orange)
        return `<span class="text-[#ffa657] font-mono font-normal">${match}</span>`;
      }
    );

    return { rawText: formatted, htmlOutput: highlighted };
  }, [data]);

  return (
    <div className="rounded-xl bg-[#0d1117] border border-white/[0.08] overflow-hidden">
      {/* Terminal Minimal Header Bar */}
      <div className="px-3.5 py-2 bg-[#161b22] border-b border-white/5 flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-medium text-slate-300">
            {title}
          </span>

          {isTruncated && (
            <span className="text-[9px] font-sans font-medium bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded ring-1 ring-amber-400/30">
              Rút gọn
            </span>
          )}
        </div>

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

      {/* Code Text Body */}
      {htmlOutput ? (
        <pre
          className="p-3.5 text-[12px] font-mono leading-relaxed text-[#c9d1d9] overflow-x-auto max-h-72 select-text scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
          dangerouslySetInnerHTML={{ __html: htmlOutput }}
        />
      ) : (
        <div className="p-3.5 text-xs font-mono text-slate-500 italic bg-[#0d1117]">
          {emptyFallbackText}
        </div>
      )}
    </div>
  );
};

export const IoTTraceDrawer: React.FC<IoTTraceDrawerProps> = ({
  log,
  zoneName,
  isOpen,
  onClose
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [traceLog, setTraceLog] = useState<DeviceActivityLog | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedPayloads, setExpandedPayloads] = useState<Record<string, boolean>>({});
  const { showToast } = useToast();

  const fetchTraceDetail = async (traceId: string) => {
    setIsLoading(true);
    try {
      const data = await activityLogApi.getLogTrace(traceId);
      setTraceLog(data || log);
    } catch (error) {
      console.error('Failed to fetch IoT trace details', error);
      showToast('Không thể tải chi tiết Trace IoT', 'error');
      setTraceLog(log);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && log?.ioTTraceId) {
      fetchTraceDetail(log.ioTTraceId);
    } else {
      setTraceLog(null);
    }
  }, [isOpen, log?.ioTTraceId]);

  useGSAP(() => {
    if (isOpen) {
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
  }, { dependencies: [isOpen], scope: drawerRef });

  if (!isOpen || !log) return null;

  const currentLog = traceLog || log;
  const explanation = parseAndExplainLog(currentLog.action, currentLog.actionDetail, Number(currentLog.result), currentLog.errorMessage);
  const annotation = explanation.vietnameseReason || (explanation.vietnameseTitle !== currentLog.action ? explanation.vietnameseTitle : '');
  const trace = currentLog.ioTInteractionTrace;
  const interactions: IoTInteraction[] = trace?.interactions
    ? [...trace.interactions].sort((a, b) => a.sequence - b.sequence)
    : [];

  const isUuid = (str?: string) => Boolean(str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim()));
  const effectiveZone = zoneName || (currentLog as any).zoneName || (!isUuid(currentLog.zoneId) ? currentLog.zoneId : undefined);

  // Split breadcrumb for enhanced UI emphasis
  const pathParts = [effectiveZone, currentLog.pondName, currentLog.deviceHubName].filter(p => Boolean(p) && !isUuid(p));
  const deviceTarget = currentLog.deviceName;

  const breadcrumbFull = [
    effectiveZone,
    currentLog.pondName,
    currentLog.deviceHubName,
    currentLog.deviceName
  ].filter(p => Boolean(p) && !isUuid(p)).join(' › ');

  const copyToClipboard = (text: string, label: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(`Đã sao chép ${label}`, 'info');
    setTimeout(() => {
      setCopiedKey(prev => (prev === key ? null : prev));
    }, 2000);
  };

  const handleCopyFullJson = () => {
    if (currentLog) {
      copyToClipboard(JSON.stringify(currentLog, null, 2), 'toàn bộ Trace JSON', 'full_json');
    }
  };

  const togglePayload = (key: string) => {
    setExpandedPayloads(prev => ({
      ...prev,
      [key]: prev[key] === undefined ? false : !prev[key]
    }));
  };

  return (
    <div ref={drawerRef} className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="drawer-backdrop fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content Panel: Rộng rãi, dễ đọc */}
      <div className="drawer-content relative z-10 w-full md:w-[76vw] lg:w-[68vw] xl:w-[62vw] min-w-[500px] max-w-[1360px] bg-surface-panel shadow-2xl border-l border-black/[0.06] flex flex-col h-full overflow-hidden">
        
        {/* 1. Header Area */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/[0.04] bg-surface-base/60 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-brand-blue/10 text-brand-blue flex items-center justify-center ring-1 ring-brand-blue/20 shrink-0 shadow-2xs">
              <Broadcast size={24} weight="bold" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-text-main tracking-tight font-sans">
                  Chi Tiết Trace IoT
                </h2>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20" title={currentLog.action}>
                  {currentLog.action || 'Thao tác'}
                </span>
                {annotation && (
                  <span className="text-xs text-slate-500 font-medium hidden sm:inline-block">
                    — {annotation}
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted truncate mt-0.5 font-normal flex items-center gap-1.5">
                <span className="text-slate-700 font-medium">{currentLog.deviceName || 'Thiết bị'}</span>
                {currentLog.deviceCode && (
                  <>
                    <span className="text-slate-300">&bull;</span>
                    <span className="text-slate-500 font-mono">{currentLog.deviceCode}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {currentLog.ioTTraceId && (
              <button
                onClick={() => fetchTraceDetail(currentLog.ioTTraceId!)}
                disabled={isLoading}
                className="flex items-center justify-center w-9 h-9 rounded-xl bg-surface-input hover:bg-white text-text-muted hover:text-brand-blue ring-1 ring-black/5 transition-all active:scale-95 shadow-2xs disabled:opacity-50 cursor-pointer"
                title="Tải lại Trace"
              >
                <ArrowsClockwise size={16} weight="bold" className={isLoading ? 'animate-spin' : ''} />
              </button>
            )}

            <button
              onClick={handleCopyFullJson}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-main bg-surface-input hover:bg-white rounded-xl ring-1 ring-black/5 transition-all active:scale-95 shadow-2xs cursor-pointer"
              title="Sao chép toàn bộ JSON"
            >
              {copiedKey === 'full_json' ? (
                <Check size={14} weight="bold" className="text-emerald-600" />
              ) : (
                <Copy size={14} />
              )}
              <span>{copiedKey === 'full_json' ? 'Đã chép' : 'Copy JSON'}</span>
            </button>

            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-text-muted hover:text-text-main hover:bg-black/5 transition-all active:scale-95 cursor-pointer"
              title="Đóng (Esc)"
            >
              <X size={20} weight="bold" />
            </button>
          </div>
        </div>

        {/* 2. Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          
          {/* HERO BANNER: Thông Tin Phiên Vết (Điểm nhấn màu sắc hài hòa) */}
          <div className="p-4.5 rounded-2xl bg-surface-base border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.02)] space-y-3.5">
            {/* Trace ID Header Line */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-black/[0.04]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs text-text-muted font-medium shrink-0">
                  Trace ID:
                </span>
                <span className="text-xs font-mono font-medium text-brand-blue bg-blue-50/80 px-2.5 py-1 rounded-lg border border-brand-blue/20 shadow-2xs select-all truncate">
                  {currentLog.ioTTraceId || 'N/A'}
                </span>
              </div>
              {currentLog.ioTTraceId && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(currentLog.ioTTraceId!, 'Trace ID', 'trace_id')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white text-text-muted hover:text-brand-blue border border-black/[0.06] hover:shadow-2xs transition-all active:scale-95 cursor-pointer shrink-0"
                >
                  {copiedKey === 'trace_id' ? <Check size={13} weight="bold" className="text-emerald-600" /> : <Copy size={13} />}
                  <span>{copiedKey === 'trace_id' ? 'Đã chép' : 'Sao chép ID'}</span>
                </button>
              )}
            </div>

            {/* 3 Mục thông tin với tỷ lệ 5 : 3 : 4 */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 pt-0.5 text-xs">
              {/* Vị trí phân cấp (5/12 diện tích) */}
              <div className="flex items-start gap-3 min-w-0 md:col-span-5 lg:col-span-5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center shrink-0 ring-1 ring-brand-blue/15 shadow-2xs">
                  <MapPin size={16} weight="bold" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] text-text-muted block font-normal">Vị trí phân cấp</span>
                  <p className="text-xs font-medium text-slate-700 mt-0.5 leading-relaxed break-words">
                    {pathParts.length > 0 ? (
                      <>
                        <span className="text-slate-500">{pathParts.join(' › ')}</span>
                        {deviceTarget && (
                          <span className="text-slate-800 font-semibold"> › {deviceTarget}</span>
                        )}
                      </>
                    ) : (
                      breadcrumbFull || 'Thiết bị'
                    )}
                  </p>
                </div>
              </div>

              {/* Người thực hiện (3/12 diện tích) */}
              <div className="flex items-start gap-3 min-w-0 md:col-span-3 lg:col-span-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 ring-1 ring-indigo-200/50 shadow-2xs">
                  <User size={16} weight="bold" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] text-text-muted block font-normal">Người thực hiện</span>
                  <span className="text-xs text-slate-800 font-semibold block mt-0.5 truncate" title={currentLog.actorName?.trim() || 'Hệ thống'}>
                    {currentLog.actorName?.trim() || 'Hệ thống'}
                  </span>
                </div>
              </div>

              {/* Thời gian ghi nhận (4/12 diện tích) */}
              <div className="flex items-start gap-3 min-w-0 md:col-span-4 lg:col-span-4">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 ring-1 ring-emerald-200/50 shadow-2xs">
                  <CalendarCheck size={16} weight="bold" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] text-text-muted block font-normal">Thời gian ghi nhận</span>
                  <span className="text-xs text-slate-700 font-mono font-medium block mt-0.5 tabular-nums whitespace-nowrap">
                    {formatUtcTime(currentLog.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Warning Banner if Trace is Truncated */}
          {trace?.traceTruncated && (
            <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-3 shadow-xs">
              <WarningCircle size={17} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-amber-800">Dữ liệu Trace đã được rút gọn</h4>
                <p className="text-[11.5px] text-amber-700 mt-0.5 leading-relaxed font-normal">
                  Dữ liệu tương tác IoT vượt quá dung lượng tối đa và đã được nén/rút gọn an toàn từ phía máy chủ.
                </p>
              </div>
            </div>
          )}

          {/* KHỐI: Danh Sách Tương Tác IoT */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-600 flex items-center gap-2">
                <Cpu size={15} weight="bold" className="text-brand-blue" />
                <span>Tương tác IoT ({interactions.length})</span>
              </h3>
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map(i => (
                  <div key={i} className="p-5 bg-surface-base rounded-2xl border border-black/[0.04] animate-pulse space-y-3">
                    <div className="h-4 bg-black/5 rounded w-1/3"></div>
                    <div className="h-24 bg-black/5 rounded-xl"></div>
                  </div>
                ))}
              </div>
            ) : interactions.length === 0 ? (
              <div className="p-10 bg-surface-base rounded-2xl border border-black/[0.04] text-center space-y-2.5 shadow-2xs">
                <Broadcast size={36} className="mx-auto text-text-muted/40 animate-pulse" />
                <p className="text-xs font-medium text-text-muted">
                  Chưa có tương tác trực tiếp nào
                </p>
                <p className="text-[11.5px] text-text-muted/70 max-w-sm mx-auto leading-relaxed font-normal">
                  Lệnh điều khiển có thể đang trong hàng đợi xử lý nền hoặc phản hồi bất đồng bộ từ thiết bị.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {interactions.map((interaction, index) => {
                  const outcomeInfo = getOutcomeInfo(interaction.outcome);
                  const duration = calculateDuration(interaction.sentAtUtc, interaction.completedAtUtc);
                  const payloadKey = `interaction_${interaction.sequence}_${index}`;
                  const isExpanded = expandedPayloads[payloadKey] ?? true;

                  const isHttpSuccess = interaction.httpStatus !== null && interaction.httpStatus !== undefined && interaction.httpStatus >= 200 && interaction.httpStatus < 300;
                  const isDeviceSuccess = interaction.deviceStatus === 200 || Number(interaction.deviceStatus) === 200;

                  return (
                    <div
                      key={interaction.sequence || index}
                      className="bg-surface-panel rounded-2xl border border-black/[0.06] shadow-volume-panel p-5 space-y-4 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] transition-all duration-300"
                    >
                      {/* Step Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/[0.04]">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="w-6 h-6 rounded-full bg-brand-blue/10 text-brand-blue font-mono font-semibold text-xs flex items-center justify-center ring-1 ring-brand-blue/20 shrink-0">
                            {interaction.sequence || index + 1}
                          </span>
                          <span className="text-sm font-semibold text-slate-800 tracking-tight font-sans">
                            {formatPhase(interaction.phase)}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-black/[0.03] text-slate-600 border border-black/[0.04]">
                            Code {interaction.code}
                          </span>
                          {interaction.attempt > 1 && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                              Lần thử {interaction.attempt}
                            </span>
                          )}
                        </div>

                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ring-1 shadow-2xs ${outcomeInfo.badgeClass}`}>
                          {outcomeInfo.icon}
                          <span>{outcomeInfo.label}</span>
                        </div>
                      </div>

                      {/* 4 Khối thông số với phân màu ngữ nghĩa trực quan */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {/* HTTP Status */}
                        <div className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                          isHttpSuccess 
                            ? 'bg-emerald-50/50 border-emerald-200/60' 
                            : interaction.httpStatus 
                              ? 'bg-rose-50/50 border-rose-200/60' 
                              : 'bg-surface-input border-black/[0.03]'
                        }`}>
                          <span className="text-[11px] font-normal text-text-muted block">HTTP Status</span>
                          <span className={`text-xs sm:text-sm font-mono font-semibold mt-1 ${
                            isHttpSuccess ? 'text-emerald-700' : interaction.httpStatus ? 'text-rose-700' : 'text-slate-400'
                          }`}>
                            {interaction.httpStatus ? `HTTP ${interaction.httpStatus}` : '--'}
                          </span>
                        </div>

                        {/* Device Status */}
                        <div className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                          isDeviceSuccess 
                            ? 'bg-emerald-50/50 border-emerald-200/60' 
                            : interaction.deviceStatus 
                              ? 'bg-amber-50/50 border-amber-200/60' 
                              : 'bg-surface-input border-black/[0.03]'
                        }`}>
                          <span className="text-[11px] font-normal text-text-muted block">Device Status</span>
                          <span className={`text-xs sm:text-sm font-mono font-semibold mt-1 tabular-nums ${
                            isDeviceSuccess ? 'text-emerald-700' : interaction.deviceStatus ? 'text-amber-700' : 'text-slate-400'
                          }`}>
                            {interaction.deviceStatus !== null && interaction.deviceStatus !== undefined ? interaction.deviceStatus : '--'}
                          </span>
                        </div>

                        {/* Phương thức */}
                        <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-100/60 flex flex-col justify-between">
                          <span className="text-[11px] font-normal text-text-muted block">Phương thức</span>
                          <span className="text-xs sm:text-sm font-medium text-brand-blue mt-1 truncate" title={interaction.methodName}>
                            {interaction.methodName || 'Control'}
                          </span>
                        </div>

                        {/* Độ trễ */}
                        <div className="p-3 rounded-xl bg-surface-input border border-black/[0.03] flex flex-col justify-between">
                          <span className="text-[11px] font-normal text-text-muted block">Độ trễ phản hồi</span>
                          <span className="text-xs sm:text-sm font-mono font-medium text-slate-700 mt-1 flex items-center gap-1 tabular-nums">
                            <Clock size={13} weight="bold" className="text-brand-blue" />
                            {duration || '--'}
                          </span>
                        </div>
                      </div>

                      {/* Mốc thời gian gửi / nhận */}
                      <div className="flex flex-wrap items-center justify-between text-xs text-text-muted font-normal pt-1 px-1">
                        <span>Gửi đi: <span className="text-slate-600 font-mono tabular-nums">{formatUtcTime(interaction.sentAtUtc)}</span></span>
                        <span>Hoàn tất: <span className="text-slate-600 font-mono tabular-nums">{formatUtcTime(interaction.completedAtUtc)}</span></span>
                      </div>

                      {/* Payload & Response Accordion */}
                      <div className="border border-black/[0.05] rounded-xl overflow-hidden shadow-2xs bg-surface-base/50">
                        <button
                          type="button"
                          onClick={() => togglePayload(payloadKey)}
                          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 bg-black/[0.02] hover:bg-black/[0.04] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <TerminalWindow size={16} weight="bold" className="text-brand-blue" />
                            <span>Payload & Phản hồi (JSON)</span>
                          </span>
                          {isExpanded ? <CaretDown size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
                        </button>

                        {isExpanded && (
                          <div className="p-4 space-y-4 bg-surface-panel border-t border-black/[0.04]">
                            {/* Request Payload Terminal */}
                            <DarkTerminalJsonViewer
                              title="Request Payload"
                              data={interaction.requestBody}
                              isTruncated={interaction.requestTruncated}
                              onCopy={(text) => copyToClipboard(text, 'Request Payload', `${payloadKey}_req`)}
                              isCopied={copiedKey === `${payloadKey}_req`}
                              emptyFallbackText="(Không có dữ liệu gửi đi)"
                            />

                            {/* Response Payload Terminal */}
                            <DarkTerminalJsonViewer
                              title="Response Payload"
                              data={interaction.responseBody}
                              isTruncated={interaction.responseTruncated}
                              onCopy={(text) => copyToClipboard(text, 'Response Payload', `${payloadKey}_res`)}
                              isCopied={copiedKey === `${payloadKey}_res`}
                              emptyFallbackText="(Không có dữ liệu phản hồi)"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 3. Footer Actions */}
        <div className="p-4 px-6 border-t border-black/[0.06] bg-surface-base/80 backdrop-blur-md flex items-center justify-between shrink-0 gap-3">
          <button
            type="button"
            onClick={handleCopyFullJson}
            className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-text-muted hover:text-text-main bg-surface-input hover:bg-white rounded-xl ring-1 ring-black/5 transition-all active:scale-95 shadow-2xs cursor-pointer"
          >
            {copiedKey === 'full_json' ? <Check size={14} weight="bold" className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copiedKey === 'full_json' ? 'Đã chép JSON' : 'Sao chép toàn bộ Trace JSON'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-xs font-medium shadow-volume-btn hover:shadow-volume-btn-hover transition-all active:scale-95 cursor-pointer"
          >
            Đóng
          </button>
        </div>

      </div>
    </div>
  );
};

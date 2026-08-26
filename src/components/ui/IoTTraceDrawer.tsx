import React, { useRef, useState, useEffect } from 'react';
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
  Code
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { DeviceActivityLog, IoTInteraction } from '../../types/activityLogTypes';
import { activityLogApi } from '../../api/activityLogApi';
import { useToast } from '../../contexts/ToastContext';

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
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
        icon: <CheckCircle size={14} weight="bold" />
      };
    case 'device-rejected':
      return {
        label: 'Thiết bị từ chối',
        badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    case 'http-failure':
      return {
        label: 'Lỗi HTTP',
        badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    case 'timeout':
      return {
        label: 'Timeout',
        badgeClass: 'bg-amber-50 text-amber-700 ring-amber-600/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    case 'cancelled':
      return {
        label: 'Đã hủy',
        badgeClass: 'bg-slate-100 text-slate-700 ring-slate-400/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    case 'parse-failure':
      return {
        label: 'Lỗi cú pháp',
        badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    case 'transport-failure':
      return {
        label: 'Lỗi đường truyền',
        badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
        icon: <WarningCircle size={14} weight="bold" />
      };
    default:
      return {
        label: outcome || 'Chưa xác định',
        badgeClass: 'bg-slate-100 text-slate-700 ring-slate-300',
        icon: <Info size={14} weight="bold" />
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

const formatJsonPretty = (str?: string | null) => {
  if (!str) return null;
  try {
    const obj = JSON.parse(str);
    return JSON.stringify(obj, null, 2);
  } catch {
    return str;
  }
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
        '.trace-drawer-backdrop',
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: 'power2.out' }
      );
      gsap.fromTo(
        '.trace-drawer-panel',
        { x: '100%', opacity: 0.8 },
        { x: '0%', opacity: 1, duration: 0.45, ease: 'power3.out' }
      );
    }
  }, { dependencies: [isOpen], scope: drawerRef });

  if (!isOpen || !log) return null;

  const currentLog = traceLog || log;
  const trace = currentLog.ioTInteractionTrace;
  const interactions: IoTInteraction[] = trace?.interactions
    ? [...trace.interactions].sort((a, b) => a.sequence - b.sequence)
    : [];

  const isUuid = (str?: string) => Boolean(str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim()));
  const effectiveZone = zoneName || (currentLog as any).zoneName || (!isUuid(currentLog.zoneId) ? currentLog.zoneId : undefined);

  const breadcrumb = [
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

  const togglePayload = (key: string) => {
    setExpandedPayloads(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div ref={drawerRef} className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="trace-drawer-backdrop fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content Panel */}
      <div className="trace-drawer-panel relative z-10 w-full md:w-[56vw] lg:w-[50vw] xl:w-[46vw] min-w-[360px] max-w-[900px] bg-surface-panel shadow-2xl border-l border-black/[0.06] flex flex-col h-full overflow-hidden">
        
        {/* Header Area */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/[0.04] bg-surface-base/60 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center shrink-0 ring-1 ring-brand-blue/20">
              <Broadcast size={22} weight="bold" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-text-main truncate">
                Chi tiết Trace IoT
              </h3>
              <p className="text-xs text-text-muted truncate mt-0.5 font-medium">
                {currentLog.deviceName || 'Thiết bị'} &bull; {currentLog.action}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentLog.ioTTraceId && (
              <button
                onClick={() => fetchTraceDetail(currentLog.ioTTraceId!)}
                disabled={isLoading}
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input text-text-muted hover:text-brand-blue hover:bg-white transition-all ring-1 ring-black/5 active:scale-95 disabled:opacity-50 cursor-pointer"
                title="Tải lại Trace"
              >
                <ArrowsClockwise size={15} weight="bold" className={isLoading ? 'animate-spin' : ''} />
              </button>
            )}
            <button
              onClick={onClose}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input text-text-muted hover:text-text-main hover:bg-white transition-all ring-1 ring-black/5 active:scale-95 cursor-pointer"
              title="Đóng (Esc)"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 scroll-smooth">
          
          {/* Metadata Card */}
          <div className="bg-surface-base rounded-2xl p-4.5 ring-1 ring-black/[0.04] shadow-volume-panel space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.04] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-text-muted shrink-0">Trace ID:</span>
                <code className="text-xs font-mono font-bold text-brand-blue bg-brand-blue/5 px-2 py-0.5 rounded-md truncate max-w-[240px] sm:max-w-xs ring-1 ring-brand-blue/10">
                  {currentLog.ioTTraceId || 'N/A'}
                </code>
              </div>
              {currentLog.ioTTraceId && (
                <button
                  onClick={() => copyToClipboard(currentLog.ioTTraceId!, 'Trace ID', 'trace_id')}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white text-text-muted hover:text-brand-blue ring-1 ring-black/5 hover:shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  {copiedKey === 'trace_id' ? <Check size={13} weight="bold" className="text-emerald-500" /> : <Copy size={13} />}
                  <span>{copiedKey === 'trace_id' ? 'Đã chép' : 'Sao chép ID'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="text-text-muted font-medium">Vị trí: </span>
                <span className="text-text-main font-semibold">
                  {breadcrumb || 'Thiết bị'}
                </span>
              </div>
              <div>
                <span className="text-text-muted font-medium">Thực hiện: </span>
                <span className="text-text-main font-semibold">
                  {currentLog.actorName?.trim() || 'Hệ thống'}
                </span>
              </div>
              <div>
                <span className="text-text-muted font-medium">Thời gian: </span>
                <span className="text-text-main font-semibold tabular-nums">
                  {formatUtcTime(currentLog.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Warning Banner if Trace is Truncated */}
          {trace?.traceTruncated && (
            <div className="p-3.5 bg-amber-50/80 rounded-2xl ring-1 ring-amber-200/80 flex items-start gap-2.5 shadow-xs">
              <WarningCircle size={18} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-800">Trace đã bị rút gọn</h4>
                <p className="text-[11.5px] text-amber-700 mt-0.5 leading-relaxed">
                  Dữ liệu tương tác IoT vượt quá dung lượng tối đa và đã được rút gọn an toàn.
                </p>
              </div>
            </div>
          )}

          {/* Interactions List */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-text-main flex items-center gap-2">
                <Cpu size={18} weight="bold" className="text-brand-blue" />
                Tương tác IoT ({interactions.length})
              </h4>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map(i => (
                  <div key={i} className="p-4 bg-surface-base rounded-2xl ring-1 ring-black/[0.04] animate-pulse space-y-3">
                    <div className="h-4 bg-black/5 rounded w-1/3"></div>
                    <div className="h-16 bg-black/5 rounded-xl"></div>
                  </div>
                ))}
              </div>
            ) : interactions.length === 0 ? (
              <div className="p-8 bg-surface-base rounded-2xl ring-1 ring-black/[0.04] text-center space-y-2">
                <Broadcast size={32} className="mx-auto text-text-muted/40 animate-pulse" />
                <p className="text-xs font-semibold text-text-muted">
                  Chưa có tương tác trực tiếp nào.
                </p>
                <p className="text-[11px] text-text-muted/70 max-w-sm mx-auto">
                  Lệnh có thể đang trong hàng đợi xử lý nền (Delivery Pending).
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {interactions.map((interaction, index) => {
                  const outcomeInfo = getOutcomeInfo(interaction.outcome);
                  const duration = calculateDuration(interaction.sentAtUtc, interaction.completedAtUtc);
                  const payloadKey = `interaction_${interaction.sequence}_${index}`;
                  const isExpanded = expandedPayloads[payloadKey] ?? true;

                  const formattedReq = formatJsonPretty(interaction.requestBody);
                  const formattedRes = formatJsonPretty(interaction.responseBody);

                  const isHttpSuccess = interaction.httpStatus !== null && interaction.httpStatus !== undefined && interaction.httpStatus >= 200 && interaction.httpStatus < 300;

                  return (
                    <div
                      key={interaction.sequence || index}
                      className="bg-surface-base rounded-2xl ring-1 ring-black/[0.04] p-4 shadow-volume-panel space-y-3 transition-all"
                    >
                      {/* Step Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.04] pb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-brand-blue text-white text-xs font-bold shrink-0">
                            {interaction.sequence || index + 1}
                          </span>
                          <span className="text-xs font-bold text-text-main">
                            {formatPhase(interaction.phase)}
                          </span>
                          <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md bg-white text-text-muted ring-1 ring-black/5">
                            Code {interaction.code}
                          </span>
                          {interaction.attempt > 1 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                              Lần thử: {interaction.attempt}
                            </span>
                          )}
                        </div>

                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ring-1 shadow-2xs ${outcomeInfo.badgeClass}`}>
                          {outcomeInfo.icon}
                          <span>{outcomeInfo.label}</span>
                        </div>
                      </div>

                      {/* Status & Latency Pills */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 bg-white rounded-xl ring-1 ring-black/5 flex flex-col">
                          <span className="text-[10px] font-semibold text-text-muted">HTTP Status</span>
                          <span className={`text-xs font-bold ${isHttpSuccess ? 'text-emerald-600' : interaction.httpStatus ? 'text-rose-600' : 'text-text-muted'}`}>
                            {interaction.httpStatus ? `HTTP ${interaction.httpStatus}` : 'null'}
                          </span>
                        </div>

                        <div className="p-2 bg-white rounded-xl ring-1 ring-black/5 flex flex-col">
                          <span className="text-[10px] font-semibold text-text-muted">Device Status</span>
                          <span className="text-xs font-bold text-text-main tabular-nums">
                            {interaction.deviceStatus !== null && interaction.deviceStatus !== undefined ? interaction.deviceStatus : 'N/A'}
                          </span>
                        </div>

                        <div className="p-2 bg-white rounded-xl ring-1 ring-black/5 flex flex-col">
                          <span className="text-[10px] font-semibold text-text-muted">Phương thức</span>
                          <span className="text-xs font-semibold text-text-main truncate" title={interaction.methodName}>
                            {interaction.methodName || 'Control'}
                          </span>
                        </div>

                        <div className="p-2 bg-white rounded-xl ring-1 ring-black/5 flex flex-col">
                          <span className="text-[10px] font-semibold text-text-muted">Độ trễ</span>
                          <span className="text-xs font-bold text-brand-blue flex items-center gap-1 tabular-nums">
                            <Clock size={12} weight="bold" />
                            {duration || 'N/A'}
                          </span>
                        </div>
                      </div>

                      {/* Timestamps */}
                      <div className="flex flex-wrap items-center justify-between text-[11px] text-text-muted px-1">
                        <span>Gửi: <strong className="text-text-main tabular-nums">{formatUtcTime(interaction.sentAtUtc)}</strong></span>
                        <span>Hoàn tất: <strong className="text-text-main tabular-nums">{formatUtcTime(interaction.completedAtUtc)}</strong></span>
                      </div>

                      {/* Request & Response Body Accordion */}
                      <div className="border border-black/[0.04] bg-white rounded-xl overflow-hidden shadow-2xs">
                        <button
                          type="button"
                          onClick={() => togglePayload(payloadKey)}
                          className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-bold text-text-muted hover:text-text-main bg-black/[0.02] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <Code size={14} weight="bold" className="text-brand-blue" />
                            Payload & Response
                          </span>
                          {isExpanded ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
                        </button>

                        {isExpanded && (
                          <div className="p-3 space-y-3 text-xs">
                            {/* Request Body */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[11px] font-bold text-text-muted flex items-center gap-1">
                                  Request Body
                                  {interaction.requestTruncated && (
                                    <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded">Rút gọn</span>
                                  )}
                                </span>
                                {formattedReq && (
                                  <button
                                    onClick={() => copyToClipboard(formattedReq, 'Request Body', `${payloadKey}_req`)}
                                    className="text-[10px] text-brand-blue hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedKey === `${payloadKey}_req` ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                                    <span>{copiedKey === `${payloadKey}_req` ? 'Đã chép' : 'Sao chép'}</span>
                                  </button>
                                )}
                              </div>
                              <pre className="bg-slate-900 text-slate-100 p-3 rounded-lg text-[11px] font-mono overflow-x-auto max-h-48 scrollbar-thin">
                                <code>{formattedReq || '(Trống)'}</code>
                              </pre>
                            </div>

                            {/* Response Body */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[11px] font-bold text-text-muted flex items-center gap-1">
                                  Response Body
                                  {interaction.responseTruncated && (
                                    <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded">Rút gọn</span>
                                  )}
                                </span>
                                {formattedRes && (
                                  <button
                                    onClick={() => copyToClipboard(formattedRes, 'Response Body', `${payloadKey}_res`)}
                                    className="text-[10px] text-brand-blue hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedKey === `${payloadKey}_res` ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                                    <span>{copiedKey === `${payloadKey}_res` ? 'Đã chép' : 'Sao chép'}</span>
                                  </button>
                                )}
                              </div>
                              <pre className="bg-slate-900 text-slate-100 p-3 rounded-lg text-[11px] font-mono overflow-x-auto max-h-48 scrollbar-thin">
                                <code>
                                  {formattedRes || (
                                    <span className="text-slate-400 italic">
                                      (Không có dữ liệu phản hồi)
                                    </span>
                                  )}
                                </code>
                              </pre>
                            </div>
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

        {/* Footer Actions */}
        <div className="p-4 border-t border-black/[0.04] bg-surface-base/60 backdrop-blur-md flex items-center justify-between shrink-0">
          <button
            onClick={() => {
              if (currentLog) {
                copyToClipboard(JSON.stringify(currentLog, null, 2), 'toàn bộ Trace JSON', 'full_json');
              }
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-text-main text-xs font-bold ring-1 ring-black/5 hover:shadow-sm hover:bg-surface-input transition-all active:scale-95 cursor-pointer"
          >
            {copiedKey === 'full_json' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            <span>{copiedKey === 'full_json' ? 'Đã chép JSON' : 'Sao chép toàn bộ Trace JSON'}</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-volume-btn hover:shadow-volume-btn-hover transition-all active:scale-95 cursor-pointer"
          >
            Đóng
          </button>
        </div>

      </div>
    </div>
  );
};

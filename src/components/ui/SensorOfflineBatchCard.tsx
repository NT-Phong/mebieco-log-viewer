import React, { useState } from 'react';
import {
  Tray,
  Drop,
  TestTube,
  Thermometer,
  Clock,
  Copy,
  Check,
  CaretDown,
  Desktop,
  ArrowsDownUp,
  Cpu
} from '@phosphor-icons/react';
import type { SensorOfflineBatchPayload, SensorOfflineRecord } from '../../lib/telemetryHelpers';
import { useToast } from '../../contexts/ToastContext';

interface SensorOfflineBatchCardProps {
  payload: SensorOfflineBatchPayload | any;
  deviceId?: string;
  className?: string;
}

export const SensorOfflineBatchCard: React.FC<SensorOfflineBatchCardProps> = ({
  payload,
  deviceId,
  className = ""
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  const rawBatch = payload || {};
  const records: SensorOfflineRecord[] = Array.isArray(rawBatch.OfflineRecords)
    ? rawBatch.OfflineRecords
    : (Array.isArray(rawBatch.records) ? rawBatch.records : []);

  const totalCount = rawBatch.BatchSize ?? records.length;
  const targetDeviceId = rawBatch.DeviceId || deviceId || "Cảm biến";
  const hostName = rawBatch.HostName;
  const isOffline = rawBatch.IsOfflineData ?? true;

  // Format timestamp helper
  const formatEpochTime = (epochSeconds?: number) => {
    if (!epochSeconds) return '--:--:--';
    // If epochSeconds is in milliseconds (> 1e11), use as is, else multiply by 1000
    const ms = epochSeconds > 1e11 ? epochSeconds : epochSeconds * 1000;
    const date = new Date(ms);
    return `${date.toLocaleTimeString('vi-VN')} ${date.toLocaleDateString('vi-VN')}`;
  };

  const firstRecordTime = records.length > 0 ? formatEpochTime(records[0].TimeStamp) : null;
  const lastRecordTime = records.length > 1 ? formatEpochTime(records[records.length - 1].TimeStamp) : null;

  const displayRecords = isExpanded ? records : records.slice(0, 5);
  const hasMore = records.length > 5;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(rawBatch, null, 2));
    setCopied(true);
    showToast("Đã sao chép dữ liệu JSON ngoại tuyến", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex flex-col bg-purple-50/30 rounded-2xl ring-1 ring-purple-200/70 p-4 sm:p-5 gap-4 transition-all duration-300 shadow-sm ${className}`}>
      
      {/* Top Banner: Batch Header & Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-100 pb-3.5">
        
        {/* Title & Tags */}
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 ring-1 ring-purple-200 flex items-center justify-center shrink-0 shadow-2xs">
            <Tray size={20} weight="fill" />
          </div>

          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-800 tracking-tight font-sans">
                Gói Dữ Liệu Ngoại Tuyến (Offline Sensor Batch)
              </span>

              {isOffline && (
                <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 text-[10px] font-bold uppercase tracking-wider ring-1 ring-purple-200 shadow-2xs font-mono">
                  Offline Sync
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500 font-sans">
              <span className="flex items-center gap-1 font-mono font-semibold text-slate-700 bg-white/80 px-2 py-0.5 rounded ring-1 ring-black/5">
                <Desktop size={12} weight="bold" className="text-purple-600" />
                {targetDeviceId}
              </span>

              <span className="flex items-center gap-1 font-mono font-semibold text-purple-700 bg-purple-100/60 px-2 py-0.5 rounded ring-1 ring-purple-200/60">
                <ArrowsDownUp size={12} weight="bold" />
                {totalCount} bản ghi
              </span>

              {hostName && (
                <span className="hidden md:inline-flex items-center gap-1 text-slate-400 text-[10px] truncate max-w-[200px]" title={hostName}>
                  <Cpu size={12} />
                  {hostName}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action: Copy JSON */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            onClick={handleCopyJson}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-700 bg-white hover:bg-purple-100/80 rounded-xl ring-1 ring-purple-200/80 shadow-2xs transition-all duration-200 active:scale-95 cursor-pointer"
            title="Sao chép toàn bộ gói JSON"
          >
            {copied ? (
              <>
                <Check size={14} weight="bold" className="text-emerald-600" />
                <span className="text-emerald-700">Đã copy</span>
              </>
            ) : (
              <>
                <Copy size={14} weight="bold" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Time Range Information */}
      {firstRecordTime && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 bg-white/70 px-3 py-2 rounded-xl ring-1 ring-purple-100">
          <Clock size={15} weight="bold" className="text-purple-600 shrink-0" />
          <span className="font-medium">Khoảng thời gian offline:</span>
          <span className="font-mono font-semibold text-slate-800">{firstRecordTime}</span>
          {lastRecordTime && (
            <>
              <span className="text-slate-400 font-bold">→</span>
              <span className="font-mono font-semibold text-slate-800">{lastRecordTime}</span>
            </>
          )}
        </div>
      )}

      {/* Records Table / Grid */}
      <div className="flex flex-col gap-2">
        <div className="w-full overflow-x-auto rounded-xl ring-1 ring-purple-100 bg-white shadow-2xs">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="bg-purple-50/60 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-purple-100/80">
                <th className="py-2.5 px-3.5 w-12 text-center">#</th>
                <th className="py-2.5 px-3.5">Thời gian đo</th>
                <th className="py-2.5 px-3.5 text-center">Độ pH</th>
                <th className="py-2.5 px-3.5 text-center">Nhiệt độ (°C)</th>
                <th className="py-2.5 px-3.5 text-center">DO (mg/L)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-50 font-mono">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-400 font-sans italic">
                    Không có bản ghi ngoại tuyến trong gói tin này.
                  </td>
                </tr>
              ) : (
                displayRecords.map((rec, idx) => {
                  const timeFormatted = formatEpochTime(rec.TimeStamp);
                  const isPhValid = rec.ph !== undefined && rec.ph !== null;
                  const isTempValid = rec.temp !== undefined && rec.temp !== null;
                  const isDoValid = rec.do !== undefined && rec.do !== null;

                  return (
                    <tr
                      key={idx}
                      className="hover:bg-purple-50/40 transition-colors duration-150 group"
                    >
                      <td className="py-2.5 px-3.5 text-center font-bold text-slate-400 text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-slate-700 whitespace-nowrap text-[11.5px]">
                        {timeFormatted}
                      </td>
                      
                      {/* pH Column */}
                      <td className="py-2.5 px-3.5 text-center">
                        {isPhValid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 font-bold text-[11px] shadow-2xs">
                            <TestTube size={12} weight="fill" className="text-emerald-500" />
                            {Number(rec.ph).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>

                      {/* Temp Column */}
                      <td className="py-2.5 px-3.5 text-center">
                        {isTempValid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 ring-1 ring-amber-200/60 font-bold text-[11px] shadow-2xs">
                            <Thermometer size={12} weight="fill" className="text-amber-500" />
                            {Number(rec.temp).toFixed(1)} °C
                          </span>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>

                      {/* DO Column */}
                      <td className="py-2.5 px-3.5 text-center">
                        {isDoValid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 ring-1 ring-blue-200/60 font-bold text-[11px] shadow-2xs">
                            <Drop size={12} weight="fill" className="text-blue-500" />
                            {Number(rec.do).toFixed(2)} mg/L
                          </span>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Expand / Collapse Button if > 5 records */}
        {hasMore && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="self-center flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-purple-700 hover:text-purple-900 bg-white hover:bg-purple-100/60 rounded-full ring-1 ring-purple-200 shadow-2xs transition-all duration-200 active:scale-95 cursor-pointer mt-1"
          >
            <span>{isExpanded ? 'Thu gọn' : `Xem thêm ${records.length - 5} bản ghi`}</span>
            <CaretDown
              size={13}
              weight="bold"
              className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

    </div>
  );
};

export default SensorOfflineBatchCard;

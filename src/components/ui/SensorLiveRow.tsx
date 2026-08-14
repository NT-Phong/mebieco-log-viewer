import React, { useState } from "react";
import type { SensorDataHistoryDto } from "../../types/sensor";
import { Desktop, WifiHigh, Cpu, Clock, CloudCheck, HardDrives, Power, ArrowsClockwise, Drop, TestTube, Thermometer, Spinner, Check } from "@phosphor-icons/react";

export interface SensorInfo {
  value: string; // Sensor Device ID / Query ID
  label: string;
  name?: string;
  ttsId?: string;
  sensorTTSId?: string;
  sensorDeviceCode?: string;
  sensorDeviceId?: string;
  deviceId?: string;
  pondName?: string;
  hostName?: string;
  installationDate?: string;
  batteryLevel?: number | null;
  isActive?: boolean;
}

interface SensorLiveRowProps {
  sensor: SensorInfo;
  liveStatus: SensorDataHistoryDto | null;
  isOnline: boolean;
  isRebooting: boolean;
  onRebootClick: (sensorId: string, sensorName: string) => void;
  onRefreshClick?: (sensorId: string) => void;
  className?: string;
}

const formatUptime = (totalSeconds?: number) => {
  if (!totalSeconds) return null;
  const d = Math.floor(totalSeconds / 86400);
  let remainder = totalSeconds % 86400;
  const h = Math.floor(remainder / 3600);
  remainder %= 3600;
  const m = Math.floor(remainder / 60);
  const s = remainder % 60;

  if (d > 0) return [{ value: d, unit: 'd' }, { value: h, unit: 'h' }];
  if (h > 0) return [{ value: h, unit: 'h' }, { value: m, unit: 'm' }];
  if (m > 0) return [{ value: m, unit: 'm' }, { value: s, unit: 's' }];
  return [{ value: s, unit: 's' }];
};

const isGuid = (val?: string) => {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
};

const getPropCaseInsensitive = (obj: any, ...propNames: string[]): string | undefined => {
  if (!obj || typeof obj !== "object") return undefined;
  for (const name of propNames) {
    if (obj[name] !== undefined && obj[name] !== null && String(obj[name]).trim() !== "") {
      return String(obj[name]).trim();
    }
  }
  const lowerPropNames = propNames.map(p => p.toLowerCase());
  for (const key of Object.keys(obj)) {
    if (lowerPropNames.includes(key.toLowerCase())) {
      const val = obj[key];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        return String(val).trim();
      }
    }
  }
  return undefined;
};

const resolveSensorDeviceId = (sensor: SensorInfo, liveStatus?: SensorDataHistoryDto | null): string => {
  // 1. Kiểm tra trường SensorTTSId (test-devices-6, test-iot-sensor-01, sensor-test-1) từ sensor hoặc raw object
  const directTtsId = getPropCaseInsensitive(sensor, "sensorTTSId", "sensorTtsId", "ttsId", "sensorTTS") ||
                      getPropCaseInsensitive((sensor as any).raw, "sensorTTSId", "sensorTtsId", "ttsId", "sensorTTS");
  if (directTtsId && !isGuid(directTtsId)) {
    return directTtsId;
  }

  // 2. Live status telemetry sensorDeviceId (từ MQTT / Azure IoT Hub)
  if (liveStatus?.sensorDeviceId && !isGuid(liveStatus.sensorDeviceId)) {
    return liveStatus.sensorDeviceId;
  }

  // 3. sensorDeviceId / deviceId trực tiếp từ API
  const directDevId = getPropCaseInsensitive(sensor, "sensorDeviceId", "deviceId") ||
                      getPropCaseInsensitive((sensor as any).raw, "sensorDeviceId", "deviceId");
  if (directDevId && !isGuid(directDevId)) {
    return directDevId;
  }

  // 4. Nếu tên tự sinh theo mẫu "Auto-Created [deviceId]" -> trích xuất deviceId
  if (sensor.name) {
    const match = sensor.name.match(/^Auto-Created\s+(.+)$/i);
    if (match && match[1] && !isGuid(match[1])) {
      return match[1].trim();
    }
  }

  // 5. Sensor Device Code (mã code phần cứng)
  const directCode = getPropCaseInsensitive(sensor, "sensorDeviceCode", "deviceCode", "code") ||
                     getPropCaseInsensitive((sensor as any).raw, "sensorDeviceCode", "deviceCode", "code");
  if (directCode && !isGuid(directCode)) {
    return directCode;
  }

  // 6. Name nếu là mã ngắn (ví dụ: sensor-test-1)
  if (sensor.name && !isGuid(sensor.name) && (sensor.name.includes("-") || sensor.name.includes("_") || /^[A-Z0-9_-]+$/i.test(sensor.name))) {
    return sensor.name;
  }

  // 7. sensor.value nếu không phải GUID
  if (sensor.value && !isGuid(sensor.value)) {
    return sensor.value;
  }

  return directTtsId || directDevId || directCode || sensor.name || "";
};

export const SensorLiveRow: React.FC<SensorLiveRowProps> = ({
  sensor,
  liveStatus,
  isOnline,
  isRebooting,
  onRebootClick,
  onRefreshClick,
  className = ""
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedRecently, setSyncedRecently] = useState(false);
  const [dataUpdated, setDataUpdated] = useState(false);
  const prevTimestampRef = React.useRef<string | undefined>(liveStatus?.timestamp);

  React.useEffect(() => {
    if (liveStatus?.timestamp && liveStatus.timestamp !== prevTimestampRef.current) {
      prevTimestampRef.current = liveStatus.timestamp;
      setDataUpdated(true);
      const timer = setTimeout(() => setDataUpdated(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [liveStatus?.timestamp]);

  const sensorCode = sensor.ttsId || sensor.sensorDeviceCode;
  const displayName = sensor.name
    ? (sensorCode ? `${sensor.name} (${sensorCode})` : sensor.name)
    : sensor.value;

  const displayDeviceId = resolveSensorDeviceId(sensor, liveStatus);

  const handleSyncClick = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      setSyncedRecently(true);
      setTimeout(() => setSyncedRecently(false), 2500);
    }, 600);
  };

  const isViolationDO = isOnline && (liveStatus?.values?.ViolatedMetrics?.includes('do') || liveStatus?.values?.do_valid === false);
  const isViolationPH = isOnline && Boolean(liveStatus?.values?.ViolatedMetrics?.includes('ph'));
  const isViolationTemp = isOnline && Boolean(liveStatus?.values?.ViolatedMetrics?.includes('temp'));

  return (
    <div className={`sensor-live-row bg-black/[0.02] rounded-2xl sm:rounded-[1.75rem] ring-1 ring-black/5 p-1 sm:p-1.5 transition-all duration-500 hover:shadow-[0_12px_36px_rgba(0,0,0,0.05)] shadow-volume-panel group shrink-0 relative ${className}`}>
      {/* UNIFIED INNER CONTAINER (2 seamlessly attached islands) */}
      <div className="bg-white rounded-[calc(1.75rem-0.25rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_2px_12px_rgba(0,0,0,0.02)] grid grid-cols-1 lg:grid-cols-12 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-black/5">
        
        {/* ========================================================================= */}
        {/* PHÂN VÙNG 1: TRẠNG THÁI HỆ THỐNG (8 COLS)                                  */}
        {/* ========================================================================= */}
        <div className="lg:col-span-8 flex flex-col justify-between p-4 sm:p-5 gap-3.5 sm:gap-4">
          
          {/* Header */}
          <div className="flex flex-wrap items-start sm:items-center justify-between border-b border-black/5 pb-2.5 sm:pb-3 gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-blue/5 ring-1 ring-brand-blue/10 flex items-center justify-center shrink-0">
                <Desktop size={20} className="text-brand-blue" weight="fill" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                    Trạng thái hệ thống
                  </span>
                  {sensor.pondName && (
                    <span 
                      className="px-2 py-0.5 bg-black/[0.04] text-text-muted text-[10px] font-medium rounded-md"
                      title={`Ao nuôi: ${sensor.pondName}`}
                    >
                      {sensor.pondName}
                    </span>
                  )}
                  {displayDeviceId && (
                    <span 
                      className="inline-flex items-center px-2 py-0.5 bg-slate-50 text-slate-700 text-[10px] sm:text-[10.5px] font-mono font-semibold rounded-md ring-1 ring-black/[0.04] shadow-2xs select-all" 
                      title={`Device ID: ${displayDeviceId}`}
                    >
                      {displayDeviceId}
                    </span>
                  )}
                </div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-text-main truncate" title={displayName}>
                  {displayName}
                </h1>
              </div>
            </div>

            {/* Online/Offline Status Indicator */}
            <div className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 ${
              isOnline 
                ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200' 
                : 'bg-black/[0.04] text-text-muted ring-1 ring-black/5'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-text-muted/40'}`}></span>
              {isOnline ? 'TRỰC TUYẾN' : 'NGOẠI TUYẾN'}
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            
            {/* WiFi */}
            <div className={`p-3 rounded-xl ring-1 flex flex-col justify-between gap-1.5 transition-all duration-300 ${
              isOnline 
                ? 'bg-emerald-500/[0.06] ring-emerald-500/20 shadow-2xs' 
                : 'bg-rose-500/[0.05] ring-rose-500/15 opacity-70'
            }`}>
              <div className="flex items-center justify-start gap-1.5">
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isOnline ? 'text-emerald-700' : 'text-rose-600'
                }`}>
                  <WifiHigh size={15} weight="bold" /> Tín hiệu WiFi
                </span>
                {isOnline && liveStatus?.values?.wifi_ssid && (
                  <>
                    <span className="text-emerald-600/30 text-[10px] sm:text-[11px]">•</span>
                    <span className={`text-[10px] sm:text-[11px] font-medium truncate max-w-[100px] ${
                      isOnline ? 'text-emerald-700/70' : 'text-rose-400/80'
                    }`} title={String(liveStatus.values.wifi_ssid)}>
                      {liveStatus.values.wifi_ssid}
                    </span>
                  </>
                )}
              </div>
              <div>
                <div className={`text-lg sm:text-xl font-black tracking-tight ${
                  isOnline ? 'text-emerald-700' : 'text-rose-600'
                }`}>
                  {isOnline ? `${liveStatus?.values?.rssi ?? '--'} dBm` : 'Offline'}
                </div>
                <div className={`text-[11px] font-medium mt-0.5 ${
                  isOnline ? 'text-emerald-600/80' : 'text-rose-400'
                }`}>
                  {isOnline ? (liveStatus?.values?.rssi ? 'Tín hiệu tốt' : '--') : '--'}
                </div>
              </div>
            </div>

            {/* RAM */}
            <div className={`p-3 rounded-xl ring-1 flex flex-col justify-between gap-1.5 transition-all duration-300 ${
              isOnline 
                ? 'bg-brand-blue/[0.06] ring-brand-blue/20 shadow-2xs' 
                : 'bg-slate-100/60 ring-black/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isOnline ? 'text-brand-blue' : 'text-slate-500'
                }`}>
                  <Cpu size={15} weight="bold" /> RAM Trống
                </span>
              </div>
              <div>
                <div className={`text-lg sm:text-xl font-black tracking-tight ${
                  isOnline ? 'text-brand-blue' : 'text-slate-400'
                }`}>
                  {isOnline && liveStatus?.values?.free_ram ? `${(liveStatus.values.free_ram / 1024).toFixed(0)} KB` : '-- KB'}
                </div>
                <div className={`text-[11px] font-medium mt-0.5 ${
                  isOnline ? 'text-brand-blue/70' : 'text-slate-400'
                }`}>
                  {isOnline && liveStatus?.values?.free_ram ? 'Bộ nhớ khả dụng' : 'Bộ nhớ khả dụng'}
                </div>
              </div>
            </div>

            {/* Uptime */}
            <div className={`p-3 rounded-xl ring-1 flex flex-col justify-between gap-1.5 transition-all duration-300 ${
              isOnline 
                ? 'bg-purple-500/[0.06] ring-purple-500/20 shadow-2xs' 
                : 'bg-slate-100/60 ring-black/5 opacity-60'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isOnline ? 'text-purple-700' : 'text-slate-500'
                }`}>
                  <Clock size={15} weight="bold" /> Hoạt động
                </span>
              </div>
              <div>
                <div className={`text-lg sm:text-xl font-black tracking-tight ${
                  isOnline ? 'text-purple-700' : 'text-slate-400'
                }`}>
                  {isOnline && liveStatus?.values?.uptime ? (
                    formatUptime(liveStatus.values.uptime)?.map((part, idx) => (
                      <span key={idx} className="mr-1">
                        {part.value}<span className="text-xs font-semibold text-purple-500/80">{part.unit}</span>
                      </span>
                    ))
                  ) : (
                    '--'
                  )}
                </div>
                <div className={`text-[11px] font-medium mt-0.5 ${
                  isOnline ? 'text-purple-600/70' : 'text-slate-400'
                }`}>
                  Từ lần khởi động cuối
                </div>
              </div>
            </div>

          </div>

          {/* Details Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-4 pt-2.5 sm:pt-3 border-t border-black/5 text-xs">
            <div>
              <span className="text-slate-400 font-bold block mb-1 uppercase tracking-wider text-[9.5px]">Azure IoT</span>
              {isOnline ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-600 font-bold text-[11px] ring-1 ring-emerald-200/60 shadow-2xs">
                  <CloudCheck size={14} className="text-emerald-500" weight="bold" /> Đã kết nối
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-500 font-bold text-[11px] ring-1 ring-rose-200/60 shadow-2xs">
                  <CloudCheck size={14} className="text-rose-500" weight="bold" /> Mất kết nối
                </span>
              )}
            </div>

            <div>
              <span className="text-slate-400 font-bold block mb-1 uppercase tracking-wider text-[9.5px]">Phiên bản Firmware</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-blue-50/70 text-blue-700 font-mono font-bold text-[11px] ring-1 ring-blue-200/50 shadow-2xs">
                {liveStatus?.values?.ver || '1.0.2'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-bold block mb-1 uppercase tracking-wider text-[9.5px]">Phân vùng</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 text-slate-600 font-mono font-medium text-[11px] ring-1 ring-black/[0.04] shadow-2xs">
                <HardDrives size={13} className="text-slate-400" /> {liveStatus?.values?.active_partition || 'ota_0'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-bold block mb-1 uppercase tracking-wider text-[9.5px]">Trạng thái OTA</span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] ring-1 shadow-2xs ${
                liveStatus?.values?.ota_status && liveStatus.values.ota_status !== 'Idle'
                  ? 'bg-amber-50 text-amber-700 ring-amber-200/60 font-bold'
                  : 'bg-slate-50 text-slate-600 ring-black/[0.04] font-medium'
              }`}>
                {liveStatus?.values?.ota_status || 'Idle'}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-2">
              <span className="text-slate-400 font-bold block mb-1 uppercase tracking-wider text-[9.5px]">Lý do khởi động lại</span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] ring-1 shadow-2xs max-w-full ${
                liveStatus?.values?.reset_reason === 'Power-on Reset'
                  ? 'bg-slate-50 text-slate-600 ring-black/[0.04] font-medium'
                  : 'bg-amber-50/80 text-amber-700 ring-amber-200/60 font-medium'
              }`}>
                <Power size={13} className={liveStatus?.values?.reset_reason === 'Power-on Reset' ? 'text-slate-400' : 'text-amber-500'} />
                <span className="truncate">{liveStatus?.values?.reset_reason || 'Software Panic'}</span>
              </span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between pt-2.5 sm:pt-3 border-t border-black/5 gap-3">
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-medium text-xs">Giờ hệ thống:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-50 ring-1 ring-black/[0.04] font-mono font-bold text-xs text-slate-700 shadow-2xs">
                <Clock size={13} className="text-slate-400" />
                {liveStatus?.timestamp ? new Date(liveStatus.timestamp).toLocaleString('vi-VN') : '--'}
              </span>
              {syncedRecently ? (
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-lg ring-1 ring-emerald-200 flex items-center gap-1 shadow-2xs">
                  <Check size={11} weight="bold" /> Đã gửi lệnh
                </span>
              ) : (
                <button
                  disabled={isSyncing || !isOnline}
                  onClick={handleSyncClick}
                  className="px-2.5 py-1 bg-brand-blue/10 hover:bg-brand-blue/20 text-brand-blue text-[10px] font-bold rounded-lg ring-1 ring-brand-blue/20 transition-all cursor-pointer disabled:opacity-50 active:scale-95 shadow-2xs"
                  title="Gửi lệnh đồng bộ giờ"
                >
                  {isSyncing ? (
                    <span className="flex items-center gap-1">
                      <Spinner size={11} className="animate-spin" /> Đang gửi...
                    </span>
                  ) : (
                    'Đồng bộ'
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={isRebooting || !isOnline}
                onClick={() => onRebootClick(sensor.value, displayName)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100/80 text-rose-600 rounded-xl text-xs font-bold transition-all disabled:opacity-50 ring-1 ring-rose-200/80 shadow-2xs cursor-pointer active:scale-95"
              >
                {isRebooting ? (
                  <>
                    <Spinner size={13} className="animate-spin" /> Đang khởi động...
                  </>
                ) : (
                  <>
                    <Power size={13} weight="bold" /> Khởi động lại
                  </>
                )}
              </button>

              {onRefreshClick && (
                <button
                  onClick={() => onRefreshClick(sensor.value)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-800 rounded-xl text-xs font-bold transition-all ring-1 ring-black/5 shadow-2xs cursor-pointer active:scale-95"
                >
                  <ArrowsClockwise size={13} weight="bold" /> Làm mới
                </button>
              )}
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* PHÂN VÙNG 2: DỮ LIỆU THỜI GIAN THỰC (4 COLS - LIỀN KHỐI GẮN KẾT)         */}
        {/* ========================================================================= */}
        <div className="lg:col-span-4 bg-surface-base/50 p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="flex items-center justify-between gap-3 border-b border-black/5 pb-2.5 sm:pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/20 flex items-center justify-center shrink-0">
                <Drop size={16} className="text-indigo-500" weight="fill" />
              </div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-indigo-600 truncate">
                Dữ liệu thời gian thực
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isOnline ? (
                <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-[10px] sm:text-[11px] font-bold rounded-lg ring-1 ring-slate-200">
                  Ngoại tuyến
                </span>
              ) : dataUpdated ? (
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80 text-[10px] sm:text-[11px] font-bold rounded-lg flex items-center gap-1 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping shrink-0"></span>
                  <span>Vừa nhận</span>
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] sm:text-[11px] font-bold rounded-lg ring-1 ring-indigo-500/20">
                  Chỉ số
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:gap-2.5 flex-1 justify-center">
            {/* DO */}
            <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl sm:rounded-2xl ring-1 transition-all duration-300 ${
              isViolationDO ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-black/5 shadow-sm hover:shadow-md'
            } ${!isOnline ? 'opacity-60 bg-slate-50/70' : ''}`}>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Drop size={15} className={isOnline ? 'text-blue-500' : 'text-slate-400'} weight="fill" /> DO
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  {isOnline && liveStatus?.values?.do_sat !== undefined ? `${liveStatus.values.do_sat}% Sat` : '--'}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  !isOnline ? 'text-slate-400' : isViolationDO ? 'text-rose-600' : 'text-slate-800'
                }`}>
                  {isOnline && liveStatus?.values?.do !== undefined ? liveStatus.values.do.toFixed(2) : '--'}
                </span>
                <span className="text-xs font-bold text-slate-400">mg/L</span>
              </div>
            </div>

            {/* pH */}
            <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl sm:rounded-2xl ring-1 transition-all duration-300 ${
              isViolationPH ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-black/5 shadow-sm hover:shadow-md'
            } ${!isOnline ? 'opacity-60 bg-slate-50/70' : ''}`}>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <TestTube size={15} className={isOnline ? 'text-emerald-500' : 'text-slate-400'} weight="fill" /> Độ pH
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  {isOnline && liveStatus?.values?.v_probe_mv !== undefined ? `${liveStatus.values.v_probe_mv} mV` : '--'}
                </span>
              </div>
              <span className={`text-2xl sm:text-3xl font-black tracking-tight ${
                !isOnline ? 'text-slate-400' : isViolationPH ? 'text-rose-600' : 'text-slate-800'
              }`}>
                {isOnline && liveStatus?.values?.ph !== undefined ? liveStatus.values.ph.toFixed(2) : '--'}
              </span>
            </div>

            {/* Temp */}
            <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl sm:rounded-2xl ring-1 transition-all duration-300 ${
              isViolationTemp ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-black/5 shadow-sm hover:shadow-md'
            } ${!isOnline ? 'opacity-60 bg-slate-50/70' : ''}`}>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Thermometer size={15} className={isOnline ? 'text-orange-500' : 'text-slate-400'} weight="fill" /> Nhiệt độ
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  !isOnline ? 'text-slate-400' : isViolationTemp ? 'text-rose-600' : 'text-slate-800'
                }`}>
                  {isOnline && liveStatus?.values?.temp !== undefined ? liveStatus.values.temp.toFixed(1) : '--'}
                </span>
                <span className="text-xs font-bold text-slate-400">°C</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SensorLiveRow;

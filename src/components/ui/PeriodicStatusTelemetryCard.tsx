import React, { useMemo } from 'react';
import { WarningCircle, Scales } from '@phosphor-icons/react';

export interface VfdDataPayload {
  Mode?: string;
  mode?: string;
  IsFwd?: boolean;
  isFwd?: boolean;
  IsFault?: boolean;
  isFault?: boolean;
  SetFreq?: number;
  setFreq?: number;
  FaultCode?: number;
  faultCode?: number;
  ErrorCode?: number;
  errorCode?: number;
  IsRunning?: boolean;
  isRunning?: boolean;
  ActualFreq?: number;
  actualFreq?: number;
  BusVoltage?: number;
  busVoltage?: number;
  MotorSpeed?: number;
  motorSpeed?: number;
  FaultString?: string;
  faultString?: string;
  Message?: string;
  message?: string;
  IsConnected?: boolean;
  isConnected?: boolean;
  OutputPower?: number;
  outputPower?: number;
  OutputCurrent?: number;
  outputCurrent?: number;
  OutputVoltage?: number;
  outputVoltage?: number;
  [key: string]: any;
}

export interface DeviceItemPayload {
  Index?: number;
  index?: number;
  Status?: string | number;
  status?: string | number;
  DeviceId?: number | string;
  deviceId?: number | string;
  DeviceName?: string;
  deviceName?: string;
  Weight?: number;
  weight?: number;
  Message?: string;
  message?: string;
  [key: string]: any;
}

interface PeriodicStatusTelemetryCardProps {
  vfdData?: VfdDataPayload | null;
  devices?: DeviceItemPayload[];
  statusFilter?: string; // 'all' | 'fault'
  className?: string;
}

export const PeriodicStatusTelemetryCard: React.FC<PeriodicStatusTelemetryCardProps> = ({
  vfdData,
  devices = [],
  statusFilter = 'all',
  className = ''
}) => {
  // Trích xuất và chuẩn hóa thông số Biến tần (VFD)
  const vfd = useMemo(() => {
    if (!vfdData) return null;

    const isConnected = vfdData.IsConnected ?? vfdData.isConnected ?? true;
    const isRunning = vfdData.IsRunning ?? vfdData.isRunning ?? false;
    const isFwd = vfdData.IsFwd ?? vfdData.isFwd ?? true;
    const mode = (vfdData.Mode ?? vfdData.mode ?? 'auto').toLowerCase();

    const actualFreq = Number(vfdData.ActualFreq ?? vfdData.actualFreq ?? 0);
    const setFreq = Number(vfdData.SetFreq ?? vfdData.setFreq ?? 0);
    const motorSpeed = Number(vfdData.MotorSpeed ?? vfdData.motorSpeed ?? 0);
    const busVoltage = Number(vfdData.BusVoltage ?? vfdData.busVoltage ?? 0);
    const outputVoltage = Number(vfdData.OutputVoltage ?? vfdData.outputVoltage ?? 0);
    const outputCurrent = Number(vfdData.OutputCurrent ?? vfdData.outputCurrent ?? 0);
    const outputPower = Number(vfdData.OutputPower ?? vfdData.outputPower ?? 0);

    const faultCode = vfdData.FaultCode ?? vfdData.faultCode ?? vfdData.ErrorCode ?? vfdData.errorCode ?? 0;
    const isFault = Boolean(
      vfdData.IsFault ??
      vfdData.isFault ??
      (faultCode !== 0)
    );
    const faultString = vfdData.FaultString ?? vfdData.faultString ?? vfdData.Message ?? vfdData.message ?? (faultCode !== 0 ? `Lỗi mã #${faultCode}` : 'Hoạt động bình thường');

    return {
      isConnected,
      isRunning,
      isFwd,
      mode,
      actualFreq,
      setFreq,
      motorSpeed,
      busVoltage,
      outputVoltage,
      outputCurrent,
      outputPower,
      faultCode,
      isFault,
      faultString
    };
  }, [vfdData]);

  // Chuẩn hóa danh sách thiết bị
  const normalizedDevices = useMemo(() => {
    return devices.map((d, index) => {
      const name = String(d.DeviceName ?? d.deviceName ?? `Thiết bị ${d.Index ?? d.index ?? index}`);
      const id = d.DeviceId ?? d.deviceId ?? d.Index ?? index;
      const rawStatus = String(d.Status ?? d.status ?? 'OFF').toUpperCase();
      const weight = d.Weight ?? d.weight ?? null;

      const isOn = rawStatus === '1' || rawStatus === 'ON' || rawStatus === 'RUNNING';
      const isFault = rawStatus === '3' || rawStatus === 'ERR' || rawStatus === 'FAULT' || rawStatus === 'ERROR';

      return {
        raw: d,
        id,
        name,
        rawStatus,
        weight,
        isOn,
        isFault
      };
    });
  }, [devices]);

  // Thống kê nhanh số lượng
  const stats = useMemo(() => {
    const total = normalizedDevices.length;
    const running = normalizedDevices.filter(d => d.isOn).length;
    const stopped = normalizedDevices.filter(d => !d.isOn && !d.isFault).length;
    const fault = normalizedDevices.filter(d => d.isFault).length;
    return { total, running, stopped, fault };
  }, [normalizedDevices]);

  // Lọc theo statusFilter ('all' hoặc 'fault')
  const displayDevices = useMemo(() => {
    if (statusFilter === 'fault') {
      return normalizedDevices.filter(d => d.isFault);
    }
    return normalizedDevices;
  }, [normalizedDevices, statusFilter]);

  return (
    <div className={`flex flex-col gap-2.5 w-full ${className}`}>

      {/* ============================================================== */}
      {/* KHỐI 1: BIẾN TẦN VFD - THANH VIỄN TRẮC NGANG TINH GỌN (COMPACT)  */}
      {/* ============================================================== */}
      {vfd && (
        <div className="bg-surface-base rounded-xl ring-1 ring-black/[0.04] p-2.5 sm:p-3 shadow-2xs transition-all">
          {/* Hàng 1: Tiêu đề + Huy hiệu trạng thái + Cảnh báo lỗi */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] font-bold text-text-main uppercase tracking-wider font-sans">
                Biến tần (VFD)
              </span>

              {/* Huy hiệu Kết nối */}
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ring-1 flex items-center gap-1 ${
                vfd.isConnected
                  ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-700 ring-rose-500/20'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  vfd.isConnected ? 'bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.5)]' : 'bg-rose-500'
                }`} />
                {vfd.isConnected ? 'KẾT NỐI' : 'MẤT KẾT NỐI'}
              </span>

              {/* Huy hiệu Động cơ */}
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ring-1 ${
                vfd.isRunning
                  ? 'bg-emerald-600 text-white ring-emerald-500 shadow-2xs'
                  : 'bg-white text-text-muted ring-black/5'
              }`}>
                {vfd.isRunning ? 'ĐANG CHẠY' : 'ĐÃ DỪNG'}
              </span>

              {/* Huy hiệu Chế độ */}
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20">
                {vfd.mode === 'auto' ? 'Auto' : 'Manual'}
              </span>

              {/* Huy hiệu Chiều quay */}
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-white text-text-muted ring-1 ring-black/5">
                {vfd.isFwd ? 'FWD' : 'REV'}
              </span>
            </div>

            {/* Huy hiệu Cảnh báo lỗi nếu có (gọn gàng, nằm ngay trên thanh) */}
            {vfd.isFault && (
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 ring-1 ring-rose-200 text-[10.5px] font-medium">
                <WarningCircle size={13} weight="fill" className="text-rose-600 shrink-0" />
                <span className="font-semibold">{vfd.faultString}</span>
                {vfd.faultCode !== 0 && (
                  <span className="font-mono text-[10px] font-bold text-rose-900 ml-1">
                    (Mã #{vfd.faultCode})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Hàng 2: Dải 4 Thông số Đo lường Ngang Gọn Gàng */}
          <div className="mt-2 pt-2 border-t border-black/[0.04] grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Tần số */}
            <div className="flex flex-col bg-white rounded-lg px-2.5 py-1.5 ring-1 ring-black/[0.04]">
              <span className="text-[9.5px] font-bold uppercase text-text-muted font-sans tracking-wider">
                Tần số (Hz)
              </span>
              <div className="flex items-baseline gap-1 font-mono mt-0.5">
                <span className="text-sm font-bold text-text-main">
                  {vfd.actualFreq.toFixed(1)}
                </span>
                <span className="text-[11px] text-text-muted font-normal">
                  / {vfd.setFreq.toFixed(1)} Hz
                </span>
              </div>
            </div>

            {/* Tốc độ Motor */}
            <div className="flex flex-col bg-white rounded-lg px-2.5 py-1.5 ring-1 ring-black/[0.04]">
              <span className="text-[9.5px] font-bold uppercase text-text-muted font-sans tracking-wider">
                Tốc độ Motor
              </span>
              <div className="flex items-baseline gap-1 font-mono mt-0.5">
                <span className="text-sm font-bold text-text-main">
                  {vfd.motorSpeed}
                </span>
                <span className="text-[11px] text-text-muted font-normal">RPM</span>
              </div>
            </div>

            {/* Điện áp */}
            <div className="flex flex-col bg-white rounded-lg px-2.5 py-1.5 ring-1 ring-black/[0.04]">
              <span className="text-[9.5px] font-bold uppercase text-text-muted font-sans tracking-wider">
                Điện áp DC Bus
              </span>
              <div className="flex items-baseline gap-1 font-mono mt-0.5 truncate">
                <span className="text-sm font-bold text-text-main">
                  {vfd.busVoltage.toFixed(1)}V
                </span>
                <span className="text-[10px] text-text-muted font-normal truncate">
                  (Ra: {vfd.outputVoltage.toFixed(1)}V)
                </span>
              </div>
            </div>

            {/* Dòng & Tải */}
            <div className="flex flex-col bg-white rounded-lg px-2.5 py-1.5 ring-1 ring-black/[0.04]">
              <span className="text-[9.5px] font-bold uppercase text-text-muted font-sans tracking-wider">
                Dòng / Tải
              </span>
              <div className="flex items-baseline gap-1 font-mono mt-0.5 truncate">
                <span className="text-sm font-bold text-text-main">
                  {vfd.outputCurrent.toFixed(1)}A
                </span>
                <span className="text-[10px] text-text-muted font-normal truncate">
                  ({vfd.outputPower.toFixed(2)}kW)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* KHỐI 2: DANH SÁCH THIẾT BỊ NGOẠI VI - GỌN GÀNG, KHÔNG GÃY DÒNG  */}
      {/* ============================================================== */}
      <div className="flex flex-col gap-1.5">
        {/* Tóm tắt số lượng */}
        {stats.total > 0 && (
          <div className="flex items-center justify-between text-xs font-sans px-1 text-text-muted">
            <span className="font-semibold text-text-main text-[11.5px]">
              Thiết bị ngoại vi ({stats.total})
            </span>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-[#10B981] font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                {stats.running} chạy
              </span>
              <span>•</span>
              <span className="text-text-muted flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                {stats.stopped} dừng
              </span>
              {stats.fault > 0 && (
                <>
                  <span>•</span>
                  <span className="text-brand-orange font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
                    {stats.fault} lỗi
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Danh sách chip thiết bị thanh thoát, vừa vặn 4-5 chip/hàng */}
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {displayDevices.length === 0 && (
            <span className="text-text-muted text-xs font-sans italic py-1">
              Gói tin không chứa thiết bị
            </span>
          )}

          {displayDevices.map((device) => {
            return (
              <div
                key={device.id}
                className={`h-8.5 px-2.5 py-1 rounded-lg flex items-center gap-1.5 ring-1 transition-all duration-200 ease-spring ${
                  device.isFault
                    ? 'bg-brand-orange/[0.04] ring-brand-orange/30 shadow-2xs hover:-translate-y-0.5'
                    : device.isOn
                      ? 'bg-white ring-black/[0.05] shadow-[0_1px_4px_rgba(0,0,0,0.03)] hover:shadow-xs hover:-translate-y-0.5'
                      : 'bg-surface-input ring-black/[0.04] shadow-2xs hover:bg-white'
                }`}
              >
                {/* Status Dot tĩnh */}
                <div
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    device.isFault
                      ? 'bg-brand-orange ring-2 ring-brand-orange/20'
                      : device.isOn
                        ? 'bg-[#10B981] ring-2 ring-[#10B981]/20'
                        : 'bg-slate-300 ring-2 ring-slate-200/60'
                  }`}
                />

                {/* Mã ID */}
                <span
                  className="text-[10px] font-mono font-bold text-text-muted/70 shrink-0"
                  title={`Mã thiết bị: ${device.id}`}
                >
                  #{device.id}
                </span>

                {/* Tên thiết bị gốc */}
                <span className={`text-[11.5px] font-sans font-semibold tracking-tight ${
                  device.isFault
                    ? 'text-brand-orange'
                    : device.isOn
                      ? 'text-text-main'
                      : 'text-text-muted'
                }`}>
                  {device.name}
                </span>

                {/* Khối lượng cân nếu có */}
                {device.weight !== null && device.weight !== undefined && (
                  <span
                    className="text-[10px] font-mono font-bold bg-amber-50 text-amber-800 ring-1 ring-amber-200/70 px-1.5 py-0.5 rounded flex items-center gap-0.5 shadow-2xs shrink-0"
                    title={`Khối lượng: ${device.weight} kg`}
                  >
                    <Scales size={11} weight="bold" className="text-amber-600" />
                    {device.weight} kg
                  </span>
                )}

                {/* Huy hiệu Trạng thái */}
                <span
                  className={`text-[9.5px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ring-1 shadow-2xs ${
                    device.isFault
                      ? 'bg-brand-orange/10 text-brand-orange ring-brand-orange/30'
                      : device.isOn
                        ? 'bg-[#10B981]/10 text-[#10B981] ring-[#10B981]/20'
                        : 'bg-white text-text-muted ring-black/5'
                  }`}
                >
                  {device.rawStatus}
                </span>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};

export default PeriodicStatusTelemetryCard;

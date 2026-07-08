import { Desktop, ArrowsClockwise, Power, CloudCheck, CloudSlash, DesktopTower } from "@phosphor-icons/react";
import { useState } from "react";
import { useSystemStatus } from "../../hooks/useSystemStatus";

interface SystemStatusCardProps {
  hubId?: string;
  hubName?: string;
}

export default function SystemStatusCard({ hubId, hubName }: SystemStatusCardProps) {
  const { statusData, isLoading, isError, forceRefresh, syncTime, rebootDevice } = useSystemStatus(hubId);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRebooting, setIsRebooting] = useState(false);

  if (!hubId) {
    return null; // Do not render if no hub is selected
  }

  const handleSync = async () => {
    setIsSyncing(true);
    await syncTime();
    setIsSyncing(false);
  };

  const handleReboot = async () => {
    if (!window.confirm(`Bạn có chắc chắn muốn Reboot thiết bị Tủ ${hubName || hubId} không?`)) return;
    setIsRebooting(true);
    await rebootDevice();
    setIsRebooting(false);
  };

  const formatUptime = (seconds?: number) => {
    if (seconds === undefined) return "N/A";
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "N/A";
    const d = new Date(isoString);
    return d.toLocaleString("vi-VN", {
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  };

  const hasData = statusData?.hasData ?? false;
  const isViolation = statusData?.values?.IsViolation;
  const isInvalid = statusData?.values?.Valid === false;

  // Render logic
  const renderValue = (val: string | number | undefined, suffix = "") => {
    if (val === undefined || !hasData || isInvalid) return <span className="text-text-muted/50 font-normal">N/A</span>;
    return <span>{val}{suffix}</span>;
  };

  return (
    <div className={`relative w-full bg-surface-panel shadow-volume-panel ring-1 rounded-[1.5rem] p-4 sm:p-5 flex flex-col gap-5 overflow-hidden transition-all duration-300 ${
      isViolation ? 'ring-rose-500/50 bg-rose-50/10' : 'ring-black/[0.04]'
    }`}>
      
      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-black/[0.04] pb-3">
        <div className="flex items-center gap-2">
          <Desktop size={20} weight="duotone" className="text-brand-blue" />
          <h3 className="font-bold text-base text-brand-blue uppercase tracking-wide">System Status</h3>
          {hubName && <span className="text-xs font-semibold text-text-muted hidden sm:inline-block ml-2 px-2 py-0.5 bg-black/[0.03] rounded-md ring-1 ring-black/[0.02]">- {hubName}</span>}
        </div>
        
        {/* Live Indicator */}
        <div className="flex items-center gap-1.5 bg-black/[0.03] px-2.5 py-1 rounded-full ring-1 ring-black/5">
          <span className="relative flex h-2 w-2">
            {hasData && !isInvalid ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
            )}
          </span>
          <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">{hasData && !isInvalid ? 'Live (5s)' : 'Offline'}</span>
        </div>
      </div>

      {/* METRICS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
        
        {/* Column 1 */}
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">WiFi Status:</span>
            <div className="flex items-center gap-1 text-sm font-bold">
              {hasData && !isInvalid ? (
                <span className="text-emerald-600">Connected <span className="text-text-muted text-xs font-semibold">({statusData.rssi ?? -99} dBm)</span></span>
              ) : (
                <span className="text-rose-500">Disconnected</span>
              )}
            </div>
          </div>
          
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Free RAM:</span>
            <span className="text-sm font-bold text-text-main">{renderValue(statusData?.values?.free_ram, " KB")}</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Firmware:</span>
            <span className="text-sm font-bold text-text-main">{renderValue(statusData?.values?.ver)}</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">OTA Status:</span>
            <span className="text-sm font-bold text-text-main">{renderValue("Idle")}</span>
          </div>
        </div>

        {/* Column 2 */}
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Azure IoT:</span>
            <div className="flex items-center gap-1.5 text-sm font-bold">
              {hasData && !isInvalid ? (
                <><CloudCheck size={16} className="text-emerald-500" /> <span className="text-emerald-600">Connected</span></>
              ) : (
                <><CloudSlash size={16} className="text-rose-500" /> <span className="text-rose-500">Disconnected</span></>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Uptime:</span>
            <span className="text-sm font-bold text-text-main">
              {(!hasData || isInvalid) ? <span className="text-text-muted/50 font-normal">N/A</span> : formatUptime(statusData?.values?.uptime)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Partition:</span>
            <span className="text-sm font-bold text-text-main">{renderValue(statusData?.values?.active_partition || "ota_0")}</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-text-muted w-28 shrink-0">Restart Reason:</span>
            <span className="text-sm font-bold text-text-main max-w-[200px] truncate" title={statusData?.values?.reset_reason}>
              {renderValue(statusData?.values?.reset_reason || "Power-on Reset")}
            </span>
          </div>
        </div>
      </div>

      {/* SYSTEM TIME & SYNC */}
      <div className="bg-black/[0.02] ring-1 ring-black/[0.03] rounded-xl p-3 flex flex-wrap items-center gap-3">
        <DesktopTower size={18} className="text-text-muted" weight="duotone" />
        <span className="text-xs font-semibold text-text-muted">System Time:</span>
        <span className="text-sm font-bold text-text-main flex-1">{formatDate(statusData?.timestamp)}</span>
        
        <button
          onClick={handleSync}
          disabled={isSyncing || !hasData}
          className="px-3 py-1.5 bg-brand-blue text-white text-[11px] font-bold rounded-lg shadow-sm hover:shadow-md hover:bg-blue-600 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center gap-1.5"
        >
          {isSyncing ? <ArrowsClockwise size={12} weight="bold" className="animate-spin" /> : null}
          {isSyncing ? "Syncing..." : "Sync with PC"}
        </button>
      </div>

      {/* ACTIONS */}
      <div className="grid grid-cols-2 gap-3 mt-1">
        <button
          onClick={handleReboot}
          disabled={isRebooting || !hasData}
          className="group flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-50 text-rose-600 text-sm font-bold rounded-xl ring-1 ring-rose-200 hover:bg-rose-500 hover:text-white hover:ring-rose-500 hover:shadow-[0_4px_12px_rgba(244,63,94,0.3)] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          {isRebooting ? <ArrowsClockwise size={16} weight="bold" className="animate-spin" /> : <Power size={16} weight="bold" />}
          {isRebooting ? "Rebooting..." : "Reboot Device"}
        </button>

        <button
          onClick={forceRefresh}
          disabled={isLoading}
          className="group flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-blue text-white text-sm font-bold rounded-xl shadow-[0_2px_10px_rgba(37,99,235,0.2)] ring-1 ring-brand-blue hover:bg-blue-600 hover:shadow-[0_4px_14px_rgba(37,99,235,0.4)] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          <ArrowsClockwise size={16} weight="bold" className={isLoading ? "animate-spin" : "group-hover:rotate-180 transition-transform duration-500"} />
          Refresh
        </button>
      </div>
      
    </div>
  );
}

import { User, Gear, Cpu, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { ActionResult } from "../../types/activityLogTypes";
import type { DeviceActivityLog } from "../../types/activityLogTypes";

interface ActivityLogItemProps {
  log: DeviceActivityLog;
}

export default function ActivityLogItem({ log }: ActivityLogItemProps) {
  const date = new Date(log.createdAt);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const timeStr = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  
  const getActorInfo = (type: any) => {
    const t = String(type).toLowerCase();
    if (t === '1' || t === 'user') {
      return { icon: <User size={14} weight="bold" />, label: "Người dùng", bg: "bg-blue-50 text-brand-blue ring-brand-blue/20" };
    }
    if (t === '2' || t === 'system') {
      return { icon: <Gear size={14} weight="bold" />, label: "Hệ thống", bg: "bg-slate-50 text-slate-600 ring-slate-200" };
    }
    if (t === '3' || t === 'device') {
      return { icon: <Cpu size={14} weight="bold" />, label: "Thiết bị", bg: "bg-emerald-50 text-emerald-600 ring-emerald-200" };
    }
    return { icon: null, label: "Unknown", bg: "bg-gray-50 text-gray-500 ring-gray-200" };
  };

  const actor = getActorInfo(log.actorType);
  const isSuccess = log.result === ActionResult.Success || String(log.result).toLowerCase() === 'success';

  const breadcrumb = [
    log.zoneId,
    log.pondName,
    log.deviceHubName,
    log.deviceName
  ].filter(Boolean).join(" › ");

  return (
    <div className="flex flex-col md:flex-row md:items-start gap-4 mb-4 p-4 bg-white rounded-2xl shadow-volume-panel ring-1 ring-black/[0.04] transition-all duration-300 ease-spring hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 group">
      
      {/* CỘT TRÁI: METADATA */}
      <div className="flex flex-wrap md:flex-col items-center md:items-start gap-2.5 md:gap-2 w-full md:w-56 lg:w-64 shrink-0 md:border-r border-black/5 md:pr-4">
        <span className="text-slate-600 font-bold text-[11px] tracking-wider">
          {timeStr}
        </span>
        
        <div 
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ring-1 shadow-2xs max-w-full ${actor.bg}`} 
          title={`Người thực hiện: ${log.actorName?.trim() || actor.label}`}
        >
          <span className="shrink-0">{actor.icon}</span>
          <span className="text-[11px] font-bold tracking-wide truncate max-w-full">
            {log.actorName?.trim() || actor.label}
          </span>
        </div>

        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ring-1 shadow-2xs w-fit ${isSuccess ? 'bg-emerald-50 text-emerald-600 ring-emerald-200' : 'bg-rose-50 text-rose-500 ring-rose-200'}`}>
          {isSuccess ? <CheckCircle size={14} weight="bold" /> : <WarningCircle size={14} weight="bold" />}
          <span className="text-[10.5px] font-bold uppercase tracking-wider">
            {isSuccess ? 'Thành công' : 'Thất bại'}
          </span>
        </div>
      </div>

      {/* CỘT PHẢI: NỘI DUNG CHÍNH */}
      <div className="flex-1 min-w-0 md:mt-0.5">
        <div className="mb-1.5">
          <span className="text-[11px] font-semibold text-text-muted/80 tracking-wider truncate block w-full" title={breadcrumb}>
            {breadcrumb}
          </span>
        </div>

        <h4 className="text-sm font-bold text-text-main mb-1" title={log.action}>
          {log.action}
        </h4>

        {log.actionDetail && (
          <p className="text-[12.5px] text-slate-600 leading-relaxed break-words" title={log.actionDetail}>
            {log.actionDetail}
          </p>
        )}

        {!isSuccess && log.errorMessage && (
          <div className="mt-3 p-2.5 bg-rose-50/60 rounded-xl ring-1 ring-rose-100 flex items-start gap-2 shadow-[inset_0_2px_4px_rgba(255,255,255,0.5)]">
            <WarningCircle size={14} weight="fill" className="text-rose-500 shrink-0 mt-0.5" />
            <p className="text-[11.5px] font-medium text-rose-600 leading-snug break-words">
              {log.errorMessage}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

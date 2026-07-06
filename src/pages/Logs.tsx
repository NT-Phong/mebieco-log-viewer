import { ArrowRight, CalendarBlank, Funnel, ArrowsClockwise, WarningCircle } from "@phosphor-icons/react";
import { useRef, useState, useEffect } from "react";
import { telemetryApi } from "../api/telemetryApi";
import { getMyZones } from "../api/zoneApi";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Dropdown from "../components/ui/Dropdown";
import { useToast } from "../contexts/ToastContext";

gsap.registerPlugin(useGSAP);

export default function Logs() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hubFilter, setHubFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [sortFilter, setSortFilter] = useState("desc");
  const { showComingSoon } = useToast();
  
  const [hubs, setHubs] = useState<{value: string, label: string}[]>([]);
  const [zones, setZones] = useState<{value: string, label: string}[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'fault'>('all');
  const [viewMode, setViewMode] = useState<'visual' | 'raw'>('raw');
  const [newLogIds, setNewLogIds] = useState<string[]>([]);
  const intervalRef = useRef<any>(null);
  const previousHistoryRef = useRef<any[]>([]);
  const logsContainerRef = useRef<HTMLDivElement>(null);

  // Compute Analytics from the latest packet
  const latestData = history[0]?.data?.Data || [];
  const totalDevices = latestData.length;
  const runningCount = latestData.filter((d: any) => d.Status === 1 || d.Status === 'ON').length;
  const faultCount = latestData.filter((d: any) => d.Status === 3 || d.Status === 'ERR' || d.Status === 'FAULT').length;
  const stoppedCount = latestData.filter((d: any) => d.Status === 0 || d.Status === 'OFF').length;

  const displayHistory = statusFilter === 'fault' 
    ? history.filter(h => h.data?.Data?.some((d: any) => d.Status === 3 || d.Status === 'ERR' || d.Status === 'FAULT'))
    : history;

  // Fetch Hubs on Mount or Zone Change
  useEffect(() => {
    const fetchHubs = async () => {
      try {
        const data = await telemetryApi.getDeviceHubs(zoneFilter);
        if (Array.isArray(data)) {
           const mappedHubs = data.map((h: any) => ({
              value: h.id,
              label: h.name
           }));
           setHubs(mappedHubs);
           
           // Check and reset hubFilter if it's no longer valid in the new list
           setHubFilter(prev => {
               if (mappedHubs.length > 0) {
                   const isValid = mappedHubs.some(h => h.value === prev);
                   return isValid ? prev : mappedHubs[0].value;
               }
               return "";
           });
        }
      } catch (error) {
        console.error("Failed to fetch hubs", error);
      }
    };
    fetchHubs();
  }, [zoneFilter]);

  // Fetch Zones on Mount
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const myZones = await getMyZones();
        const mappedZones = myZones.map(z => ({
          value: z.id,
          label: z.name
        }));
        setZones(mappedZones);
      } catch (error) {
        console.error("Failed to fetch zones", error);
      }
    };
    fetchZones();
  }, []);

  // Fetch History Function
  const fetchHistory = async () => {
     if (!hubFilter) return;
     try {
       const data = await telemetryApi.getHistory({
         deviceHubId: hubFilter,
         page: 1,
         pageSize: 50,
         orderBy: sortFilter === 'desc' ? 'receivedAt desc' : 'receivedAt asc'
       });
       if (data && data.items) {
         setHistory(data.items);
         
         // New logs detection and highlighting
         if (previousHistoryRef.current.length > 0) {
            const prevIds = new Set(previousHistoryRef.current.map(h => h.id || h.timestamp));
            const newItems = data.items.filter((h: any) => !prevIds.has(h.id || h.timestamp));
            
            if (newItems.length > 0) {
                const newIds = newItems.map((h: any) => h.id || h.timestamp);
                setNewLogIds(prev => [...prev, ...newIds]);
                
                // Auto-scroll
                if (logsContainerRef.current) {
                    if (sortFilter === 'desc') {
                        logsContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                        logsContainerRef.current.scrollTo({ top: logsContainerRef.current.scrollHeight, behavior: 'smooth' });
                    }
                }
                
                // Fade out highlight after animation finishes (10s animation)
                setTimeout(() => {
                    setNewLogIds(prev => prev.filter(id => !newIds.includes(id)));
                }, 10000);
            }
         }
         previousHistoryRef.current = data.items;
       }
     } catch (error: any) {
       if (error.response?.status === 403) {
         alert("Bạn không có quyền xem tủ này!");
       }
     }
  };

  // Setup Polling
  useEffect(() => {
     fetchHistory();
     
     intervalRef.current = setInterval(() => {
         fetchHistory();
     }, 10000);

     return () => clearInterval(intervalRef.current);
  }, [hubFilter, sortFilter]);

  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      ".reveal-filter",
      { y: -10, opacity: 0, filter: "blur(5px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power2.out" },
      0.2
    );

    tl.fromTo(
      ".reveal-log",
      { y: 40, opacity: 0, filter: "blur(12px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" },
      "-=0.6"
    );
    
    // Live pulse animation
    gsap.to(".live-pulse", {
      opacity: 0.3,
      scale: 0.8,
      duration: 0.8,
      yoyo: true,
      repeat: -1,
      ease: "power1.inOut"
    });

  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-5 relative z-10">

      {/* Filter Bar (Premium Linear-style Filter Pills) */}
      <div className="reveal-filter flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface-panel rounded-2xl shadow-sm ring-1 ring-black/[0.04] p-4 px-6 shrink-0 z-10 relative">
        
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <span className="text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-3 flex items-center gap-2">
            <Funnel size={16} weight="bold" /> Lọc
          </span>

          {/* Pill 1: Hub (Required) */}
          <Dropdown
            label="Tủ:"
            options={hubs.length > 0 ? hubs : [{ value: hubFilter, label: "Đang tải..." }]}
            value={hubFilter}
            onChange={setHubFilter}
            placeholder="-- Chọn --"
          />

          {/* Pill 2: Device ID */}
          <div onClick={showComingSoon} className="group relative flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 cursor-pointer">
            <span className="text-sm font-semibold text-text-muted mr-2">ID:</span>
            <input type="text" placeholder="DEV-8839" readOnly className="bg-transparent text-sm font-bold text-text-main focus:outline-none w-24 placeholder:text-text-muted/40 placeholder:font-medium cursor-pointer pointer-events-none" />
          </div>

          {/* Pill 3: Zone */}
          <Dropdown
            label="Zone:"
            options={zones.length > 0 ? zones : [{ value: zoneFilter, label: "Đang tải..." }]}
            value={zoneFilter}
            onChange={setZoneFilter}
            placeholder="Tất cả"
          />

          {/* Pill 4: Date Range */}
          <div onClick={showComingSoon} className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 cursor-pointer">
             <CalendarBlank size={16} weight="bold" className="text-text-muted mx-1" />
             <input type="date" readOnly className="bg-transparent text-[13px] font-bold text-text-main focus:outline-none w-[115px] cursor-pointer pointer-events-none text-text-muted/50" value="" />
             <span className="text-text-muted/50 mx-2 font-bold">-</span>
             <input type="date" readOnly className="bg-transparent text-[13px] font-bold text-text-main focus:outline-none w-[115px] cursor-pointer pointer-events-none text-text-muted/50" value="" />
          </div>
        </div>

        {/* Actions Right */}
        <div className="flex flex-wrap items-center gap-3 xl:pl-5 xl:border-l xl:border-black/5 shrink-0">
           <Dropdown
             options={[
               { value: "desc", label: "Mới nhất" },
               { value: "asc", label: "Cũ nhất" }
             ]}
             value={sortFilter}
             onChange={setSortFilter}
             dropdownAlign="right"
           />
           
           <div className="flex bg-surface-base p-1 rounded-xl ring-1 ring-black/5 mx-2">
             <button onClick={() => setStatusFilter('all')} className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${statusFilter === 'all' ? 'bg-white shadow-sm text-text-main' : 'text-text-muted hover:text-text-main'}`}>Tất cả</button>
             <button onClick={() => setStatusFilter('fault')} className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${statusFilter === 'fault' ? 'bg-brand-orange shadow-sm text-white' : 'text-text-muted hover:text-brand-orange'}`}>Lỗi</button>
           </div>
           
           <button onClick={fetchHistory} className="flex items-center justify-center w-10 h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 transition-all duration-300 group" title="Làm mới">
             <ArrowsClockwise size={18} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
           </button>
        </div>

      </div>


      {/* Terminal / Log Viewer - High-End HUD */}
      <div className="reveal-log bg-surface-panel rounded-[1.5rem] shadow-volume-panel ring-1 ring-black/[0.04] p-5 flex flex-col flex-1 overflow-hidden">
        
        <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex gap-1.5 hidden md:flex">
              <div className="w-2.5 h-2.5 rounded-full bg-black/10 shadow-input-inner"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-black/10 shadow-input-inner"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-black/10 shadow-input-inner"></div>
            </div>
            <div className="flex items-center gap-2 border-r border-black/5 pr-4">
              <div className="live-pulse w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] font-bold text-text-muted">Live.stream_01</span>
            </div>
            
            {/* MINI ANALYTICS */}
            {history.length > 0 && (
              <div className="flex items-center gap-4 font-mono text-[10px] tracking-widest hidden md:flex">
                <span className="text-text-muted"><strong className="text-text-main text-[11px] mr-1">{totalDevices}</strong> TỔNG</span>
                <span className="text-[#10B981]"><strong className="text-[#10B981] text-[11px] mr-1">{runningCount}</strong> CHẠY</span>
                <span className="text-text-muted"><strong className="text-text-main text-[11px] mr-1">{stoppedCount}</strong> DỪNG</span>
                {faultCount > 0 && <span className="text-brand-orange animate-pulse"><strong className="text-brand-orange text-[11px] mr-1">{faultCount}</strong> LỖI</span>}
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-3">
             <div className="flex bg-black/[0.03] p-1 rounded-lg shadow-input-inner ring-1 ring-black/5">
                <button onClick={() => setViewMode('visual')} className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${viewMode === 'visual' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main'}`}>Giao diện</button>
                <button onClick={() => setViewMode('raw')} className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${viewMode === 'raw' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main'}`}>JSON Thô</button>
             </div>
             <button onClick={showComingSoon} className="group flex items-center gap-1.5 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.15em] rounded-lg bg-surface-input ring-1 ring-inset ring-black/5 text-text-main shadow-sm transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] active:scale-[0.97]">
               Xuất Nhật ký
               <ArrowRight size={12} weight="bold" className="transition-transform duration-300 group-hover:translate-x-1" />
             </button>
          </div>
        </div>

        {/* Log Lines - Volumetric Cards View */}
        <div ref={logsContainerRef} className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-[1.25rem] p-5 font-mono text-[13px] leading-[1.8] overflow-y-auto relative scroll-smooth">
          
          {displayHistory.length === 0 && (
             <div className="flex flex-col justify-center items-center h-full text-text-muted font-medium text-sm">
                <span>Chưa có dữ liệu Telemetry cho tủ này.</span>
             </div>
          )}

          {viewMode === 'raw' ? (
             <div className="text-[12px] font-mono leading-relaxed">
                {displayHistory.map((item, index) => {
                   const isNew = newLogIds.includes(item.id || item.timestamp);
                   const time = new Date(item.timestamp || item.receivedAt).toLocaleTimeString('vi-VN');
                   // Bóc tách các trường metadata ồn ào để lại phần data thô cốt lõi
                   const { deviceHubId, deviceHubName, pondId, hubIotDeviceId, deviceId, receivedAt, delayMilliseconds, id, timestamp, ...rawPayload } = item;
                   
                   const isLag = item.delayMilliseconds > 5000;
                   const flashClass = isLag ? 'animate-log-flash-error' : 'animate-log-flash';
                   const textClass = isNew && isLag ? 'text-rose-500 font-bold' : 'text-slate-600 font-medium';
                   
                   return (
                      <div key={index} className={`flex flex-col md:flex-row md:items-start gap-4 mb-4 p-4 bg-white rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] cursor-text ${isNew ? flashClass : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring'}`}>
                         
                         {/* Metadata Column */}
                         <div className="flex flex-row md:flex-col items-center md:items-start gap-3 md:gap-1.5 w-full md:w-32 shrink-0 md:border-r border-black/5 pr-3">
                            <span className="text-slate-600 font-bold text-[11px] tracking-wider">{time}</span>
                            <span className="text-[#10B981] font-bold text-[10px] truncate max-w-full uppercase tracking-widest" title={item.deviceId}>{item.deviceId}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 mt-0.5 ${item.delayMilliseconds > 5000 ? 'bg-rose-50 text-rose-500 ring-1 ring-rose-200 shadow-sm' : 'bg-surface-input text-text-muted ring-1 ring-black/5 shadow-sm'}`}>
                               {item.delayMilliseconds}ms
                            </span>
                         </div>
                         
                         {/* Core JSON Payload */}
                         <div className="flex-1 break-all md:break-words whitespace-pre-wrap md:mt-1 text-[11.5px] leading-[1.6]">
                           <span className={textClass}>{JSON.stringify(rawPayload)}</span>
                         </div>
                         
                      </div>
                   )
                })}
             </div>
          ) : (
            displayHistory.map((item, index) => {
              const time = new Date(item.timestamp || item.receivedAt).toLocaleTimeString('vi-VN');
              const isLag = item.delayMilliseconds > 5000;
              const statusList = item.data?.Data || [];
              const isNew = newLogIds.includes(item.id || item.timestamp);
              const flashClass = isLag ? 'animate-log-flash-error' : 'animate-log-flash';

            return (
              <div key={index} className={`flex flex-col md:flex-row md:items-center gap-4 md:gap-6 py-4 px-5 mb-4 bg-white rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] group cursor-default ${isNew ? flashClass : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring'}`}>
                {/* Time & Network Status */}
                <div className="flex items-center justify-between md:justify-start gap-4 w-full md:w-32 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-4">
                   <span className="text-text-muted font-mono font-bold tracking-wide text-sm">{time}</span>
                   {isLag ? (
                     <span className="flex items-center justify-center w-8 h-8 rounded-full bg-rose-50 text-rose-500 shadow-sm ring-1 ring-rose-100" title={`Độ trễ mạng: ${item.delayMilliseconds}ms`}>
                       <WarningCircle size={20} weight="fill" />
                     </span>
                   ) : (
                     <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#10B981]/10 text-[#10B981] shadow-sm ring-1 ring-[#10B981]/20" title={`Mạng ổn định: ${item.delayMilliseconds}ms`}>
                        <div className="w-2.5 h-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                     </span>
                   )}
                </div>

                {/* Device Details */}
                <div className="flex flex-wrap flex-1 gap-3">
                  {statusList.length === 0 && <span className="text-text-muted text-sm font-sans italic">Gói tin không chứa thiết bị</span>}
                  
                  {statusList.map((device: any, i: number) => {
                     let statusColor = "bg-black/10"; 
                     let ringColor = "ring-black/5";
                     let textColor = "text-text-muted";
                     let glow = "shadow-inner";
                     let bgCard = "bg-surface-input";
                     
                     if (device.Status === 1 || device.Status === 'ON') {
                         statusColor = "bg-[#10B981]"; 
                         ringColor = "ring-[#10B981]/30";
                         textColor = "text-[#10B981]";
                         glow = "shadow-[0_0_8px_rgba(16,185,129,0.4)]";
                         bgCard = "bg-white";
                     } else if (device.Status === 3 || device.Status === 'ERR' || device.Status === 'FAULT') {
                         statusColor = "bg-brand-orange"; 
                         ringColor = "ring-brand-orange/30";
                         textColor = "text-brand-orange";
                         glow = "shadow-[0_0_12px_rgba(253,105,0,0.4)] animate-pulse";
                         bgCard = "bg-brand-orange/5";
                     }

                     return (
                        <div key={i} className={`flex items-center gap-3 ${bgCard} ring-1 ring-black/[0.04] px-3 py-2 rounded-xl shadow-sm hover:shadow-md transition-shadow duration-300`}>
                           <div className={`w-2 h-2 rounded-full ${statusColor} ${ringColor} ring-4 ${glow}`}></div>
                           <span className="text-[13px] font-medium text-slate-700 font-sans tracking-tight">{device.DeviceName}</span>
                           <span className={`text-[10px] font-bold uppercase tracking-[0.1em] ${textColor} bg-white shadow-sm ring-1 ring-black/5 px-2 py-1 rounded-md font-mono`}>
                              {device.Message || device.Status || "N/A"}
                           </span>
                        </div>
                     )
                  })}
                </div>
              </div>
            );
          }))}
        </div>

      </div>

    </div>
  );
}

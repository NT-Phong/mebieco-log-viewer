import { useState, useRef, useEffect } from "react";
import { sensorApi } from "../api/sensorApi";
import type { GetSensorHistoryParams, SensorDataHistoryDto } from "../types/sensor";
import { getMyZones } from "../api/zoneApi";
import { telemetryApi } from "../api/telemetryApi";
import Dropdown from "../components/ui/Dropdown";
import { DateTimePicker } from "../components/DateTimePicker";
import { ArrowsClockwise, WarningCircle, Drop, Thermometer, Funnel, Hash, Warning, CaretLeft, CaretRight, Desktop, WifiHigh, Cpu, CloudCheck, HardDrives, Clock, Power, ShieldCheck, ArrowClockwise, Database } from "@phosphor-icons/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function SensorHistory() {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // -- Lọc (Filters) --
  const [zoneFilter, setZoneFilter] = useState("");
  const [hubFilter, setHubFilter] = useState("");
  const [sensorId, setSensorId] = useState("");
  
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  
  // -- Phân trang (Pagination) --
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  
  // -- Dữ liệu & Trạng thái --
  const [history, setHistory] = useState<SensorDataHistoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [hubs, setHubs] = useState<{ value: string, label: string }[]>([]);

  // -- Live Status (5s Polling) --
  const [liveStatus, setLiveStatus] = useState<SensorDataHistoryDto | null>(null);
  
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    const fetchLiveStatus = async () => {
      try {
        const params: GetSensorHistoryParams = {
          Page: 1,
          PageSize: 1,
          OrderBy: 'timestamp desc'
        };
        if (sensorId || hubFilter) params.SensorDeviceId = sensorId || hubFilter;
        if (zoneFilter) params.PondId = zoneFilter;
        const response = await sensorApi.getSensorRawData(params);
        if (response && response.items && response.items.length > 0) {
          setLiveStatus(response.items[0]);
        }
      } catch (error) {
        // silent fail for polling
      }
    };

    fetchLiveStatus();
    interval = setInterval(fetchLiveStatus, 5000);
    return () => clearInterval(interval);
  }, [sensorId, hubFilter]);
  
  // Fetch Zones
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const myZones = await getMyZones();
        setZones(myZones.map(z => ({ value: z.id, label: z.name })));
      } catch (e) {
        console.error("Failed to fetch zones", e);
      }
    };
    fetchZones();
  }, []);

  // Fetch Hubs
  useEffect(() => {
    const fetchHubs = async () => {
      try {
        const data = await telemetryApi.getDeviceHubs(zoneFilter, sensorId);
        if (Array.isArray(data)) {
          setHubs(data.map((h: any) => ({
            value: h.id,
            label: h.deviceId ? `${h.name} - ${h.deviceId}` : h.name
          })));
        }
      } catch (e) {
        console.error("Failed to fetch hubs", e);
      }
    };
    fetchHubs();
  }, [zoneFilter, sensorId]);

  const fetchSensorHistory = async (page = currentPage) => {
    setIsLoading(true);
    try {
      const params: GetSensorHistoryParams = {
        Page: page,
        PageSize: pageSize,
        OrderBy: 'timestamp desc'
      };
      
      if (sensorId || hubFilter) params.SensorDeviceId = sensorId || hubFilter;
      if (zoneFilter) params.PondId = zoneFilter; // Tạm dùng PondId map với Zone
      
      if (startDateFilter) {
        params.StartTime = new Date(startDateFilter).toISOString();
      }
      if (endDateFilter) {
        params.EndTime = new Date(endDateFilter).toISOString();
      }

      const response = await sensorApi.getSensorRawData(params);
      if (response && response.items) {
        setHistory(response.items);
        setTotalLogs(response.totalCount || 0);
        setTotalPages(response.totalPages || 1);
      } else {
        setHistory([]);
      }
    } catch (error) {
      console.error("Failed to fetch sensor history", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSensorHistory(currentPage);
  }, [currentPage, zoneFilter, hubFilter, startDateFilter, endDateFilter]);

  // GSAP Animations (Premium Soft Structuralism)
  useGSAP(() => {
    const tl = gsap.timeline();
    // Blur reveal for header
    tl.fromTo(".reveal-header", 
      { y: -20, opacity: 0, filter: "blur(10px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "cubic-bezier(0.32,0.72,0,1)" }
    );
    
    // Staggered reveal for cards
    tl.fromTo(".reveal-card",
      { y: 40, opacity: 0, filter: "blur(12px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1, stagger: 0.05, ease: "cubic-bezier(0.32,0.72,0,1)" },
      "-=0.8"
    );
  }, { scope: containerRef, dependencies: [history] });

  // Pagination Helper
  const renderPagination = () => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center gap-2">
        <button 
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="group flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input border border-black/5 hover:-translate-y-0.5 hover:shadow-sm hover:bg-white active:translate-y-0 active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:hover:translate-y-0"
        >
          <CaretLeft size={14} weight="bold" className="text-text-main" />
        </button>
        <div className="flex items-center justify-center px-3 h-8 rounded-lg bg-surface-base border border-black/5">
          <span className="font-mono text-xs font-bold text-text-main">
            {currentPage} <span className="text-text-muted font-medium mx-1">/</span> {totalPages}
          </span>
        </div>
        <button 
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="group flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input border border-black/5 hover:-translate-y-0.5 hover:shadow-sm hover:bg-white active:translate-y-0 active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:hover:translate-y-0"
        >
          <CaretRight size={14} weight="bold" className="text-text-main" />
        </button>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col h-[100dvh] md:h-full gap-4 relative z-10 pb-4">
      
      {/* SYSTEM STATUS BENTO PANEL (Live 5s) */}
      {liveStatus && (
        <div className="reveal-header bg-white rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-5 lg:p-6 shrink-0 z-20 relative flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-surface-base ring-1 ring-black/5 flex items-center justify-center shrink-0">
                <Desktop size={20} className="text-brand-blue" weight="fill" />
              </div>
              <h2 className="text-lg font-extrabold tracking-tight text-text-main flex items-center gap-2 flex-wrap">
                System Status
                <span className="text-xs font-bold text-slate-500 bg-surface-input px-2.5 py-1 rounded-md ring-1 ring-black/5 ml-1">
                  {liveStatus.sensorDeviceId}
                </span>
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#10B981]/10 text-[#10B981] text-[10px] uppercase tracking-widest font-bold ring-1 ring-[#10B981]/20">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse"></div>
                  Live
                </span>
              </h2>
            </div>
            {!(sensorId || hubFilter) && (
              <span className="text-[11px] font-semibold text-text-muted/60 bg-surface-base px-3 py-1.5 rounded-full border border-black/5 italic">
                Đang hiển thị thiết bị cập nhật gần nhất. Hãy chọn thiết bị cụ thể.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            {/* Column 1 */}
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <WifiHigh size={16} /> WiFi Status
                </span>
                <span className="font-mono text-sm font-bold text-text-main flex items-center gap-1.5">
                  <span className="text-[#10B981]">Connected (Mebieco)</span> 
                  <span className="text-text-muted/60 text-xs font-medium">({liveStatus.rssi ? `${liveStatus.rssi} dBm` : 'N/A'})</span>
                </span>
              </div>
              
              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <Cpu size={16} /> Free RAM
                </span>
                <span className="font-mono text-sm font-bold text-text-main">
                  {liveStatus.values?.free_ram ? `${(liveStatus.values.free_ram / 1024).toFixed(1)} KB` : '--'}
                </span>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <ShieldCheck size={16} /> Firmware Version
                </span>
                <span className="font-mono text-sm font-bold text-text-main">
                  {liveStatus.values?.ver || '--'}
                </span>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <CloudCheck size={16} /> OTA Status
                </span>
                <span className="font-mono text-sm font-bold text-slate-500">
                  Idle
                </span>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <Clock size={16} /> System Time
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-text-main">
                    {new Date(liveStatus.timestamp).toLocaleString('vi-VN')}
                  </span>
                  <button className="px-2 py-1 rounded border border-brand-blue/20 bg-brand-blue/5 text-brand-blue text-[10px] font-bold uppercase tracking-wider hover:bg-brand-blue hover:text-white transition-all active:scale-95">
                    Sync with PC
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <Power size={16} /> Restart Reason
                </span>
                <span className="font-mono text-sm font-bold text-slate-500">
                  {liveStatus.values?.reset_reason ? `${liveStatus.values.reset_reason} (Reset count: 0)` : '--'}
                </span>
              </div>
            </div>

            {/* Column 2 */}
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <Database size={16} /> Azure IoT
                </span>
                <span className="font-mono text-sm font-bold text-[#10B981]">
                  Connected
                </span>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <ArrowClockwise size={16} /> Uptime
                </span>
                <span className="font-mono text-sm font-bold text-text-main">
                  {liveStatus.values?.uptime ? `${Math.floor(liveStatus.values.uptime / 60)}m ${liveStatus.values.uptime % 60}s` : '--'}
                </span>
              </div>

              <div className="flex items-center justify-between group">
                <span className="text-xs font-semibold text-text-muted flex items-center gap-2">
                  <HardDrives size={16} /> Active Partition
                </span>
                <span className="font-mono text-sm font-bold text-text-main">
                  ota_0
                </span>
              </div>
              
              <div className="flex-1 min-h-[20px]"></div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-4 mt-auto">
                <button className="flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-500 text-white font-bold text-sm tracking-wide shadow-[0_4px_12px_rgba(244,63,94,0.3)] hover:bg-rose-600 hover:-translate-y-0.5 active:scale-95 transition-all duration-300">
                  Reboot Device
                </button>
                <button className="flex items-center justify-center gap-2 py-3 rounded-xl bg-[#3B82F6] text-white font-bold text-sm tracking-wide shadow-[0_4px_12px_rgba(59,130,246,0.3)] hover:bg-[#2563EB] hover:-translate-y-0.5 active:scale-95 transition-all duration-300">
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Premium Filter HUD */}
      <div className="reveal-filter bg-surface-panel rounded-2xl shadow-sm ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
            <span className={`text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-1 md:mr-3 flex items-center gap-1.5 md:gap-2 shrink-0 relative ${(zoneFilter || hubFilter || sensorId || startDateFilter || endDateFilter) ? 'text-brand-blue' : ''}`}>
              <Funnel size={14} weight="bold" /> Lọc
              {(zoneFilter || hubFilter || sensorId || startDateFilter || endDateFilter) && (
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
                  {((zoneFilter ? 1 : 0) + (hubFilter ? 1 : 0) + (sensorId ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0))}
                </span>
              )}
            </span>

            <Dropdown
              label="Zone:"
              options={[{ value: "", label: "Tất cả" }, ...zones]}
              value={zoneFilter}
              onChange={(val) => { setZoneFilter(val); setCurrentPage(1); }}
              placeholder="Chọn khu vực"
            />
            
            <Dropdown
              label="Tủ / Gateway:"
              options={[{ value: "", label: "Tất cả" }, ...hubs]}
              value={hubFilter}
              onChange={(val) => { setHubFilter(val); setCurrentPage(1); }}
              placeholder="Chọn tủ"
            />

            <div className="group relative flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-3 md:py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:border-black/[0.08]">
              <Hash size={14} className="text-text-muted/60 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="ID Cảm biến (SEN-...)"
                value={sensorId}
                onChange={(e) => { setSensorId(e.target.value); setCurrentPage(1); }}
                className="bg-transparent text-[11px] md:text-sm font-semibold text-text-main focus:outline-none w-36 md:w-48 placeholder:text-text-muted/40 placeholder:font-medium"
              />
            </div>

            <div className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-3 md:py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5">
              <span className="text-[11px] md:text-sm font-semibold text-text-muted mr-2 md:mr-3 whitespace-nowrap shrink-0">Thời gian:</span>
              <DateTimePicker
                value={startDateFilter}
                onChange={(val) => { setStartDateFilter(val); setCurrentPage(1); }}
                placeholder="Từ ngày"
                className="w-[120px] md:w-[150px]"
              />
              <span className="text-text-muted/50 mx-1.5 md:mx-2 font-bold shrink-0">-</span>
              <DateTimePicker
                value={endDateFilter}
                onChange={(val) => { setEndDateFilter(val); setCurrentPage(1); }}
                placeholder="Đến ngày"
                className="w-[120px] md:w-[150px]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(zoneFilter || hubFilter || sensorId || startDateFilter || endDateFilter) ? (
              <button
                onClick={() => {
                  setZoneFilter(""); setHubFilter(""); setSensorId(""); setStartDateFilter(""); setEndDateFilter(""); setCurrentPage(1);
                }}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 active:translate-y-0"
              >
                Xóa lọc
              </button>
            ) : null}
            <button 
              onClick={() => { setCurrentPage(1); fetchSensorHistory(1); }} 
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group"
            >
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: INTEREST (Scrollable Data Grid) */}
      <section className="bg-surface-panel rounded-t-[1.5rem] rounded-b-none shadow-volume-panel ring-1 ring-black/[0.04] pt-4 px-3 sm:pt-5 sm:px-5 flex flex-col flex-1 overflow-hidden relative reveal-log">
        
        <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
          <h3 className="text-lg font-bold tracking-tight text-text-main flex items-center gap-2">
            Danh sách bản ghi 
            {totalLogs > 0 && <span className="text-xs font-medium text-text-muted bg-surface-base px-2 py-0.5 rounded-full ring-1 ring-black/5">{totalLogs}</span>}
          </h3>
          {renderPagination()}
        </div>

        <div className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-t-[1.25rem] rounded-b-none p-3 pb-8 sm:p-5 sm:pb-8 overflow-y-auto relative scroll-smooth flex flex-col gap-4">
          {isLoading ? (
            // Skeleton Loaders
            [...Array(6)].map((_, i) => (
              <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 py-4 px-5 bg-white/40 rounded-[1rem] ring-1 ring-black/[0.03] animate-pulse">
                <div className="h-4 w-16 bg-black/5 rounded"></div>
                <div className="h-8 w-24 bg-black/5 rounded-xl"></div>
              </div>
            ))
          ) : history.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center mb-4 ring-1 ring-black/5">
                <Hash size={24} weight="light" className="text-text-muted/40" />
              </div>
              <h4 className="text-lg font-bold text-text-main mb-1">Không có dữ liệu</h4>
              <p className="text-text-muted text-sm max-w-[40ch]">Vui lòng nhập ID thiết bị hoặc chọn khoảng thời gian khác để xem lịch sử bản ghi thô.</p>
            </div>
          ) : (
            // Compact Log Cards
            history.map((record, index) => {
              const isInvalid = !record.hasData || (record.values && record.values.Valid === false);
              const isViolation = record.values && record.values.IsViolation === true;
              const date = new Date(record.timestamp);
              
              return (
                <div key={`${record.sensorDeviceId}-${record.timestamp}-${index}`} className={`flex flex-col md:flex-row md:items-center gap-4 p-4 bg-white rounded-[1rem] ring-1 transition-all duration-300 ease-spring hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] ${isViolation ? 'ring-rose-200 shadow-[0_4px_20px_rgba(225,29,72,0.04)]' : 'ring-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)]'} ${isInvalid ? 'opacity-60 grayscale' : ''}`}>
                  
                  {/* Meta Column */}
                  <div className="flex flex-row md:flex-col items-center md:items-start gap-3 md:gap-1.5 w-full md:w-40 shrink-0 md:border-r border-black/5 pr-3">
                    <span className="text-slate-600 font-bold text-[11px] tracking-wider">
                      {date.toLocaleTimeString('vi-VN')}
                    </span>
                    <span className="text-[10px] font-medium text-text-muted">
                      {date.toLocaleDateString('vi-VN')}
                    </span>
                    <span className="px-2 py-0.5 bg-surface-base text-[10px] font-bold uppercase tracking-widest text-text-muted rounded flex mt-0.5">
                      {record.sensorDeviceId}
                    </span>
                    {isInvalid && (
                      <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-rose-500 uppercase tracking-wider">
                        <WarningCircle size={12} weight="fill" /> Nhiễu
                      </div>
                    )}
                  </div>

                  {/* Primary Metrics */}
                  <div className="flex-1 flex flex-wrap gap-4 sm:gap-8 min-w-0">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1">
                        <Drop size={12} /> DO
                      </span>
                      <span className={`text-xl font-extrabold tracking-tight ${record.values?.ViolatedMetrics?.includes('do') ? 'text-rose-500' : 'text-text-main'}`}>
                        {record.values?.do !== undefined ? record.values.do.toFixed(2) : '--'}
                        <span className="text-xs font-medium text-text-muted ml-1">mg/L</span>
                      </span>
                    </div>
                    
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1">
                        pH
                      </span>
                      <span className={`text-xl font-extrabold tracking-tight ${record.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-500' : 'text-text-main'}`}>
                        {record.values?.ph !== undefined ? record.values.ph.toFixed(2) : '--'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-1">
                        <Thermometer size={12} /> Nhiệt độ
                      </span>
                      <span className={`text-xl font-extrabold tracking-tight ${record.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-500' : 'text-text-main'}`}>
                        {record.values?.temp !== undefined ? record.values.temp.toFixed(1) : '--'}
                        <span className="text-xs font-medium text-text-muted ml-1">°C</span>
                      </span>
                    </div>
                  </div>

                  {/* Diagnostic Metrics */}
                  <div className="w-full md:w-auto shrink-0 flex flex-wrap md:flex-col gap-3 md:gap-1.5 md:items-end p-3 md:p-0 bg-surface-input md:bg-transparent rounded-lg ring-1 ring-black/5 md:ring-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-widest text-text-muted/70">Điện áp:</span>
                      <span className="font-mono text-[11px] font-bold text-slate-600">{record.values?.v_probe_mv ? `${record.values.v_probe_mv} mV` : '--'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-widest text-text-muted/70">RSSI:</span>
                      <span className="font-mono text-[11px] font-bold text-slate-600">{record.rssi ? `${record.rssi} dBm` : '--'}</span>
                    </div>
                    {record.values?.reset_reason && (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Warning size={12} className="text-amber-500" />
                        <span className="text-[9px] font-bold text-amber-600 truncate max-w-[120px]" title={record.values.reset_reason}>
                          {record.values.reset_reason}
                        </span>
                      </div>
                    )}
                  </div>

                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useSessionStorage } from "../hooks/useSessionStorage";
import { sensorApi } from "../api/sensorApi";
import { deviceControlApi } from "../api/deviceControlApi";
import type { GetSensorHistoryParams, SensorDataHistoryDto } from "../types/sensor";
import { getMyZones } from "../api/zoneApi";
import Dropdown from "../components/ui/Dropdown";
import { DateTimePicker } from "../components/DateTimePicker";
import { ArrowsClockwise, WarningCircle, Drop, Thermometer, Funnel, Hash, CaretLeft, CaretRight, Desktop, WifiHigh, Cpu, CloudCheck, HardDrives, Clock, Power, Database, TestTube, Lightning, Spinner } from "@phosphor-icons/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const formatUptime = (totalSeconds: number) => {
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

export default function SensorHistory() {
  const containerRef = useRef<HTMLDivElement>(null);

  // -- Lọc (Filters) --
  const [zoneFilter, setZoneFilter] = useSessionStorage("sh_zoneFilter", "");
  const [pondFilter, setPondFilter] = useSessionStorage("sh_pondFilter", "");
  const [sensorId, setSensorId] = useSessionStorage("sh_sensorId", "");

  const [startDateFilter, setStartDateFilter] = useSessionStorage("sh_startDateFilter", "");
  const [endDateFilter, setEndDateFilter] = useSessionStorage("sh_endDateFilter", "");

  // -- Phân trang (Pagination) --
  const [currentPage, setCurrentPage] = useSessionStorage("sh_currentPage", 1);
  const [pageSize] = useState(5);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // -- Active Sub-Tab State ("status" | "logs") --
  const [activeTab, setActiveTab] = useSessionStorage<'status' | 'logs'>("sh_activeTab", "status");

  // -- Dữ liệu & Trạng thái --
  const [history, setHistory] = useState<SensorDataHistoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [ponds, setPonds] = useState<{ value: string, label: string }[]>([]);
  const [allSensors, setAllSensors] = useState<any[]>([]);
  const [sensors, setSensors] = useState<{ value: string, label: string, name?: string, ttsId?: string }[]>([]);
  const [sensorDetail, setSensorDetail] = useState<any>(null);

  // -- Live Status (5s Polling) --
  const [liveStatus, setLiveStatus] = useState<SensorDataHistoryDto | null>(null);
  const [isRebooting, setIsRebooting] = useState(false);
  const [showRebootConfirm, setShowRebootConfirm] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    const fetchLiveStatus = async () => {
      try {
        const params: GetSensorHistoryParams = {
          Page: 1,
          PageSize: 1,
          OrderBy: 'timestamp desc'
        };
        if (sensorId) params.SensorDeviceId = sensorId;
        if (pondFilter) params.PondId = pondFilter;
        else if (zoneFilter) params.PondId = zoneFilter;
        const response = await sensorApi.getSensorRawData(params);
        if (response && response.items && response.items.length > 0) {
          const latestRecord = response.items[0];
          const recordTime = new Date(latestRecord.timestamp).getTime();
          const diffMinutes = (Date.now() - recordTime) / (1000 * 60);

          if (diffMinutes > 5) {
            setLiveStatus(null);
          } else {
            setLiveStatus(latestRecord);
          }
        } else {
          setLiveStatus(null);
        }
      } catch (error) {
        // silent fail for polling
      }
    };

    fetchLiveStatus();
    interval = setInterval(fetchLiveStatus, 5000);
    return () => clearInterval(interval);
  }, [sensorId, pondFilter, zoneFilter]);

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

  // Fetch Sensors and extract active Ponds
  useEffect(() => {
    const fetchSensorsAndPonds = async () => {
      try {
        // We fetch all sensors for the selected Zone to extract the active ponds
        const data = await sensorApi.getSensors({ zoneId: zoneFilter });
        if (Array.isArray(data)) {
          setAllSensors(data);

          // Extract unique ponds
          const uniquePonds = new Map();
          data.forEach((s: any) => {
            if (s.pondId) {
              uniquePonds.set(s.pondId, s.pondName || s.pondId);
            }
          });
          setPonds(Array.from(uniquePonds.entries()).map(([value, label]) => ({ value, label })));
        }
      } catch (e) {
        console.error("Failed to fetch sensors", e);
      }
    };
    fetchSensorsAndPonds();
  }, [zoneFilter]);

  // Filter Sensors based on selected Pond
  useEffect(() => {
    const filteredSensors = allSensors.filter(s => !pondFilter || s.pondId === pondFilter);
    setSensors(filteredSensors.map((s: any) => ({
      value: s.id || s.sensorDeviceId,
      label: s.name ? `${s.name} (${s.sensorTTSId || s.sensorDeviceCode || ''})` : s.sensorDeviceId || s.id,
      name: s.name,
      ttsId: s.sensorTTSId
    })));

    // Auto-select if only one sensor or if current selection is invalid
    if (filteredSensors.length === 1 && !sensorId) {
      setSensorId(filteredSensors[0].id || filteredSensors[0].sensorDeviceId);
    } else if (sensorId && !filteredSensors.find(s => (s.id || s.sensorDeviceId) === sensorId)) {
      setSensorId("");
    }
  }, [allSensors, pondFilter]);

  // Fetch Sensor Detail
  useEffect(() => {
    const fetchDetail = async () => {
      if (!sensorId) {
        setSensorDetail(null);
        return;
      }
      try {
        const detail = await sensorApi.getSensorDetail(sensorId);
        if (detail) {
          setSensorDetail(detail);
        }
      } catch (e) {
        console.error("Failed to fetch sensor detail", e);
      }
    };
    fetchDetail();
  }, [sensorId]);

  const fetchSensorHistory = async (page = currentPage) => {
    setIsLoading(true);
    try {
      const params: GetSensorHistoryParams = {
        Page: page,
        PageSize: pageSize,
        OrderBy: 'timestamp desc'
      };

      if (sensorId) params.SensorDeviceId = sensorId;
      if (pondFilter) params.PondId = pondFilter;
      else if (zoneFilter) params.PondId = zoneFilter;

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
      setTimeout(() => setIsLoading(false), 300);
    }
  };

  useEffect(() => {
    fetchSensorHistory(currentPage);
  }, [currentPage, zoneFilter, pondFilter, sensorId, startDateFilter, endDateFilter]);

  // GSAP Animations (Synchronized with Logs.tsx)
  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      ".reveal-filter",
      { y: -10, opacity: 0, filter: "blur(5px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power2.out" },
      0.2
    );

    tl.fromTo(
      ".reveal-tab-bar",
      { y: -10, opacity: 0, filter: "blur(5px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.6, ease: "power2.out" },
      "-=0.4"
    );
  }, { scope: containerRef });

  // Tab switch animation
  useGSAP(() => {
    if (activeTab === "status") {
      gsap.fromTo(
        [".reveal-island-1", ".reveal-island-2", ".reveal-profile"],
        { y: 25, opacity: 0, filter: "blur(10px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, stagger: 0.1, ease: "power3.out" }
      );
    } else if (activeTab === "logs") {
      gsap.fromTo(
        ".reveal-log",
        { y: 25, opacity: 0, filter: "blur(10px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, ease: "power3.out" }
      );
    }
  }, { scope: containerRef, dependencies: [activeTab] });

  // Modal Appearance Physics
  useGSAP(() => {
    if (showRebootConfirm) {
      gsap.fromTo(".reboot-modal-card",
        { opacity: 0, scale: 0.95, y: 10, filter: "blur(4px)" },
        { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "cubic-bezier(0.32,0.72,0,1)" }
      );
      gsap.fromTo(".reboot-modal-backdrop",
        { opacity: 0 },
        { opacity: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, { dependencies: [showRebootConfirm] });

  // Re-animate inner elements (history rows) when data is loaded
  useGSAP(() => {
    if (!isLoading && history.length > 0) {
      gsap.fromTo(".history-row",
        { y: 30, opacity: 0, filter: "blur(12px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, stagger: 0.05, ease: "cubic-bezier(0.32,0.72,0,1)" }
      );
    }
  }, { scope: containerRef, dependencies: [history, isLoading] });

  // Pagination Helper
  const renderPagination = () => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="group flex items-center justify-center w-8 h-8 rounded-full bg-surface-input border border-black/5 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] hover:bg-white active:translate-y-0 active:scale-[0.96] transition-all duration-500 ease-spring disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed cursor-pointer"
        >
          <CaretLeft size={14} weight="bold" className="text-text-main group-hover:-translate-x-0.5 transition-transform duration-300" />
        </button>
        <div className="flex items-center justify-center px-3 h-8 rounded-full bg-surface-base border border-black/5">
          <span className="font-mono text-[11px] font-bold text-text-main">
            {currentPage} <span className="text-text-muted font-medium mx-1">/</span> {totalPages}
          </span>
        </div>
        <button
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="group flex items-center justify-center w-8 h-8 rounded-full bg-surface-input border border-black/5 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] hover:bg-white active:translate-y-0 active:scale-[0.96] transition-all duration-500 ease-spring disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed cursor-pointer"
        >
          <CaretRight size={14} weight="bold" className="text-text-main group-hover:translate-x-0.5 transition-transform duration-300" />
        </button>
      </div>
    );
  };

  const handleRebootClick = () => {
    if (!liveStatus?.sensorDeviceId) {
      alert("Không có thiết bị để khởi động lại.");
      return;
    }
    setShowRebootConfirm(true);
  };

  const executeReboot = async () => {
    if (!liveStatus?.sensorDeviceId) return;
    
    setIsRebooting(true);
    try {
      const response = await deviceControlApi.invokeMethod({
        targetIds: [liveStatus.sensorDeviceId],
        targetType: 4,
        methodName: "Khởi động lại",
        payload: {
          Code: 507,
          Data: {}
        }
      }) as any;

      // axiosClient đã bóc tách wrapper, response ở đây chính là trường 'data'
      if (response && response.success === true) {
        alert("Thành công: Đã gửi lệnh khởi động lại đến thiết bị.");
        setLiveStatus(null); // Temporarily set to Mất kết nối on UI
      } else {
        const errorMsg = response?.results?.[0]?.errorMessage || response?.message || "Thiết bị ngoại tuyến hoặc không phản hồi.";
        alert(`Lỗi (${response?.status || '500'}): ${errorMsg}`);
      }
    } catch (error: any) {
      // Bắt các lỗi HTTP 4xx, 5xx (Axios ném ra từ catch)
      alert(`Thất bại: ${error?.message || "Lỗi hệ thống khi gửi lệnh."}`);
    } finally {
      setIsRebooting(false);
    }
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col min-h-[100dvh] gap-4 relative z-10 pb-4">

      {/* Premium Filter HUD */}
      <div className="reveal-filter bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-30 relative flex flex-col transition-all duration-500 ease-spring">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
            <span className={`text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-1 md:mr-3 flex items-center gap-1.5 md:gap-2 shrink-0 relative ${(zoneFilter || pondFilter || sensorId || startDateFilter || endDateFilter) ? 'text-brand-blue' : ''}`}>
              <Funnel size={14} weight="bold" /> Lọc
              {(zoneFilter || pondFilter || sensorId || startDateFilter || endDateFilter) && (
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
                  {((zoneFilter ? 1 : 0) + (pondFilter ? 1 : 0) + (sensorId ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0))}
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
              label="Ao (Pond):"
              options={ponds.length > 0 ? [{ value: "", label: "Tất cả" }, ...ponds] : [{ value: pondFilter, label: "Chưa có ao" }]}
              value={pondFilter}
              onChange={(val) => { setPondFilter(val); setCurrentPage(1); }}
              placeholder="Chọn ao"
            />

            <Dropdown
              label="Cảm biến:"
              options={[{ value: "", label: "Tất cả Sensor" }, ...sensors]}
              value={sensorId}
              onChange={(val) => { setSensorId(val); setCurrentPage(1); }}
              placeholder="Chọn cảm biến"
            />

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
            {(zoneFilter || pondFilter || sensorId || startDateFilter || endDateFilter) ? (
              <button
                onClick={() => {
                  setZoneFilter(""); setPondFilter(""); setSensorId(""); setStartDateFilter(""); setEndDateFilter(""); setCurrentPage(1);
                }}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 active:translate-y-0 cursor-pointer"
              >
                Xóa lọc
              </button>
            ) : null}
            <button
              onClick={() => { setCurrentPage(1); fetchSensorHistory(1); }}
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group cursor-pointer"
            >
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>
      </div>



      {/* Sub-Tab Navigation Bar */}
      <div className="reveal-tab-bar bg-surface-panel rounded-2xl shadow-volume-panel ring-1 ring-black/[0.04] p-1.5 shrink-0 z-20 flex items-center justify-between transition-all duration-500 ease-spring">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            onClick={() => setActiveTab("status")}
            className={`group flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 md:px-5 md:py-2.5 rounded-xl font-bold text-xs md:text-sm transition-all duration-300 ease-spring cursor-pointer ${
              activeTab === "status"
                ? "bg-brand-blue text-white shadow-volume-btn"
                : "bg-surface-base text-text-muted hover:text-text-main hover:bg-white border border-black/[0.04]"
            }`}
          >
            <Desktop size={18} weight={activeTab === "status" ? "fill" : "bold"} className={activeTab === "status" ? "animate-pulse" : "group-hover:scale-110 transition-transform duration-300"} />
            <span>Trạng thái & Dữ liệu thời gian thực</span>
            {liveStatus && (
              <span className={`w-2.5 h-2.5 rounded-full ${activeTab === "status" ? "bg-white animate-pulse" : "bg-[#10B981]"}`}></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("logs")}
            className={`group flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 md:px-5 md:py-2.5 rounded-xl font-bold text-xs md:text-sm transition-all duration-300 ease-spring cursor-pointer ${
              activeTab === "logs"
                ? "bg-brand-blue text-white shadow-volume-btn"
                : "bg-surface-base text-text-muted hover:text-text-main hover:bg-white border border-black/[0.04]"
            }`}
          >
            <Database size={18} weight={activeTab === "logs" ? "fill" : "bold"} className="group-hover:scale-110 transition-transform duration-300" />
            <span>Danh sách bản ghi</span>
            {totalLogs > 0 && (
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                activeTab === "logs" ? "bg-white/20 text-white" : "bg-surface-panel text-brand-blue ring-1 ring-black/5"
              }`}>
                {totalLogs}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: SYSTEM STATUS & REALTIME DATA */}
      {activeTab === "status" && (
        <>
          {/* SYSTEM STATUS 2 ISLANDS (Live 5s) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 shrink-0 z-20 relative">

            {/* ISLAND 1: SYSTEM STATUS */}
            <div className="reveal-island-1 lg:col-span-8 bg-black/[0.02] rounded-[2rem] ring-1 ring-black/5 p-1.5 transition-all duration-500 hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)] group">
              <div className="bg-white rounded-[calc(2rem-0.375rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_20px_rgba(0,0,0,0.02)] flex flex-col h-full p-5 lg:p-6">
                <div className="flex flex-wrap items-start sm:items-center justify-between border-b border-black/5 pb-4 mb-5 gap-4">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-brand-blue/5 ring-1 ring-brand-blue/10 flex items-center justify-center shrink-0">
                      <Desktop size={22} className="text-brand-blue" weight="fill" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-bold text-brand-blue uppercase tracking-widest mb-0.5">Trạng thái hệ thống</span>
                      <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-800 truncate w-full" title={sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.name ? `${sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.name} (${sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.ttsId || ''})` : liveStatus?.sensorDeviceId || 'N/A'}>
                        {sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.name ? `${sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.name} (${sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.ttsId || ''})` : liveStatus?.sensorDeviceId || 'N/A'}
                      </h2>
                    </div>
                  </div>
                  <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] uppercase tracking-widest font-bold ring-1 shrink-0 ${liveStatus ? 'bg-[#10B981]/10 text-[#10B981] ring-[#10B981]/20' : 'bg-slate-100 text-slate-400 ring-black/5'}`}>
                    <div className={`w-2 h-2 rounded-full ${liveStatus ? 'bg-[#10B981] animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-slate-300'}`}></div>
                    {liveStatus ? 'Trực tuyến' : 'Ngoại tuyến'}
                  </span>
                </div>

                <div className="flex flex-col gap-6 flex-1">
                  {/* Primary Metrics (Big) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* WiFi */}
                    <div className={`flex flex-col justify-between p-4 rounded-2xl ring-1 ${liveStatus ? 'bg-emerald-50 ring-emerald-100' : 'bg-surface-base ring-black/5'}`}>
                      <span className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${liveStatus ? 'text-emerald-600/70' : 'text-slate-400'}`}>
                        <WifiHigh size={14} /> Tín hiệu WiFi
                      </span>
                      <div className="mt-3 flex items-baseline gap-1">
                        {liveStatus ? (
                          <>
                            <span className="text-3xl font-black tracking-tighter text-emerald-700">{liveStatus?.values?.rssi ?? -99}</span>
                            <span className="text-xs font-bold text-emerald-600/70">dBm</span>
                          </>
                        ) : (
                          <span className="text-xl font-black tracking-tight text-rose-500">Offline</span>
                        )}
                      </div>
                      <span className={`text-[10px] font-bold mt-1 truncate ${liveStatus ? 'text-emerald-600/60' : 'text-slate-400'}`}>{liveStatus ? (liveStatus?.values?.wifi_ssid || 'Mebieco') : '--'}</span>
                    </div>

                    {/* RAM trống */}
                    <div className={`flex flex-col justify-between p-4 rounded-2xl ring-1 ${liveStatus ? 'bg-blue-50 ring-blue-100' : 'bg-surface-base ring-black/5'}`}>
                      <span className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${liveStatus ? 'text-blue-600/70' : 'text-slate-400'}`}><Cpu size={14} /> RAM trống</span>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className={`text-3xl font-black tracking-tighter ${liveStatus ? 'text-blue-700' : 'text-slate-800'}`}>{liveStatus?.values?.free_ram ? (liveStatus.values.free_ram / 1024).toFixed(1) : '--'}</span>
                        <span className={`text-xs font-bold ${liveStatus ? 'text-blue-600/70' : 'text-slate-400'}`}>KB</span>
                      </div>
                      <span className={`text-[10px] font-bold mt-1 truncate ${liveStatus ? 'text-blue-600/60' : 'text-slate-400'}`}>Bộ nhớ khả dụng</span>
                    </div>

                    {/* Hoạt động */}
                    <div className={`flex flex-col justify-between p-4 rounded-2xl ring-1 ${liveStatus ? 'bg-violet-50 ring-violet-100' : 'bg-surface-base ring-black/5'}`}>
                      <span className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${liveStatus ? 'text-violet-600/70' : 'text-slate-400'}`}><Clock size={14} /> Hoạt động</span>
                      <div className="mt-3 flex items-baseline gap-0.5">
                        {liveStatus?.values?.uptime ? (
                          <>
                            {formatUptime(liveStatus.values.uptime)?.map((item, idx, arr) => (
                              <div key={item.unit} className={`flex items-baseline ${idx === 0 && arr.length > 1 ? 'mr-1.5' : ''}`}>
                                 <span className="text-3xl font-black tracking-tighter text-violet-700">{item.value}</span>
                                 <span className="text-xs font-bold text-violet-600/70 ml-[2px]">{item.unit}</span>
                              </div>
                            ))}
                          </>
                        ) : (
                          <span className="text-3xl font-black tracking-tighter text-slate-800">--</span>
                        )}
                      </div>
                      <span className={`text-[10px] font-bold mt-1 truncate ${liveStatus ? 'text-violet-600/60' : 'text-slate-400'}`}>Từ lần khởi động cuối</span>
                    </div>
                  </div>

                  {/* Secondary Details */}
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-4 px-1">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Azure IoT</span>
                      <span className="text-xs font-bold flex items-center gap-1">
                        {liveStatus ? <span className="text-emerald-600 flex items-center gap-1.5"><CloudCheck size={14} /> Đã kết nối</span> : <span className="text-rose-500 flex items-center gap-1.5"><CloudCheck size={14} /> Mất kết nối</span>}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Phiên bản Firmware</span>
                      <span className="text-xs font-bold text-slate-700 font-mono">{liveStatus?.values?.ver || 'N/A'}</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Phân vùng</span>
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5"><HardDrives size={14} className="text-slate-400" /> {liveStatus?.values?.active_partition || 'ota_0'}</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Trạng thái OTA</span>
                      <span className="text-xs font-bold text-slate-700">{liveStatus?.values?.ota_status || 'Idle'}</span>
                    </div>
                    <div className="flex flex-col gap-1 lg:col-span-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Lý do khởi động lại</span>
                      <span className="text-xs font-bold text-slate-700 truncate w-full flex items-center gap-1.5" title={liveStatus?.values?.reset_reason || 'Khởi động nguồn'}>
                        <Power size={14} className="text-slate-400 shrink-0" /> <span className="truncate">{liveStatus?.values?.reset_reason || 'Khởi động nguồn'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Giờ hệ thống and Actions */}
                  <div className="flex flex-col lg:flex-row items-center justify-between gap-4 mt-auto pt-5 border-t border-black/5">
                    <div className="flex flex-col gap-1.5 w-full lg:w-auto">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Giờ hệ thống</span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                          <Clock size={14} className="text-slate-400" /> {liveStatus ? new Date(liveStatus.timestamp).toLocaleString("vi-VN") : '--:--:--'}
                        </span>
                        <button className="px-2.5 py-1 bg-brand-blue/10 text-brand-blue hover:bg-brand-blue hover:text-white hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 transition-all duration-300 rounded text-[10px] font-bold tracking-wide shadow-sm cursor-pointer">
                          Đồng bộ
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
                      <button
                        onClick={handleRebootClick}
                        disabled={isRebooting || !liveStatus}
                        className="group flex-1 lg:flex-none px-5 py-2.5 bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] active:translate-y-0 active:scale-95 transition-all duration-300 ease-spring font-bold text-xs rounded-xl ring-1 ring-inset ring-rose-200 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-rose-50 disabled:hover:text-rose-600 disabled:hover:-translate-y-0 disabled:hover:shadow-none"
                      >
                        {isRebooting ? (
                          <Spinner size={14} weight="bold" className="animate-spin" />
                        ) : (
                          <Power size={14} weight="bold" className="transition-transform duration-300 group-hover:scale-110" />
                        )}
                        {isRebooting ? "Đang khởi động lại..." : "Khởi động lại"}
                      </button>
                      <button onClick={() => { setCurrentPage(1); fetchSensorHistory(1); }} className="group flex-1 lg:flex-none px-5 py-2.5 bg-surface-base text-text-muted hover:text-brand-blue hover:bg-white hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] active:scale-95 active:translate-y-0 transition-all duration-300 ease-spring font-bold text-xs rounded-xl border border-black/[0.04] shadow-sm flex items-center justify-center gap-1.5 cursor-pointer">
                        <ArrowsClockwise size={14} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" /> Làm mới
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ISLAND 2: REALTIME SENSOR DATA */}
            <div className="reveal-island-2 lg:col-span-4 bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-5 lg:p-6 flex flex-col gap-6 transition-all duration-500 hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
              <div className="flex items-center justify-between border-b border-black/5 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/20 flex items-center justify-center shrink-0">
                    <Drop size={20} className="text-indigo-500" weight="fill" />
                  </div>
                  <h2 className="text-lg font-extrabold tracking-tight text-indigo-500">
                    Dữ liệu thời gian thực
                  </h2>
                </div>
                <span className="px-2 py-1 bg-indigo-50 text-indigo-500 text-[10px] font-bold uppercase tracking-widest rounded-md ring-1 ring-indigo-500/20">
                  Chỉ số
                </span>
              </div>

              <div className="flex flex-col gap-4 flex-1 justify-center">
                {/* DO */}
                <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 ${liveStatus?.values?.ViolatedMetrics?.includes('do') || liveStatus?.values?.do_valid === false ? 'bg-rose-50 ring-rose-200' : 'bg-surface-base ring-black/5'}`}>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                      <Drop size={16} className="text-blue-500" weight="fill" /> DO
                    </span>
                    <span className="text-xs font-bold text-slate-400">{liveStatus?.values?.do_sat !== undefined ? `${liveStatus.values.do_sat}% Sat` : '--'}</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className={`text-4xl font-black tracking-tighter ${liveStatus?.values?.ViolatedMetrics?.includes('do') ? 'text-rose-600' : 'text-slate-800'}`}>
                      {liveStatus?.values?.do !== undefined ? liveStatus.values.do.toFixed(2) : '--'}
                    </span>
                    <span className="text-sm font-bold text-slate-400">mg/L</span>
                  </div>
                </div>

                {/* pH */}
                <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 ${liveStatus?.values?.ViolatedMetrics?.includes('ph') ? 'bg-rose-50 ring-rose-200' : 'bg-surface-base ring-black/5'}`}>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                      <TestTube size={16} className="text-emerald-500" weight="fill" /> Độ pH
                    </span>
                    <span className="text-xs font-bold text-slate-400">{liveStatus?.values?.v_probe_mv !== undefined ? `${liveStatus.values.v_probe_mv} mV` : '--'}</span>
                  </div>
                  <span className={`text-4xl font-black tracking-tighter ${liveStatus?.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-600' : 'text-slate-800'}`}>
                    {liveStatus?.values?.ph !== undefined ? liveStatus.values.ph.toFixed(2) : '--'}
                  </span>
                </div>

                {/* Temp */}
                <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 ${liveStatus?.values?.ViolatedMetrics?.includes('temp') ? 'bg-rose-50 ring-rose-200' : 'bg-surface-base ring-black/5'}`}>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                      <Thermometer size={16} className="text-orange-500" weight="fill" /> Nhiệt độ
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className={`text-4xl font-black tracking-tighter ${liveStatus?.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-600' : 'text-slate-800'}`}>
                      {liveStatus?.values?.temp !== undefined ? liveStatus.values.temp.toFixed(1) : '--'}
                    </span>
                    <span className="text-sm font-bold text-slate-400">°C</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sensor Basic Profile Bar */}
          {sensorDetail && (
            <div className="reveal-profile bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-4 z-20 relative flex flex-wrap items-center gap-6 transition-all duration-500 ease-spring">
              <div className="flex items-center gap-3 border-r border-black/5 pr-6">
                <div className="w-10 h-10 rounded-full bg-brand-blue/10 flex items-center justify-center text-brand-blue shrink-0">
                  <Database size={20} weight="duotone" />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-text-main">{sensorDetail.name || "Cảm biến không xác định"}</span>
                  <span className="text-xs font-semibold text-text-muted">{sensorDetail.sensorDeviceCode || sensorDetail.id}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Khu vực / Ao</span>
                  <span className="text-sm font-semibold text-text-main flex items-center gap-1.5">
                    {sensorDetail.pondName || 'N/A'}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Trạng thái</span>
                  <span className="text-sm font-bold flex items-center gap-1.5">
                    {sensorDetail.isActive ? <span className="text-emerald-500 flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div> Hoạt động</span> : <span className="text-rose-500">Ngưng hoạt động</span>}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lắp đặt</span>
                  <span className="text-sm font-semibold text-text-main">
                    {sensorDetail.installationDate ? new Date(sensorDetail.installationDate).toLocaleDateString('vi-VN') : 'N/A'}
                  </span>
                </div>
                {sensorDetail.batteryLevel !== null && sensorDetail.batteryLevel !== undefined && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pin</span>
                    <span className="text-sm font-bold text-text-main flex items-center gap-1">
                      <Lightning size={14} className="text-orange-500" weight="fill" /> {sensorDetail.batteryLevel}%
                    </span>
                  </div>
                )}
                {sensorDetail.hostName && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Host</span>
                    <span className="text-sm font-mono text-slate-600 bg-slate-50 px-2 py-0.5 rounded ring-1 ring-black/5">
                      {sensorDetail.hostName}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: RECORD LIST (DATA GRID) */}
      {activeTab === "logs" && (
        <section className="bg-black/[0.02] rounded-[2rem] ring-1 ring-black/5 p-1.5 flex flex-col flex-1 relative reveal-log">
          <div className="bg-surface-panel rounded-[calc(2rem-0.375rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_20px_rgba(0,0,0,0.02)] pt-4 px-3 sm:pt-5 sm:px-5 pb-3 sm:pb-5 flex flex-col flex-1 relative">

            <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
              <h3 className="text-lg font-bold tracking-tight text-text-main flex items-center gap-2">
                Danh sách bản ghi
                {totalLogs > 0 && <span className="text-xs font-medium text-text-muted bg-surface-base px-2 py-0.5 rounded-full ring-1 ring-black/5">{totalLogs}</span>}
              </h3>
              {renderPagination()}
            </div>

            <div className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-[1.25rem] p-3 pb-8 sm:p-5 sm:pb-8 relative flex flex-col gap-4">
              {isLoading ? (
                <div className="flex flex-col gap-4">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6 py-4 px-5 bg-white/40 rounded-[1rem] ring-1 ring-black/[0.03] animate-pulse">
                      <div className="flex items-center justify-between md:justify-start gap-4 w-full md:w-32 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-4">
                        <div className="h-4 w-16 bg-black/5 rounded"></div>
                        <div className="h-6 w-6 bg-black/5 rounded-full"></div>
                      </div>
                      <div className="flex flex-wrap flex-1 gap-3">
                        <div className="h-8 w-24 bg-black/5 rounded-xl"></div>
                        <div className="h-8 w-32 bg-black/5 rounded-xl"></div>
                        <div className="h-8 w-20 bg-black/5 rounded-xl"></div>
                      </div>
                    </div>
                  ))}
                </div>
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
                  const date = new Date(record.timestamp);
                  const isViolation = record.values?.IsViolation;
                  const isInvalid = record.values?.Valid === false;
                  const sensorObj = sensors.find(s => s.value === record.sensorDeviceId);
                  const sensorDisplayName = sensorObj?.name ? `${sensorObj.name} (${sensorObj.ttsId || ''})` : record.sensorDeviceId;

                  return (
                    <div key={`${record.sensorDeviceId}-${record.timestamp}-${index}`} className={`history-row group flex flex-col xl:flex-row items-center bg-white rounded-[1.25rem] ring-1 transition-all duration-500 ease-spring overflow-hidden gap-4 xl:gap-6 p-4 xl:p-5 ${isViolation ? 'ring-rose-200 bg-rose-50/20 shadow-[0_4px_20px_rgba(225,29,72,0.06)] hover:shadow-[0_12px_40px_rgba(225,29,72,0.1)] hover:-translate-y-0.5' : 'ring-black/[0.04] shadow-sm hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)] hover:ring-black/10 hover:-translate-y-0.5'} ${isInvalid ? 'opacity-70 grayscale hover:grayscale-0' : ''}`}>

                      {/* Left: Time & Device */}
                      <div className="flex flex-col items-center xl:items-start justify-center gap-2.5 w-full xl:w-[320px] shrink-0 border-b xl:border-b-0 xl:border-r border-black/5 pb-4 xl:pb-0 xl:pr-6">
                        <div className="flex items-center gap-3">
                          <div className="font-mono text-[22px] leading-none font-black tracking-tight text-slate-800">
                            {date.toLocaleTimeString('vi-VN')}
                          </div>
                          <div className="text-xs font-bold text-slate-400">
                            {date.toLocaleDateString('vi-VN')}
                          </div>
                        </div>

                        <div className="flex flex-col items-center xl:items-start w-full">
                          <div className="px-3 py-1.5 bg-slate-50 ring-1 ring-inset ring-black/5 rounded-lg text-[11px] font-bold text-slate-600 tracking-widest text-center xl:text-left line-clamp-2 w-full break-words" title={sensorDisplayName}>
                            {sensorDisplayName}
                          </div>
                          {isInvalid && (
                            <div className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-50 text-rose-600 text-[10px] font-bold uppercase tracking-wider">
                              <WarningCircle size={14} weight="fill" /> Dữ liệu nhiễu
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Primary Metrics (DO, pH, Temp) */}
                      <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-6 xl:gap-8 items-center py-2 xl:py-0">
                        {/* DO */}
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                              <Drop size={14} className={record.values?.ViolatedMetrics?.includes('do') || record.values?.do_valid === false ? 'text-rose-500' : 'text-blue-500'} weight="fill" /> DO
                            </span>
                            {record.values?.do_sat !== undefined && <span className="font-mono text-[9px] font-bold text-slate-400">{record.values.do_sat}% Sat</span>}
                          </div>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.do_valid === false ? 'line-through opacity-50' : ''} ${record.values?.ViolatedMetrics?.includes('do') ? 'text-rose-600' : 'text-slate-800'}`}>
                              {record.values?.do !== undefined ? record.values.do.toFixed(2) : '--'}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">mg/L</span>
                          </div>
                        </div>

                        {/* pH */}
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                            <TestTube size={14} className={record.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-500' : 'text-emerald-500'} weight="fill" /> Độ pH
                          </span>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-600' : 'text-slate-800'}`}>
                              {record.values?.ph !== undefined ? record.values.ph.toFixed(2) : '--'}
                            </span>
                          </div>
                        </div>

                        {/* Temp */}
                        <div className="col-span-2 md:col-span-1 flex flex-col gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                            <Thermometer size={14} className={record.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-500' : 'text-orange-500'} weight="fill" /> Nhiệt độ
                          </span>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-600' : 'text-slate-800'}`}>
                              {record.values?.temp !== undefined ? record.values.temp.toFixed(1) : '--'}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">°C</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Bottom Pagination */}
              {history.length > 0 && !isLoading && (
                <div className="flex items-center justify-end mt-4 pt-4 border-t border-black/5">
                  {renderPagination()}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
            {isLoading ? (
              <div className="flex flex-col gap-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6 py-4 px-5 bg-white/40 rounded-[1rem] ring-1 ring-black/[0.03] animate-pulse">
                    <div className="flex items-center justify-between md:justify-start gap-4 w-full md:w-32 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-4">
                      <div className="h-4 w-16 bg-black/5 rounded"></div>
                      <div className="h-6 w-6 bg-black/5 rounded-full"></div>
                    </div>
                    <div className="flex flex-wrap flex-1 gap-3">
                      <div className="h-8 w-24 bg-black/5 rounded-xl"></div>
                      <div className="h-8 w-32 bg-black/5 rounded-xl"></div>
                      <div className="h-8 w-20 bg-black/5 rounded-xl"></div>
                    </div>
                  </div>
                ))}
              </div>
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
                const date = new Date(record.timestamp);
                const isViolation = record.values?.IsViolation;
                const isInvalid = record.values?.Valid === false;
                const sensorObj = sensors.find(s => s.value === record.sensorDeviceId);
                const sensorDisplayName = sensorObj?.name ? `${sensorObj.name} (${sensorObj.ttsId || ''})` : record.sensorDeviceId;

                return (
                  <div key={`${record.sensorDeviceId}-${record.timestamp}-${index}`} className={`history-row group flex flex-col xl:flex-row items-center bg-white rounded-[1.25rem] ring-1 transition-all duration-500 ease-spring overflow-hidden gap-4 xl:gap-6 p-4 xl:p-5 ${isViolation ? 'ring-rose-200 bg-rose-50/20 shadow-[0_4px_20px_rgba(225,29,72,0.06)] hover:shadow-[0_12px_40px_rgba(225,29,72,0.1)] hover:-translate-y-0.5' : 'ring-black/[0.04] shadow-sm hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)] hover:ring-black/10 hover:-translate-y-0.5'} ${isInvalid ? 'opacity-70 grayscale hover:grayscale-0' : ''}`}>

                    {/* Left: Time & Device */}
                    <div className="flex flex-col items-center xl:items-start justify-center gap-2.5 w-full xl:w-[320px] shrink-0 border-b xl:border-b-0 xl:border-r border-black/5 pb-4 xl:pb-0 xl:pr-6">
                      <div className="flex items-center gap-3">
                        <div className="font-mono text-[22px] leading-none font-black tracking-tight text-slate-800">
                          {date.toLocaleTimeString('vi-VN')}
                        </div>
                        <div className="text-xs font-bold text-slate-400">
                          {date.toLocaleDateString('vi-VN')}
                        </div>
                      </div>

                      <div className="flex flex-col items-center xl:items-start w-full">
                        <div className="px-3 py-1.5 bg-slate-50 ring-1 ring-inset ring-black/5 rounded-lg text-[11px] font-bold text-slate-600 tracking-widest text-center xl:text-left line-clamp-2 w-full break-words" title={sensorDisplayName}>
                          {sensorDisplayName}
                        </div>
                        {isInvalid && (
                          <div className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-50 text-rose-600 text-[10px] font-bold uppercase tracking-wider">
                            <WarningCircle size={14} weight="fill" /> Dữ liệu nhiễu
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Primary Metrics (DO, pH, Temp) */}
                    <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-6 xl:gap-8 items-center py-2 xl:py-0">
                      {/* DO */}
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                            <Drop size={14} className={record.values?.ViolatedMetrics?.includes('do') || record.values?.do_valid === false ? 'text-rose-500' : 'text-blue-500'} weight="fill" /> DO
                          </span>
                          {record.values?.do_sat !== undefined && <span className="font-mono text-[9px] font-bold text-slate-400">{record.values.do_sat}% Sat</span>}
                        </div>
                        <div className="flex items-baseline gap-1 mt-1">
                          <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.do_valid === false ? 'line-through opacity-50' : ''} ${record.values?.ViolatedMetrics?.includes('do') ? 'text-rose-600' : 'text-slate-800'}`}>
                            {record.values?.do !== undefined ? record.values.do.toFixed(2) : '--'}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">mg/L</span>
                        </div>
                      </div>

                      {/* pH */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                          <TestTube size={14} className={record.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-500' : 'text-emerald-500'} weight="fill" /> Độ pH
                        </span>
                        <div className="flex items-baseline gap-1 mt-1">
                          <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.ViolatedMetrics?.includes('ph') ? 'text-rose-600' : 'text-slate-800'}`}>
                            {record.values?.ph !== undefined ? record.values.ph.toFixed(2) : '--'}
                          </span>
                        </div>
                      </div>

                      {/* Temp */}
                      <div className="col-span-2 md:col-span-1 flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                          <Thermometer size={14} className={record.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-500' : 'text-orange-500'} weight="fill" /> Nhiệt độ
                        </span>
                        <div className="flex items-baseline gap-1 mt-1">
                          <span className={`text-3xl font-black tracking-tighter leading-none ${record.values?.ViolatedMetrics?.includes('temp') ? 'text-rose-600' : 'text-slate-800'}`}>
                            {record.values?.temp !== undefined ? record.values.temp.toFixed(1) : '--'}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">°C</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Bottom Pagination */}
            {history.length > 0 && !isLoading && (
              <div className="flex items-center justify-end mt-4 pt-4 border-t border-black/5">
                {renderPagination()}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Reboot Confirmation Modal (Premium Soft Structuralism) */}
      {showRebootConfirm && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4">
          {/* Backdrop */}
          <div
            className="reboot-modal-backdrop absolute inset-0 bg-slate-900/40 backdrop-blur-md"
            onClick={() => setShowRebootConfirm(false)}
          ></div>

          {/* Outer Shell (Double-Bezel) - Wider and left aligned content */}
          <div className="reboot-modal-card relative bg-black/[0.02] p-2 rounded-[2.5rem] ring-1 ring-black/5 shadow-volume-panel overflow-hidden w-full max-w-[480px]">
            {/* Inner Core */}
            <div className="bg-white rounded-[calc(2.5rem-0.5rem)] w-full flex flex-col p-6 sm:p-8 shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_20px_rgba(0,0,0,0.03)] relative z-10">

              <div className="flex flex-col sm:flex-row items-start gap-5 mb-8">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 ring-1 ring-inset ring-rose-100 flex items-center justify-center text-rose-500 shadow-[inset_0_2px_4px_rgba(225,29,72,0.1)] shrink-0">
                  <Power size={28} weight="duotone" />
                </div>

                <div className="flex flex-col pt-1 text-left">
                  <h3 className="text-xl font-black tracking-tight text-slate-800 mb-2">Khởi động lại thiết bị?</h3>
                  <p className="text-sm font-medium text-slate-500 leading-relaxed max-w-[36ch]">
                    Xác nhận khởi động lại <strong className="text-slate-700 font-bold">{sensors.find(s => s.value === liveStatus?.sensorDeviceId)?.name || liveStatus?.sensorDeviceId}</strong>. Quá trình này sẽ làm gián đoạn kết nối trong khoảng 30 giây.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end w-full gap-3 pt-2">
                <button
                  onClick={() => setShowRebootConfirm(false)}
                  className="group py-3 px-6 bg-surface-base text-slate-600 font-bold text-sm rounded-xl ring-1 ring-inset ring-black/5 hover:bg-slate-100 hover:text-slate-800 transition-all duration-300 ease-spring active:scale-[0.96] shadow-sm cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  onClick={() => {
                    setShowRebootConfirm(false);
                    executeReboot();
                  }}
                  className="group py-3 px-6 bg-rose-500 text-white font-bold text-sm rounded-xl shadow-volume-btn hover:bg-rose-600 hover:shadow-volume-btn-hover active:shadow-volume-btn-active transition-all duration-300 ease-spring active:scale-[0.96] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Power size={16} weight="bold" className="transition-transform duration-500 group-hover:scale-110 group-hover:rotate-180" />
                  Khởi động lại
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

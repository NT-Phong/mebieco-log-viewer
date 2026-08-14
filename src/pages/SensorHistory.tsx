import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useSessionStorage } from "../hooks/useSessionStorage";
import { sensorApi } from "../api/sensorApi";
import { deviceControlApi } from "../api/deviceControlApi";
import type { GetSensorHistoryParams, SensorDataHistoryDto } from "../types/sensor";
import { getMyZones } from "../api/zoneApi";
import Dropdown from "../components/ui/Dropdown";
import { DateTimePicker } from "../components/DateTimePicker";
import SensorLiveRow, { type SensorInfo } from "../components/ui/SensorLiveRow";
import {
  ArrowsClockwise,
  WarningCircle,
  Drop,
  Thermometer,
  Funnel,
  Hash,
  CaretLeft,
  CaretRight,
  Desktop,
  Power,
  TestTube
} from "@phosphor-icons/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function SensorHistory() {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const logListRef = useRef<HTMLDivElement>(null);

  // -- Lọc (Filters) --
  const [zoneFilter, setZoneFilter] = useSessionStorage("sh_zoneFilter", "");
  const [pondFilter, setPondFilter] = useSessionStorage("sh_pondFilter", "");
  const [sensorId, setSensorId] = useSessionStorage("sh_sensorId", "");

  const [startDateFilter, setStartDateFilter] = useSessionStorage("sh_startDateFilter", "");
  const [endDateFilter, setEndDateFilter] = useSessionStorage("sh_endDateFilter", "");

  // -- Bộ lọc sensor nhanh cho bảng bản ghi --
  const [historySensorFilter, setHistorySensorFilter] = useState<string>("");

  // Đồng bộ khi dropdown sensor lớn phía trên thay đổi
  useEffect(() => {
    setHistorySensorFilter(sensorId);
  }, [sensorId]);

  // -- Phân trang (Pagination) --
  const [currentPage, setCurrentPage] = useSessionStorage("sh_currentPage", 1);
  const [pageSize] = useState(10);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // -- Dữ liệu & Trạng thái --
  const [history, setHistory] = useState<SensorDataHistoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [ponds, setPonds] = useState<{ value: string, label: string }[]>([]);
  const [allSensors, setAllSensors] = useState<any[]>([]);
  const [sensors, setSensors] = useState<SensorInfo[]>([]);

  // -- Live Status per Sensor (5s Polling) --
  const [liveStatusMap, setLiveStatusMap] = useState<Record<string, { data: SensorDataHistoryDto | null, isOnline: boolean }>>({});
  
  // -- Reboot Flow --
  const [rebootTarget, setRebootTarget] = useState<{ id: string, name: string } | null>(null);
  const [rebootingId, setRebootingId] = useState<string | null>(null);
  const [showRebootConfirm, setShowRebootConfirm] = useState(false);

  // Danh sách cảm biến mục tiêu hiển thị trên Live Status
  const targetSensors = sensorId
    ? sensors.filter(s => s.value === sensorId)
    : sensors;

  // 5s Polling cho toàn bộ cảm biến đang hiển thị
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    const fetchLiveStatus = async () => {
      if (targetSensors.length === 0) return;
      try {
        const results = await Promise.allSettled(
          targetSensors.map(async (s) => {
            const response = await sensorApi.getSensorRawData({
              SensorDeviceId: s.value,
              Page: 1,
              PageSize: 1,
              OrderBy: 'timestamp desc'
            });
            if (response && response.items && response.items.length > 0) {
              const latestRecord = response.items[0];
              const recordTime = new Date(latestRecord.timestamp).getTime();
              const diffMinutes = (Date.now() - recordTime) / (1000 * 60);

              return {
                id: s.value,
                data: latestRecord,
                isOnline: diffMinutes <= 5
              };
            }
            return { id: s.value, data: null, isOnline: false };
          })
        );

        const newMap: Record<string, { data: SensorDataHistoryDto | null, isOnline: boolean }> = {};
        results.forEach((res) => {
          if (res.status === 'fulfilled') {
            newMap[res.value.id] = { data: res.value.data, isOnline: res.value.isOnline };
          }
        });
        setLiveStatusMap(prev => ({ ...prev, ...newMap }));
      } catch (error) {
        // silent fail for polling
      }
    };

    fetchLiveStatus();
    interval = setInterval(fetchLiveStatus, 5000);
    return () => clearInterval(interval);
  }, [sensorId, pondFilter, zoneFilter, sensors]);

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
    const mapped: SensorInfo[] = filteredSensors.map((s: any) => {
      const getProp = (obj: any, ...keys: string[]) => {
        if (!obj || typeof obj !== "object") return undefined;
        for (const k of keys) {
          if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== "") {
            return String(obj[k]).trim();
          }
        }
        const lowerKeys = keys.map(k => k.toLowerCase());
        for (const k of Object.keys(obj)) {
          if (lowerKeys.includes(k.toLowerCase())) {
            const val = obj[k];
            if (val !== undefined && val !== null && String(val).trim() !== "") {
              return String(val).trim();
            }
          }
        }
        return undefined;
      };

      const ttsId = getProp(s, "sensorTTSId", "sensorTtsId", "ttsId", "sensorTTS");
      const deviceCode = getProp(s, "sensorDeviceCode", "deviceCode", "code");
      const devId = getProp(s, "sensorDeviceId", "deviceId");
      const cleanDeviceId = ttsId || devId || deviceCode;

      const code = deviceCode || ttsId;
      const labelText = s.name
        ? (code ? `${s.name} (${code})` : s.name)
        : (cleanDeviceId || s.id);

      return {
        value: s.id || cleanDeviceId,
        label: labelText,
        name: s.name,
        ttsId: ttsId,
        sensorTTSId: ttsId,
        sensorDeviceCode: deviceCode,
        sensorDeviceId: cleanDeviceId,
        deviceId: cleanDeviceId,
        pondName: s.pondName || s.PondName,
        hostName: s.hostName || s.HostName,
        installationDate: s.installationDate || s.InstallationDate,
        batteryLevel: s.batteryLevel ?? s.BatteryLevel,
        isActive: s.isActive ?? s.IsActive,
        raw: s
      };
    });
    setSensors(mapped);

    // If current selected sensorId is no longer in filtered list, reset sensorId
    if (sensorId && !filteredSensors.find(s => (s.id || s.sensorDeviceId) === sensorId)) {
      setSensorId("");
    }
  }, [allSensors, pondFilter]);

  // Fetch Sensor History Table
  const fetchSensorHistory = async (page = currentPage, customSensorId?: string) => {
    setIsLoading(true);
    try {
      const activeSensorId = customSensorId !== undefined ? customSensorId : (historySensorFilter || sensorId);
      const params: GetSensorHistoryParams = {
        Page: page,
        PageSize: pageSize,
        OrderBy: 'timestamp desc'
      };

      if (activeSensorId) params.SensorDeviceId = activeSensorId;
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
        setTotalLogs(0);
        setTotalPages(1);
      }
    } catch (error) {
      console.error("Failed to fetch sensor history", error);
    } finally {
      setTimeout(() => setIsLoading(false), 300);
    }
  };

  useEffect(() => {
    fetchSensorHistory(currentPage);
  }, [currentPage, zoneFilter, pondFilter, sensorId, historySensorFilter, startDateFilter, endDateFilter]);

  // Fetch single sensor refresh
  const fetchSingleSensorStatus = async (sId: string) => {
    try {
      const response = await sensorApi.getSensorRawData({
        SensorDeviceId: sId,
        Page: 1,
        PageSize: 1,
        OrderBy: 'timestamp desc'
      });
      if (response && response.items && response.items.length > 0) {
        const latestRecord = response.items[0];
        const recordTime = new Date(latestRecord.timestamp).getTime();
        const diffMinutes = (Date.now() - recordTime) / (1000 * 60);

        setLiveStatusMap(prev => ({
          ...prev,
          [sId]: { data: latestRecord, isOnline: diffMinutes <= 5 }
        }));
      }
    } catch (error) {
      console.error("Failed to refresh sensor status", error);
    }
  };

  // Switch sensor with smooth slide physics
  const handleSelectHistorySensor = (targetId: string, buttonEl?: HTMLElement | null) => {
    if (buttonEl && tabsContainerRef.current) {
      buttonEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
    setHistorySensorFilter(targetId);
    setCurrentPage(1);

    if (logListRef.current) {
      gsap.fromTo(
        logListRef.current,
        { x: 20, opacity: 0.7 },
        { x: 0, opacity: 1, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }
  };

  const scrollTabs = (direction: "left" | "right") => {
    if (tabsContainerRef.current) {
      tabsContainerRef.current.scrollBy({
        left: direction === "left" ? -200 : 200,
        behavior: "smooth"
      });
    }
  };

  // GSAP Animations
  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      ".reveal-filter",
      { y: -10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: "power2.out", clearProps: "transform,opacity" },
      0.1
    );

    tl.fromTo(
      ".reveal-log",
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8, ease: "power2.out", clearProps: "transform,opacity" },
      "-=0.4"
    );
  }, { scope: containerRef });

  // Stagger animation for stacked sensor rows
  useGSAP(() => {
    if (targetSensors.length > 0) {
      gsap.fromTo(
        ".sensor-live-row",
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }
  }, { scope: containerRef, dependencies: [targetSensors.length, sensorId, pondFilter, zoneFilter] });

  // Modal Appearance Physics
  useGSAP(() => {
    if (showRebootConfirm) {
      gsap.fromTo(".reboot-modal-card",
        { opacity: 0, scale: 0.96, y: 10 },
        { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" }
      );
      gsap.fromTo(".reboot-modal-backdrop",
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: "power2.out" }
      );
    }
  }, { dependencies: [showRebootConfirm] });

  // Re-animate inner elements (history rows) when data is loaded
  useGSAP(() => {
    if (!isLoading && history.length > 0) {
      gsap.fromTo(".history-row",
        { x: 15, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.4, stagger: 0.03, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }
  }, { scope: containerRef, dependencies: [history, isLoading, historySensorFilter] });

  // Pagination Helper (Soft Structuralism)
  const renderPagination = () => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="group flex items-center justify-center w-8 h-8 rounded-full bg-surface-base ring-1 ring-black/[0.04] text-text-main hover:bg-white hover:shadow-sm active:scale-95 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <CaretLeft size={13} weight="bold" />
        </button>
        <div className="flex items-center justify-center px-3 h-8 rounded-full bg-surface-base ring-1 ring-black/[0.04]">
          <span className="font-mono text-xs font-bold text-text-main">
            {currentPage} <span className="text-text-muted font-normal mx-1">/</span> {totalPages}
          </span>
        </div>
        <button
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="group flex items-center justify-center w-8 h-8 rounded-full bg-surface-base ring-1 ring-black/[0.04] text-text-main hover:bg-white hover:shadow-sm active:scale-95 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <CaretRight size={13} weight="bold" />
        </button>
      </div>
    );
  };

  const handleOpenRebootModal = (id: string, name: string) => {
    setRebootTarget({ id, name });
    setShowRebootConfirm(true);
  };

  const executeReboot = async () => {
    if (!rebootTarget) return;
    const targetId = rebootTarget.id;
    
    setRebootingId(targetId);
    try {
      const response = await deviceControlApi.invokeMethod({
        targetIds: [targetId],
        targetType: 4,
        methodName: "Khởi động lại",
        payload: {
          Code: 507,
          Data: {}
        }
      }) as any;

      if (response && response.success === true) {
        alert(`Thành công: Đã gửi lệnh khởi động lại đến thiết bị ${rebootTarget.name}.`);
        setLiveStatusMap(prev => ({
          ...prev,
          [targetId]: { data: null, isOnline: false }
        }));
      } else {
        const errorMsg = response?.results?.[0]?.errorMessage || response?.message || "Thiết bị ngoại tuyến hoặc không phản hồi.";
        alert(`Lỗi (${response?.status || '500'}): ${errorMsg}`);
      }
    } catch (error: any) {
      alert(`Thất bại: ${error?.message || "Lỗi hệ thống khi gửi lệnh."}`);
    } finally {
      setRebootingId(null);
      setRebootTarget(null);
    }
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col min-h-[100dvh] gap-5 relative z-10 pb-6">

      {/* Premium Filter HUD (Soft Structuralism) */}
      <div className="reveal-filter bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-30 relative flex flex-col transition-all duration-300">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
            <span className={`text-[11px] md:text-xs font-bold uppercase tracking-wider text-text-muted mr-1 md:mr-2 flex items-center gap-1.5 shrink-0 relative ${(zoneFilter || pondFilter || sensorId || startDateFilter || endDateFilter) ? 'text-brand-blue' : ''}`}>
              <Funnel size={14} weight="bold" /> Lọc
              {(zoneFilter || pondFilter || sensorId || startDateFilter || endDateFilter) && (
                <span className="bg-brand-blue text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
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
              options={[{ value: "", label: `Tất cả Sensor (${sensors.length})` }, ...sensors]}
              value={sensorId}
              onChange={(val) => { setSensorId(val); setCurrentPage(1); }}
              placeholder="Chọn cảm biến"
            />

            <div className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-3 md:py-2 shadow-input-inner transition-all duration-200 hover:bg-white">
              <span className="text-[11px] md:text-xs font-bold text-text-muted mr-2 whitespace-nowrap shrink-0">Thời gian:</span>
              <DateTimePicker
                value={startDateFilter}
                onChange={(val) => { setStartDateFilter(val); setCurrentPage(1); }}
                placeholder="Từ ngày"
                className="w-[120px] md:w-[150px]"
              />
              <span className="text-text-muted/50 mx-1.5 font-bold shrink-0">-</span>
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
                className="flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-200 border border-rose-200/80 shadow-sm cursor-pointer active:scale-95"
              >
                Xóa lọc
              </button>
            ) : null}
            <button
              onClick={() => { setCurrentPage(1); fetchSensorHistory(1); }}
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white transition-all duration-200 group cursor-pointer shadow-sm active:scale-95"
              title="Làm mới tất cả"
            >
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>
      </div>

      {/* MULTI-SENSOR LIVE STATUS STACK (Unified Cards) */}
      <div className="flex flex-col gap-5 shrink-0 z-20 relative">
        {targetSensors.length === 0 ? (
          <div className="bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-8 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-surface-base ring-1 ring-black/[0.04] flex items-center justify-center text-text-muted/60 mb-3">
              <Desktop size={26} weight="duotone" />
            </div>
            <h3 className="text-base font-bold text-text-main">Không tìm thấy cảm biến</h3>
            <p className="text-xs font-medium text-text-muted mt-1 max-w-[40ch]">
              Chưa có cảm biến nào được gán trong khu vực hoặc ao nuôi đã chọn.
            </p>
          </div>
        ) : (
          targetSensors.map((s) => {
            const liveInfo = liveStatusMap[s.value];
            return (
              <SensorLiveRow
                key={s.value}
                sensor={s}
                liveStatus={liveInfo?.data ?? null}
                isOnline={liveInfo?.isOnline ?? false}
                isRebooting={rebootingId === s.value}
                onRebootClick={handleOpenRebootModal}
                onRefreshClick={fetchSingleSensorStatus}
              />
            );
          })
        )}
      </div>

      {/* SECTION: RAW DATA HISTORY LOGS */}
      <section className="reveal-log bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-4 sm:p-6 flex flex-col flex-1 relative mt-1">
        
        {/* Header with Title and Pagination */}
        <div className="flex items-center justify-between mb-4 pb-1 shrink-0">
          <div className="flex items-center gap-3">
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-text-main flex items-center gap-2.5">
              Danh sách bản ghi
              {totalLogs > 0 && (
                <span className="text-xs font-mono font-medium text-text-muted bg-surface-base px-2.5 py-0.5 rounded-full ring-1 ring-black/[0.04]">
                  {totalLogs.toLocaleString('vi-VN')}
                </span>
              )}
            </h3>
          </div>
          {renderPagination()}
        </div>

        {/* SENSOR QUICK SELECTOR PILLS BAR (Soft Structuralism Design System) */}
        {sensors.length > 0 && (
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-black/[0.04]">
            <div
              ref={tabsContainerRef}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-1 py-1"
            >
              {/* Option: Tất cả cảm biến */}
              <button
                onClick={(e) => handleSelectHistorySensor("", e.currentTarget)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-300 ease-spring flex items-center gap-2 shrink-0 cursor-pointer ${
                  historySensorFilter === ""
                    ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-brand-blue'
                    : 'bg-surface-base text-text-muted hover:text-text-main hover:bg-white ring-1 ring-black/5 shadow-sm'
                }`}
              >
                <Desktop size={14} weight={historySensorFilter === "" ? "fill" : "bold"} />
                <span>Tất cả</span>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                  historySensorFilter === "" ? 'bg-white/20 text-white' : 'bg-black/[0.04] text-text-muted'
                }`}>
                  {sensors.length}
                </span>
              </button>

              {/* Individual Sensor Tabs */}
              {sensors.map((s) => {
                const isSelected = historySensorFilter === s.value;
                const isOnline = liveStatusMap[s.value]?.isOnline;
                const sName = s.name || s.value;
                const sCode = s.ttsId || s.sensorDeviceCode;

                return (
                  <button
                    key={s.value}
                    onClick={(e) => handleSelectHistorySensor(s.value, e.currentTarget)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-300 ease-spring flex items-center gap-2 shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-brand-blue'
                        : 'bg-surface-base text-text-muted hover:text-text-main hover:bg-white ring-1 ring-black/5 shadow-sm'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${
                      isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-black/20'
                    }`} />
                    <span className="truncate max-w-[180px]">{sName}</span>
                    {sCode && (
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-black/[0.04] text-text-muted'
                      }`}>
                        {sCode}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Left / Right Scroll Buttons for Tab Carousel */}
            {sensors.length > 2 && (
              <div className="hidden sm:flex items-center gap-1 shrink-0 pl-1">
                <button
                  onClick={() => scrollTabs("left")}
                  className="w-7 h-7 rounded-lg bg-surface-base ring-1 ring-black/5 flex items-center justify-center text-text-muted hover:text-text-main hover:bg-white transition-all shadow-sm cursor-pointer active:scale-95"
                  title="Cuộn sang trái"
                >
                  <CaretLeft size={12} weight="bold" />
                </button>
                <button
                  onClick={() => scrollTabs("right")}
                  className="w-7 h-7 rounded-lg bg-surface-base ring-1 ring-black/5 flex items-center justify-center text-text-muted hover:text-text-main hover:bg-white transition-all shadow-sm cursor-pointer active:scale-95"
                  title="Cuộn sang phải"
                >
                  <CaretRight size={12} weight="bold" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* List of Data Records (Soft Structuralism Cards) */}
        <div
          ref={logListRef}
          className="flex-1 flex flex-col gap-3"
        >
          {isLoading ? (
            <div className="flex flex-col gap-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 py-4 px-5 bg-surface-base rounded-2xl ring-1 ring-black/[0.04] animate-pulse">
                  <div className="flex items-center justify-between md:justify-start gap-4 w-full md:w-36 shrink-0 border-b md:border-b-0 md:border-r border-black/[0.04] pb-3 md:pb-0 md:pr-4">
                    <div className="h-5 w-20 bg-black/5 rounded"></div>
                    <div className="h-4 w-12 bg-black/5 rounded"></div>
                  </div>
                  <div className="flex flex-wrap flex-1 gap-4">
                    <div className="h-8 w-28 bg-black/5 rounded-lg"></div>
                    <div className="h-8 w-28 bg-black/5 rounded-lg"></div>
                    <div className="h-8 w-28 bg-black/5 rounded-lg"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-surface-base ring-1 ring-black/[0.04] flex items-center justify-center mb-3">
                <Hash size={24} weight="bold" className="text-text-muted/50" />
              </div>
              <h4 className="text-base font-bold text-text-main mb-1">Không có dữ liệu</h4>
              <p className="text-text-muted text-xs max-w-[40ch]">
                {historySensorFilter
                  ? "Không tìm thấy bản ghi nào cho cảm biến đã chọn trong khoảng thời gian này."
                  : "Vui lòng chọn khoảng thời gian hoặc thiết bị khác để xem lịch sử bản ghi thô."}
              </p>
            </div>
          ) : (
            history.map((record, index) => {
              const date = new Date(record.timestamp);
              const isViolation = record.values?.IsViolation;
              const isInvalid = record.values?.Valid === false;
              const sensorObj = sensors.find(s => s.value === record.sensorDeviceId);
              const sensorCode = sensorObj?.ttsId || sensorObj?.sensorDeviceCode;
              const sensorDisplayName = sensorObj?.name
                ? (sensorCode ? `${sensorObj.name} (${sensorCode})` : sensorObj.name)
                : record.sensorDeviceId;

              const isDOViolation = record.values?.ViolatedMetrics?.includes('do') || record.values?.do_valid === false;
              const isPHViolation = record.values?.ViolatedMetrics?.includes('ph');
              const isTempViolation = record.values?.ViolatedMetrics?.includes('temp');

              const isRecent = (Date.now() - date.getTime()) <= 60000;

              return (
                <div
                  key={`${record.sensorDeviceId}-${record.timestamp}-${index}`}
                  className={`history-row group flex flex-col xl:flex-row items-center rounded-2xl ring-1 transition-all duration-300 ease-spring hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 gap-4 xl:gap-6 p-4 sm:p-5 ${
                    isViolation
                      ? 'bg-rose-50/25 ring-rose-200/90 shadow-sm hover:ring-rose-300'
                      : 'bg-white ring-black/[0.04] shadow-volume-panel'
                  } ${isInvalid ? 'opacity-70' : ''}`}
                >
                  {/* Left: Time & Device */}
                  <div className="flex flex-col items-center xl:items-start justify-center gap-2 w-full xl:w-[280px] shrink-0 border-b xl:border-b-0 xl:border-r border-black/5 pb-3 xl:pb-0 xl:pr-5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-slate-800 tracking-tight">
                        {date.toLocaleTimeString('vi-VN')}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {date.toLocaleDateString('vi-VN')}
                      </span>
                      {isRecent && index === 0 && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200/80 px-2 py-0.5 rounded-md animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span> Mới
                        </span>
                      )}
                      {isViolation && (
                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 ring-1 ring-rose-200/60 px-2 py-0.5 rounded-md">
                          Cảnh báo
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center xl:items-start w-full gap-1">
                      <div
                        className="px-2.5 py-1 bg-surface-base ring-1 ring-black/[0.04] rounded-lg text-xs font-semibold text-slate-700 text-center xl:text-left w-full flex flex-wrap items-center gap-1.5 justify-center xl:justify-start"
                        title={sensorDisplayName}
                      >
                        <span className="font-bold text-slate-800">{sensorObj?.name || record.sensorDeviceId}</span>
                        {sensorCode && (
                          <span className="text-[10px] font-mono font-medium text-slate-400 bg-black/[0.03] px-1.5 py-0.5 rounded">
                            ({sensorCode})
                          </span>
                        )}
                      </div>
                      {isInvalid && (
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-50 text-rose-500 text-[10px] font-bold uppercase tracking-wider">
                          <WarningCircle size={13} weight="fill" /> Dữ liệu nhiễu
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Metrics (DO, pH, Temp) */}
                  <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-5 xl:gap-8 items-center py-1 xl:py-0">
                    {/* DO */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <Drop size={13} className={isDOViolation ? 'text-rose-500' : 'text-blue-500'} weight="fill" /> DO
                        </span>
                        {record.values?.do_sat !== undefined && (
                          <span className="font-mono text-[10px] font-medium text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                            {record.values.do_sat}% Sat
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className={`font-mono text-xl sm:text-2xl font-bold tracking-tight leading-none ${
                          record.values?.do_valid === false ? 'line-through text-slate-300' : isDOViolation ? 'text-rose-600' : 'text-slate-800'
                        }`}>
                          {record.values?.do !== undefined ? record.values.do.toFixed(2) : '--'}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">mg/L</span>
                      </div>
                    </div>

                    {/* pH */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <TestTube size={13} className={isPHViolation ? 'text-rose-500' : 'text-emerald-500'} weight="fill" /> Độ pH
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className={`font-mono text-xl sm:text-2xl font-bold tracking-tight leading-none ${
                          isPHViolation ? 'text-rose-600' : 'text-slate-800'
                        }`}>
                          {record.values?.ph !== undefined ? record.values.ph.toFixed(2) : '--'}
                        </span>
                      </div>
                    </div>

                    {/* Temp */}
                    <div className="col-span-2 md:col-span-1 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <Thermometer size={13} className={isTempViolation ? 'text-rose-500' : 'text-amber-500'} weight="fill" /> Nhiệt độ
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className={`font-mono text-xl sm:text-2xl font-bold tracking-tight leading-none ${
                          isTempViolation ? 'text-rose-600' : 'text-slate-800'
                        }`}>
                          {record.values?.temp !== undefined ? record.values.temp.toFixed(1) : '--'}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">°C</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Bottom Pagination */}
          {history.length > 0 && !isLoading && (
            <div className="flex items-center justify-end mt-2 pt-3 border-t border-black/[0.04]">
              {renderPagination()}
            </div>
          )}
        </div>
      </section>

      {/* Reboot Confirmation Modal (Soft Structuralism) */}
      {showRebootConfirm && rebootTarget && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4">
          {/* Backdrop */}
          <div
            className="reboot-modal-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowRebootConfirm(false)}
          ></div>

          {/* Outer Shell */}
          <div className="reboot-modal-card relative bg-surface-panel p-6 sm:p-8 rounded-[2rem] ring-1 ring-black/[0.04] shadow-volume-panel overflow-hidden w-full max-w-[460px] z-10">
            <div className="flex flex-col sm:flex-row items-start gap-4 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 ring-1 ring-rose-200/80 flex items-center justify-center text-rose-500 shrink-0">
                <Power size={24} weight="duotone" />
              </div>

              <div className="flex flex-col pt-1 text-left">
                <h3 className="text-lg font-bold tracking-tight text-text-main mb-1.5">Khởi động lại thiết bị?</h3>
                <p className="text-xs font-medium text-text-muted leading-relaxed max-w-[36ch]">
                  Xác nhận khởi động lại <strong className="text-text-main font-bold">{rebootTarget.name}</strong>. Quá trình này sẽ làm gián đoạn kết nối trong khoảng 30 giây.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end w-full gap-2.5 pt-2">
              <button
                onClick={() => setShowRebootConfirm(false)}
                className="py-2.5 px-5 bg-surface-base text-text-muted font-bold text-xs rounded-xl hover:bg-black/5 hover:text-text-main transition-all cursor-pointer ring-1 ring-black/5"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  setShowRebootConfirm(false);
                  executeReboot();
                }}
                className="py-2.5 px-5 bg-rose-500 text-white font-bold text-xs rounded-xl hover:bg-rose-600 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-95"
              >
                <Power size={14} weight="bold" />
                Khởi động lại
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

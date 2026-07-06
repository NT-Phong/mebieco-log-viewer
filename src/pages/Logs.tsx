import { ArrowRight, X, Funnel, ArrowsClockwise, WarningCircle, CaretLeft, CaretRight, Calculator } from "@phosphor-icons/react";
import { useRef, useState, useEffect } from "react";
import { telemetryApi } from "../api/telemetryApi";
import { getMyZones } from "../api/zoneApi";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Dropdown from "../components/ui/Dropdown";
import { DateTimePicker } from "../components/DateTimePicker";
import { useToast } from "../contexts/ToastContext";

gsap.registerPlugin(useGSAP);

export default function Logs() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hubFilter, setHubFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [sortFilter, setSortFilter] = useState("desc");
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");

  useEffect(() => {
    const handler = setTimeout(() => {
      if (keyword !== debouncedKeyword) {
        setDebouncedKeyword(keyword);
        setCurrentPage(1);
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [keyword, debouncedKeyword]);
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  const [freezeTime, setFreezeTime] = useState("");
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const { showComingSoon } = useToast();

  const [hubs, setHubs] = useState<{ value: string, label: string }[]>([]);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'fault'>('all');
  const [viewMode, setViewMode] = useState<'visual' | 'raw'>('raw');
  const [newLogIds, setNewLogIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingHubs, setIsFetchingHubs] = useState(true);

  // Pagination & Count States
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isTotalCountExact, setIsTotalCountExact] = useState(false);
  const [isFetchingCount, setIsFetchingCount] = useState(false);

  const intervalRef = useRef<any>(null);
  const previousHistoryRef = useRef<any[]>([]);
  const logsContainerRef = useRef<HTMLDivElement>(null);

  // Compute Analytics from the latest packet
  const latestData = history[0]?.childDevices || [];
  const totalDevices = latestData.length;
  const runningCount = latestData.filter((d: any) => d.Status === 1 || d.Status === 'ON').length;
  const faultCount = latestData.filter((d: any) => d.Status === 3 || d.Status === 'ERR' || d.Status === 'FAULT').length;
  const stoppedCount = latestData.filter((d: any) => d.Status === 0 || d.Status === 'OFF').length;

  const displayHistory = statusFilter === 'fault'
    ? history.filter(h => h.childDevices?.some((d: any) => d.Status === 3 || d.Status === 'ERR' || d.Status === 'FAULT'))
    : history;

  // Fetch Hubs on Mount, Zone Change, or Keyword
  useEffect(() => {
    const fetchHubs = async () => {
      if (debouncedKeyword.trim().length === 1) return;

      setIsFetchingHubs(true);
      try {
        const data = await telemetryApi.getDeviceHubs(zoneFilter, debouncedKeyword);
        if (Array.isArray(data)) {
          const mappedHubs = data.map((h: any) => {
            const hasDeviceId = h.deviceId && typeof h.deviceId === 'string' && h.deviceId.trim() !== '';
            return {
              value: h.id,
              label: hasDeviceId ? `${h.name} - ${h.deviceId.trim()}` : h.name
            };
          });
          setHubs(mappedHubs);

          // Check and reset hubFilter if it's no longer valid in the new list
          setHubFilter(prev => {
            if (prev === "") return ""; // Do not auto-select if user hasn't chosen one

            if (mappedHubs.length > 0) {
              const isValid = mappedHubs.some(h => h.value === prev);
              const nextVal = isValid ? prev : "";
              if (nextVal !== prev) setCurrentPage(1);
              return nextVal;
            }
            setCurrentPage(1);
            return "";
          });
        }
      } catch (error) {
        console.error("Failed to fetch hubs", error);
      } finally {
        setIsFetchingHubs(false);
      }
    };
    fetchHubs();
  }, [zoneFilter, debouncedKeyword]);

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
  const fetchHistory = async (page: number = currentPage, isPolling: boolean = false, includeTotalCount: boolean = false) => {
    if (isFetchingHubs) return; // Prevent stale requests while hubs are updating
    if (!hubFilter && !zoneFilter) return;

    if (!isPolling && !includeTotalCount) setIsLoading(true);
    if (includeTotalCount) setIsFetchingCount(true);

    try {
      // Only apply freeze time logic if we are NOT loading page 1
      const targetEndTime = (page !== 1 && freezeTime)
        ? freezeTime
        : (endDateFilter
          ? new Date(endDateFilter).toISOString()
          : new Date().toISOString());

      const params: any = {
        page: page,
        pageSize: 50,
        orderBy: sortFilter === 'desc' ? 'receivedAt desc' : 'receivedAt asc',
        includeTotalCount: includeTotalCount
      };

      const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

      if (hubFilter && hubFilter !== EMPTY_GUID) {
        params.deviceHubId = hubFilter;
      } else if (zoneFilter && zoneFilter !== EMPTY_GUID) {
        params.zoneId = zoneFilter;
      }

      if (startDateFilter) {
        params.startTime = new Date(startDateFilter).toISOString();
      }

      if (debouncedKeyword?.trim()) {
        params.deviceId = debouncedKeyword.trim();
      }

      if (targetEndTime) {
        params.endTime = targetEndTime;
      }

      const data = await telemetryApi.getHistory(params);
      if (data && data.items) {
        const mappedRows = data.items.map((row: any) => ({
          deviceHubId: row.deviceHubId,
          iotDeviceId: row.deviceId, // IoT Gateway ID
          hubIotDeviceId: row.hubIotDeviceId,
          hubName: row.deviceHubName ? `${row.deviceHubName} - ${row.hubIotDeviceId || row.deviceId}` : row.hubIotDeviceId || row.deviceId,
          timestamp: row.timestamp,
          receivedAt: row.receivedAt,
          delayMs: row.delayMilliseconds,
          rawPacket: row.data,
          childDevices: row.data?.Data ?? [],
          hasWarning: row.hasWarning,
          warningCode: row.warningCode,
          warningMessage: row.hasWarning ? (row.warningMessage || "Không tải được thông tin tủ cho bản ghi telemetry này. Dữ liệu telemetry vẫn được trả về.") : null
        }));

        setHistory(mappedRows);
        if (data.pageNumber !== undefined) setCurrentPage(data.pageNumber);
        if (data.totalPages !== undefined && data.totalPages !== null) setTotalPages(data.totalPages);
        if (data.totalCount !== undefined && data.totalCount !== null) setTotalLogs(data.totalCount);
        setHasNextPage(!!data.hasNextPage);
        setIsTotalCountExact(!!data.isTotalCountExact);

        // Update freezeTime ONLY if we are loading page 1 successfully
        if (page === 1) {
          setFreezeTime(new Date().toISOString());
        }

        // New logs detection and highlighting
        if (previousHistoryRef.current.length > 0) {
          const prevIds = new Set(previousHistoryRef.current.map(h => h.timestamp));
          const newItems = mappedRows.filter((h: any) => !prevIds.has(h.timestamp));

          if (newItems.length > 0) {
            const newIds = newItems.map((h: any) => h.timestamp);
            setNewLogIds(prev => [...prev, ...newIds]);

            // Fade out highlight after animation finishes (10s animation)
            setTimeout(() => {
              setNewLogIds(prev => prev.filter(id => !newIds.includes(id)));
            }, 10000);
          }
        }

        // If this was a fresh load (not just count polling or auto polling)
        if (!isPolling && !includeTotalCount) {
          setNewLogIds([]);
          previousHistoryRef.current = mappedRows;
        }
      }
    } catch (error: any) {
      if (error.response?.status === 403) {
        alert("Bạn không có quyền xem tủ này!");
      }
    } finally {
      if (!isPolling) {
        // Small delay to make the transition feel deliberate and smooth (Premium feel)
        setTimeout(() => {
          setIsLoading(false);
          setIsFetchingCount(false);
        }, 300);
      } else {
        setIsFetchingCount(false);
      }
    }
  };

  // Fetch when filters or page change
  useEffect(() => {
    fetchHistory(currentPage);
  }, [hubFilter, zoneFilter, sortFilter, startDateFilter, endDateFilter, currentPage, debouncedKeyword]);

  // Setup Polling (Interval only, no immediate fetch)
  useEffect(() => {
    // Only poll if no date filter is active, we are on the first page, and user is NOT scrolling
    if (!startDateFilter && !endDateFilter && currentPage === 1 && !isUserScrolling) {
      intervalRef.current = setInterval(() => {
        fetchHistory(currentPage, true);
      }, 10000);
    }
    return () => clearInterval(intervalRef.current);
  }, [hubFilter, zoneFilter, sortFilter, startDateFilter, endDateFilter, currentPage, isUserScrolling]);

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

          {/* Pill 1: Zone */}
          <Dropdown
            label="Zone:"
            options={zones.length > 0 ? zones : [{ value: zoneFilter, label: "Đang tải..." }]}
            value={zoneFilter}
            onChange={(val) => { setZoneFilter(val); setCurrentPage(1); }}
            placeholder="Tất cả"
          />

          {/* Pill 2: Hub (Required) */}
          <Dropdown
            label="Tủ:"
            options={hubs.length > 0 ? hubs : [{ value: hubFilter, label: "Đang tải..." }]}
            value={hubFilter}
            onChange={(val) => { setHubFilter(val); setCurrentPage(1); }}
            placeholder="-- Chọn --"
          />

          {/* Pill 3: Keyword Search */}
          <div className="group relative flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5">
            <span className="text-sm font-semibold text-text-muted mr-2">Tìm tủ:</span>
            <input
              type="text"
              placeholder="Tên, mã, ID..."
              value={keyword}
              onChange={(e) => { setKeyword(e.target.value); }}
              className="bg-transparent text-sm font-bold text-text-main focus:outline-none w-32 placeholder:text-text-muted/40 placeholder:font-medium"
            />
          </div>

          {/* Pill 4: Date Range */}
          <div className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5">
            <span className="text-sm font-semibold text-text-muted mr-3 whitespace-nowrap shrink-0">Thời gian:</span>
            <DateTimePicker
              value={startDateFilter}
              onChange={(val) => { setStartDateFilter(val); setCurrentPage(1); }}
              placeholder="Từ ngày"
              className="w-[140px] md:w-[160px]"
            />
            <span className="text-text-muted/50 mx-2 font-bold shrink-0">-</span>
            <DateTimePicker
              value={endDateFilter}
              onChange={(val) => { setEndDateFilter(val); setCurrentPage(1); }}
              placeholder="Đến ngày"
              className="w-[140px] md:w-[160px]"
            />
            {(startDateFilter || endDateFilter) && (
              <button
                onClick={() => {
                  setStartDateFilter('');
                  setEndDateFilter('');
                  setCurrentPage(1);
                }}
                className="ml-2 shrink-0 text-brand-orange hover:text-brand-orange/80 transition-colors flex items-center gap-1 bg-brand-orange/10 px-2 py-1 rounded-lg text-xs font-bold"
                title="Xóa bộ lọc thời gian (Về Realtime)"
              >
                <X size={12} weight="bold" /> Reset
              </button>
            )}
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
            onChange={(val) => { setSortFilter(val); setCurrentPage(1); }}
            dropdownAlign="right"
          />

          <div className="flex bg-surface-base p-1 rounded-xl ring-1 ring-black/5 mx-2">
            <button onClick={() => setStatusFilter('all')} className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${statusFilter === 'all' ? 'bg-white shadow-sm text-text-main' : 'text-text-muted hover:text-text-main'}`}>Tất cả</button>
            <button onClick={() => setStatusFilter('fault')} className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${statusFilter === 'fault' ? 'bg-brand-orange shadow-sm text-white' : 'text-text-muted hover:text-brand-orange'}`}>Lỗi</button>
          </div>

          <button onClick={() => { setCurrentPage(1); fetchHistory(1); }} className="flex items-center justify-center w-10 h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 transition-all duration-300 group" title="Làm mới">
            <ArrowsClockwise size={18} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
          </button>
        </div>

      </div>


      {/* Terminal / Log Viewer - High-End HUD */}
      <div className="reveal-log bg-surface-panel rounded-t-[1.5rem] rounded-b-none shadow-volume-panel ring-1 ring-black/[0.04] pt-5 px-5 flex flex-col flex-1 overflow-hidden relative">

        <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 border-r border-black/5 pr-4">
              <div className="live-pulse w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] font-bold text-text-muted">Live.stream_01</span>
            </div>

            {/* MINI ANALYTICS */}
            <div className="flex items-center gap-4 font-mono text-[10px] tracking-widest hidden md:flex">
              {isTotalCountExact && (
                <>
                  <span className="text-text-muted"><strong className="text-brand-blue text-[12px] mr-1">{totalLogs}</strong> LOG</span>
                  <div className="w-px h-3 bg-black/10 mx-1"></div>
                </>
              )}
              <span className="text-text-muted"><strong className="text-text-main text-[11px] mr-1">{totalDevices}</strong> TỔNG</span>
              <span className="text-[#10B981]"><strong className="text-[#10B981] text-[11px] mr-1">{runningCount}</strong> CHẠY</span>
              <span className="text-text-muted"><strong className="text-text-main text-[11px] mr-1">{stoppedCount}</strong> DỪNG</span>
              {faultCount > 0 && <span className="text-brand-orange animate-pulse"><strong className="text-brand-orange text-[11px] mr-1">{faultCount}</strong> LỖI</span>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchHistory(currentPage, false, true)}
              disabled={isFetchingCount || isLoading || !hubFilter}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20 shadow-sm transition-all hover:bg-brand-blue/20 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Tính tổng số log và trang"
            >
              {isFetchingCount ? (
                <ArrowsClockwise size={14} weight="bold" className="animate-spin" />
              ) : (
                <Calculator size={14} weight="bold" />
              )}
              Đếm tổng
            </button>

            <div className="flex bg-black/[0.03] p-1 rounded-lg shadow-input-inner ring-1 ring-black/5">
              <button onClick={() => setViewMode('visual')} className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${viewMode === 'visual' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main'}`}>Giao diện</button>
              <button onClick={() => setViewMode('raw')} className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${viewMode === 'raw' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main'}`}>JSON</button>
            </div>
            <button onClick={showComingSoon} className="group flex items-center gap-1.5 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.15em] rounded-lg bg-surface-input ring-1 ring-inset ring-black/5 text-text-main shadow-sm transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] active:scale-[0.97]">
              Xuất Nhật ký
              <ArrowRight size={12} weight="bold" className="transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </div>
        </div>

        {/* Log Lines - Volumetric Cards View */}
        <div
          ref={logsContainerRef}
          onScroll={() => {
            if (logsContainerRef.current) {
              const scrollTop = logsContainerRef.current.scrollTop;
              const scrolledDown = sortFilter === 'desc' ? scrollTop > 50 : scrollTop < logsContainerRef.current.scrollHeight - logsContainerRef.current.clientHeight - 50;
              if (scrolledDown !== isUserScrolling) setIsUserScrolling(scrolledDown);
            }
          }}
          className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-t-[1.25rem] rounded-b-none p-5 pb-16 font-mono text-[13px] leading-[1.8] overflow-y-auto relative scroll-smooth"
        >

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
          ) : displayHistory.length === 0 ? (
            <div className="flex flex-col justify-center items-center h-full text-text-muted font-medium text-sm">
              <span>Chưa có dữ liệu Telemetry cho tủ này.</span>
            </div>
          ) : viewMode === 'raw' ? (
            <div className="text-[12px] font-mono leading-relaxed">
              {(() => {
                let lastDateStr = '';
                return displayHistory.map((item, index) => {
                  const isNew = newLogIds.includes(item.timestamp);
                  const logDate = new Date(item.timestamp || item.receivedAt);
                  const time = logDate.toLocaleTimeString('vi-VN');

                  const currentDateStr = logDate.toLocaleDateString('vi-VN');
                  const isNewDate = currentDateStr !== lastDateStr;
                  let dateHeader = null;

                  if (isNewDate) {
                    lastDateStr = currentDateStr;
                    const isToday = new Date().toLocaleDateString('vi-VN') === currentDateStr;
                    const dateHeaderText = isToday ? `Today (${currentDateStr})` : currentDateStr;

                    dateHeader = (
                      <div className="flex items-center gap-4 my-6 first:mt-2 w-full">
                        <div className="h-px bg-black/5 flex-1"></div>
                        <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest bg-surface-base px-2">
                          {dateHeaderText}
                        </span>
                        <div className="h-px bg-black/5 flex-1"></div>
                      </div>
                    );
                  }

                  const isLag = item.delayMs > 5000;
                  const flashClass = isLag ? 'animate-log-flash-error' : 'animate-log-flash';
                  const textClass = isNew && isLag ? 'text-rose-500 font-bold' : 'text-slate-600 font-medium';

                  return (
                    <div key={index}>
                      {dateHeader}
                      <div className={`flex flex-col md:flex-row md:items-start gap-4 mb-4 p-4 bg-white rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] cursor-text ${isNew ? flashClass : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring'}`}>

                        {/* Metadata Column */}
                        <div className="flex flex-row md:flex-col items-center md:items-start gap-3 md:gap-1.5 w-full md:w-32 shrink-0 md:border-r border-black/5 pr-3">
                          <span className="text-slate-600 font-bold text-[11px] tracking-wider">{time}</span>
                          <span className="text-[#10B981] font-bold text-[10px] truncate max-w-full uppercase tracking-widest" title={item.iotDeviceId}>{item.iotDeviceId}</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 mt-0.5 ${item.delayMs > 5000 ? 'bg-rose-50 text-rose-500 ring-1 ring-rose-200 shadow-sm' : 'bg-surface-input text-text-muted ring-1 ring-black/5 shadow-sm'}`}>
                            {item.delayMs}ms
                          </span>
                          {item.hasWarning && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 mt-0.5 bg-amber-50 text-amber-600 ring-1 ring-amber-200 shadow-sm" title={item.warningMessage}>
                              ⚠️ CẢNH BÁO
                            </span>
                          )}
                        </div>

                        {/* Core JSON Payload */}
                        <div className="flex-1 break-all md:break-words whitespace-pre-wrap md:mt-1 text-[11.5px] leading-[1.6]">
                          <span className={textClass}>{JSON.stringify(item.rawPacket)}</span>
                        </div>

                      </div>
                    </div>
                  )
                });
              })()}
            </div>
          ) : (
            (() => {
              let lastDateStr = '';
              return displayHistory.map((item, index) => {
                const logDate = new Date(item.timestamp || item.receivedAt);
                const time = logDate.toLocaleTimeString('vi-VN');
                const isLag = item.delayMs > 5000;
                const statusList = item.childDevices || [];
                const isNew = newLogIds.includes(item.timestamp);
                const flashClass = isLag ? 'animate-log-flash-error' : 'animate-log-flash';

                const currentDateStr = logDate.toLocaleDateString('vi-VN');
                const isNewDate = currentDateStr !== lastDateStr;
                let dateHeader = null;

                if (isNewDate) {
                  lastDateStr = currentDateStr;
                  const isToday = new Date().toLocaleDateString('vi-VN') === currentDateStr;
                  const dateHeaderText = isToday ? `Today (${currentDateStr})` : currentDateStr;

                  dateHeader = (
                    <div className="flex items-center gap-4 my-6 first:mt-2 w-full">
                      <div className="h-px bg-black/5 flex-1"></div>
                      <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest bg-surface-base px-2">
                        {dateHeaderText}
                      </span>
                      <div className="h-px bg-black/5 flex-1"></div>
                    </div>
                  );
                }

                return (
                  <div key={index}>
                    {dateHeader}
                    <div className={`flex flex-col md:flex-row md:items-center gap-4 md:gap-6 py-4 px-5 mb-4 bg-white rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] group cursor-default ${isNew ? flashClass : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring'}`}>
                      {/* Time & Network Status */}
                      <div className="flex items-center justify-between md:justify-start gap-4 w-full md:w-32 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-4">
                        <span className="text-text-muted font-mono font-bold tracking-wide text-sm">{time}</span>
                        {isLag ? (
                          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-rose-50 text-rose-500 shadow-sm ring-1 ring-rose-100" title={`Độ trễ mạng: ${item.delayMs}ms`}>
                            <WarningCircle size={20} weight="fill" />
                          </span>
                        ) : (
                          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#10B981]/10 text-[#10B981] shadow-sm ring-1 ring-[#10B981]/20" title={`Mạng ổn định: ${item.delayMs}ms`}>
                            <div className="w-2.5 h-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                          </span>
                        )}
                      </div>

                      {/* Device Details */}
                      <div className="flex flex-wrap flex-1 gap-3">
                        {item.hasWarning && (
                          <div className="w-full mb-1 px-3 py-2 bg-amber-50 rounded-lg ring-1 ring-amber-200 shadow-sm flex items-start gap-2.5">
                            <WarningCircle size={16} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
                            <span className="text-xs text-amber-700 font-medium leading-snug tracking-tight">{item.warningMessage || 'Dữ liệu thiếu thông tin tủ.'}</span>
                          </div>
                        )}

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
                  </div>
                );
              });
            })()
          )}
        </div>

        {/* Floating Pagination */}
        {(totalPages > 0 || hasNextPage || currentPage > 1) && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-4 px-3 py-1.5 bg-white/80 backdrop-blur-xl border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.05] rounded-full z-20">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center justify-center w-7 h-7 rounded-full bg-surface-base text-text-main hover:bg-black/5 hover:text-brand-blue disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CaretLeft size={14} weight="bold" />
            </button>

            <span className="text-[11px] font-bold text-text-main font-mono tracking-widest flex items-center gap-2">
              {isTotalCountExact ? (
                <>{currentPage} <span className="text-text-muted/50 font-normal">/</span> {totalPages}</>
              ) : (
                <>Trang {currentPage}</>
              )}
            </span>

            <button
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={!hasNextPage}
              className="flex items-center justify-center w-7 h-7 rounded-full bg-surface-base text-text-main hover:bg-black/5 hover:text-brand-blue disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

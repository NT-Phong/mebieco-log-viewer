import { useRef, useState, useEffect, useMemo } from "react";
import { useSessionStorage } from "../hooks/useSessionStorage";
import { Funnel, ArrowsClockwise, X, CaretDown, CaretLeft, CaretRight } from "@phosphor-icons/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useSearchParams } from "react-router-dom";
import { useActivityLogs } from "../hooks/useActivityLogs";
import ActivityLogItem from "../components/ui/ActivityLogItem";
import Dropdown from "../components/ui/Dropdown";
import { getMyZones } from "../api/zoneApi";
import { telemetryApi } from "../api/telemetryApi";
import { DateTimePicker } from "../components/DateTimePicker";
import { IoTTraceDrawer } from "../components/ui/IoTTraceDrawer";
import type { DeviceActivityLog } from "../types/activityLogTypes";

gsap.registerPlugin(useGSAP);

export default function ActivityLogs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize state from URL Params or Session Storage
  const [keyword, setKeyword] = useSessionStorage("al_keyword", searchParams.get("q") || "");
  const [debouncedKeyword, setDebouncedKeyword] = useSessionStorage("al_debouncedKeyword", searchParams.get("q") || "");
  const [zoneFilter, setZoneFilter] = useSessionStorage("al_zoneFilter", searchParams.get("zone") || "");
  const [hubFilter, setHubFilter] = useSessionStorage("al_hubFilter", searchParams.get("hub") || "");
  const [startDateFilter, setStartDateFilter] = useSessionStorage("al_startDateFilter", searchParams.get("start") || "");
  const [endDateFilter, setEndDateFilter] = useSessionStorage("al_endDateFilter", searchParams.get("end") || "");
  const [actorTypes, setActorTypes] = useSessionStorage<number[]>("al_actorTypes", searchParams.getAll("actorTypes").map(Number));
  const [resultsFilter, setResultsFilter] = useSessionStorage<number[]>("al_resultsFilter", searchParams.getAll("results").map(Number));
  
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [isFilterFullyExpanded, setIsFilterFullyExpanded] = useState(false);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [hubs, setHubs] = useState<{ value: string; label: string; sublabel?: string }[]>([]);

  const zoneNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    zones.forEach(z => {
      if (z.value) map[z.value] = z.label;
    });
    return map;
  }, [zones]);

  // IoT Trace Drawer State
  const [selectedTraceLog, setSelectedTraceLog] = useState<DeviceActivityLog | null>(null);
  const [isTraceDrawerOpen, setIsTraceDrawerOpen] = useState(false);

  const handleOpenTrace = (log: DeviceActivityLog) => {
    setSelectedTraceLog(log);
    setIsTraceDrawerOpen(true);
  };

  const initialPage = Number(searchParams.get("page")) || 1;
  const { data, pagination, isLoading, handlePageChange, setFilters } = useActivityLogs(initialPage);

  // Sync state TO URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (zoneFilter) params.set("zone", zoneFilter);
    if (hubFilter) params.set("hub", hubFilter);
    if (debouncedKeyword) params.set("q", debouncedKeyword);
    if (startDateFilter) params.set("start", startDateFilter);
    if (endDateFilter) params.set("end", endDateFilter);
    actorTypes.forEach(v => params.append("actorTypes", v.toString()));
    resultsFilter.forEach(v => params.append("results", v.toString()));
    if (pagination.page > 1) params.set("page", pagination.page.toString());

    setSearchParams(params, { replace: true });
  }, [
    zoneFilter, hubFilter, debouncedKeyword, startDateFilter, endDateFilter, actorTypes, resultsFilter, pagination.page, setSearchParams
  ]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder="Tìm từ khóa..."]') as HTMLInputElement;
        if (searchInput) {
          setIsFilterExpanded(true);
          setTimeout(() => searchInput.focus(), 100);
        }
      } else if (e.key === 'Escape') {
        if (isTraceDrawerOpen) {
          setIsTraceDrawerOpen(false);
          return;
        }
        const active = document.activeElement as HTMLElement;
        if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
          active.blur();
        } else {
          setIsFilterExpanded(false);
          setIsFilterFullyExpanded(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTraceDrawerOpen]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (keyword !== debouncedKeyword) {
        setDebouncedKeyword(keyword);
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [keyword, debouncedKeyword]);

  useEffect(() => {
    const fetchZones = async () => {
      try {
        const myZones = await getMyZones();
        const mapped = myZones.map(z => ({ value: z.id, label: z.name }));
        setZones(mapped);

        // Reset zoneFilter nếu zone ID lưu trong URL/session không tồn tại trên server hiện tại
        if (zoneFilter && mapped.length > 0) {
          const isValid = mapped.some(z => z.value === zoneFilter);
          if (!isValid) {
            setZoneFilter("");
            setHubFilter("");
          }
        }
      } catch (error) {
        console.error("Failed to fetch zones", error);
      }
    };
    fetchZones();
  }, []);

  // Fetch Hubs & Handle Dependent Dropdown Reset
  useEffect(() => {
    let isMounted = true;
    const fetchHubs = async () => {
      try {
        const { hubs: h } = await telemetryApi.getDeviceHubsWithPonds(zoneFilter || undefined, undefined);
        if (Array.isArray(h) && isMounted) {
          const mappedHubs = h.map((item) => {
            const trimmedDeviceId =
              item.deviceId && typeof item.deviceId === 'string' && item.deviceId.trim() !== ''
                ? item.deviceId.trim()
                : undefined;
            const sublabel = item.pondName
              ? (trimmedDeviceId ? `${item.name} • ${trimmedDeviceId}` : item.name)
              : trimmedDeviceId;

            return {
              value: item.id,
              label: item.pondName || item.name,
              sublabel
            };
          });
          setHubs(mappedHubs);
          
          // Check and reset hubFilter if it's no longer valid in the new list
          setHubFilter(prev => {
            if (prev === "") return "";
            if (mappedHubs.length > 0) {
              const isValid = mappedHubs.some((hub: any) => hub.value === prev);
              if (!isValid) return "";
              return prev;
            }
            return "";
          });
        }
      } catch (error) {
        console.error("Failed to fetch hubs", error);
      }
    };
    fetchHubs();
    return () => {
      isMounted = false;
    };
  }, [zoneFilter]);

  useEffect(() => {
    setFilters({
      zoneId: zoneFilter || undefined,
      deviceHubId: hubFilter || undefined,
      searchText: debouncedKeyword || undefined,
      startTime: startDateFilter ? new Date(startDateFilter).toISOString() : undefined,
      endTime: endDateFilter ? new Date(endDateFilter).toISOString() : undefined,
      actorTypes: actorTypes.length > 0 ? (actorTypes as any) : undefined,
      results: resultsFilter.length > 0 ? (resultsFilter as any) : undefined,
    });
  }, [zoneFilter, hubFilter, debouncedKeyword, startDateFilter, endDateFilter, actorTypes, resultsFilter, setFilters]);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    if (isFilterExpanded) {
      timeout = setTimeout(() => setIsFilterFullyExpanded(true), 500);
    } else {
      setIsFilterFullyExpanded(false);
    }
    return () => clearTimeout(timeout);
  }, [isFilterExpanded]);

  const activeFilterCount = (zoneFilter ? 1 : 0) + (hubFilter ? 1 : 0) + (debouncedKeyword ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0) + (actorTypes.length > 0 ? 1 : 0) + (resultsFilter.length > 0 ? 1 : 0);

  const clearAllFilters = () => {
    setZoneFilter("");
    setHubFilter("");
    setKeyword("");
    setDebouncedKeyword("");
    setStartDateFilter("");
    setEndDateFilter("");
    setActorTypes([]);
    setResultsFilter([]);
  };

  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      ".reveal-filter",
      { y: -10, opacity: 0, filter: "blur(5px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power2.out" },
      0.1
    );
    tl.fromTo(
      ".reveal-log",
      { y: 40, opacity: 0, filter: "blur(12px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" },
      "-=0.6"
    );
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-5 relative z-10">
      
      {/* FILTER HUD */}
      <div className="reveal-filter bg-surface-panel rounded-2xl shadow-volume-panel ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
            <span className={`text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-1 md:mr-3 flex items-center gap-1.5 md:gap-2 shrink-0 relative ${activeFilterCount > 0 ? 'text-brand-blue' : ''}`}>
              <Funnel size={14} weight="bold" /> Lọc
              {activeFilterCount > 0 && (
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
                  {activeFilterCount}
                </span>
              )}
            </span>

            <Dropdown
              label="Zone:"
              options={zones.length > 0 ? zones : [{ value: zoneFilter, label: "Đang tải..." }]}
              value={zoneFilter}
              onChange={setZoneFilter}
              placeholder="Tất cả"
            />

            <Dropdown
              label="Ao / Tủ:"
              options={hubs.length > 0 ? [{ value: "", label: "Tất cả" }, ...hubs] : [{ value: hubFilter, label: "Đang tải..." }]}
              value={hubFilter}
              onChange={setHubFilter}
              placeholder="Tất cả"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                title="Xóa tất cả bộ lọc (Esc)"
              >
                <X size={14} weight="bold" /> Xóa lọc
              </button>
            )}
            <button 
              onClick={() => {
                handlePageChange(1);
              }} 
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 transition-all group cursor-pointer"
              title="Làm mới"
            >
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>

        {/* EXPANDABLE */}
        <div className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ gridTemplateRows: isFilterExpanded ? '1fr' : '0fr' }}>
          <div className={isFilterFullyExpanded ? "overflow-visible" : "overflow-hidden"}>
            
            <div className="pt-4 border-t border-black/5 mt-4 flex flex-wrap items-center gap-3 md:gap-4">
              <div className="group relative flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-4 md:py-2 transition-all hover:bg-white shadow-input-inner">
                <svg className="w-3.5 h-3.5 md:w-4 md:h-4 text-text-muted/60 mr-2 md:mr-2.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Tìm từ khóa..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="bg-transparent text-[11px] md:text-sm font-semibold text-text-main focus:outline-none w-36 md:w-48 placeholder:text-text-muted/40"
                />
                <div className="hidden md:flex items-center justify-center border border-black/[0.08] bg-black/[0.02] text-text-muted/60 rounded px-1.5 py-0.5 text-[9px] font-bold ml-2 shrink-0">/</div>
              </div>

              <div className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-4 md:py-2 shadow-input-inner hover:bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)]">
                <span className="text-[11px] md:text-sm font-semibold text-text-muted mr-2 md:mr-3 whitespace-nowrap shrink-0">Thời gian:</span>
                <DateTimePicker
                  value={startDateFilter}
                  onChange={setStartDateFilter}
                  placeholder="Từ ngày"
                  className="w-[120px] md:w-[160px]"
                />
                <span className="text-text-muted/50 mx-1.5 md:mx-2 font-bold shrink-0">-</span>
                <DateTimePicker
                  value={endDateFilter}
                  onChange={setEndDateFilter}
                  placeholder="Đến ngày"
                  className="w-[120px] md:w-[160px]"
                />
                {(startDateFilter || endDateFilter) && (
                  <button
                    onClick={() => {
                      setStartDateFilter('');
                      setEndDateFilter('');
                    }}
                    className="ml-2 shrink-0 text-brand-orange hover:text-brand-orange/80 transition-colors flex items-center gap-1 bg-brand-orange/10 px-2 py-1 rounded-lg text-xs font-bold cursor-pointer"
                    title="Xóa bộ lọc thời gian"
                  >
                    <X size={12} weight="bold" /> Reset
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-black/5 mt-4 flex flex-wrap items-center gap-4">
              <div className="group flex flex-col md:flex-row md:items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-2 shadow-input-inner gap-2 md:gap-4">
                <span className="text-[11px] md:text-sm font-semibold text-text-muted shrink-0">Tác nhân:</span>
                <div className="flex items-center gap-2">
                  {[
                    { id: 1, label: 'Người dùng' },
                    { id: 2, label: 'Hệ thống' },
                    { id: 3, label: 'Thiết bị' }
                  ].map(actor => (
                    <button
                      key={actor.id}
                      onClick={() => {
                        setActorTypes(prev => 
                          prev.includes(actor.id) ? prev.filter(a => a !== actor.id) : [...prev, actor.id]
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        actorTypes.includes(actor.id) 
                        ? 'bg-brand-blue text-white shadow-sm ring-1 ring-brand-blue' 
                        : 'bg-white text-text-muted hover:bg-black/5 ring-1 ring-black/5'
                      }`}
                    >
                      {actor.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="group flex flex-col md:flex-row md:items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-2 shadow-input-inner gap-2 md:gap-4">
                <span className="text-[11px] md:text-sm font-semibold text-text-muted shrink-0">Kết quả:</span>
                <div className="flex bg-black/[0.03] p-1 rounded-xl ring-1 ring-black/5">
                  <button
                    onClick={() => setResultsFilter([])}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      resultsFilter.length === 0
                      ? 'bg-white text-text-main shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5'
                      : 'text-text-muted hover:text-text-main hover:bg-black/5'
                    }`}
                  >
                    Tất cả
                  </button>
                  <button
                    onClick={() => setResultsFilter([1])}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      resultsFilter.length === 1 && resultsFilter.includes(1)
                      ? 'bg-emerald-500 text-white shadow-[0_2px_8px_rgba(16,185,129,0.3)] ring-1 ring-emerald-600'
                      : 'text-text-muted hover:text-emerald-600 hover:bg-emerald-50'
                    }`}
                  >
                    Thành công
                  </button>
                  <button
                    onClick={() => setResultsFilter([2])}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      resultsFilter.length === 1 && resultsFilter.includes(2)
                      ? 'bg-rose-500 text-white shadow-[0_2px_8px_rgba(244,63,94,0.3)] ring-1 ring-rose-600'
                      : 'text-text-muted hover:text-rose-600 hover:bg-rose-50'
                    }`}
                  >
                    Thất bại
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>

        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => setIsFilterExpanded(!isFilterExpanded)}
            className="group flex items-center justify-center gap-1.5 px-4 h-7 bg-white rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.06)] ring-1 ring-black/5 text-[9px] font-bold text-text-muted hover:text-text-main hover:ring-black/10 transition-all uppercase tracking-widest hover:-translate-y-0.5 active:translate-y-0 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer"
          >
            {isFilterExpanded ? 'Thu gọn' : 'Xem thêm'}
            <CaretDown size={12} weight="bold" className={`transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${isFilterExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* LOG VIEWER */}
      <div className="reveal-log bg-surface-panel rounded-t-[1.5rem] rounded-b-none shadow-volume-panel ring-1 ring-black/[0.04] pt-4 px-3 sm:pt-5 sm:px-5 flex flex-col flex-1 overflow-hidden relative">
        <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="font-bold text-base text-text-main">Nhật ký Thao tác Thiết bị</h2>
            {pagination.total > 0 && (
              <span className="text-xs font-medium text-text-muted bg-surface-input px-2 py-1 rounded-md">
                Tổng cộng: <strong className="text-brand-blue">{pagination.total}</strong>
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => handlePageChange(pagination.page - 1)}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input hover:bg-white hover:shadow-sm disabled:opacity-50 text-text-main ring-1 ring-black/5 cursor-pointer disabled:cursor-not-allowed"
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <span className="text-xs font-bold text-text-muted min-w-[50px] text-center">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button
              disabled={!pagination.hasNextPage || isLoading}
              onClick={() => handlePageChange(pagination.page + 1)}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-surface-input hover:bg-white hover:shadow-sm disabled:opacity-50 text-text-main ring-1 ring-black/5 cursor-pointer disabled:cursor-not-allowed"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-[1.5rem] p-3 sm:p-5 overflow-y-auto relative scroll-smooth mb-5">
          {isLoading ? (
            <div className="flex flex-col gap-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex flex-col md:flex-row md:items-start gap-4 p-4 bg-white/40 rounded-2xl ring-1 ring-black/[0.03] animate-pulse">
                  <div className="flex flex-wrap md:flex-col gap-2.5 md:gap-2 w-full md:w-56 lg:w-64 shrink-0 md:border-r border-black/5 md:pr-4">
                    <div className="h-4 w-28 bg-black/5 rounded"></div>
                    <div className="h-6 w-36 bg-black/5 rounded-lg"></div>
                    <div className="h-6 w-24 bg-black/5 rounded-lg"></div>
                  </div>
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="h-4 w-1/3 bg-black/5 rounded"></div>
                    <div className="h-5 w-2/3 bg-black/5 rounded"></div>
                    <div className="h-3 w-full bg-black/5 rounded mt-2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : data.length === 0 ? (
            <div className="flex flex-col justify-center items-center h-full text-text-muted font-medium text-sm">
              <span>Không có nhật ký thao tác nào phù hợp.</span>
            </div>
          ) : (
            data.map(log => (
              <ActivityLogItem 
                key={log.id} 
                log={log} 
                zoneName={zoneNameMap[log.zoneId]}
                onViewTrace={handleOpenTrace} 
              />
            ))
          )}
        </div>
      </div>

      {/* IoT Trace Drawer */}
      <IoTTraceDrawer
        log={selectedTraceLog}
        zoneName={selectedTraceLog ? zoneNameMap[selectedTraceLog.zoneId] : undefined}
        isOpen={isTraceDrawerOpen}
        onClose={() => setIsTraceDrawerOpen(false)}
      />

    </div>
  );
}

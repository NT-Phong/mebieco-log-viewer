import { ArrowRight, X, Funnel, ArrowsClockwise, WarningCircle, CaretLeft, CaretRight, Calculator, CaretDown, Lightning, Scales } from "@phosphor-icons/react";
import { useRef, useState, useEffect } from "react";
import { useSessionStorage } from "../hooks/useSessionStorage";
import { telemetryApi } from "../api/telemetryApi";
import { getMyZones } from "../api/zoneApi";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Dropdown from "../components/ui/Dropdown";
import { DateTimePicker } from "../components/DateTimePicker";
import { useToast } from "../contexts/ToastContext";
import MultiSelectDropdown from "../components/ui/MultiSelectDropdown";
import JsonTreeViewer from "../components/ui/JsonTreeViewer";
import { translateTelemetryCode } from "../lib/telemetryHelpers";
import { useSearchParams } from "react-router-dom";

gsap.registerPlugin(useGSAP);

const getPaginationRange = (current: number, total: number) => {
  const delta = 1;
  const range: number[] = [];

  range.push(1);

  const start = Math.max(2, current - delta);
  const end = Math.min(total - 1, current + delta);

  for (let i = start; i <= end; i++) {
    range.push(i);
  }

  if (total > 1) {
    range.push(total);
  }

  const rangeWithDots: (number | string)[] = [];
  let l: number | undefined;

  for (const i of range) {
    if (l !== undefined) {
      if (i - l === 2) {
        rangeWithDots.push(l + 1);
      } else if (i - l !== 1) {
        rangeWithDots.push('...');
      }
    }
    rangeWithDots.push(i);
    l = i;
  }
  return rangeWithDots;
};

export default function Logs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);

  const [hubFilter, setHubFilter] = useSessionStorage("log_hubFilter", searchParams.get("hub") || "");
  const [zoneFilter, setZoneFilter] = useSessionStorage("log_zoneFilter", searchParams.get("zone") || "");
  const [sortFilter, setSortFilter] = useSessionStorage("log_sortFilter", searchParams.get("sort") || "desc");
  const [keyword, setKeyword] = useSessionStorage("log_keyword", searchParams.get("q") || "");

  const initialCodes = searchParams.get("codes")
    ? searchParams.get("codes")!.split(',').map(c => isNaN(Number(c)) ? c : Number(c))
    : [];
  const [codesFilter, setCodesFilter] = useSessionStorage<(string | number)[]>("log_codesFilter", initialCodes);

  const [isValidFilter, setIsValidFilter] = useSessionStorage<'all' | 'true' | 'false'>("log_isValidFilter", (searchParams.get("valid") as any) || 'all');
  const [debouncedKeyword, setDebouncedKeyword] = useSessionStorage("log_debouncedKeyword", searchParams.get("q") || "");

  const [startDateFilter, setStartDateFilter] = useSessionStorage("log_startDateFilter", searchParams.get("start") || "");
  const [endDateFilter, setEndDateFilter] = useSessionStorage("log_endDateFilter", searchParams.get("end") || "");
  const [currentPage, setCurrentPage] = useSessionStorage("log_currentPage", Number(searchParams.get("page")) || 1);
  const [statusFilter, setStatusFilter] = useSessionStorage<'all' | 'fault'>("log_statusFilter", (searchParams.get("status") as any) || 'all');
  const [viewMode, setViewMode] = useSessionStorage<'visual' | 'raw'>("log_viewMode", (searchParams.get("view") as any) || 'raw');

  useEffect(() => {
    const handler = setTimeout(() => {
      if (keyword !== debouncedKeyword) {
        setDebouncedKeyword(keyword);
        setCurrentPage(1);
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [keyword, debouncedKeyword]);

  // Sync state TO URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (hubFilter) params.set("hub", hubFilter);
    if (zoneFilter) params.set("zone", zoneFilter);
    if (sortFilter !== "desc") params.set("sort", sortFilter);
    if (debouncedKeyword) params.set("q", debouncedKeyword);
    if (codesFilter.length > 0) params.set("codes", codesFilter.join(','));
    if (isValidFilter !== 'all') params.set("valid", isValidFilter);
    if (startDateFilter) params.set("start", startDateFilter);
    if (endDateFilter) params.set("end", endDateFilter);
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (statusFilter !== 'all') params.set("status", statusFilter);
    if (viewMode !== 'raw') params.set("view", viewMode);

    setSearchParams(params, { replace: true });
  }, [
    hubFilter, zoneFilter, sortFilter, debouncedKeyword,
    codesFilter, isValidFilter, startDateFilter, endDateFilter,
    currentPage, statusFilter, viewMode, setSearchParams
  ]);

  const [totalPages, setTotalPages] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  const [freezeTime, setFreezeTime] = useState("");
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [isFilterFullyExpanded, setIsFilterFullyExpanded] = useState(false);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    if (isFilterExpanded) {
      timeout = setTimeout(() => setIsFilterFullyExpanded(true), 500);
    } else {
      setIsFilterFullyExpanded(false);
    }
    return () => clearTimeout(timeout);
  }, [isFilterExpanded]);

  const { showComingSoon, showToast } = useToast();

  const activeFilterCount = (zoneFilter ? 1 : 0) + (hubFilter ? 1 : 0) + (debouncedKeyword ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0) + (codesFilter.length > 0 && !codesFilter.includes("ALL") ? 1 : 0) + (isValidFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  const clearAllFilters = () => {
    setZoneFilter("");
    setHubFilter("");
    setKeyword("");
    setDebouncedKeyword("");
    setCodesFilter([]);
    setStartDateFilter("");
    setEndDateFilter("");
    setIsValidFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder="Tên, mã, ID..."]') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      } else if (e.key === 'Escape') {
        const active = document.activeElement as HTMLElement;
        if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
          active.blur();
        } else {
          setIsFilterDrawerOpen(false);
          setIsFilterExpanded(false);
          setIsFilterFullyExpanded(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [hubs, setHubs] = useState<{ value: string, label: string, deviceId?: string }[]>([]);
  const [zones, setZones] = useState<{ value: string, label: string }[]>([]);
  const [history, setHistory] = useState<any[]>([]);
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

  // Compute Analytics from the latest packet that actually contains device data (to prevent jumping to 0 on command logs like 101)
  const latestStatusPacket = history.find(h => h.childDevices && h.childDevices.length > 0);
  const latestData = latestStatusPacket?.childDevices || [];
  const totalDevices = latestData.length;
  const runningCount = latestData.filter((d: any) => d.Status === 1 || d.Status === 'ON' || d.Status === '1').length;
  const faultCount = latestData.filter((d: any) => d.Status === 3 || d.Status === 'ERR' || d.Status === 'FAULT' || d.Status === 'ERROR').length;
  const stoppedCount = latestData.filter((d: any) => d.Status === 0 || d.Status === 'OFF' || d.Status === '0').length;

  const processedHistory = history.filter(h => {
    // If isValidFilter is explicitly true or false, filter out the opposite
    if (isValidFilter === 'true' && h.isValid === false) return false;
    if (isValidFilter === 'false' && h.isValid !== false) return false;
    return true;
  });

  const displayHistory = statusFilter === 'fault'
    ? processedHistory.filter(h => {
      if (h.isValid === false || h.hasWarning === true) return true;
      return h.childDevices?.some((d: any) => {
        const s = String(d.Status).toUpperCase();
        return s === '3' || s === 'ERR' || s === 'FAULT' || s === 'ERROR';
      });
    })
    : processedHistory;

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
              label: hasDeviceId ? `${h.name} - ${h.deviceId.trim()}` : h.name,
              deviceId: hasDeviceId ? h.deviceId.trim() : undefined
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
        if (mappedZones.length > 0 && !zoneFilter && !hubFilter) {
          setZoneFilter(mappedZones[0].value);
        }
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

      if (debouncedKeyword?.trim()) {
        params.deviceId = debouncedKeyword.trim();
        // Skip adding deviceHubId and zoneId to allow retrieving records with DeviceHubId = null (like Sensor records)
      } else {
        if (hubFilter && hubFilter !== EMPTY_GUID) {
          const selectedHub = hubs.find(h => h.value === hubFilter);
          // If code filter is active and the selected hub has a deviceId, filter by deviceId instead of deviceHubId
          if (codesFilter.length > 0 && selectedHub?.deviceId) {
            params.deviceId = selectedHub.deviceId;
          } else {
            params.deviceHubId = hubFilter;
          }
        } else if (zoneFilter && zoneFilter !== EMPTY_GUID) {
          params.zoneId = zoneFilter;
        }
      }

      if (startDateFilter) {
        params.startTime = new Date(startDateFilter).toISOString();
      }

      if (targetEndTime) {
        params.endTime = targetEndTime;
      }

      if (codesFilter.length > 0) {
        params.codes = codesFilter as number[];
      }
      if (isValidFilter === 'true') {
        params.isValid = true;
      } else if (isValidFilter === 'false') {
        params.isValid = false;
      }

      const data = await telemetryApi.getHistory(params);
      if (data && data.items) {
        const mappedRows = data.items.map((row: any) => {
          let dataObj = row.data;
          if (typeof dataObj === 'string') {
            try {
              dataObj = JSON.parse(dataObj);
            } catch {
              dataObj = row.data;
            }
          }
          const childDevices = dataObj?.DeviceData ?? dataObj?.Data ?? [];
          const vfdData = dataObj?.VfdData ?? null;

          return {
            deviceHubId: row.deviceHubId,
            iotDeviceId: row.deviceId, // IoT Gateway ID
            hubIotDeviceId: row.hubIotDeviceId,
            hubName: row.deviceHubName ? `${row.deviceHubName} - ${row.hubIotDeviceId || row.deviceId}` : (row.deviceHubId ? (row.hubIotDeviceId || row.deviceId) : "(Không xác định)"),
            timestamp: row.timestamp,
            receivedAt: row.receivedAt,
            delayMs: row.delayMilliseconds,
            rawPacket: row.data,
            childDevices: Array.isArray(childDevices) ? childDevices : [],
            vfdData: vfdData,
            hasWarning: row.hasWarning,
            warningCode: row.warningCode,
            warningMessage: row.hasWarning ? (row.warningMessage || "Không tải được thông tin tủ cho bản ghi telemetry này. Dữ liệu telemetry vẫn được trả về.") : null,
            code: row.code,
            isValid: row.isValid
          };
        });

        setHistory(mappedRows);

        // Only update count states if we explicitly requested them, or if it's a manual fetch (e.g. filter change)
        if (includeTotalCount || !isPolling) {
          // If the backend didn't compute it (0/undefined), but we manually fetched, we reset it to 1 so it doesn't hide the pagination bar
          setTotalPages(data.totalPages || 1);
          setTotalLogs(data.totalCount || 0);
          setIsTotalCountExact(!!data.isTotalCountExact);
        }

        setHasNextPage(!!data.hasNextPage);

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

        // Update previous history reference for next polling comparison
        if (!includeTotalCount) {
          if (!isPolling) setNewLogIds([]); // Only clear old highlights on manual fetch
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
    if (!isFetchingHubs) {
      fetchHistory(currentPage);
    }
  }, [hubFilter, zoneFilter, sortFilter, startDateFilter, endDateFilter, currentPage, debouncedKeyword, codesFilter, isValidFilter, isFetchingHubs]);

  // Setup Polling (Interval only, no immediate fetch)
  useEffect(() => {
    // Only poll if no date filter is active, we are on the first page, and user is NOT scrolling
    if (!startDateFilter && !endDateFilter && currentPage === 1 && !isUserScrolling) {
      intervalRef.current = setInterval(() => {
        fetchHistory(currentPage, true);
      }, 10000);
    }
    return () => clearInterval(intervalRef.current);
  }, [hubFilter, zoneFilter, sortFilter, startDateFilter, endDateFilter, currentPage, isUserScrolling, debouncedKeyword, codesFilter, isValidFilter]);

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

  useGSAP(() => {
    if (isFilterDrawerOpen) {
      gsap.fromTo(
        ".mobile-filter-sheet",
        { y: "100%", opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }
      );
    }
  }, { dependencies: [isFilterDrawerOpen], scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-5 relative z-10">

      {/* Premium Filter HUD */}
      <div className="reveal-filter bg-surface-panel rounded-2xl shadow-sm ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">

        {/* Top Row (Always Visible) */}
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
              onChange={(val) => { setZoneFilter(val); setCurrentPage(1); }}
              placeholder="Tất cả"
            />

            <Dropdown
              label="Tủ:"
              options={hubs.length > 0 ? [{ value: "", label: "Tất cả" }, ...hubs] : [{ value: hubFilter, label: "Đang tải..." }]}
              value={hubFilter}
              onChange={(val) => { setHubFilter(val); setCurrentPage(1); }}
              placeholder="Tất cả"
            />

            <MultiSelectDropdown
              label="Mã log:"
              options={[
                { value: "ALL", label: "Tất cả" },
                { value: 300, label: "300 - Định kỳ (Hub)" },
                { value: 301, label: "301 - Định kỳ (Cảm biến)" },
                { value: 101, label: "101 - Điều khiển Bật/Tắt" },
                { value: 102, label: "102 - Tạo lịch trình" },
                { value: 103, label: "103 - Sửa lịch trình" },
                { value: 104, label: "104 - Xóa lịch trình" },
                { value: 105, label: "105 - Lưu & chạy lịch" },
                { value: 111, label: "111 - Tạm dừng lịch" },
                { value: 112, label: "112 - Tiếp tục lịch" },
                { value: 114, label: "114 - Phản hồi lệnh (Feeder)" },
                { value: 115, label: "115 - Phản hồi lệnh (AirBlower)" },
                { value: 501, label: "501 - Cập nhật OTA" },
                { value: 502, label: "502 - Kiểm tra phiên bản" },
                { value: 999, label: "999 - Code 999" }
              ]}
              values={codesFilter.length === 0 ? ["ALL"] : codesFilter}
              onChange={(val) => {
                let newValues = val;
                const wasAllSelected = codesFilter.length === 0;

                if (val.includes("ALL") && !wasAllSelected) {
                  newValues = [];
                } else if (val.includes("ALL") && val.length > 1) {
                  newValues = val.filter(v => v !== "ALL");
                } else if (val.length === 0) {
                  newValues = [];
                }
                setCodesFilter(newValues as (string | number)[]);
                setCurrentPage(1);
              }}
              placeholder="Tất cả"
            />

            <Dropdown
              label="Trạng thái:"
              options={[
                { value: "all", label: "Tất cả" },
                { value: "true", label: "Hợp lệ" },
                { value: "false", label: "Lỗi gói tin" }
              ]}
              value={isValidFilter}
              onChange={(val: any) => { setIsValidFilter(val); setCurrentPage(1); }}
              placeholder="Tất cả"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 active:translate-y-0"
                title="Xóa tất cả bộ lọc (Esc)"
              >
                <X size={14} weight="bold" /> Xóa lọc
              </button>
            )}
            <button onClick={() => { setCurrentPage(1); fetchHistory(1); }} className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group" title="Làm mới">
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>

        {/* Expandable Area */}
        <div
          className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          style={{ gridTemplateRows: isFilterExpanded ? '1fr' : '0fr' }}
        >
          <div className={isFilterFullyExpanded ? "overflow-visible" : "overflow-hidden"}>
            <div className="pt-4 border-t border-black/5 mt-4 flex flex-wrap items-center gap-3 md:gap-4">

              <div className="group relative flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-4 md:py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:border-black/[0.08]">
                <svg className="w-3.5 h-3.5 md:w-4 md:h-4 text-text-muted/60 mr-2 md:mr-2.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Tìm tên tủ, mã, ID..."
                  value={keyword}
                  onChange={(e) => { setKeyword(e.target.value); }}
                  className="bg-transparent text-[11px] md:text-sm font-semibold text-text-main focus:outline-none w-36 md:w-48 placeholder:text-text-muted/40 placeholder:font-medium"
                />
                <div className="hidden md:flex items-center justify-center border border-black/[0.08] bg-black/[0.02] text-text-muted/60 rounded px-1.5 py-0.5 text-[9px] font-bold ml-2 shrink-0">/</div>
              </div>

              <div className="group flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 md:px-4 md:py-2 transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5">
                <span className="text-[11px] md:text-sm font-semibold text-text-muted mr-2 md:mr-3 whitespace-nowrap shrink-0">Thời gian:</span>
                <DateTimePicker
                  value={startDateFilter}
                  onChange={(val) => { setStartDateFilter(val); setCurrentPage(1); }}
                  placeholder="Từ ngày"
                  className="w-[120px] md:w-[160px]"
                />
                <span className="text-text-muted/50 mx-1.5 md:mx-2 font-bold shrink-0">-</span>
                <DateTimePicker
                  value={endDateFilter}
                  onChange={(val) => { setEndDateFilter(val); setCurrentPage(1); }}
                  placeholder="Đến ngày"
                  className="w-[120px] md:w-[160px]"
                />
                {(startDateFilter || endDateFilter) && (
                  <button
                    onClick={() => {
                      setStartDateFilter('');
                      setEndDateFilter('');
                      setCurrentPage(1);
                    }}
                    className="ml-2 shrink-0 text-brand-orange hover:text-brand-orange/80 transition-colors flex items-center gap-1 bg-brand-orange/10 px-2 py-1 rounded-lg text-xs font-bold"
                    title="Xóa bộ lọc thời gian"
                  >
                    <X size={12} weight="bold" /> Reset
                  </button>
                )}
              </div>

              {/* Spacer to push actions to the right */}
              <div className="flex-1 min-w-[20px]"></div>

              <div className="flex items-center gap-2 md:gap-3 shrink-0">
                <Dropdown
                  options={[
                    { value: "desc", label: "Mới nhất" },
                    { value: "asc", label: "Cũ nhất" }
                  ]}
                  value={sortFilter}
                  onChange={(val) => { setSortFilter(val); setCurrentPage(1); }}
                  dropdownAlign="right"
                />
                <div className="flex bg-surface-base p-1 rounded-xl ring-1 ring-black/5">
                  <button onClick={() => { setStatusFilter('all'); setCurrentPage(1); }} className={`px-3 py-1.5 md:px-4 md:py-1.5 text-[10px] md:text-xs font-bold uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer active:scale-95 ${statusFilter === 'all' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main hover:bg-black/5'}`}>Tất cả</button>
                  <button onClick={() => { setStatusFilter('fault'); setCurrentPage(1); }} className={`px-3 py-1.5 md:px-4 md:py-1.5 text-[10px] md:text-xs font-bold uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer active:scale-95 ${statusFilter === 'fault' ? 'bg-brand-orange shadow-sm text-white' : 'text-text-muted hover:text-brand-orange hover:bg-brand-orange/10'}`}>Lỗi</button>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Expand / Collapse Toggle Button (Centered Bottom Edge) */}
        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => setIsFilterExpanded(!isFilterExpanded)}
            className="group flex items-center justify-center gap-1.5 px-4 h-7 bg-white rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.06)] ring-1 ring-black/5 text-[9px] font-bold text-text-muted hover:text-text-main hover:ring-black/10 transition-all duration-500 hover:-translate-y-0.5 active:translate-y-0 ease-[cubic-bezier(0.32,0.72,0,1)] uppercase tracking-widest"
          >
            {isFilterExpanded ? 'Thu gọn' : 'Xem thêm'}
            {!isFilterExpanded && ((debouncedKeyword ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0) + (isValidFilter !== 'all' ? 1 : 0)) > 0 && (
              <span className="w-3.5 h-3.5 rounded-full bg-brand-blue text-white flex items-center justify-center text-[8px] font-bold -ml-0.5">
                {((debouncedKeyword ? 1 : 0) + (startDateFilter || endDateFilter ? 1 : 0) + (isValidFilter !== 'all' ? 1 : 0))}
              </span>
            )}
            <CaretDown size={12} weight="bold" className={`transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${isFilterExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>

      </div>


      {/* Terminal / Log Viewer - High-End HUD */}
      <div className="reveal-log bg-surface-panel rounded-t-[1.5rem] rounded-b-none shadow-volume-panel ring-1 ring-black/[0.04] pt-4 px-3 sm:pt-5 sm:px-5 flex flex-col flex-1 overflow-hidden relative">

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

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchHistory(currentPage, false, true)}
              disabled={isFetchingCount || isLoading || !hubFilter}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20 shadow-sm transition-all duration-300 hover:bg-brand-blue/20 hover:shadow-md hover:-translate-y-0.5 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-sm"
              title="Tính tổng số log và trang"
            >
              {isFetchingCount ? (
                <ArrowsClockwise size={14} weight="bold" className="animate-spin" />
              ) : (
                <Calculator size={14} weight="bold" />
              )}
              <span className="hidden sm:inline">Đếm tổng</span>
            </button>

            <div className="flex bg-black/[0.03] p-1 rounded-lg shadow-input-inner ring-1 ring-black/5 shrink-0">
              <button onClick={() => setViewMode('visual')} className={`px-2 py-1 sm:px-2.5 sm:py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-300 cursor-pointer active:scale-95 ${viewMode === 'visual' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main hover:bg-black/5'}`}>Giao diện</button>
              <button onClick={() => setViewMode('raw')} className={`px-2 py-1 sm:px-2.5 sm:py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-300 cursor-pointer active:scale-95 ${viewMode === 'raw' ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main hover:bg-black/5'}`}>JSON</button>
            </div>

            <button onClick={showComingSoon} className="group flex items-center justify-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2 text-[10px] font-bold uppercase tracking-[0.15em] rounded-lg bg-surface-input ring-1 ring-inset ring-black/5 text-text-main shadow-sm transition-all duration-300 hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer">
              <span className="hidden sm:inline">Xuất Nhật ký</span>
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
          className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-t-[1.25rem] rounded-b-none p-3 pb-16 sm:p-5 sm:pb-16 font-mono text-[13px] leading-[1.8] overflow-y-auto relative scroll-smooth"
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
                        <div className="flex flex-row md:flex-col items-center md:items-start gap-3 md:gap-2 w-full md:w-48 lg:w-56 shrink-0 md:border-r border-black/5 pr-3">
                          <span className="text-slate-500 font-medium text-[11px] md:text-xs tracking-wide">{time}</span>
                          {(() => {
                            const isHub = item.deviceHubId != null;
                            const rawIdentity = isHub ? (item.hubName || item.iotDeviceId) : item.iotDeviceId;
                            const identityColorClass = isHub ? 'text-indigo-600 bg-indigo-50/80 ring-indigo-200/60' : 'text-emerald-600 bg-emerald-50/80 ring-emerald-200/60';
                            return (
                              <span className={`${identityColorClass} font-bold text-[10px] md:text-[11px] px-2.5 py-1 rounded-md ring-1 truncate max-w-full tracking-wide shadow-2xs`} title={rawIdentity}>
                                {rawIdentity}
                              </span>
                            );
                          })()}

                          {item.code !== undefined && item.code !== null && (() => {
                            const codeTrans = translateTelemetryCode(item.code);
                            return (
                              <span className={`text-[10px] md:text-[11px] px-2.5 py-1 rounded-md truncate max-w-full shadow-2xs ${codeTrans.colorClass}`} title={codeTrans.label}>
                                {item.code != null ? `${item.code} - ` : ''}{codeTrans.label}
                              </span>
                            );
                          })()}

                          <span className={`text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1 mt-0.5 ${item.delayMs > 5000 ? 'bg-rose-50/80 text-rose-600 font-bold ring-1 ring-rose-200/60 shadow-2xs' : 'bg-surface-input text-slate-500 font-medium ring-1 ring-black/5 shadow-2xs'}`}>
                            {item.delayMs}ms
                          </span>
                          {item.hasWarning && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 mt-0.5 bg-amber-50/80 text-amber-600 ring-1 ring-amber-200/60 shadow-2xs" title={item.warningMessage}>
                              ⚠️ CẢNH BÁO
                            </span>
                          )}
                        </div>

                        {/* Core JSON Payload */}
                        <div className="flex-1 break-words md:mt-1 text-[11.5px] leading-[1.6]">
                          <span
                            className={`${textClass} cursor-pointer hover:bg-slate-50 hover:shadow-[0_0_0_4px_rgba(248,250,252,1)] active:scale-[0.995] active:bg-slate-100 rounded transition-all duration-200 block`}
                            title="Click để copy chuỗi JSON"
                            onClick={() => {
                              navigator.clipboard.writeText(typeof item.rawPacket === 'string' ? item.rawPacket : JSON.stringify(item.rawPacket, null, 2));
                              showToast("Đã copy chuỗi JSON", "info");
                            }}
                          >
                            {item.rawPacket ? (typeof item.rawPacket === 'string' ? item.rawPacket : JSON.stringify(item.rawPacket).replace(/,/g, ', ').replace(/:/g, ': ')) : ''}
                          </span>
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
                      <span className="text-[10px] font-medium text-text-muted uppercase tracking-widest bg-surface-base px-2">
                        {dateHeaderText}
                      </span>
                      <div className="h-px bg-black/5 flex-1"></div>
                    </div>
                  );
                }

                const codeTrans = translateTelemetryCode(item.code);

                return (
                  <div key={index}>
                    {dateHeader}
                    <div className={`flex flex-col md:flex-row md:items-start gap-4 md:gap-6 py-4 px-5 mb-4 rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 group ${item.isValid === false ? 'ring-rose-200 bg-rose-50/40' : 'ring-black/[0.04] bg-white'} ${isNew ? flashClass : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring'}`}>

                      {/* Time, Network, Code */}
                      <div className="flex flex-col items-start gap-3 w-full md:w-48 lg:w-56 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-4">
                        <div className="flex items-center justify-between w-full md:justify-start md:gap-4">
                          <span className="text-slate-500 font-medium tracking-wide text-sm">{time}</span>
                          {isLag ? (
                            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-rose-50/80 text-rose-600 shadow-sm ring-1 ring-rose-200/60 shrink-0" title={`Độ trễ mạng: ${item.delayMs}ms`}>
                              <WarningCircle size={20} weight="fill" />
                            </span>
                          ) : (
                            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-50/80 text-emerald-600 shadow-sm ring-1 ring-emerald-200/60 shrink-0" title={`Mạng ổn định: ${item.delayMs}ms`}>
                              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"></div>
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] md:text-[11px] tracking-wide px-2.5 py-1 rounded-md max-w-full truncate shadow-2xs ${codeTrans.colorClass}`}>
                          {item.code != null ? `${item.code} - ` : ''}{codeTrans.label}
                        </div>
                        {(() => {
                          const isHub = item.deviceHubId != null;
                          const rawIdentity = isHub ? (item.hubName || item.iotDeviceId) : item.iotDeviceId;
                          const identityColorClass = isHub ? 'text-indigo-600 bg-indigo-50/80 ring-indigo-200/60' : 'text-emerald-600 bg-emerald-50/80 ring-emerald-200/60';
                          return (
                            <div className={`${identityColorClass} font-bold text-[10px] md:text-[11px] px-2.5 py-1 rounded-md ring-1 truncate max-w-full tracking-wide shadow-2xs`} title={rawIdentity}>
                              {rawIdentity}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Payload Details */}
                      <div className="flex flex-col flex-1 gap-3 min-w-0">
                        {item.hasWarning && (
                          <div className="w-full px-3 py-2 bg-amber-50 rounded-lg ring-1 ring-amber-200 shadow-sm flex items-start gap-2.5">
                            <WarningCircle size={16} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
                            <span className="text-xs text-amber-700 font-medium leading-snug tracking-tight">{item.warningMessage || 'Dữ liệu thiếu thông tin tủ.'}</span>
                          </div>
                        )}

                        {item.isValid === false ? (
                          <div className="w-full flex flex-col gap-2">
                            <div className="text-rose-600 font-bold text-sm flex items-center gap-2">
                              <WarningCircle size={18} weight="bold" />
                              Lỗi xử lý gói tin
                            </div>
                            {(item.rawPacket?.error || item.rawPacket?.message) && (
                              <div className="text-rose-700/80 text-xs">{item.rawPacket.error || item.rawPacket.message}</div>
                            )}
                            <div className="bg-rose-950 rounded-xl p-3 mt-1 overflow-x-auto shadow-inner">
                              <pre className="text-[11px] font-mono text-rose-200/90 whitespace-pre-wrap break-all">{item.rawPacket?.rawPayload || JSON.stringify(item.rawPacket, null, 2)}</pre>
                            </div>
                          </div>
                        ) : item.code === 300 || item.code == null ? (
                          <div className="flex flex-col gap-3">
                            {/* VFD (Biến tần) Status Card if present */}
                            {item.vfdData && (
                              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl ring-1 transition-all ${
                                !item.vfdData.IsConnected || (item.vfdData.ErrorCode !== 0 && item.vfdData.ErrorCode !== undefined)
                                  ? 'bg-rose-50/80 ring-rose-200/80 text-rose-800'
                                  : 'bg-emerald-50/60 ring-emerald-200/70 text-emerald-800'
                              }`}>
                                <div className="flex items-center gap-2.5">
                                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${
                                    !item.vfdData.IsConnected || (item.vfdData.ErrorCode !== 0 && item.vfdData.ErrorCode !== undefined)
                                      ? 'bg-rose-100 text-rose-600 ring-1 ring-rose-200'
                                      : 'bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200'
                                  }`}>
                                    <Lightning size={16} weight="fill" />
                                  </div>
                                  <div className="flex flex-col">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-bold font-sans">Biến tần (VFD)</span>
                                      <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shadow-2xs ${
                                        item.vfdData.IsConnected ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200' : 'bg-rose-100 text-rose-700 ring-1 ring-rose-200'
                                      }`}>
                                        {item.vfdData.IsConnected ? 'KẾT NỐI' : 'MẤT KẾT NỐI'}
                                      </span>
                                    </div>
                                    {item.vfdData.Message && (
                                      <span className="text-[11px] font-medium opacity-90 tracking-tight mt-0.5 font-sans">
                                        {item.vfdData.Message}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {item.vfdData.ErrorCode !== undefined && item.vfdData.ErrorCode !== 0 && (
                                  <div className="text-[10px] font-mono font-bold px-2 py-1 rounded-md bg-rose-100 text-rose-700 self-start sm:self-center ring-1 ring-rose-200 shadow-2xs">
                                    Mã lỗi: {item.vfdData.ErrorCode}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Device Data Grid */}
                            <div className="flex flex-wrap gap-2.5">
                              {statusList.length === 0 && !item.vfdData && (
                                <span className="text-text-muted text-sm font-sans italic">Gói tin không chứa thiết bị</span>
                              )}
                              {statusList.filter((d: any) => {
                                if (statusFilter !== 'fault') return true;
                                const s = String(d.Status).toUpperCase();
                                return s === '3' || s === 'ERR' || s === 'FAULT' || s === 'ERROR';
                              }).map((device: any, i: number) => {
                                const s = String(device.Status).toUpperCase();
                                let statusColor = "bg-slate-400";
                                let ringColor = "ring-slate-300";
                                let textColor = "text-text-muted";
                                let glow = "shadow-inner";
                                let bgCard = "bg-surface-input";

                                if (s === '1' || s === 'ON') {
                                  statusColor = "bg-[#10B981]";
                                  ringColor = "ring-[#10B981]/30";
                                  textColor = "text-[#10B981]";
                                  glow = "shadow-[0_0_8px_rgba(16,185,129,0.4)]";
                                  bgCard = "bg-white";
                                } else if (s === '3' || s === 'ERR' || s === 'FAULT' || s === 'ERROR') {
                                  statusColor = "bg-brand-orange";
                                  ringColor = "ring-brand-orange/30";
                                  textColor = "text-brand-orange";
                                  glow = "shadow-[0_0_12px_rgba(253,105,0,0.4)] animate-pulse";
                                  bgCard = "bg-brand-orange/5";
                                }

                                return (
                                  <div key={i} className={`flex items-center gap-2.5 ${bgCard} ring-1 ring-black/[0.04] px-3 py-2 rounded-xl shadow-sm hover:shadow-md transition-all duration-300`}>
                                    <div className={`w-2 h-2 rounded-full ${statusColor} ${ringColor} ring-4 ${glow} shrink-0`}></div>
                                    
                                    {device.DeviceId !== undefined && (
                                      <span className="text-[10px] font-mono font-bold text-slate-400/90 shrink-0" title={`Mã thiết bị: ${device.DeviceId}`}>
                                        #{device.DeviceId}
                                      </span>
                                    )}

                                    <span className="text-[12.5px] font-semibold text-slate-700 font-sans tracking-tight">
                                      {device.DeviceName || `Thiết bị ${device.Index ?? i}`}
                                    </span>

                                    {device.Weight !== undefined && device.Weight !== null && (
                                      <span className="text-[10px] font-mono font-bold bg-amber-50 text-amber-800 ring-1 ring-amber-200/70 px-1.5 py-0.5 rounded-md flex items-center gap-1 shadow-2xs" title={`Khối lượng: ${device.Weight} kg`}>
                                        <Scales size={11} weight="bold" className="text-amber-600" />
                                        {device.Weight} kg
                                      </span>
                                    )}

                                    <span className={`text-[10px] font-bold uppercase tracking-[0.08em] ${textColor} bg-white shadow-sm ring-1 ring-black/5 px-2 py-0.5 rounded-md font-mono shrink-0`}>
                                      {device.Message || device.Status || "N/A"}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : [101, 102, 103, 104, 105, 111, 112, 501, 502, 999].includes(item.code) ? (
                          <div className="text-sm font-medium text-slate-700 bg-slate-50/50 px-4 py-3 rounded-xl ring-1 ring-slate-100 shadow-sm">
                            <div className="text-slate-500 font-bold uppercase tracking-wider text-[10px] mb-2 flex items-center gap-1.5">
                              <ArrowRight size={14} weight="bold" className="text-slate-400" />
                              Nội dung lệnh (Command Payload)
                            </div>
                            {item.rawPacket?.message || item.rawPacket?.command ? (
                              <div className="font-mono text-[13px] bg-white p-2.5 rounded-lg ring-1 ring-black/5 text-slate-700 break-all">
                                {item.rawPacket.message || item.rawPacket.command}
                              </div>
                            ) : (
                              <div className="bg-white p-2 rounded-lg ring-1 ring-black/5">
                                <JsonTreeViewer data={item.rawPacket} />
                              </div>
                            )}
                          </div>
                        ) : (
                          <JsonTreeViewer data={item.rawPacket} />
                        )}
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
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 bg-white/80 backdrop-blur-xl border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.05] rounded-full z-20">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center justify-center w-7 h-7 rounded-full bg-surface-base text-text-main hover:bg-black/5 hover:text-brand-blue disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CaretLeft size={14} weight="bold" />
            </button>

            {(() => {
              const displayTotal = Math.max(totalPages, currentPage + (hasNextPage ? 1 : 0));
              return (
                <div className="flex items-center gap-0.5 mx-1">
                  {getPaginationRange(currentPage, displayTotal).map((page, idx) => (
                    typeof page === 'number' ? (
                      <button
                        key={idx}
                        onClick={() => setCurrentPage(page)}
                        className={`flex items-center justify-center min-w-[28px] h-7 px-1 rounded-full text-[11px] font-bold font-mono transition-all duration-300 active:scale-90 ${currentPage === page
                          ? 'bg-brand-blue text-white shadow-md -translate-y-0.5'
                          : 'text-text-muted hover:bg-black/5 hover:text-text-main hover:-translate-y-0.5'
                          }`}
                      >
                        {page}
                      </button>
                    ) : (
                      <span key={idx} className="flex items-center justify-center min-w-[20px] text-[11px] font-bold font-mono text-text-muted/50">
                        ...
                      </span>
                    )
                  ))}
                </div>
              );
            })()}

            <button
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={!hasNextPage && currentPage >= totalPages}
              className="flex items-center justify-center w-7 h-7 rounded-full bg-surface-base text-text-main hover:bg-black/5 hover:text-brand-blue disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        )}
      </div>

      {/* Mobile Filter Drawer Overlay */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm lg:hidden">
          {/* Dismiss Click Area */}
          <div className="absolute inset-0" onClick={() => setIsFilterDrawerOpen(false)}></div>

          {/* Drawer Sheet */}
          <div className="mobile-filter-sheet w-full bg-white rounded-t-[2rem] p-6 pb-8 shadow-volume-panel z-10 relative flex flex-col gap-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <span className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <Funnel size={16} weight="bold" /> Bộ lọc dữ liệu
              </span>
              <button
                onClick={() => setIsFilterDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-input flex items-center justify-center text-text-muted hover:text-text-main"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {/* Filter Content */}
            <div className="flex flex-col gap-5">
              {/* Dropdown 1: Zone */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-text-muted">Khu vực (Zone)</span>
                <Dropdown
                  options={zones.length > 0 ? zones : [{ value: zoneFilter, label: "Đang tải..." }]}
                  value={zoneFilter}
                  onChange={(val) => { setZoneFilter(val); setCurrentPage(1); }}
                  placeholder="Tất cả"
                  className="w-full"
                />
              </div>

              {/* Dropdown 2: Hub */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-text-muted">Tủ thiết bị</span>
                <Dropdown
                  options={hubs.length > 0 ? [{ value: "", label: "Tất cả" }, ...hubs] : [{ value: hubFilter, label: "Đang tải..." }]}
                  value={hubFilter}
                  onChange={(val) => { setHubFilter(val); setCurrentPage(1); }}
                  placeholder="Tất cả"
                  className="w-full"
                />
              </div>

              {/* Codes & IsValid */}
              <div className="flex flex-col sm:flex-row gap-5">
                <div className="flex flex-col gap-2 flex-1">
                  <span className="text-xs font-bold text-text-muted">Mã log</span>
                  <MultiSelectDropdown
                    options={[
                      { value: "ALL", label: "Tất cả" },
                      { value: 300, label: "300 - Định kỳ (Hub)" },
                      { value: 301, label: "301 - Định kỳ (Cảm biến)" },
                      { value: 101, label: "101 - Điều khiển Bật/Tắt" },
                      { value: 102, label: "102 - Tạo lịch trình" },
                      { value: 103, label: "103 - Sửa lịch trình" },
                      { value: 104, label: "104 - Xóa lịch trình" },
                      { value: 105, label: "105 - Lưu & chạy lịch" },
                      { value: 111, label: "111 - Tạm dừng lịch" },
                      { value: 112, label: "112 - Tiếp tục lịch" },
                      { value: 114, label: "114 - Phản hồi lệnh (Feeder)" },
                      { value: 115, label: "115 - Phản hồi lệnh (AirBlower)" },
                      { value: 501, label: "501 - Cập nhật OTA" },
                      { value: 502, label: "502 - Kiểm tra phiên bản" },
                      { value: 999, label: "999 - Code 999" }
                    ]}
                    values={codesFilter.length === 0 ? ["ALL"] : codesFilter}
                    onChange={(val) => {
                      let newValues = val;
                      if (val.includes("ALL") && !codesFilter.includes("ALL")) {
                        newValues = [];
                      } else if (val.includes("ALL") && val.length > 1) {
                        newValues = val.filter(v => v !== "ALL");
                      } else if (val.length === 0) {
                        newValues = [];
                      }
                      setCodesFilter(newValues as (string | number)[]);
                      setCurrentPage(1);
                    }}
                    placeholder="Tất cả"
                    className="w-full"
                  />
                </div>
                <div className="flex flex-col gap-2 flex-1">
                  <span className="text-xs font-bold text-text-muted">Trạng thái gói tin</span>
                  <Dropdown
                    options={[
                      { value: "all", label: "Tất cả" },
                      { value: "true", label: "Hợp lệ" },
                      { value: "false", label: "Lỗi gói tin" }
                    ]}
                    value={isValidFilter}
                    onChange={(val: any) => { setIsValidFilter(val); setCurrentPage(1); }}
                    placeholder="Tất cả"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Keyword Search */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-text-muted">Tìm kiếm từ khóa</span>
                <div className="flex items-center bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2.5">
                  <input
                    type="text"
                    placeholder="Tên, mã, ID..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className="bg-transparent text-sm font-bold text-text-main focus:outline-none w-full placeholder:text-text-muted/40"
                  />
                  {keyword && (
                    <button onClick={() => setKeyword("")} className="text-text-muted hover:text-text-main ml-2">
                      <X size={14} weight="bold" />
                    </button>
                  )}
                </div>
              </div>

              {/* Date Pickers */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-text-muted">Khoảng thời gian</span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2.5">
                    <DateTimePicker
                      value={startDateFilter}
                      onChange={(val) => { setStartDateFilter(val); setCurrentPage(1); }}
                      placeholder="Từ ngày"
                    />
                  </div>
                  <span className="text-text-muted/40 self-center hidden sm:inline">-</span>
                  <div className="flex-1 bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2.5">
                    <DateTimePicker
                      value={endDateFilter}
                      onChange={(val) => { setEndDateFilter(val); setCurrentPage(1); }}
                      placeholder="Đến ngày"
                    />
                  </div>
                </div>
                {(startDateFilter || endDateFilter) && (
                  <button
                    onClick={() => {
                      setStartDateFilter('');
                      setEndDateFilter('');
                      setCurrentPage(1);
                    }}
                    className="text-brand-orange hover:text-brand-orange/80 transition-colors flex items-center justify-center gap-1 bg-brand-orange/10 py-2.5 rounded-xl text-xs font-bold w-full mt-1"
                  >
                    <X size={12} weight="bold" /> Xóa bộ lọc thời gian
                  </button>
                )}
              </div>
            </div>

            {/* Apply Button */}
            <button
              onClick={() => setIsFilterDrawerOpen(false)}
              className="w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3.5 px-4 rounded-xl shadow-volume-btn flex items-center justify-center gap-2 mt-4"
            >
              Áp dụng bộ lọc
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

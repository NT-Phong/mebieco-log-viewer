import { X, Funnel, ArrowsClockwise, WarningCircle, CaretLeft, CaretRight, Calculator, Lightning, LightningSlash } from "@phosphor-icons/react";
import { useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useSessionStorage } from "../hooks/useSessionStorage";
import { telemetryApi, type WarningHistoryItem } from "../api/telemetryApi";
import { getMyZones, getPondsByZone } from "../api/zoneApi";
import Dropdown, { type DropdownOption } from "../components/ui/Dropdown";
import MultiSelectDropdown from "../components/ui/MultiSelectDropdown";
import JsonTreeViewer from "../components/ui/JsonTreeViewer";
import { useToast } from "../contexts/ToastContext";
import { getMains220, parseTelemetryPayload, translateTelemetryCode, WARNING_CODE_OPTIONS } from "../lib/telemetryHelpers";

gsap.registerPlugin(useGSAP);

const PAGE_SIZE = 50;
const POLLING_MS = 10000;
const LAG_MS = 5000;
const ALL_CODES = WARNING_CODE_OPTIONS.map(o => o.value).filter((v): v is number => typeof v === 'number');

interface HistoryResult {
  key: string;
  items: WarningHistoryItem[];
  hasNextPage: boolean;
  newIds: string[];
  error: string | null;
}

const getItemId = (item: WarningHistoryItem) => `${item.deviceId}-${item.timestamp}-${item.receivedAt}`;

const getPaginationRange = (current: number, total: number) => {
  const pages = [...new Set([1, current - 1, current, current + 1, total])].filter(p => p >= 1 && p <= total);
  const range: (number | string)[] = [];
  pages.forEach((page, i) => {
    const gap = i > 0 ? page - pages[i - 1] : 1;
    if (gap === 2) range.push(page - 1);
    else if (gap > 2) range.push('...');
    range.push(page);
  });
  return range;
};

export default function WarningDeviceLogs() {
  const containerRef = useRef<HTMLDivElement>(null);
  const logsContainerRef = useRef<HTMLDivElement>(null);
  const freezeTimeRef = useRef<string | undefined>(undefined);
  const { showToast } = useToast();

  const [zoneFilter, setZoneFilter] = useSessionStorage("wd_zoneFilter", "");
  const [pondFilter, setPondFilter] = useSessionStorage("wd_pondFilter", "");
  const [codesFilter, setCodesFilter] = useSessionStorage<(string | number)[]>("wd_codesFilter", []);
  const [currentPage, setCurrentPage] = useSessionStorage("wd_currentPage", 1);
  const [viewMode, setViewMode] = useSessionStorage<'visual' | 'raw'>("wd_viewMode", 'raw');

  const [zones, setZones] = useState<DropdownOption[] | null>(null);
  const [zonesError, setZonesError] = useState(false);
  const [ponds, setPonds] = useState<{ zoneId: string; options: DropdownOption[] } | null>(null);
  const [result, setResult] = useState<HistoryResult | null>(null);
  const [count, setCount] = useState<{ scope: string; total: number; pages: number } | null>(null);
  const [isFetchingCount, setIsFetchingCount] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Fall back to the first zone when the saved one is not available to this user
  const zoneId = zones?.some(z => z.value === zoneFilter) ? zoneFilter : (zones?.[0]?.value ?? "");
  const isPondsReady = ponds?.zoneId === zoneId;

  const scope = `${zoneId}|${codesFilter.join(',')}`;
  const requestKey = `${scope}|${currentPage}|${refreshTick}`;
  const isLoading = zoneId ? result?.key !== requestKey : (zones === null && !zonesError);
  const items = result?.items ?? [];
  const hasNextPage = result?.hasNextPage ?? false;
  const exactCount = count?.scope === scope ? count : null;
  const totalPages = exactCount?.pages ?? 1;
  const activeFilterCount = (pondFilter ? 1 : 0) + (codesFilter.length > 0 ? 1 : 0);

  useEffect(() => {
    getMyZones()
      .then(data => setZones(data.map(z => ({ value: z.id, label: z.name }))))
      .catch(error => {
        console.error("Failed to fetch zones", error);
        setZonesError(true);
      });
  }, []);

  useEffect(() => {
    if (!zoneId) return;
    let cancelled = false;
    getPondsByZone(zoneId).then(data => {
      if (!cancelled) setPonds({ zoneId, options: data.map(p => ({ value: p.id, label: p.name })) });
    });
    return () => { cancelled = true; };
  }, [zoneId]);

  // Load the page, then poll it while the user is at the top of page 1.
  // The pond is not sent: code 103 is the power of the whole farm, so every pond shows all of them.
  useEffect(() => {
    if (!zoneId) return;
    let cancelled = false;

    const load = async (isPolling: boolean) => {
      try {
        const data = await telemetryApi.getWarningHistory({
          zoneId,
          codes: codesFilter.length > 0 ? codesFilter.map(Number) : ALL_CODES,
          page: currentPage,
          pageSize: PAGE_SIZE,
          orderBy: 'receivedAt desc',
          // Keep older pages stable while new packets arrive
          endTime: currentPage > 1 ? freezeTimeRef.current : undefined
        });
        if (cancelled) return;

        if (currentPage === 1) freezeTimeRef.current = new Date().toISOString();
        setResult(prev => {
          const prevIds = isPolling && prev?.key === requestKey && !prev.error ? new Set(prev.items.map(getItemId)) : null;
          return {
            key: requestKey,
            items: data.items,
            hasNextPage: data.hasNextPage,
            newIds: prevIds ? data.items.map(getItemId).filter(id => !prevIds.has(id)) : [],
            error: null
          };
        });
      } catch (error: any) {
        if (cancelled) return;
        console.error("Failed to fetch warning cabinet history", error);
        if (isPolling) return;
        setResult({
          key: requestKey,
          items: [],
          hasNextPage: false,
          newIds: [],
          error: error.response?.status === 403
            ? "Bạn không có quyền xem log tủ cảnh báo của Zone này."
            : "Không tải được log tủ cảnh báo. Vui lòng bấm làm mới để thử lại."
        });
      }
    };

    load(false);
    const interval = currentPage === 1
      ? setInterval(() => {
        if ((logsContainerRef.current?.scrollTop ?? 0) <= 50) load(true);
      }, POLLING_MS)
      : undefined;

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [zoneId, codesFilter, currentPage, requestKey]);

  const fetchCount = async () => {
    setIsFetchingCount(true);
    try {
      const data = await telemetryApi.getWarningHistory({
        zoneId,
        codes: codesFilter.length > 0 ? codesFilter.map(Number) : ALL_CODES,
        page: 1,
        pageSize: PAGE_SIZE,
        orderBy: 'receivedAt desc',
        includeTotalCount: true
      });
      setCount({ scope, total: data.totalCount ?? 0, pages: data.totalPages || 1 });
    } catch (error) {
      console.error("Failed to count warning cabinet history", error);
      showToast("Không đếm được tổng số log.", "error");
    } finally {
      setIsFetchingCount(false);
    }
  };

  const handleCodesChange = (values: (string | number)[]) => {
    const pickedAll = values.includes("ALL") && codesFilter.length > 0;
    setCodesFilter(pickedAll ? [] : values.filter(v => v !== "ALL"));
    setCurrentPage(1);
  };

  const copyPacket = (packet: unknown) => {
    navigator.clipboard.writeText(typeof packet === 'string' ? packet : JSON.stringify(packet, null, 2));
    showToast("Đã copy chuỗi JSON", "info");
  };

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

    gsap.to(".live-pulse", {
      opacity: 0.3,
      scale: 0.8,
      duration: 0.8,
      yoyo: true,
      repeat: -1,
      ease: "power1.inOut"
    });
  }, { scope: containerRef });

  const renderVisualPacket = (item: WarningHistoryItem, packet: any) => {
    if (item.isValid === false) {
      return (
        <div className="w-full flex flex-col gap-2">
          <div className="text-rose-600 font-bold text-sm flex items-center gap-2">
            <WarningCircle size={18} weight="bold" />
            Lỗi xử lý gói tin
          </div>
          {(packet?.error || packet?.message) && (
            <div className="text-rose-700/80 text-xs">{packet.error || packet.message}</div>
          )}
          <div className="bg-rose-950 rounded-xl p-3 mt-1 overflow-x-auto shadow-inner">
            <pre className="text-[11px] font-mono text-rose-200/90 whitespace-pre-wrap break-all">{packet?.rawPayload || JSON.stringify(packet, null, 2)}</pre>
          </div>
        </div>
      );
    }

    const hasPower = item.code === 103 ? getMains220(packet) : null;
    if (hasPower === null) return <JsonTreeViewer data={packet} />;

    return (
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl ring-1 shadow-sm text-sm font-bold ${hasPower ? 'bg-emerald-50/80 text-emerald-700 ring-emerald-200/60' : 'bg-rose-50/80 text-rose-600 ring-rose-200/60'}`}>
        {hasPower ? <Lightning size={18} weight="fill" /> : <LightningSlash size={18} weight="fill" />}
        {hasPower ? 'Có điện lưới 220V' : 'Mất điện lưới 220V'}
      </div>
    );
  };

  const renderLogs = () => {
    let lastDateStr = '';
    return items.map(item => {
      const id = getItemId(item);
      const packet = parseTelemetryPayload(item.data).raw;
      const logDate = new Date(item.timestamp || item.receivedAt);
      const isLag = item.delayMilliseconds > LAG_MS;
      const isInvalid = item.isValid === false;
      const codeTrans = translateTelemetryCode(item.code);
      const identity = item.deviceHubName || item.hubIotDeviceId;

      const currentDateStr = logDate.toLocaleDateString('vi-VN');
      const isNewDate = currentDateStr !== lastDateStr;
      lastDateStr = currentDateStr;
      const isToday = new Date().toLocaleDateString('vi-VN') === currentDateStr;

      const motionClass = result?.newIds.includes(id)
        ? (isLag ? 'animate-log-flash-error' : 'animate-log-flash')
        : 'hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 ease-spring';

      return (
        <div key={id}>
          {isNewDate && (
            <div className="flex items-center gap-4 my-6 first:mt-2 w-full">
              <div className="h-px bg-black/5 flex-1"></div>
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest bg-surface-base px-2">
                {isToday ? `Hôm nay (${currentDateStr})` : currentDateStr}
              </span>
              <div className="h-px bg-black/5 flex-1"></div>
            </div>
          )}

          <div className={`flex flex-col md:flex-row md:items-start gap-4 mb-4 p-4 rounded-[1rem] shadow-[0_4px_20px_rgba(0,0,0,0.03)] ring-1 ${isInvalid ? 'ring-rose-200 bg-rose-50/40' : 'ring-black/[0.04] bg-white'} ${motionClass}`}>
            {/* Metadata Column */}
            <div className="flex flex-row flex-wrap md:flex-col items-center md:items-start gap-2 w-full md:w-48 lg:w-56 shrink-0 border-b md:border-b-0 md:border-r border-black/5 pb-3 md:pb-0 md:pr-3">
              <span className="text-slate-500 font-medium text-[11px] md:text-xs tracking-wide">{logDate.toLocaleTimeString('vi-VN')}</span>
              <span className="text-indigo-600 bg-indigo-50/80 ring-indigo-200/60 font-bold text-[10px] md:text-[11px] px-2.5 py-1 rounded-md ring-1 truncate max-w-full tracking-wide shadow-2xs" title={`${identity} • ${item.hubIotDeviceId}`}>
                {identity}
              </span>
              <span className={`text-[10px] md:text-[11px] px-2.5 py-1 rounded-md truncate max-w-full shadow-2xs ${codeTrans.colorClass}`} title={codeTrans.label}>
                {item.code != null ? `${item.code} - ` : ''}{codeTrans.label}
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md ${isLag ? 'bg-rose-50/80 text-rose-600 font-bold ring-1 ring-rose-200/60 shadow-2xs' : 'bg-surface-input text-slate-500 font-medium ring-1 ring-black/5 shadow-2xs'}`} title="Độ trễ mạng">
                {item.delayMilliseconds}ms
              </span>
            </div>

            {/* Payload */}
            <div className="flex-1 min-w-0">
              {viewMode === 'visual' ? renderVisualPacket(item, packet) : (
                <button
                  type="button"
                  onClick={() => copyPacket(packet)}
                  title="Click để copy chuỗi JSON"
                  className="w-full text-left break-words md:mt-1 text-[11.5px] leading-[1.6] text-slate-600 font-medium cursor-pointer hover:bg-slate-50 active:scale-[0.995] active:bg-slate-100 rounded transition-all duration-200"
                >
                  {typeof packet === 'string' ? packet : JSON.stringify(packet).replace(/,/g, ', ').replace(/:/g, ': ')}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    });
  };

  const message = zonesError
    ? "Không tải được danh sách Zone. Vui lòng tải lại trang."
    : !zoneId
      ? "Không có Zone nào để hiển thị."
      : result?.error ?? (items.length === 0 ? "Chưa có gói tin nào từ tủ cảnh báo trong Zone này." : null);

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-5 relative z-10">

      {/* Filter HUD */}
      <div className="reveal-filter bg-surface-panel rounded-2xl shadow-sm ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1">
            <span className={`text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] mr-1 md:mr-3 flex items-center gap-1.5 md:gap-2 shrink-0 relative ${activeFilterCount > 0 ? 'text-brand-blue' : 'text-text-muted'}`}>
              <Funnel size={14} weight="bold" /> Lọc
              {activeFilterCount > 0 && (
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
                  {activeFilterCount}
                </span>
              )}
            </span>

            <Dropdown
              label="Zone:"
              options={zones ?? []}
              value={zoneId}
              onChange={(val) => { setZoneFilter(val); setPondFilter(""); setCurrentPage(1); }}
              placeholder={zones === null && !zonesError ? "Đang tải..." : "-- Chọn --"}
            />

            <Dropdown
              label="Ao:"
              options={isPondsReady ? [{ value: "", label: "Tất cả" }, ...ponds.options] : [{ value: pondFilter, label: "Đang tải..." }]}
              value={pondFilter}
              onChange={(val) => { setPondFilter(val); setCurrentPage(1); }}
              placeholder="Tất cả"
            />

            <MultiSelectDropdown
              label="Mã log:"
              options={WARNING_CODE_OPTIONS}
              values={codesFilter.length === 0 ? ["ALL"] : codesFilter}
              onChange={handleCodesChange}
              placeholder="Tất cả"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeFilterCount > 0 && (
              <button
                onClick={() => { setPondFilter(""); setCodesFilter([]); setCurrentPage(1); }}
                className="flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 active:translate-y-0"
                title="Xóa tất cả bộ lọc"
              >
                <X size={14} weight="bold" /> Xóa lọc
              </button>
            )}
            <button
              onClick={() => { setCurrentPage(1); setRefreshTick(t => t + 1); }}
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group"
              title="Làm mới"
            >
              <ArrowsClockwise size={16} weight="bold" className="group-hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
        </div>
      </div>

      {/* Log Viewer */}
      <div className="reveal-log bg-surface-panel rounded-t-[1.5rem] rounded-b-none shadow-volume-panel ring-1 ring-black/[0.04] pt-4 px-3 sm:pt-5 sm:px-5 flex flex-col flex-1 overflow-hidden relative">

        <div className="px-2 py-1 flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="live-pulse w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
              <span className={`font-mono text-[10px] uppercase tracking-[0.15em] font-bold text-text-muted ${exactCount ? 'hidden md:inline' : ''}`}>Live.stream_01</span>
            </div>
            {exactCount && (
              <span className="whitespace-nowrap text-text-muted font-mono text-[10px] tracking-widest md:border-l border-black/5 md:pl-4">
                <strong className="text-brand-blue text-[12px] mr-1">{exactCount.total}</strong> LOG
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchCount}
              disabled={isFetchingCount || isLoading || !zoneId}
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
              {([['visual', 'Giao diện'], ['raw', 'JSON']] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-2 py-1 sm:px-2.5 sm:py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-300 cursor-pointer active:scale-95 ${viewMode === mode ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-text-main ring-1 ring-black/5' : 'text-text-muted hover:text-text-main hover:bg-black/5'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          ref={logsContainerRef}
          className="flex-1 bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-t-[1.25rem] rounded-b-none p-3 pb-16 sm:p-5 sm:pb-16 font-mono text-[13px] leading-[1.8] overflow-y-auto relative scroll-smooth"
        >
          {isLoading ? (
            <div className="flex flex-col gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6 py-4 px-5 bg-white/40 rounded-[1rem] ring-1 ring-black/[0.03] animate-pulse">
                  <div className="h-4 w-32 bg-black/5 rounded shrink-0"></div>
                  <div className="h-8 flex-1 bg-black/5 rounded-xl"></div>
                </div>
              ))}
            </div>
          ) : message ? (
            <div className="flex flex-col justify-center items-center text-center h-full text-text-muted font-medium text-sm">
              <span>{message}</span>
            </div>
          ) : renderLogs()}
        </div>

        {/* Floating Pagination */}
        {!isLoading && (items.length > 0 || currentPage > 1) && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 bg-white/80 backdrop-blur-xl border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.05] rounded-full z-20">
            <button
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
              title="Trang trước"
              className="flex items-center justify-center w-7 h-7 rounded-full bg-surface-base text-text-main hover:bg-black/5 hover:text-brand-blue disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <CaretLeft size={14} weight="bold" />
            </button>

            <div className="flex items-center gap-0.5 mx-1">
              {getPaginationRange(currentPage, Math.max(totalPages, currentPage + (hasNextPage ? 1 : 0))).map((page, idx) => (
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

            <button
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={!hasNextPage}
              title="Trang sau"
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

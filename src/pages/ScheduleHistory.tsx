import { useState, useRef, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSessionStorage } from '../hooks/useSessionStorage';
import { scheduleApi } from '../api/scheduleApi';
import { getMyZones } from '../api/zoneApi';
import { telemetryApi } from '../api/telemetryApi';
import { deviceApi } from '../api/deviceApi';
import type { DeviceScheduleHistoryItem, ScheduleHistoryPage } from '../types/schedule';
import {
  getScheduleStatusInfo,
  parseWeekdaysBitmask,
  formatWallClockDateTime,
  formatDurationSeconds,
  getScheduleTypeBadge,
  translateDeviceAction,
  formatSlotIndex,
  isOvernightSchedule,
  getEffectiveRunSeconds
} from '../lib/scheduleHelpers';
import { ScheduleDetailDrawer } from '../components/ui/ScheduleDetailDrawer';
import { ScheduleTimelineVisualizer } from '../components/ui/ScheduleTimelineVisualizer';
import { ZoneSelectionModal } from '../components/ui/ZoneSelectionModal';
import Dropdown from '../components/ui/Dropdown';
import DeviceCombobox, { type DeviceOption } from '../components/ui/DeviceCombobox';
import { DateTimePicker } from '../components/DateTimePicker';
import { useToast } from '../contexts/ToastContext';
import {
  ArrowsClockwise,
  X,
  CaretLeft,
  CaretRight,
  CaretDown,
  WarningCircle,
  Table,
  ChartBar,
  CalendarBlank,
  Eye,
  MagnifyingGlass,
  Cpu,
  MapPin,
  Funnel
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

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

export default function ScheduleHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();

  // Filters State (Mặc định includeDeleted = false để tránh loãng dữ liệu)
  const [deviceId, setDeviceId] = useSessionStorage('sch_deviceId', searchParams.get('deviceId') || '');
  const [inputDeviceId, setInputDeviceId] = useState(deviceId);
  const [zoneFilter, setZoneFilter] = useSessionStorage('sch_zoneFilter', searchParams.get('zone') || '');
  const [hubFilter, setHubFilter] = useSessionStorage('sch_hubFilter', searchParams.get('hub') || '');
  const [fromDate, setFromDate] = useSessionStorage('sch_fromDate', searchParams.get('from') || '');
  const [toDate, setToDate] = useSessionStorage('sch_toDate', searchParams.get('to') || '');
  const [includeDeleted, setIncludeDeleted] = useSessionStorage('sch_includeDeleted', searchParams.get('deleted') === 'true');
  const [statusFilter, setStatusFilter] = useSessionStorage('sch_statusFilter', searchParams.get('status') || 'all');
  const [typeFilter, setTypeFilter] = useSessionStorage('sch_typeFilter', searchParams.get('type') || 'all');
  const [keyword, setKeyword] = useSessionStorage('sch_keyword', searchParams.get('q') || '');
  const [debouncedKeyword, setDebouncedKeyword] = useSessionStorage('sch_debouncedKeyword', searchParams.get('q') || '');

  const [currentPage, setCurrentPage] = useSessionStorage('sch_currentPage', Number(searchParams.get('page')) || 1);
  const [pageSize, setPageSize] = useSessionStorage('sch_pageSize', Number(searchParams.get('pageSize')) || 50);
  const [viewMode, setViewMode] = useSessionStorage<'table' | 'timeline'>('sch_viewMode', (searchParams.get('view') as any) || 'table');

  // UI & Data State
  const [data, setData] = useState<ScheduleHistoryPage | null>(null);
  const [newScheduleKeys, setNewScheduleKeys] = useState<string[]>([]);
  const previousItemsRef = useRef<DeviceScheduleHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFetchingHubs, setIsFetchingHubs] = useState(false);
  const [isFetchingDevices, setIsFetchingDevices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<DeviceScheduleHistoryItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isZoneModalOpen, setIsZoneModalOpen] = useState(false);
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [isFilterFullyExpanded, setIsFilterFullyExpanded] = useState(false);

  useEffect(() => {
    if (isFilterExpanded) {
      const timer = setTimeout(() => setIsFilterFullyExpanded(true), 500);
      return () => clearTimeout(timer);
    } else {
      setIsFilterFullyExpanded(false);
    }
  }, [isFilterExpanded]);

  // Dropdown lists
  const [zones, setZones] = useState<{ value: string; label: string }[]>([]);
  const [hubs, setHubs] = useState<DeviceOption[]>([]);
  const [devices, setDevices] = useState<DeviceOption[]>([]);

  // Debounce search keyword
  useEffect(() => {
    const timer = setTimeout(() => {
      if (keyword !== debouncedKeyword) {
        setDebouncedKeyword(keyword);
        setCurrentPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [keyword, debouncedKeyword]);

  // Sync state to URL search parameters
  useEffect(() => {
    const params = new URLSearchParams();
    if (deviceId) params.set('deviceId', deviceId);
    if (zoneFilter) params.set('zone', zoneFilter);
    if (hubFilter) params.set('hub', hubFilter);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    if (!includeDeleted) params.set('deleted', 'false');
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (debouncedKeyword) params.set('q', debouncedKeyword);
    if (currentPage > 1) params.set('page', currentPage.toString());
    if (pageSize !== 50) params.set('pageSize', pageSize.toString());
    if (viewMode !== 'table') params.set('view', viewMode);

    setSearchParams(params, { replace: true });
  }, [
    deviceId, zoneFilter, hubFilter, fromDate, toDate, includeDeleted,
    statusFilter, typeFilter, debouncedKeyword, currentPage, pageSize, viewMode, setSearchParams
  ]);

  // Keyboard shortcut: '/' to focus search, 'Escape' to clear/close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder*="Tìm"]') as HTMLInputElement;
        if (searchInput) {
          setTimeout(() => searchInput.focus(), 80);
        }
      } else if (e.key === 'Escape') {
        const active = document.activeElement as HTMLElement;
        if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
          active.blur();
        } else {
          setIsDrawerOpen(false);
          setIsZoneModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Fetch Zones on Mount: If no zone is selected in cache/URL, prompt Zone Selection Modal
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const z = await getMyZones();
        const mapped = z.map(item => ({ value: item.id, label: item.name }));
        setZones(mapped);

        // Prompt Zone Selection Modal immediately if no zone is cached/selected
        if (!zoneFilter) {
          setIsZoneModalOpen(true);
        }
      } catch (err) {
        console.error('Failed to load zones:', err);
      }
    };
    fetchZones();
  }, []);

  // 2. Fetch Hubs when Zone changes
  useEffect(() => {
    let isMounted = true;
    const fetchHubs = async () => {
      if (!zoneFilter) {
        setHubs([]);
        setHubFilter('');
        setDevices([]);
        setDeviceId('');
        setInputDeviceId('');
        return;
      }

      setIsFetchingHubs(true);
      try {
        const h = await telemetryApi.getDeviceHubs(zoneFilter, undefined);
        if (Array.isArray(h) && isMounted) {
          const mapped: DeviceOption[] = h.map((item: any) => ({
            value: item.id,
            label: item.name,
            serial: item.deviceId ? item.deviceId.trim() : undefined,
            zoneName: item.zoneName || undefined,
            isOnline: item.isOnline
          }));
          setHubs(mapped);

          // If current hubFilter is no longer valid in new zone, reset it
          const currentExists = mapped.some(item => item.value === hubFilter);
          if (!currentExists) {
            setHubFilter('');
            setDevices([]);
            setDeviceId('');
            setInputDeviceId('');
          }
        }
      } catch (err) {
        console.error('Failed to load hubs:', err);
      } finally {
        if (isMounted) setIsFetchingHubs(false);
      }
    };
    fetchHubs();
    return () => {
      isMounted = false;
    };
  }, [zoneFilter]);

  // 3. Fetch Devices when Hub changes
  useEffect(() => {
    let isMounted = true;
    const fetchDevices = async () => {
      if (!hubFilter) {
        setDevices([]);
        setDeviceId('');
        setInputDeviceId('');
        return;
      }

      setIsFetchingDevices(true);
      try {
        const rawDevices = await deviceApi.getDevices({
          deviceHubId: hubFilter,
          zoneId: zoneFilter || undefined
        });

        if (isMounted) {
          const currentHub = hubs.find(h => h.value === hubFilter);
          const targetHubId = hubFilter.toLowerCase().trim();
          const targetHubName = (currentHub?.label || '').toLowerCase().trim();

          // Strict in-memory filtering: ONLY include devices that belong to the selected cabinet (Hub)
          let hubDevices: any[] = [];
          if (Array.isArray(rawDevices) && rawDevices.length > 0) {
            hubDevices = rawDevices.filter((d: any) => {
              const dHubId = (d.deviceHubId || d.hubId || d.DeviceHubId || d.deviceHub?.id || '').toString().toLowerCase().trim();
              if (dHubId && dHubId === targetHubId) return true;

              const dHubName = (d.deviceHubName || d.DeviceHubName || d.deviceHub?.name || '').toString().toLowerCase().trim();
              if (dHubName && targetHubName && (dHubName === targetHubName || targetHubName.includes(dHubName) || dHubName.includes(targetHubName))) {
                return true;
              }

              return false;
            });
          }

          if (hubDevices.length > 0) {
            const mapped: DeviceOption[] = hubDevices.map((d: any) => ({
              value: d.id,
              label: d.name || d.deviceName || d.deviceId || 'Thiết bị',
              serial: d.deviceCode || d.deviceId || undefined,
              isOnline: d.isOnline
            }));
            setDevices(mapped);

            // If current deviceId is not in mapped list, auto-select the first device of this hub
            const currentExists = mapped.some(item => item.value === deviceId);
            if (!deviceId || !currentExists) {
              const firstDeviceId = mapped[0].value;
              setDeviceId(firstDeviceId);
              setInputDeviceId(firstDeviceId);
              setCurrentPage(1);
            }
          } else {
            // Fallback: If no sub-devices found under this hub, allow selecting the Hub itself as the target
            const fallbackOption: DeviceOption = {
              value: hubFilter,
              label: currentHub?.label || 'Tủ điều khiển chính',
              serial: currentHub?.serial
            };
            setDevices([fallbackOption]);
            setDeviceId(hubFilter);
            setInputDeviceId(hubFilter);
            setCurrentPage(1);
          }
        }
      } catch (err) {
        console.error('Failed to load devices:', err);
      } finally {
        if (isMounted) setIsFetchingDevices(false);
      }
    };

    fetchDevices();
    return () => {
      isMounted = false;
    };
  }, [hubFilter, hubs, zoneFilter]);

  // Main Data Fetching
  const fetchScheduleHistory = async (showLoadingIndicator = true) => {
    if (!deviceId || deviceId.trim() === '') {
      setData(null);
      setError(null);
      return;
    }

    if (showLoadingIndicator) setIsLoading(true);
    setError(null);

    try {
      const res = await scheduleApi.getScheduleHistory(deviceId.trim(), {
        page: currentPage,
        pageSize,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        includeDeleted
      });

      if (res && res.items) {
        const getItemKey = (item: DeviceScheduleHistoryItem) =>
          `${item.scheduleId}-${item.scheduleTimeId}-${item.occurrenceId || item.occurrenceStartAt || item.startTime || ''}`;

        if (previousItemsRef.current.length > 0) {
          const prevKeySet = new Set(previousItemsRef.current.map(getItemKey));
          const newlyAdded = res.items.filter(item => !prevKeySet.has(getItemKey(item)));

          if (newlyAdded.length > 0) {
            const newKeys = newlyAdded.map(getItemKey);
            setNewScheduleKeys(prev => [...prev, ...newKeys]);

            setTimeout(() => {
              setNewScheduleKeys(prev => prev.filter(k => !newKeys.includes(k)));
            }, 10000);
          }
        }

        previousItemsRef.current = res.items;
      }

      setData(res);
      setError(null);
    } catch (err: any) {
      console.error('Failed to fetch schedule history:', err);
      const msg = err.response?.data?.message || err.message || 'Không thể tải lịch sử lịch trình.';
      setError(msg);
      setData(null);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchScheduleHistory();
  }, [deviceId, currentPage, pageSize, fromDate, toDate, includeDeleted]);

  // Auto-Polling: Tự động nạp dữ liệu mới định kỳ mỗi 10 giây (chạy nền không block UI)
  useEffect(() => {
    if (!deviceId || deviceId.trim() === '') return;

    const interval = setInterval(() => {
      fetchScheduleHistory(false);
    }, 10000);

    return () => clearInterval(interval);
  }, [deviceId, currentPage, pageSize, fromDate, toDate, includeDeleted]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchScheduleHistory(false);

    // Stagger wave animation on refreshed table rows
    gsap.fromTo(
      '.schedule-table-row',
      { opacity: 0.5, y: 4 },
      { opacity: 1, y: 0, duration: 0.35, stagger: 0.02, ease: 'power2.out', clearProps: 'all' }
    );
  };

  // GSAP Animations with standard timeline and live pulse
  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      '.reveal-filter',
      { y: -10, opacity: 0, filter: 'blur(5px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out', clearProps: 'all' },
      0.2
    );

    tl.fromTo(
      '.reveal-log',
      { y: 40, opacity: 0, filter: 'blur(12px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out', clearProps: 'all' },
      '-=0.6'
    );

    // Live pulse animation for running/live status
    gsap.to('.live-pulse', {
      opacity: 0.3,
      scale: 0.8,
      duration: 0.8,
      yoyo: true,
      repeat: -1,
      ease: 'power1.inOut'
    });
  }, { scope: containerRef });

  // Filter items in memory by keyword, status, scheduleType
  const filteredItems = useMemo(() => {
    if (!data || !data.items) return [];

    return data.items.filter(item => {
      const statusInfo = getScheduleStatusInfo(item);
      const isDeleted = item.isScheduleDeleted || item.isScheduleTimeDeleted || item.isOccurrenceDeleted;

      // Filter by Status Quick Tabs
      if (statusFilter !== 'all') {
        if (statusFilter === 'active' && (isDeleted || item.isActive === false)) return false;
        if (statusFilter === 'pending' && statusInfo.statusKey !== 'Pending' && statusInfo.statusKey !== 'CompletionPending') return false;
        if (statusFilter === 'synced_finished' && statusInfo.statusKey !== 'Synced' && statusInfo.statusKey !== 'Finished') return false;
        if (statusFilter === 'missed' && statusInfo.statusKey !== 'Missed') return false;
        if (statusFilter === 'deleted' && statusInfo.statusKey !== 'Deleted') return false;
      }

      // Filter by Type
      if (typeFilter !== 'all' && item.scheduleType !== typeFilter) {
        return false;
      }

      // Filter by Keyword
      if (debouncedKeyword.trim()) {
        const kw = debouncedKeyword.toLowerCase().trim();
        const translatedAction = translateDeviceAction(item.iotActionCode || item.deviceAction).toLowerCase();
        const matchAction = (item.iotActionCode || '').toLowerCase().includes(kw) || translatedAction.includes(kw);
        const matchDeviceAction = (item.deviceAction || '').toLowerCase().includes(kw);
        const slotText = (item.scheduleIotIndex !== null && item.scheduleIotIndex !== undefined) ? (item.scheduleIotIndex + 1).toString() : '';
        const matchIndex = slotText.includes(kw);
        const matchId = item.scheduleId?.toLowerCase().includes(kw);
        const matchOccId = (item.occurrenceId || '').toLowerCase().includes(kw);

        if (!matchAction && !matchDeviceAction && !matchIndex && !matchId && !matchOccId) {
          return false;
        }
      }

      return true;
    });
  }, [data, statusFilter, typeFilter, debouncedKeyword]);

  // Derived KPI Metrics (5 Chỉ số chuẩn: Tổng, Đồng bộ, Chờ, Lỡ lịch, Đã xóa)
  const kpiMetrics = useMemo(() => {
    const items = data?.items || [];
    const total = data?.totalCount ?? items.length;

    let syncedOrFinished = 0;
    let pendingOrRunning = 0;
    let missed = 0;
    let deleted = 0;

    let weekly = 0;
    let daily = 0;
    let once = 0;

    items.forEach(item => {
      const s = getScheduleStatusInfo(item);
      if (s.statusKey === 'Finished' || s.statusKey === 'Synced') syncedOrFinished++;
      else if (s.statusKey === 'Running' || s.statusKey === 'Pending' || s.statusKey === 'CompletionPending') pendingOrRunning++;
      else if (s.statusKey === 'Missed') missed++;
      else if (s.statusKey === 'Deleted') deleted++;

      if (item.scheduleType === 'Weekly') weekly++;
      else if (item.scheduleType === 'Daily') daily++;
      else if (item.scheduleType === 'Once') once++;
    });

    const completionRate = items.length > 0 ? Math.round((syncedOrFinished / items.length) * 100) : 0;

    return {
      total,
      syncedOrFinished,
      pendingOrRunning,
      missed,
      deleted,
      completionRate,
      weekly,
      daily,
      once
    };
  }, [data]);

  const advancedFilterCount =
    (fromDate || toDate ? 1 : 0) +
    (includeDeleted ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (debouncedKeyword ? 1 : 0);

  const activeFilterCount =
    (zoneFilter ? 1 : 0) +
    (hubFilter ? 1 : 0) +
    advancedFilterCount;

  const clearAllFilters = () => {
    setZoneFilter('');
    setHubFilter('');
    setFromDate('');
    setToDate('');
    setIncludeDeleted(false);
    setStatusFilter('all');
    setTypeFilter('all');
    setKeyword('');
    setDebouncedKeyword('');
    setCurrentPage(1);
  };

  const handleOpenDetail = (item: DeviceScheduleHistoryItem) => {
    setSelectedItem(item);
    setIsDrawerOpen(true);
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-5 relative z-10 pb-6">
      {/* 1. Premium Unified Filter HUD (Soft Structuralism Design System) */}
      <div className="reveal-filter bg-surface-panel rounded-2xl shadow-sm ring-1 ring-black/[0.04] p-3 px-4 lg:p-4 lg:px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">
        {/* Top Row (Always Visible) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 md:gap-3 flex-1 min-w-0">
            {/* Filter Label Badge */}
            <span
              className={`text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-1 md:mr-2 flex items-center gap-1.5 md:gap-2 shrink-0 relative ${
                activeFilterCount > 0 ? 'text-brand-blue' : ''
              }`}
            >
              <Funnel size={14} weight="bold" /> Lọc
              {activeFilterCount > 0 && (
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1">
                  {activeFilterCount}
                </span>
              )}
            </span>

            {/* 1. Khu Vực (Zone) with Modal Trigger Button */}
            <div className="w-36 sm:w-44 shrink-0 flex items-center gap-1.5">
              <div className="flex-1">
                <Dropdown
                  label="Zone:"
                  options={[{ value: '', label: 'Tất cả' }, ...zones]}
                  value={zoneFilter}
                  onChange={(val) => {
                    setZoneFilter(val);
                    setHubFilter('');
                    setDeviceId('');
                    setDevices([]);
                    setCurrentPage(1);
                    if (!val) {
                      setIsZoneModalOpen(true);
                    }
                  }}
                  placeholder="Tất cả"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsZoneModalOpen(true)}
                className="h-9 w-9 rounded-xl bg-surface-base hover:bg-white text-text-muted hover:text-brand-blue ring-1 ring-black/5 hover:ring-black/10 flex items-center justify-center transition-all duration-300 active:scale-95 shadow-xs shrink-0 cursor-pointer"
                title="Mở bảng chọn Khu Vực"
              >
                <MapPin size={16} weight="bold" />
              </button>
            </div>

            {/* 2. Tủ / DeviceHub (Disabled if no Zone selected) */}
            <div className="w-44 sm:w-56 shrink-0">
              <DeviceCombobox
                label="Tủ:"
                options={hubs}
                value={hubFilter}
                disabled={!zoneFilter || isFetchingHubs}
                onChange={(val) => {
                  setHubFilter(val);
                  setDeviceId('');
                  setDevices([]);
                  setCurrentPage(1);
                }}
                isLoading={isFetchingHubs}
                placeholder={
                  !zoneFilter
                    ? 'Chọn Zone trước'
                    : isFetchingHubs
                    ? 'Đang tải...'
                    : hubs.length === 0
                    ? 'Không có tủ'
                    : 'Chọn Tủ...'
                }
                searchPlaceholder="Tìm Tủ / Hub..."
              />
            </div>

            {/* 3. Thiết Bị Mục Tiêu (Device) - Bị khóa cho đến khi chọn Tủ */}
            <div className="flex-1 min-w-[200px] max-w-sm">
              <DeviceCombobox
                label="Thiết Bị:"
                options={devices}
                value={deviceId}
                disabled={!hubFilter || isFetchingDevices}
                onChange={(val) => {
                  setDeviceId(val);
                  setInputDeviceId(val);
                  setCurrentPage(1);
                }}
                isLoading={isFetchingDevices}
                placeholder={
                  !zoneFilter
                    ? 'Chọn Zone trước'
                    : !hubFilter
                    ? 'Chọn Tủ trước'
                    : isFetchingDevices
                    ? 'Đang tải thiết bị...'
                    : devices.length === 0
                    ? 'Không có thiết bị'
                    : 'Chọn Thiết Bị...'
                }
                searchPlaceholder="Tìm theo tên thiết bị, mã..."
              />
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 h-9 md:h-10 text-xs font-bold text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all duration-300 border border-rose-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 active:translate-y-0 cursor-pointer"
                title="Xóa tất cả bộ lọc"
              >
                <X size={14} weight="bold" /> Xóa lọc
              </button>
            )}
            <button
              onClick={handleRefresh}
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <ArrowsClockwise
                size={16}
                weight="bold"
                className={`group-hover:rotate-180 transition-transform duration-500 ${isRefreshing || isLoading ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Expandable Filter Area */}
        <div
          className="grid transition-[grid-template-rows] duration-500 ease-spring"
          style={{ gridTemplateRows: isFilterExpanded ? '1fr' : '0fr' }}
        >
          <div className={isFilterFullyExpanded ? "overflow-visible" : "overflow-hidden"}>
            <div className="pt-3.5 border-t border-black/5 mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
                {/* Keyword Search */}
                <div className="relative w-44 sm:w-56">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted/60 pointer-events-none">
                    <MagnifyingGlass size={14} weight="bold" />
                  </div>
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Tìm lệnh, slot... (/)"
                    className="w-full h-9 pl-8 pr-7 rounded-xl bg-surface-input shadow-input-inner text-xs font-semibold text-text-main placeholder:text-slate-400 ring-1 ring-black/5 focus:outline-none focus:ring-1 focus:ring-brand-blue/30 focus:bg-white transition-all duration-300"
                  />
                  {keyword && (
                    <button
                      onClick={() => setKeyword('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main"
                    >
                      <X size={12} weight="bold" />
                    </button>
                  )}
                </div>

                {/* Date Range: From Date */}
                <div className="w-36 bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 flex items-center shadow-input-inner hover:bg-white transition-all duration-300">
                  <DateTimePicker
                    value={fromDate}
                    onChange={(val) => {
                      setFromDate(val);
                      setCurrentPage(1);
                    }}
                    placeholder="Từ ngày"
                  />
                </div>

                {/* Date Range: To Date */}
                <div className="w-36 bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 flex items-center shadow-input-inner hover:bg-white transition-all duration-300">
                  <DateTimePicker
                    value={toDate}
                    onChange={(val) => {
                      setToDate(val);
                      setCurrentPage(1);
                    }}
                    placeholder="Đến ngày"
                  />
                </div>

                {/* Status Dropdown */}
                <div className="w-48">
                  <Dropdown
                    options={[
                      { value: 'all', label: 'Tất cả trạng thái' },
                      { value: 'active', label: 'Đang hiệu lực' },
                      { value: 'pending', label: 'Chờ đồng bộ IoT' },
                      { value: 'synced_finished', label: 'Đã đồng bộ / Hoàn tất' },
                      { value: 'missed', label: 'Lỡ lịch (Missed)' },
                      { value: 'deleted', label: 'Đã xóa (Deleted)' }
                    ]}
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val);
                      setCurrentPage(1);
                    }}
                    placeholder="Trạng thái..."
                  />
                </div>

                {/* Type Dropdown */}
                <div className="w-40">
                  <Dropdown
                    options={[
                      { value: 'all', label: 'Tất cả loại lịch' },
                      { value: 'Weekly', label: 'Lặp hằng tuần' },
                      { value: 'Daily', label: 'Lặp hằng ngày' },
                      { value: 'Once', label: 'Chạy một lần' }
                    ]}
                    value={typeFilter}
                    onChange={(val) => {
                      setTypeFilter(val);
                      setCurrentPage(1);
                    }}
                    placeholder="Loại lịch..."
                  />
                </div>

                {/* Developer / Custom GUID Override Input */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={inputDeviceId}
                    onChange={(e) => setInputDeviceId(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && inputDeviceId.trim()) {
                        setDeviceId(inputDeviceId.trim());
                        setHubFilter(inputDeviceId.trim());
                        setCurrentPage(1);
                      }
                    }}
                    placeholder="GUID tùy chỉnh (Debug)..."
                    className="w-44 h-9 px-3 rounded-xl bg-surface-input shadow-input-inner text-xs font-mono font-medium text-text-main placeholder:text-slate-400 ring-1 ring-black/5 focus:outline-none focus:ring-1 focus:ring-brand-blue/30 focus:bg-white transition-all duration-300"
                  />
                  {inputDeviceId !== deviceId && inputDeviceId.trim() && (
                    <button
                      onClick={() => {
                        setDeviceId(inputDeviceId.trim());
                        setHubFilter(inputDeviceId.trim());
                        setCurrentPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-volume-btn hover:bg-[#005CE6] transition-all active:scale-95 shrink-0"
                    >
                      Áp dụng
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Checkbox Bao gồm đã xóa */}
              <div className="flex items-center gap-3 shrink-0">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-text-muted hover:text-text-main transition-colors">
                  <input
                    type="checkbox"
                    checked={includeDeleted}
                    onChange={(e) => {
                      setIncludeDeleted(e.target.checked);
                      setCurrentPage(1);
                    }}
                    className="w-4 h-4 rounded text-brand-blue border-black/10 focus:ring-brand-blue/20 cursor-pointer"
                  />
                  <span>Bao gồm lịch đã xóa</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Expand / Collapse Toggle Button (Centered Bottom Edge) */}
        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => setIsFilterExpanded(!isFilterExpanded)}
            className="group flex items-center justify-center gap-1.5 px-4 h-7 bg-white rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.06)] ring-1 ring-black/5 text-[9px] font-bold text-text-muted hover:text-text-main hover:ring-black/10 transition-all duration-500 hover:-translate-y-0.5 active:translate-y-0 ease-spring uppercase tracking-widest cursor-pointer"
          >
            {isFilterExpanded ? 'Thu gọn' : 'Xem thêm'}
            {!isFilterExpanded && advancedFilterCount > 0 && (
              <span className="w-3.5 h-3.5 rounded-full bg-brand-blue text-white flex items-center justify-center text-[8px] font-bold -ml-0.5">
                {advancedFilterCount}
              </span>
            )}
            <CaretDown size={12} weight="bold" className={`transition-transform duration-500 ease-spring ${isFilterExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error Banner with Dismiss & Retry */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold shadow-sm shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <WarningCircle size={18} weight="bold" className="shrink-0 text-rose-600" />
            <span className="truncate">{error}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => fetchScheduleHistory(true)}
              className="px-3 py-1 bg-white hover:bg-rose-100 ring-1 ring-rose-300 rounded-lg text-rose-700 font-bold transition-all active:scale-95 cursor-pointer text-xs"
            >
              Thử lại
            </button>
            <button
              onClick={() => setError(null)}
              className="p-1 hover:bg-rose-200/60 rounded-md text-rose-600 transition-colors cursor-pointer"
              title="Đóng thông báo"
            >
              <X size={14} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Data Area: Table View or Timeline Visualizer (Double-Bezel Architecture) */}
      <div className="reveal-log bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-4 sm:p-6 flex flex-col flex-1 relative mt-1">
        {/* Header with Title and Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-1 shrink-0">
          <div className="flex items-center gap-3">
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-text-main flex items-center gap-2.5 font-sans">
              Danh sách lịch trình
              {data?.totalCount !== undefined && data.totalCount > 0 && (
                <span className="text-xs font-mono font-medium text-text-muted bg-surface-base px-2.5 py-0.5 rounded-full ring-1 ring-black/[0.04]">
                  {data.totalCount.toLocaleString('vi-VN')}
                </span>
              )}
            </h3>
          </div>

          {/* View Mode Toggle Switch */}
          <div className="flex items-center gap-2.5">
            <div className="flex bg-surface-base p-1 rounded-xl shadow-input-inner ring-1 ring-black/5">
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 ease-spring active:scale-95 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-brand-blue shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main hover:bg-black/5'
                }`}
                title="Xem dạng bảng chi tiết"
              >
                <Table size={15} weight="bold" />
                <span>Bảng</span>
              </button>

              <button
                onClick={() => setViewMode('timeline')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 ease-spring active:scale-95 cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-white text-brand-blue shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main hover:bg-black/5'
                }`}
                title="Xem sơ đồ dòng thời gian 24h"
              >
                <ChartBar size={15} weight="bold" />
                <span>Timeline</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Status Filter Tabs & Summary Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-black/[0.04]">
          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {[
              { key: 'all', label: 'Tất cả', count: kpiMetrics.total },
              { key: 'active', label: 'Đang hiệu lực', count: Math.max(0, kpiMetrics.total - kpiMetrics.deleted) },
              { key: 'pending', label: 'Chờ đồng bộ', count: kpiMetrics.pendingOrRunning },
              { key: 'synced_finished', label: 'Đồng bộ hoàn tất', count: kpiMetrics.syncedOrFinished },
              { key: 'missed', label: 'Lỡ lịch', count: kpiMetrics.missed },
              { key: 'deleted', label: 'Đã xóa', count: kpiMetrics.deleted },
            ].map(tab => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-brand-blue text-white shadow-2xs'
                      : 'bg-surface-base hover:bg-white text-text-muted hover:text-text-main ring-1 ring-black/[0.04]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                        isActive ? 'bg-white/25 text-white' : 'bg-black/[0.05] text-text-muted'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Summary Badges */}
          <div className="flex items-center gap-2 text-xs font-mono shrink-0">
            <span className="text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200/60 px-2.5 py-1 rounded-xl font-semibold">
              Đồng bộ: <strong>{kpiMetrics.syncedOrFinished}</strong> ({kpiMetrics.completionRate}%)
            </span>
            {kpiMetrics.missed > 0 && (
              <span className="text-rose-700 bg-rose-50 ring-1 ring-rose-200/60 px-2.5 py-1 rounded-xl font-semibold">
                Lỡ lịch: <strong>{kpiMetrics.missed}</strong>
              </span>
            )}
          </div>
        </div>

        {viewMode === 'timeline' ? (
          <ScheduleTimelineVisualizer
            items={filteredItems}
            selectedDate={fromDate || undefined}
            onSelectItem={handleOpenDetail}
          />
        ) : (
          /* High-Density Clean Table Grid with Volumetric Nested Core */
          <div className="bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-2xl overflow-hidden flex flex-col">
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-surface-base/90 text-[11px] font-bold text-slate-500 uppercase tracking-widest font-sans">
                    <th className="py-4 px-5">Khung Giờ & Ngày</th>
                    <th className="py-4 px-5">Lệnh & Slot</th>
                    <th className="py-4 px-5">Loại Lịch & Tuần</th>
                    <th className="py-4 px-5">Trạng Thái Lịch</th>
                    <th className="py-4 px-5">Đồng Bộ IoT</th>
                    <th className="py-4 px-5 text-right">Chi Tiết</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-black/[0.04] text-xs">
                  {isLoading ? (
                    /* Loading Skeleton */
                    Array.from({ length: 7 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse bg-white/40">
                        <td className="py-5 px-5"><div className="h-5 bg-black/5 rounded-md w-36 mb-1.5" /><div className="h-3.5 bg-black/5 rounded w-24" /></td>
                        <td className="py-5 px-5"><div className="h-6 bg-black/5 rounded-lg w-28" /></td>
                        <td className="py-5 px-5"><div className="h-6 bg-black/5 rounded-lg w-28" /></td>
                        <td className="py-5 px-5"><div className="h-6 bg-black/5 rounded-lg w-32" /></td>
                        <td className="py-5 px-5"><div className="h-4 bg-black/5 rounded w-36" /></td>
                        <td className="py-5 px-5 text-right"><div className="h-7 bg-black/5 rounded-xl w-20 ml-auto" /></td>
                      </tr>
                    ))
                  ) : !zoneFilter ? (
                    /* 1. Chưa chọn Zone */
                    <tr>
                      <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                          <div className="w-14 h-14 rounded-2xl bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20 shadow-sm flex items-center justify-center">
                            <MapPin size={30} weight="bold" />
                          </div>
                          <p className="text-base font-bold text-text-main">Vui lòng chọn Khu Vực Vận Hành (Zone)</p>
                          <p className="text-xs text-text-muted leading-relaxed">
                            Chọn Khu Vực để hệ thống nạp danh sách Tủ điều khiển (DeviceHub) và Thiết Bị.
                          </p>
                          <button
                            type="button"
                            onClick={() => setIsZoneModalOpen(true)}
                            className="mt-1 px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-bold shadow-volume-btn hover:shadow-volume-btn-hover transition-all active:scale-95 cursor-pointer"
                          >
                            Chọn Khu Vực Ngay
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : !hubFilter ? (
                    /* 2. Đã chọn Zone nhưng chưa chọn Tủ */
                    <tr>
                      <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                          <div className="w-14 h-14 rounded-2xl bg-surface-panel ring-1 ring-black/[0.06] shadow-sm flex items-center justify-center text-text-muted">
                            <Cpu size={28} weight="bold" />
                          </div>
                          <p className="text-base font-bold text-text-main">Vui lòng chọn Tủ Điều Khiển (DeviceHub)</p>
                          <p className="text-xs text-text-muted leading-relaxed">
                            {hubs.length === 0
                              ? 'Khu vực này hiện chưa có Tủ điều khiển nào được kết nối.'
                              : 'Chọn một Tủ trong danh sách trên thanh điều khiển để tiếp tục nạp thiết bị.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : !deviceId ? (
                    /* 3. Đã chọn Tủ nhưng chưa chọn Thiết Bị */
                    <tr>
                      <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                          <div className="w-14 h-14 rounded-2xl bg-surface-panel ring-1 ring-black/[0.06] shadow-sm flex items-center justify-center text-text-muted">
                            <Cpu size={28} weight="bold" />
                          </div>
                          <p className="text-base font-bold text-text-main">Vui lòng chọn Thiết Bị Mục Tiêu</p>
                          <p className="text-xs text-text-muted leading-relaxed">
                            {devices.length === 0
                              ? 'Tủ này không có thiết bị con nào.'
                              : 'Chọn thiết bị bạn muốn xem lịch sử lịch trình trong ô "Thiết Bị" phía trên.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    /* Empty Results State */
                    <tr>
                      <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                          <div className="w-14 h-14 rounded-2xl bg-surface-panel ring-1 ring-black/[0.06] shadow-sm flex items-center justify-center text-text-muted">
                            <CalendarBlank size={28} weight="bold" />
                          </div>
                          <p className="text-base font-bold text-text-main">Không tìm thấy bản ghi lịch trình nào</p>
                          <p className="text-xs text-text-muted leading-relaxed">
                            Thử điều chỉnh dải ngày hoặc kiểm tra lại bộ lọc để tìm kiếm bản ghi khác.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    /* Clean, High-End Data Rows with Increased Spaciousness */
                    filteredItems.map((item, idx) => {
                      const statusInfo = getScheduleStatusInfo(item);
                      const weekdaysInfo = parseWeekdaysBitmask(item.weekdays);
                      const typeBadge = getScheduleTypeBadge(item.scheduleType);
                      const effectiveDuration = getEffectiveRunSeconds(item);
                      const hasRunDuration = effectiveDuration > 0;
                      const isOvernight = isOvernightSchedule(item.startTime, item.endTime);

                      const itemKey = `${item.scheduleId}-${item.scheduleTimeId}-${item.occurrenceId || item.occurrenceStartAt || item.startTime || idx}`;
                      const isNew = newScheduleKeys.includes(itemKey);
                      const isFault = statusInfo.statusKey === 'Missed';
                      const flashClass = isFault ? 'animate-log-flash-error' : 'animate-log-flash';

                      return (
                        <tr
                          key={itemKey}
                          onClick={() => handleOpenDetail(item)}
                          className={`schedule-table-row group transition-all duration-300 cursor-pointer min-h-[72px] ${
                            isNew ? flashClass : 'hover:bg-white'
                          } ${
                            item.isScheduleDeleted || item.isScheduleTimeDeleted || item.isOccurrenceDeleted
                              ? 'opacity-70 hover:opacity-100'
                              : ''
                          }`}
                        >
                          {/* 1. Khung Giờ & Ngày */}
                          <td className="py-4.5 sm:py-5 px-5">
                            <div className="flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold text-text-main tracking-tight">
                              <span>{item.startTime}</span>
                              <span className="text-slate-400 font-normal text-xs">→</span>
                              <span>{item.endTime}</span>
                              {isOvernight && (
                                <span className="text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-brand-orange/10 text-brand-orange ring-1 ring-brand-orange/20">
                                  +1 ngày
                                </span>
                              )}
                              {hasRunDuration && (
                                <span className="ml-1 text-[10px] font-sans font-medium px-2 py-0.5 bg-black/[0.03] text-slate-600 ring-1 ring-black/[0.04] rounded-md">
                                  {formatDurationSeconds(effectiveDuration)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono mt-1">
                              <span>{item.occurrenceDate || item.runDate}</span>
                              {item.repeatEndDate && (
                                <span className="text-[11px] text-slate-400 font-sans">
                                  (Đến: {item.repeatEndDate})
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 2. Lệnh & Slot */}
                          <td className="py-4.5 sm:py-5 px-5">
                            <div className="flex flex-col items-start gap-1">
                              <span className="font-sans font-semibold text-xs sm:text-sm text-text-main">
                                {translateDeviceAction(item.iotActionCode || item.deviceAction)}
                              </span>
                              <span className="text-xs font-mono font-medium text-slate-500 bg-black/[0.03] px-2 py-0.5 rounded-md ring-1 ring-black/[0.04]">
                                Slot {formatSlotIndex(item.scheduleIotIndex)}
                              </span>
                            </div>
                          </td>

                          {/* 3. Loại Lịch & Tuần */}
                          <td className="py-4.5 sm:py-5 px-5">
                            <div className="flex flex-col gap-1.5 items-start">
                              <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${typeBadge.badgeClass}`}>
                                {typeBadge.label}
                              </span>

                              {item.scheduleType === 'Weekly' && (
                                <div className="flex items-center gap-1 mt-0.5">
                                  {weekdaysInfo.days.map(d => (
                                    <span
                                      key={d.bit}
                                      className={`text-[9px] px-1.5 py-0.5 rounded font-mono transition-all ${
                                        d.isActive
                                          ? 'bg-brand-blue text-white font-bold'
                                          : 'bg-black/[0.03] text-slate-300 font-normal'
                                      }`}
                                      title={`${d.label}: ${d.isActive ? 'Bật' : 'Tắt'}`}
                                    >
                                      {d.short}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 4. Trạng Thái Lịch (Lifecycle Occurrence) */}
                          <td className="py-4.5 sm:py-5 px-5">
                            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${statusInfo.badgeClass}`}>
                              <div className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotColorClass}`} />
                              <span>{statusInfo.label}</span>
                            </div>
                          </td>

                          {/* 5. Đồng Bộ IoT */}
                          <td className="py-4.5 sm:py-5 px-5">
                            <div className="text-xs font-mono space-y-1">
                              {item.occurrencePublishedAt ? (
                                <p className="font-normal text-slate-700">
                                  <span className="text-slate-400 font-sans text-[11px]">IoT nhận: </span>
                                  {formatWallClockDateTime(item.occurrencePublishedAt)}
                                </p>
                              ) : item.occurrenceLastAttemptAt ? (
                                <p className="font-normal text-slate-600">
                                  <span className="text-slate-400 font-sans text-[11px]">Lần thử: </span>
                                  {formatWallClockDateTime(item.occurrenceLastAttemptAt)}
                                </p>
                              ) : (
                                <p className="text-slate-400 text-xs italic">Chưa xuất bản</p>
                              )}
                              {(item.occurrenceRetryCount ?? 0) > 0 && (
                                <span className="inline-block text-[10px] text-amber-700 font-bold bg-amber-50 ring-1 ring-amber-200/80 px-2 py-0.5 rounded-md">
                                  Retry: {item.occurrenceRetryCount} lần
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 6. Thao Tác Chi Tiết (Tactile CTA) */}
                          <td className="py-4.5 sm:py-5 px-5 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetail(item);
                              }}
                              className="group/btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-surface-base hover:bg-white text-text-muted hover:text-brand-blue ring-1 ring-black/[0.04] hover:ring-black/10 transition-all active:scale-95 ml-auto cursor-pointer shadow-2xs hover:shadow-xs"
                              title="Xem toàn bộ audit, mã ID và JSON thô"
                            >
                              <Eye size={14} weight="bold" />
                              <span>Chi tiết</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer Bar */}
            {data && data.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-3 border-t border-black/[0.06] bg-surface-base/90 gap-3 shrink-0 rounded-b-2xl">
                <div className="flex items-center gap-3 text-xs text-text-muted font-semibold font-sans">
                  <span>
                    Hiển thị <strong className="text-text-main">{filteredItems.length}</strong> / <strong className="text-text-main">{data.totalCount}</strong> bản ghi
                  </span>
                  <span className="text-slate-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <span>Số dòng:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="bg-white border border-black/10 rounded-lg px-2 py-1 text-xs font-bold text-text-main outline-none cursor-pointer focus:ring-1 focus:ring-brand-blue"
                    >
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>

                {/* Page Navigation Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1 || isLoading}
                    className="flex items-center justify-center w-8 h-8 rounded-xl bg-white ring-1 ring-black/10 text-text-main hover:bg-surface-base hover:shadow-xs transition-all duration-300 ease-spring active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <CaretLeft size={14} weight="bold" />
                  </button>

                  <div className="flex items-center gap-1">
                    {getPaginationRange(currentPage, data.totalPages).map((page, idx) => (
                      typeof page === 'number' ? (
                        <button
                          key={idx}
                          onClick={() => setCurrentPage(page)}
                          disabled={isLoading}
                          className={`w-8 h-8 rounded-xl text-xs font-mono font-bold transition-all duration-300 ease-spring cursor-pointer active:scale-95 ${
                            currentPage === page
                              ? 'bg-brand-blue text-white shadow-volume-btn'
                              : 'bg-white ring-1 ring-black/10 text-text-main hover:bg-surface-base'
                          }`}
                        >
                          {page}
                        </button>
                      ) : (
                        <span key={idx} className="px-1 text-xs text-text-muted font-mono font-bold">
                          ...
                        </span>
                      )
                    ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(data.totalPages, p + 1))}
                    disabled={currentPage === data.totalPages || isLoading}
                    className="flex items-center justify-center w-8 h-8 rounded-xl bg-white ring-1 ring-black/10 text-text-main hover:bg-surface-base hover:shadow-xs transition-all duration-300 ease-spring active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <CaretRight size={14} weight="bold" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Zone Selection Onboarding Modal */}
      <ZoneSelectionModal
        isOpen={isZoneModalOpen}
        zones={zones}
        selectedZone={zoneFilter}
        onSelectZone={(val) => {
          setZoneFilter(val);
          setHubFilter('');
          setDeviceId('');
          setDevices([]);
          setCurrentPage(1);
        }}
        onClose={() => setIsZoneModalOpen(false)}
      />

      {/* Slide-over Detail Drawer */}
      <ScheduleDetailDrawer
        item={selectedItem}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}

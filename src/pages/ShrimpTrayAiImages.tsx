import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useSessionStorage } from '../hooks/useSessionStorage';
import { shrimpTrayApi } from '../api/shrimpTrayApi';
import { scheduleApi } from '../api/scheduleApi';
import { getMyZones } from '../api/zoneApi';
import { telemetryApi } from '../api/telemetryApi';
import { deviceApi } from '../api/deviceApi';
import type { DeviceScheduleHistoryItem } from '../types/schedule';
import {
  getScheduleStatusInfo,
  translateDeviceAction,
  formatDurationSeconds,
  formatSlotIndex,
  getEffectiveRunSeconds
} from '../lib/scheduleHelpers';
import { appendSasToken, checkStorageAccountMismatch } from '../lib/blobHelpers';
import Dropdown from '../components/ui/Dropdown';
import DeviceCombobox, { type DeviceOption } from '../components/ui/DeviceCombobox';
import { DateTimePicker } from '../components/DateTimePicker';
import { useToast } from '../contexts/ToastContext';
import {
  Camera,
  Sparkle,
  ArrowsClockwise,
  CalendarBlank,
  Eye,
  DownloadSimple,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  ArrowClockwise,
  X,
  CaretLeft,
  CaretRight,
  WarningCircle,
  Clock,
  Images,
  ArrowSquareOut,
  Funnel,
  Cpu,
  Info,
  Key,
  MagnifyingGlass,
  CheckCircle,
  ShieldCheck,
  SquaresFour,
  GridFour,
  Columns,
  Rows
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function ShrimpTrayAiImages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();

  // Helper lấy ngày hôm nay format YYYY-MM-DD
  const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // -- Bộ lọc chính (Primary Filters) --
  const [deviceId, setDeviceId] = useSessionStorage('st_deviceId', searchParams.get('deviceId') || '');
  const [zoneFilter, setZoneFilter] = useSessionStorage('st_zoneFilter', searchParams.get('zone') || '');
  const [hubFilter, setHubFilter] = useSessionStorage('st_hubFilter', searchParams.get('hub') || '');
  const [selectedDate, setSelectedDate] = useSessionStorage('st_date', searchParams.get('date') || getTodayString());
  const envSasOrKey =
    (import.meta.env.VITE_AZURE_STORAGE_CONNECTION_STRING as string) ||
    (import.meta.env.VITE_AZURE_BLOB_SAS_TOKEN as string) ||
    '';

  const [sasToken, setSasToken] = useSessionStorage('st_sasToken', envSasOrKey);
  const [runSearchKeyword, setRunSearchKeyword] = useState('');

  // Tự động đồng bộ từ .env nếu session storage đang rỗng mà .env có giá trị
  useEffect(() => {
    if (!sasToken && envSasOrKey) {
      setSasToken(envSasOrKey);
    }
  }, [envSasOrKey]);

  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [isFilterFullyExpanded, setIsFilterFullyExpanded] = useState(false);
  const [gridColumns, setGridColumns] = useState<1 | 2 | 3 | 4>(2);

  useEffect(() => {
    if (isFilterExpanded) {
      const timer = setTimeout(() => setIsFilterFullyExpanded(true), 400);
      return () => clearTimeout(timer);
    } else {
      setIsFilterFullyExpanded(false);
    }
  }, [isFilterExpanded]);

  // -- Dữ liệu danh sách chọn (Options Data) --
  const [zones, setZones] = useState<{ value: string; label: string }[]>([]);
  const [hubs, setHubs] = useState<DeviceOption[]>([]);
  const [devices, setDevices] = useState<DeviceOption[]>([]);
  const [isFetchingHubs, setIsFetchingHubs] = useState(false);
  const [isFetchingDevices, setIsFetchingDevices] = useState(false);

  // -- Dữ liệu lần chạy lịch trình (Schedule Runs) --
  const [scheduleItems, setScheduleItems] = useState<DeviceScheduleHistoryItem[]>([]);
  const [selectedRun, setSelectedRun] = useState<DeviceScheduleHistoryItem | null>(null);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);

  // -- Dữ liệu ảnh AI (AI Images) --
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [imageFetchError, setImageFetchError] = useState<string | null>(null);

  // -- Lightbox Modal State --
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxRotation, setLightboxRotation] = useState(0);

  // Theo dõi ảnh tải lỗi
  const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(new Set());

  // Đồng bộ URL params
  useEffect(() => {
    const params = new URLSearchParams();
    if (deviceId) params.set('deviceId', deviceId);
    if (zoneFilter) params.set('zone', zoneFilter);
    if (hubFilter) params.set('hub', hubFilter);
    if (selectedDate) params.set('date', selectedDate);
    setSearchParams(params, { replace: true });
  }, [deviceId, zoneFilter, hubFilter, selectedDate, setSearchParams]);

  // Phím tắt: '/' để tìm kiếm lần chạy, 'Escape' để đóng Lightbox/Filter
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder*="Tìm lần chạy"]') as HTMLInputElement;
        if (searchInput) {
          setTimeout(() => searchInput.focus(), 80);
        }
      } else if (e.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else {
          setIsFilterExpanded(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex]);

  // Animation reveal khi vào trang theo chuẩn Soft Structuralism
  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      '.reveal-header',
      { y: -10, opacity: 0, filter: 'blur(6px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }
    );
    tl.fromTo(
      '.reveal-stats',
      { y: 15, opacity: 0, filter: 'blur(6px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out', stagger: 0.06 },
      '-=0.4'
    );
    tl.fromTo(
      '.reveal-body',
      { y: 20, opacity: 0, filter: 'blur(8px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out' },
      '-=0.4'
    );
  }, { scope: containerRef });

  // 1. Tải danh sách Khu vực (Zones)
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const myZones = await getMyZones();
        const mapped = myZones.map(z => ({ value: z.id, label: z.name }));
        setZones(mapped);
      } catch (err) {
        console.error('Lỗi khi tải danh sách khu vực:', err);
      }
    };
    fetchZones();
  }, []);

  // 2. Tải danh sách Trạm Hub theo Zone
  useEffect(() => {
    let isMounted = true;
    const fetchHubs = async () => {
      setIsFetchingHubs(true);
      try {
        const rawHubs = await telemetryApi.getDeviceHubs(zoneFilter || undefined);
        if (isMounted) {
          const mapped: DeviceOption[] = (rawHubs || []).map((h: any) => ({
            value: h.id,
            label: h.name || 'Hub chưa đặt tên',
            serial: h.deviceId ? h.deviceId.trim() : undefined,
            zoneName: h.zone?.name || undefined
          }));
          setHubs(mapped);
          if (hubFilter && !mapped.some(h => h.value === hubFilter)) {
            setHubFilter('');
          }
        }
      } catch (err) {
        console.error('Lỗi khi tải danh sách Hub:', err);
      } finally {
        if (isMounted) setIsFetchingHubs(false);
      }
    };
    fetchHubs();
    return () => { isMounted = false; };
  }, [zoneFilter]);

  // 3. Tải danh sách Thiết bị Nhá Tôm theo Hub / Zone
  useEffect(() => {
    let isMounted = true;
    const fetchDevices = async () => {
      setIsFetchingDevices(true);
      try {
        const devList = await deviceApi.getDevices({
          deviceHubId: hubFilter || undefined,
          zoneId: zoneFilter || undefined,
          page: 1,
          pageSize: 200
        });
        if (isMounted) {
          const mapped: DeviceOption[] = (devList || []).map((d: any) => ({
            value: d.id,
            label: d.name || 'Thiết bị chưa đặt tên',
            serial: d.deviceCode || d.deviceId || undefined,
            zoneName: d.zoneName || undefined,
            pondName: d.pondName || d.pond?.name || undefined,
            isOnline: d.isOnline
          }));
          setDevices(mapped);
        }
      } catch (err) {
        console.error('Lỗi khi tải danh sách thiết bị:', err);
      } finally {
        if (isMounted) setIsFetchingDevices(false);
      }
    };
    fetchDevices();
    return () => { isMounted = false; };
  }, [hubFilter, zoneFilter]);

  // 4. Tải lịch sử lần chạy lịch trình của thiết bị trong ngày
  const fetchScheduleRuns = useCallback(async () => {
    if (!deviceId) {
      setScheduleItems([]);
      setSelectedRun(null);
      return;
    }

    setIsLoadingRuns(true);
    try {
      const pageResult = await scheduleApi.getScheduleHistory(deviceId, {
        fromDate: selectedDate,
        toDate: selectedDate,
        includeDeleted: false,
        page: 1,
        pageSize: 100
      });

      const items = pageResult?.items || [];
      items.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
      setScheduleItems(items);

      if (items.length > 0) {
        setSelectedRun(prev => {
          if (!prev) return items[0];
          const exists = items.find(it => it.scheduleTimeId === prev.scheduleTimeId && it.occurrenceDate === prev.occurrenceDate);
          return exists || items[0];
        });
      } else {
        setSelectedRun(null);
      }
    } catch (err: any) {
      console.error('Lỗi khi tải lần chạy lịch trình:', err);
      showToast('Không thể tải lần chạy lịch trình: ' + (err.message || 'Lỗi kết nối'), 'error');
      setScheduleItems([]);
      setSelectedRun(null);
    } finally {
      setIsLoadingRuns(false);
    }
  }, [deviceId, selectedDate, showToast]);

  useEffect(() => {
    fetchScheduleRuns();
  }, [fetchScheduleRuns]);

  // 5. Tải ảnh AI khi selectedRun thay đổi
  useEffect(() => {
    if (!deviceId || !selectedRun || !selectedRun.scheduleTimeId) {
      setImageUrls([]);
      setImageFetchError(null);
      return;
    }

    const occurrenceDate = selectedRun.occurrenceDate || selectedDate;
    if (!occurrenceDate) return;

    let isMounted = true;
    setIsLoadingImages(true);
    setImageFetchError(null);
    setFailedImageUrls(new Set());

    shrimpTrayApi.getAiImages(deviceId, {
      scheduleTimeId: selectedRun.scheduleTimeId,
      occurrenceDate
    })
      .then(urls => {
        if (isMounted) {
          setImageUrls(urls || []);
        }
      })
      .catch(err => {
        if (isMounted) {
          console.warn('Lỗi khi tải ảnh AI:', err);
          setImageFetchError(err?.message || 'Không thể tải danh sách ảnh AI');
          setImageUrls([]);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingImages(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [deviceId, selectedRun, selectedDate]);

  // Điều khiển phím bấm trong Lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;

      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex(prev => (prev !== null && prev > 0 ? prev - 1 : imageUrls.length - 1));
        setLightboxZoom(1);
        setLightboxRotation(0);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex(prev => (prev !== null && prev < imageUrls.length - 1 ? prev + 1 : 0));
        setLightboxZoom(1);
        setLightboxRotation(0);
      } else if (e.key === '+' || e.key === '=') {
        setLightboxZoom(prev => Math.min(3, prev + 0.25));
      } else if (e.key === '-') {
        setLightboxZoom(prev => Math.max(0.5, prev - 0.25));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, imageUrls.length]);

  // Lọc lần chạy theo từ khóa tìm kiếm
  const filteredScheduleRuns = useMemo(() => {
    if (!runSearchKeyword.trim()) return scheduleItems;
    const q = runSearchKeyword.toLowerCase().trim();
    return scheduleItems.filter(item => {
      const matchSlot = formatSlotIndex(item.scheduleIotIndex).toLowerCase().includes(q);
      const matchTime = `${item.startTime || ''} ${item.endTime || ''}`.toLowerCase().includes(q);
      const matchAction = (translateDeviceAction(item.iotActionCode || item.deviceAction)).toLowerCase().includes(q);
      return matchSlot || matchTime || matchAction;
    });
  }, [scheduleItems, runSearchKeyword]);

  // Thông tin thiết bị đang chọn
  const currentDevice = useMemo(() => {
    return devices.find(d => d.value === deviceId);
  }, [devices, deviceId]);

  // Thống kê nhanh
  const stats = useMemo(() => {
    const totalRuns = scheduleItems.length;
    const finishedRuns = scheduleItems.filter(it => it.occurrencePublishStatus === 'Finished' || it.occurrencePublishStatus === 'Synced').length;
    const currentRunImages = imageUrls.length;
    const isSasConfigured = Boolean(sasToken && sasToken.trim().length > 0);

    return { totalRuns, finishedRuns, currentRunImages, isSasConfigured };
  }, [scheduleItems, imageUrls, sasToken]);

  // Lớp CSS lưới hiển thị ảnh AI thích ứng linh hoạt
  const imageGridClass = useMemo(() => {
    if (gridColumns === 1) return 'grid-cols-1 max-w-4xl mx-auto gap-6';
    if (gridColumns === 2) return 'grid-cols-1 xl:grid-cols-2 gap-6';
    if (gridColumns === 3) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4';
  }, [gridColumns]);

  // Kiểm tra xem có ảnh nào bị lệch giữa URL Azure Storage và khóa ký trong cấu hình không
  const detectedAccountMismatch = useMemo(() => {
    if (imageUrls.length === 0) return null;
    for (const url of imageUrls) {
      const res = checkStorageAccountMismatch(url, sasToken);
      if (res.isMismatch) return res;
    }
    return null;
  }, [imageUrls, sasToken]);

  // Đếm số lượng bộ lọc đang kích hoạt
  const activeFilterCount = (zoneFilter ? 1 : 0) + (hubFilter ? 1 : 0) + (deviceId ? 1 : 0) + (selectedDate !== getTodayString() ? 1 : 0) + (sasToken ? 1 : 0);

  const clearAllFilters = () => {
    setZoneFilter('');
    setHubFilter('');
    setDeviceId('');
    setDevices([]);
    setSelectedDate(getTodayString());
    setRunSearchKeyword('');
    setImageUrls([]);
    setScheduleItems([]);
    setSelectedRun(null);
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full min-h-0 gap-3.5 sm:gap-4 relative z-10 lg:overflow-hidden overflow-y-auto selection:bg-brand-blue/20">

      {/* 1. Premium Unified Filter HUD (Soft Structuralism Design System) */}
      <div className="reveal-header bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-4 px-5 shrink-0 z-20 relative flex flex-col transition-all duration-500 ease-spring">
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
                <span className="bg-brand-blue text-white text-[9px] px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none flex items-center justify-center -ml-1 font-mono">
                  {activeFilterCount}
                </span>
              )}
            </span>

            {/* 1. Khu Vực (Zone) */}
            <div className="w-36 sm:w-44 shrink-0">
              <Dropdown
                label="Zone:"
                options={[{ value: '', label: 'Tất cả' }, ...zones]}
                value={zoneFilter}
                onChange={(val) => {
                  setZoneFilter(val);
                  setHubFilter('');
                  setDeviceId('');
                  setDevices([]);
                }}
                placeholder="Tất cả"
              />
            </div>

            {/* 2. Tủ / Hub */}
            <div className="w-full sm:w-auto sm:min-w-[240px] lg:min-w-[280px] shrink-0">
              <DeviceCombobox
                label="Tủ:"
                options={hubs}
                value={hubFilter}
                disabled={!zoneFilter || isFetchingHubs}
                onChange={(val) => {
                  setHubFilter(val);
                  setDeviceId('');
                  setDevices([]);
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

            {/* 3. Thiết Bị Nhá Tôm */}
            <div className="flex-1 min-w-[200px] max-w-sm">
              <DeviceCombobox
                label="Nhá Tôm:"
                options={devices}
                value={deviceId}
                disabled={!hubFilter || isFetchingDevices}
                onChange={(val) => {
                  setDeviceId(val);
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
                    : 'Chọn Nhá Tôm...'
                }
                searchPlaceholder="Tìm theo tên thiết bị, mã..."
              />
            </div>

            {/* 4. Ngày Lịch Trình */}
            <div className="w-36 bg-surface-base border border-black/[0.04] rounded-xl px-3 py-1.5 flex items-center shadow-input-inner hover:bg-white transition-all duration-300">
              <DateTimePicker
                value={selectedDate}
                onChange={(val) => setSelectedDate(val ? val.slice(0, 10) : getTodayString())}
                placeholder="Chọn ngày"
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
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className={`flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-xl border transition-all duration-300 active:scale-95 cursor-pointer ${
                isFilterExpanded || sasToken
                  ? 'bg-brand-blue/10 text-brand-blue border-brand-blue/30 shadow-sm'
                  : 'bg-surface-base text-text-muted border-black/[0.04] hover:text-text-main hover:bg-white'
              }`}
              title="Khóa ký Azure SAS & Cài đặt nâng cao"
            >
              <Key size={16} weight={sasToken ? 'fill' : 'bold'} />
            </button>

            <button
              onClick={() => {
                fetchScheduleRuns();
                showToast('Đã làm mới dữ liệu lịch trình & ảnh AI', 'info');
              }}
              disabled={isLoadingRuns || isLoadingImages}
              className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 active:translate-y-0 transition-all duration-300 group cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <ArrowsClockwise
                size={16}
                weight="bold"
                className={`group-hover:rotate-180 transition-transform duration-500 ${isLoadingRuns || isLoadingImages ? 'animate-spin text-brand-blue' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Expandable Row for SAS Key & Extra Settings */}
        <div
          className="grid transition-[grid-template-rows] duration-500 ease-spring"
          style={{ gridTemplateRows: isFilterExpanded ? '1fr' : '0fr' }}
        >
          <div className={isFilterFullyExpanded ? "overflow-visible" : "overflow-hidden"}>
            <div className="pt-3.5 border-t border-black/5 mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                {/* Azure Blob SAS Token / Account Key */}
                <div className="w-full sm:max-w-md flex items-center bg-surface-input shadow-input-inner rounded-xl px-3 py-1.5 ring-1 ring-black/5 focus-within:bg-white focus-within:ring-brand-blue/30 transition-all">
                  <Key size={14} weight="bold" className="text-amber-500 shrink-0 mr-2" />
                  <input
                    type="password"
                    value={sasToken}
                    onChange={(e) => {
                      setSasToken(e.target.value);
                      setFailedImageUrls(new Set());
                    }}
                    placeholder="Dán ConnectionString, SAS Token hoặc Account Key..."
                    className="w-full bg-transparent text-xs text-text-main placeholder:text-slate-400 focus:outline-none font-mono"
                  />
                  {sasToken && (
                    <button
                      type="button"
                      onClick={() => {
                        setSasToken('');
                        setFailedImageUrls(new Set());
                        showToast('Đã xóa khóa ký SAS', 'info');
                      }}
                      className="text-[10px] text-rose-500 font-bold hover:underline shrink-0 ml-1.5 cursor-pointer"
                    >
                      Xóa
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  {import.meta.env.VITE_AZURE_DEV_BLOB_SAS_TOKEN && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 font-mono font-semibold flex items-center gap-1">
                      <CheckCircle size={12} weight="fill" className="text-emerald-500" />
                      DEV: shrimpiotdblobs (Khóa sẵn sàng)
                    </span>
                  )}
                  {(import.meta.env.VITE_AZURE_STORAGE_CONNECTION_STRING || import.meta.env.VITE_AZURE_BLOB_SAS_TOKEN) && (
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-200/80 font-mono font-semibold flex items-center gap-1">
                      <CheckCircle size={12} weight="fill" className="text-blue-500" />
                      STG: shrimpiotstgblobs (Khóa sẵn sàng)
                    </span>
                  )}
                  {sasToken && (
                    <span className="text-text-muted text-[11px]">
                      (Đang kích hoạt khóa tùy chỉnh)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Streamlined Quick Stats Row (Dòng tinh gọn Soft Structuralism) */}
      <div className="reveal-stats bg-surface-panel rounded-2xl p-2.5 px-4 shadow-volume-panel ring-1 ring-black/[0.04] shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 sm:gap-6 divide-x divide-black/[0.06]">
          {/* 1. Tổng lần chạy */}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-blue-50 text-brand-blue ring-1 ring-blue-200/60 flex items-center justify-center shrink-0">
              <Clock size={14} weight="bold" />
            </div>
            <span className="text-[11px] text-text-muted">Lần chạy hôm nay:</span>
            <span className="text-xs font-bold font-mono text-text-main">{stats.totalRuns}</span>
          </div>

          {/* 2. Đã đồng bộ */}
          <div className="flex items-center gap-2 pl-3 sm:pl-6">
            <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60 flex items-center justify-center shrink-0">
              <CheckCircle size={14} weight="bold" />
            </div>
            <span className="text-[11px] text-text-muted">Đã đồng bộ:</span>
            <span className="text-xs font-bold font-mono text-emerald-600">{stats.finishedRuns}</span>
          </div>

          {/* 3. Ảnh mẻ đang xem */}
          <div className="flex items-center gap-2 pl-3 sm:pl-6">
            <div className="w-6 h-6 rounded-lg bg-purple-50 text-purple-600 ring-1 ring-purple-200/60 flex items-center justify-center shrink-0">
              <Images size={14} weight="bold" />
            </div>
            <span className="text-[11px] text-text-muted">Ảnh mẻ đang xem:</span>
            <span className="text-xs font-bold font-mono text-purple-600">{stats.currentRunImages}</span>
          </div>
        </div>

        {/* 4. Trạng thái xác thực */}
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
            stats.isSasConfigured ? 'bg-teal-50 text-teal-600 ring-1 ring-teal-200/60' : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
          }`}>
            <ShieldCheck size={14} weight="bold" />
          </div>
          <span className="text-[11px] text-text-muted">
            Xác thực Azure: <strong className={stats.isSasConfigured ? 'text-emerald-700 font-bold' : 'text-slate-600'}>
              {stats.isSasConfigured ? 'Khóa sẵn sàng (HMAC-SHA256)' : 'Công khai'}
            </strong>
          </span>
        </div>
      </div>

      {/* 4. Main Body Split Layout: Left = Schedule Runs Timeline, Right = AI Images Gallery */}
      <div className="reveal-body grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 flex-1 min-h-0">

        {/* Left Column: Schedule Runs Timeline (4 cols on desktop) */}
        <div className="lg:col-span-4 flex flex-col bg-surface-panel rounded-[2rem] p-5 shadow-volume-panel ring-1 ring-black/[0.04] h-full min-h-0 overflow-hidden">
          <div className="flex flex-col pb-3.5 border-b border-black/[0.04] mb-3.5 gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock size={18} weight="bold" className="text-brand-blue" />
                <h2 className="text-xs font-bold text-text-main uppercase tracking-wider">
                  Lần Chạy Lịch Trình
                </h2>
              </div>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-base ring-1 ring-black/[0.05] text-slate-600">
                {filteredScheduleRuns.length} / {scheduleItems.length}
              </span>
            </div>

            {/* Quick search inside schedule runs */}
            {scheduleItems.length > 0 && (
              <div className="relative w-full">
                <MagnifyingGlass size={13} weight="bold" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={runSearchKeyword}
                  onChange={(e) => setRunSearchKeyword(e.target.value)}
                  placeholder="Tìm lần chạy, giờ, slot... (/)"
                  className="w-full h-8 pl-7 pr-6 rounded-lg bg-surface-input text-xs font-medium text-text-main shadow-input-inner placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-blue/30 transition-all"
                />
                {runSearchKeyword && (
                  <button
                    onClick={() => setRunSearchKeyword('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-text-main"
                  >
                    <X size={12} weight="bold" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Runs Scrollable List */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5 no-scrollbar">
            {!deviceId ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-4">
                <Cpu size={36} weight="duotone" className="text-slate-300 mb-2" />
                <p className="text-xs font-bold text-text-main">Chưa chọn thiết bị</p>
                <p className="text-[11px] text-text-muted mt-1">Vui lòng chọn thiết bị Nhá Tôm ở bộ lọc phía trên để hiển thị lịch sử.</p>
              </div>
            ) : isLoadingRuns ? (
              <div className="space-y-3 py-2">
                {[1, 2, 3, 4].map(idx => (
                  <div key={idx} className="h-20 bg-surface-input rounded-2xl animate-pulse ring-1 ring-black/[0.04]"></div>
                ))}
              </div>
            ) : filteredScheduleRuns.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-4">
                <CalendarBlank size={36} weight="duotone" className="text-slate-300 mb-2" />
                <p className="text-xs font-bold text-text-main">Không tìm thấy lần chạy</p>
                <p className="text-[11px] text-text-muted mt-1">
                  Không có lần chạy lịch trình nào khớp với bộ lọc ngày <span className="font-semibold text-text-main">{selectedDate}</span>.
                </p>
              </div>
            ) : (
              filteredScheduleRuns.map((item, index) => {
                const isSelected = selectedRun?.scheduleTimeId === item.scheduleTimeId && selectedRun?.occurrenceDate === item.occurrenceDate;
                const statusInfo = getScheduleStatusInfo(item);
                const runSeconds = getEffectiveRunSeconds(item);
                const actionLabel = translateDeviceAction(item.iotActionCode || item.deviceAction);

                return (
                  <button
                    key={`${item.scheduleTimeId}-${item.occurrenceDate || index}`}
                    type="button"
                    onClick={() => setSelectedRun(item)}
                    className={`w-full text-left p-4 rounded-2xl transition-all duration-300 ease-spring cursor-pointer relative group ${
                      isSelected
                        ? 'bg-gradient-to-br from-brand-blue to-blue-700 text-white shadow-volume-btn ring-1 ring-white/25 scale-[1.01]'
                        : 'bg-surface-base hover:bg-white hover:shadow-volume-panel ring-1 ring-black/[0.04] text-text-main hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                          isSelected ? 'bg-white/20 text-white shadow-xs' : 'bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20'
                        }`}>
                          {formatSlotIndex(item.scheduleIotIndex)}
                        </span>
                        <span className={`text-sm font-bold tracking-tight font-mono ${isSelected ? 'text-white' : 'text-text-main'}`}>
                          {item.startTime ? item.startTime.slice(0, 5) : '--:--'} - {item.endTime ? item.endTime.slice(0, 5) : '--:--'}
                        </span>
                      </div>

                      <span className={`text-[10.5px] font-medium px-2.5 py-0.5 rounded-full flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-white/20 text-white backdrop-blur-xs ring-1 ring-white/25'
                          : statusInfo.badgeClass
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white shadow-[0_0_6px_white]' : statusInfo.dotColorClass}`}></span>
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs mt-2.5 pt-2 border-t border-current/10">
                      <span className={isSelected ? 'text-white/85' : 'text-text-muted font-medium'}>
                        {actionLabel}
                      </span>
                      <span className={`font-mono text-[11px] ${isSelected ? 'text-white/90' : 'text-slate-500 font-semibold'}`}>
                        {formatDurationSeconds(runSeconds)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: AI Images Gallery Grid (8 cols on desktop) */}
        <div className="lg:col-span-8 flex flex-col bg-surface-panel rounded-[2rem] p-5 lg:p-6 shadow-volume-panel ring-1 ring-black/[0.04] h-full min-h-0 overflow-hidden">

          {/* Gallery Header Bar (Sắp xếp 1 dòng tinh gọn) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-black/[0.04] mb-4 gap-3">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Images size={18} weight="bold" className="text-brand-blue" />
                <h2 className="text-sm font-bold text-text-main">
                  Ảnh Nhận Diện AI
                </h2>
                {imageUrls.length > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
                    {imageUrls.length} bức ảnh
                  </span>
                )}
              </div>

              {selectedRun && (
                <p className="text-[11px] text-text-muted mt-0.5 truncate">
                  Khung giờ: <span className="font-semibold text-text-main">{selectedRun.startTime?.slice(0, 5)} - {selectedRun.endTime?.slice(0, 5)}</span> ({selectedRun.occurrenceDate || selectedDate}) • {currentDevice ? currentDevice.label : 'Nhá Tôm'} {currentDevice?.pondName ? `(${currentDevice.pondName})` : ''}
                </p>
              )}
            </div>

            {imageUrls.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                {/* 4 Chế độ xem: 1 Cột, 2 Cột, 3 Cột, 4 Cột */}
                <div className="flex items-center bg-surface-base rounded-xl p-0.5 ring-1 ring-black/[0.05] shadow-input-inner gap-0.5">
                  <button
                    onClick={() => setGridColumns(1)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                      gridColumns === 1
                        ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                    title="Chế độ xem Cực Lớn (1 cột)"
                  >
                    <Rows size={13} weight="bold" />
                    <span>1 Cột</span>
                  </button>
                  <button
                    onClick={() => setGridColumns(2)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                      gridColumns === 2
                        ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                    title="Chế độ xem Rộng (2 cột - Mặc định)"
                  >
                    <Columns size={13} weight="bold" />
                    <span>2 Cột</span>
                  </button>
                  <button
                    onClick={() => setGridColumns(3)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                      gridColumns === 3
                        ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                    title="Chế độ xem Lưới vừa (3 cột)"
                  >
                    <SquaresFour size={13} weight="bold" />
                    <span>3 Cột</span>
                  </button>
                  <button
                    onClick={() => setGridColumns(4)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                      gridColumns === 4
                        ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                    title="Chế độ xem Lưới nhỏ (4 cột)"
                  >
                    <GridFour size={13} weight="bold" />
                    <span>4 Cột</span>
                  </button>
                </div>

                <button
                  onClick={() => setLightboxIndex(0)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-blue text-white shadow-volume-btn hover:shadow-volume-btn-hover transition-all duration-300 ease-spring active:scale-95 cursor-pointer shrink-0"
                >
                  <Eye size={14} weight="bold" />
                  <span>Toàn màn hình</span>
                </button>
              </div>
            )}
          </div>

          {/* Gallery Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 no-scrollbar">
            {!deviceId ? (
              <div className="flex flex-col items-center justify-center h-80 text-center px-4">
                <div className="w-16 h-16 rounded-3xl bg-surface-base ring-1 ring-black/[0.04] flex items-center justify-center text-slate-400 mb-3">
                  <Camera size={32} weight="duotone" />
                </div>
                <h3 className="text-sm font-bold text-text-main">Chưa chọn thiết bị Nhá Tôm</h3>
                <p className="text-xs text-text-muted max-w-sm mt-1">
                  Vui lòng chọn thiết bị và lần chạy lịch trình ở thanh bên trái để tải ảnh nhận diện.
                </p>
              </div>
            ) : !selectedRun ? (
              <div className="flex flex-col items-center justify-center h-80 text-center px-4">
                <div className="w-16 h-16 rounded-3xl bg-surface-base ring-1 ring-black/[0.04] flex items-center justify-center text-slate-400 mb-3">
                  <Clock size={32} weight="duotone" />
                </div>
                <h3 className="text-sm font-bold text-text-main">Chưa chọn lần chạy lịch trình</h3>
                <p className="text-xs text-text-muted max-w-sm mt-1">
                  Chọn một khung giờ chạy từ danh sách bên trái để xem các bức ảnh AI chụp trong lần chạy đó.
                </p>
              </div>
            ) : isLoadingImages ? (
              <div className={`grid ${imageGridClass} py-1`}>
                {[1, 2, 3, 4].map(idx => (
                  <div key={idx} className="flex flex-col bg-surface-base rounded-2xl p-3.5 animate-pulse ring-1 ring-black/[0.04]">
                    <div className="w-full aspect-video bg-slate-200/70 rounded-xl mb-2.5"></div>
                    <div className="h-4 bg-slate-200/70 rounded-lg w-2/3 mb-2"></div>
                    <div className="h-3 bg-slate-200/60 rounded-lg w-1/3"></div>
                  </div>
                ))}
              </div>
            ) : imageFetchError ? (
              <div className="flex flex-col items-center justify-center h-80 text-center px-4 bg-rose-50/50 rounded-2xl ring-1 ring-rose-200/60 p-6">
                <WarningCircle size={40} weight="fill" className="text-rose-500 mb-2" />
                <h3 className="text-sm font-bold text-rose-800">Không thể tải ảnh AI</h3>
                <p className="text-xs text-rose-600 max-w-md mt-1">{imageFetchError}</p>
                <div className="mt-4 p-3.5 bg-white rounded-xl text-left text-[11px] text-slate-600 max-w-md ring-1 ring-black/[0.05] flex items-start gap-2.5">
                  <Info size={16} weight="bold" className="text-brand-blue shrink-0 mt-0.5" />
                  <span>
                    Nếu Azure Blob container ở chế độ private, bạn có thể dán Storage Account Key hoặc SAS Token vào ô <strong>Khóa Ký Azure</strong> trong bộ lọc để mở ảnh.
                  </span>
                </div>
              </div>
            ) : imageUrls.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-80 text-center px-4">
                <div className="w-16 h-16 rounded-3xl bg-surface-base ring-1 ring-black/[0.04] flex items-center justify-center text-slate-400 mb-3">
                  <Images size={32} weight="duotone" />
                </div>
                <h3 className="text-sm font-bold text-text-main">Chưa có ảnh AI xử lý thành công</h3>
                <p className="text-xs text-text-muted max-w-sm mt-1">
                  Lần chạy này không có ảnh lưu lại (có thể do lỗi kết nối camera hoặc lần chạy bị bỏ lỡ).
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 py-1">
                {/* Banner cảnh báo phát hiện lệch Storage Account (Nguyên nhân lỗi 403) */}
                {detectedAccountMismatch && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ring-1 ring-amber-500/15 shadow-xs">
                    <div className="flex items-start gap-2.5">
                      <WarningCircle size={20} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-amber-900">Phát hiện nguyên nhân lỗi xác thực 403 (Lệch Storage Account): </span>
                        <div className="mt-1 text-[11.5px] text-amber-800 leading-relaxed">
                          Ảnh AI lưu tại tài khoản <code className="font-mono font-bold text-amber-900 bg-amber-200/70 px-1.5 py-0.5 rounded ring-1 ring-amber-400/30">{detectedAccountMismatch.urlAccount}</code> (DEV), nhưng khóa ký hiện tại đang dùng cho tài khoản <code className="font-mono font-bold text-amber-900 bg-amber-200/70 px-1.5 py-0.5 rounded ring-1 ring-amber-400/30">{detectedAccountMismatch.keyAccount}</code> (STAGING).
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setIsFilterExpanded(true);
                        setTimeout(() => {
                          const input = document.querySelector('input[placeholder*="Dán ConnectionString"]') as HTMLInputElement;
                          if (input) input.focus();
                        }, 200);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shrink-0 transition-all cursor-pointer shadow-xs active:scale-95 text-center"
                    >
                      Đổi khóa cho {detectedAccountMismatch.urlAccount}
                    </button>
                  </div>
                )}

                <div className={`grid ${imageGridClass}`}>
                {imageUrls.map((url, index) => {
                  const hasError = failedImageUrls.has(url);
                  const mismatch = checkStorageAccountMismatch(url, sasToken);
                  const signedUrl = appendSasToken(url, sasToken);
                  const fileName = url.split('/').pop() || `image_${index + 1}.jpg`;

                  return (
                    <div
                      key={url || index}
                      className="group bg-surface-base hover:bg-white rounded-2xl p-3.5 ring-1 ring-black/[0.04] hover:ring-brand-blue/30 shadow-sm hover:shadow-volume-panel transition-all duration-500 ease-spring flex flex-col cursor-pointer"
                      onClick={() => {
                        setLightboxIndex(index);
                        setLightboxZoom(1);
                        setLightboxRotation(0);
                      }}
                    >
                      {/* Image Container Frame: Tỉ lệ chuẩn 16:9 (aspect-video) khớp chính xác hình dạng ảnh camera */}
                      <div className="relative w-full aspect-video bg-slate-950 rounded-xl overflow-hidden mb-2.5 ring-1 ring-black/10 shadow-inner flex items-center justify-center">
                        {hasError ? (
                          <div className="flex flex-col items-center justify-center text-center p-3 text-white/90">
                            <WarningCircle size={28} weight="fill" className="text-amber-400 mb-1" />
                            <span className="text-xs font-bold text-amber-200">
                              {mismatch.isMismatch ? 'Lỗi xác thực 403 (Lệch tài khoản)' : 'Lỗi tải ảnh'}
                            </span>
                            <span className="text-[10px] text-white/65 mt-0.5 max-w-[190px] leading-tight">
                              {mismatch.isMismatch ? (
                                <>Ảnh: <code className="text-amber-300 font-mono font-bold">{mismatch.urlAccount}</code> • Cần khóa Dev</>
                              ) : (
                                'Container private / Cần khóa SAS'
                              )}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsFilterExpanded(true);
                                setTimeout(() => {
                                  const sasInput = document.querySelector('input[placeholder*="Dán ConnectionString"]') as HTMLInputElement;
                                  if (sasInput) sasInput.focus();
                                }, 250);
                              }}
                              className="mt-2 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[10px] font-semibold text-white transition-all cursor-pointer shadow-xs active:scale-95"
                            >
                              {mismatch.isMismatch ? `Nhập khóa ${mismatch.urlAccount}` : 'Nhập khóa SAS'}
                            </button>
                          </div>
                        ) : (
                          <img
                            src={signedUrl}
                            alt={`Ảnh AI nhận diện #${index + 1}`}
                            loading="lazy"
                            onError={() => {
                              setFailedImageUrls(prev => new Set(prev).add(url));
                            }}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-spring cursor-pointer"
                          />
                        )}

                        {/* Top Badges */}
                        <div className="absolute top-2.5 left-2.5 z-10">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-black/70 backdrop-blur-md text-white ring-1 ring-white/20 shadow-xs">
                            #{index + 1}
                          </span>
                        </div>

                        <div className="absolute top-2.5 right-2.5 z-10">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/90 backdrop-blur-md text-white flex items-center gap-1 shadow-xs ring-1 ring-white/20">
                            <Sparkle size={11} weight="fill" />
                            AI Processed
                          </span>
                        </div>

                        {/* Center Hover Overlay Pill */}
                        {!hasError && (
                          <div className="absolute inset-0 bg-black/30 backdrop-blur-[1.5px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-spring flex items-center justify-center cursor-pointer z-10">
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 text-slate-900 font-bold text-xs shadow-volume-panel backdrop-blur-md scale-95 group-hover:scale-100 transition-transform duration-300 ease-spring ring-1 ring-black/5">
                              <MagnifyingGlassPlus size={15} weight="bold" className="text-brand-blue" />
                              <span>Phóng to toàn màn hình</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Card Bottom Meta Bar */}
                      <div className="flex items-center justify-between pt-1 px-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-white ring-1 ring-black/5 flex items-center justify-center text-slate-400 group-hover:text-brand-blue group-hover:ring-brand-blue/20 transition-all shrink-0">
                            <Images size={15} weight="bold" />
                          </div>
                          <span className="text-xs font-mono font-medium text-text-muted truncate max-w-[180px] sm:max-w-xs group-hover:text-text-main transition-colors" title={fileName}>
                            {fileName}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-xl text-slate-400 hover:text-brand-blue hover:bg-surface-input ring-1 ring-transparent hover:ring-black/5 transition-all duration-200 cursor-pointer"
                            title="Mở ảnh trong tab mới"
                          >
                            <ArrowSquareOut size={16} weight="bold" />
                          </a>
                          <a
                            href={signedUrl}
                            download={fileName}
                            className="p-2 rounded-xl text-slate-400 hover:text-brand-blue hover:bg-surface-input ring-1 ring-transparent hover:ring-black/5 transition-all duration-200 cursor-pointer"
                            title="Tải ảnh về máy"
                          >
                            <DownloadSimple size={16} weight="bold" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </div>

      </div>

      {/* 5. Fullscreen Lightbox Modal */}
      {lightboxIndex !== null && imageUrls[lightboxIndex] && createPortal(
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col animate-in fade-in duration-200">

          {/* Lightbox Top Control Bar */}
          <div className="flex items-center justify-between px-6 py-4 bg-black/40 border-b border-white/10 text-white z-20 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold tracking-wider">
                Ảnh #{lightboxIndex + 1} / {imageUrls.length}
              </span>
              <span className="text-white/30">•</span>
              <span className="text-xs font-mono text-white/70 truncate max-w-sm hidden sm:inline">
                {imageUrls[lightboxIndex].split('/').pop()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Zoom Out */}
              <button
                onClick={() => setLightboxZoom(prev => Math.max(0.5, prev - 0.25))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                title="Thu nhỏ (-)"
              >
                <MagnifyingGlassMinus size={18} weight="bold" />
              </button>

              {/* Zoom Reset */}
              <button
                onClick={() => setLightboxZoom(1)}
                className="text-xs font-mono px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-white/90 min-w-[54px] text-center cursor-pointer transition-all"
                title="Đặt lại kích thước 100%"
              >
                {Math.round(lightboxZoom * 100)}%
              </button>

              {/* Zoom In */}
              <button
                onClick={() => setLightboxZoom(prev => Math.min(3, prev + 0.25))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                title="Phóng to (+)"
              >
                <MagnifyingGlassPlus size={18} weight="bold" />
              </button>

              {/* Rotate */}
              <button
                onClick={() => setLightboxRotation(prev => (prev + 90) % 360)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                title="Xoay 90 độ"
              >
                <ArrowClockwise size={18} weight="bold" />
              </button>

              {/* Download */}
              <a
                href={appendSasToken(imageUrls[lightboxIndex], sasToken)}
                download={`mebieco-shrimp-ai-${lightboxIndex + 1}.jpg`}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                title="Tải ảnh"
              >
                <DownloadSimple size={18} weight="bold" />
              </a>

              {/* Open in new tab */}
              <a
                href={appendSasToken(imageUrls[lightboxIndex], sasToken)}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                title="Mở trong tab mới"
              >
                <ArrowSquareOut size={18} weight="bold" />
              </a>

              {/* Close Modal */}
              <button
                onClick={() => setLightboxIndex(null)}
                className="p-2 rounded-xl bg-white/20 hover:bg-rose-500 text-white transition-all ml-3 cursor-pointer"
                title="Đóng (Esc)"
              >
                <X size={20} weight="bold" />
              </button>
            </div>
          </div>

          {/* Lightbox Main Image Stage */}
          <div className="flex-1 relative flex items-center justify-center p-6 overflow-hidden select-none">
            {/* Prev Button */}
            {imageUrls.length > 1 && (
              <button
                onClick={() => {
                  setLightboxIndex(prev => (prev !== null && prev > 0 ? prev - 1 : imageUrls.length - 1));
                  setLightboxZoom(1);
                  setLightboxRotation(0);
                }}
                className="absolute left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-brand-blue text-white flex items-center justify-center transition-all z-30 cursor-pointer shadow-2xl backdrop-blur-md"
                title="Ảnh trước (Mũi tên trái)"
              >
                <CaretLeft size={24} weight="bold" />
              </button>
            )}

            {/* Image display */}
            <div className="max-w-full max-h-full flex items-center justify-center transition-transform duration-300">
              <img
                src={appendSasToken(imageUrls[lightboxIndex], sasToken)}
                alt={`Ảnh AI phóng to #${lightboxIndex + 1}`}
                style={{
                  transform: `scale(${lightboxZoom}) rotate(${lightboxRotation}deg)`,
                  maxHeight: 'calc(100vh - 180px)',
                  maxWidth: 'calc(100vw - 120px)'
                }}
                className="object-contain rounded-xl shadow-2xl transition-transform duration-200 cursor-grab active:cursor-grabbing"
              />
            </div>

            {/* Next Button */}
            {imageUrls.length > 1 && (
              <button
                onClick={() => {
                  setLightboxIndex(prev => (prev !== null && prev < imageUrls.length - 1 ? prev + 1 : 0));
                  setLightboxZoom(1);
                  setLightboxRotation(0);
                }}
                className="absolute right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-brand-blue text-white flex items-center justify-center transition-all z-30 cursor-pointer shadow-2xl backdrop-blur-md"
                title="Ảnh tiếp theo (Mũi tên phải)"
              >
                <CaretRight size={24} weight="bold" />
              </button>
            )}
          </div>

          {/* Lightbox Bottom Thumbnail Filmstrip */}
          {imageUrls.length > 1 && (
            <div className="h-20 bg-black/50 border-t border-white/10 px-6 py-2 flex items-center justify-center gap-2 overflow-x-auto no-scrollbar z-20 shrink-0">
              {imageUrls.map((url, idx) => {
                const isCurrent = idx === lightboxIndex;
                const thumbSigned = appendSasToken(url, sasToken);

                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setLightboxIndex(idx);
                      setLightboxZoom(1);
                      setLightboxRotation(0);
                    }}
                    className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 transition-all cursor-pointer ${
                      isCurrent
                        ? 'ring-2 ring-brand-blue scale-105 opacity-100'
                        : 'opacity-50 hover:opacity-80 ring-1 ring-white/20'
                    }`}
                  >
                    <img src={thumbSigned} alt={`Thumb #${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          )}

        </div>,
        document.body
      )}

    </div>
  );
}

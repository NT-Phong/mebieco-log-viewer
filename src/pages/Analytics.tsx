import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Database,
  CheckCircle,
  WarningCircle,
  Clock,
  ArrowsClockwise,
  ArrowRight,
  UserCheck,
  Pulse,
  HardDrives,
  Broadcast,
  WifiHigh,
  Circuitry,
  ShareNetwork,
  ChartPie,
  Camera,
  Wind,
  Drop,
  Gauge,
  ThermometerSimple,
  ArrowSquareOut,
  Funnel
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useToast } from '../contexts/ToastContext';
import { activityLogApi } from '../api/activityLogApi';
import { telemetryApi } from '../api/telemetryApi';
import { sensorApi } from '../api/sensorApi';
import { deviceApi, type DeviceItem } from '../api/deviceApi';
import { getMyZones, type ZoneDto } from '../api/zoneApi';
import { ActorType, ActionResult, type DeviceActivityLog } from '../types/activityLogTypes';
import type { SensorDataHistoryDto } from '../types/sensor';
import Dropdown from '../components/ui/Dropdown';

gsap.registerPlugin(useGSAP);

interface LiveFeedItem {
  id: string;
  source: 'activity' | 'telemetry' | 'sensor';
  sourceLabel: string;
  timestamp: string;
  title: string;
  subtitle: string;
  status: 'success' | 'warning' | 'error';
  statusLabel: string;
  targetUrl: string;
}

export default function Analytics() {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // 1. Bộ lọc chính
  const [selectedZone, setSelectedZone] = useState<string>('');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'all'>('all');

  // 2. Chế độ sơ đồ
  const [diagramMode, setDiagramMode] = useState<'topology' | 'matrix'>('topology');

  // 3. Bộ lọc danh sách nhật ký gần đây
  const [feedFilter, setFeedFilter] = useState<'all' | 'alert' | 'activity' | 'sensor' | 'telemetry'>('all');

  // 4. Dữ liệu từ API
  const [zones, setZones] = useState<ZoneDto[]>([]);
  const [activityLogs, setActivityLogs] = useState<DeviceActivityLog[]>([]);
  const [totalActivityCount, setTotalActivityCount] = useState<number>(0);

  const [telemetryLogs, setTelemetryLogs] = useState<any[]>([]);
  const [totalTelemetryCount, setTotalTelemetryCount] = useState<number>(0);

  const [sensorLogs, setSensorLogs] = useState<SensorDataHistoryDto[]>([]);
  const [totalSensorCount, setTotalSensorCount] = useState<number>(0);

  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Helper tính thời gian tương đối
  const formatTimeAgo = useCallback((dateStr?: string) => {
    if (!dateStr) return 'Chưa có';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

      if (diffSec < 10) return 'Vừa xong';
      if (diffSec < 60) return `${diffSec} giây trước`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin} phút trước`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `${diffHours} giờ trước`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 30) return `${diffDays} ngày trước`;
      return date.toLocaleDateString('vi-VN');
    } catch {
      return dateStr;
    }
  }, []);

  // Chuyển đổi tên hành động sang tiếng Việt chuẩn
  const formatActionTitle = useCallback((title?: string) => {
    if (!title) return 'Thao tác thiết bị';
    const lower = title.toLowerCase();
    if (lower.includes('shrimptray lowered') || lower.includes('lowered')) return 'Hạ nhá tôm AI';
    if (lower.includes('shrimptray raised') || lower.includes('raised')) return 'Kéo nhá tôm AI';
    if (lower.includes('turn on') || lower.includes('turnon')) return `Bật ${title.replace(/turn\s*on/i, '').trim() || 'thiết bị'}`;
    if (lower.includes('turn off') || lower.includes('turnoff')) return `Tắt ${title.replace(/turn\s*off/i, '').trim() || 'thiết bị'}`;
    if (lower.includes('feed')) return 'Cho ăn tự động';
    return title;
  }, []);

  // Mốc thời gian lọc
  const startTimeParam = useMemo(() => {
    if (timeRange === 'all') return undefined;
    const now = new Date();
    if (timeRange === '24h') {
      now.setHours(now.getHours() - 24);
    } else if (timeRange === '7d') {
      now.setDate(now.getDate() - 7);
    } else if (timeRange === '30d') {
      now.setDate(now.getDate() - 30);
    }
    return now.toISOString();
  }, [timeRange]);

  // Tải danh sách Zone
  useEffect(() => {
    getMyZones()
      .then(res => setZones(res || []))
      .catch(err => console.error('Lỗi tải danh sách khu vực:', err));
  }, []);

  // Tải dữ liệu từ 3 luồng
  const fetchAnalyticsData = useCallback(async (showIndicator = false) => {
    if (showIndicator) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [telemetryResult, sensorResult, activityResult, devicesResult] = await Promise.allSettled([
        telemetryApi.getHistory({
          page: 1,
          pageSize: 20,
          zoneId: selectedZone || undefined,
          startTime: startTimeParam
        }),
        sensorApi.getSensorRawData({
          Page: 1,
          PageSize: 20,
          StartTime: startTimeParam
        }),
        activityLogApi.getActivityLogs({
          page: 1,
          pageSize: 25,
          includeTotalCount: true,
          zoneId: selectedZone || undefined,
          startTime: startTimeParam
        }),
        deviceApi.getDevices({
          zoneId: selectedZone || undefined,
          page: 1,
          pageSize: 200
        })
      ]);

      if (telemetryResult.status === 'fulfilled') {
        const tData = telemetryResult.value;
        setTelemetryLogs(tData?.items || []);
        setTotalTelemetryCount(tData?.totalCount || (tData?.items?.length || 0));
      }

      if (sensorResult.status === 'fulfilled') {
        const sData = sensorResult.value;
        setSensorLogs(sData?.items || []);
        setTotalSensorCount(sData?.totalCount || (sData?.items?.length || 0));
      }

      if (activityResult.status === 'fulfilled') {
        const aData = activityResult.value;
        setActivityLogs(aData?.items || []);
        setTotalActivityCount(aData?.totalCount || (aData?.items?.length || 0));
      }

      if (devicesResult.status === 'fulfilled') {
        setDevices(devicesResult.value || []);
      }

    } catch (err: any) {
      console.error('Lỗi tải dữ liệu Analytics:', err);
      showToast('Không thể cập nhật dữ liệu chẩn đoán: ' + (err?.message || 'Lỗi mạng'), 'error');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedZone, startTimeParam, showToast]);

  useEffect(() => {
    fetchAnalyticsData(false);
  }, [fetchAnalyticsData]);

  // Phân loại thiết bị thành 5 nhóm
  const classifyDevice = useCallback((device: DeviceItem) => {
    const type = device.deviceType;
    const name = (device.name || '').toLowerCase();
    const code = (device.deviceCode || '').toLowerCase();

    if (type && type >= 11 && type <= 19) return 'paddleWheel';
    if (type && type >= 21 && type <= 29) return 'airBlower';
    if (type && type >= 31 && type <= 39) return 'feeder';
    if (type && type >= 41 && type <= 49) return 'syphon';

    if (name.includes('quạt') || code.includes('qn') || code.includes('pw')) return 'paddleWheel';
    if (name.includes('xục') || name.includes('sục') || name.includes('oxy') || name.includes('khí')) return 'airBlower';
    if (name.includes('ăn') || code.includes('mca') || code.includes('feed')) return 'feeder';
    if (name.includes('nhá') || name.includes('tray') || name.includes('camera') || name.includes('ai')) return 'shrimpTray';
    if (name.includes('cảm biến') || name.includes('sensor') || name.includes('ph') || name.includes('do')) return 'sensor';

    return 'other';
  }, []);

  // Thao tác KTV
  const userActivities = useMemo(() => {
    return activityLogs.filter(log => log.actorType === ActorType.User);
  }, [activityLogs]);

  const latestUserAction = useMemo(() => {
    return userActivities.length > 0 ? userActivities[0] : null;
  }, [userActivities]);

  // Thống kê 5 nhóm thiết bị
  const categoryStats = useMemo(() => {
    const categories = {
      paddleWheel: { label: 'Quạt nước', color: '#005CE6', icon: Wind, total: 0, online: 0 },
      airBlower: { label: 'Máy sục khí', color: '#0D9488', icon: Drop, total: 0, online: 0 },
      feeder: { label: 'Máy cho ăn', color: '#10B981', icon: Gauge, total: 0, online: 0 },
      shrimpTray: { label: 'Nhá tôm AI', color: '#8B5CF6', icon: Camera, total: 0, online: 0 },
      sensor: { label: 'Cảm biến', color: '#F59E0B', icon: Circuitry, total: 0, online: 0 }
    };

    devices.forEach(d => {
      const cat = classifyDevice(d);
      if (cat in categories) {
        categories[cat as keyof typeof categories].total++;
        if (d.isOnline) categories[cat as keyof typeof categories].online++;
      } else {
        categories.paddleWheel.total++;
        if (d.isOnline) categories.paddleWheel.online++;
      }
    });

    return categories;
  }, [devices, classifyDevice]);

  // Tô-pô theo phân khu
  const zoneTopologyClusters = useMemo(() => {
    const defaultZoneName = zones.find(z => z.id === selectedZone)?.name || 'Khu vực toàn trại';
    const groups: { [key: string]: { zoneName: string; hubName: string; hubOnline: boolean; devices: DeviceItem[] } } = {};

    devices.forEach((dev) => {
      const key = dev.zoneId || 'default-zone';
      const zName = zones.find(z => z.id === dev.zoneId)?.name || defaultZoneName;
      const hName = dev.deviceHubName || 'Tủ điều khiển';

      if (!groups[key]) {
        groups[key] = {
          zoneName: zName,
          hubName: hName,
          hubOnline: !!dev.isOnline,
          devices: []
        };
      }
      groups[key].devices.push(dev);
    });

    return Object.values(groups).slice(0, 4);
  }, [devices, zones, selectedZone]);

  // Danh sách sự kiện hợp nhất (Unified Feed)
  const allLiveEvents = useMemo(() => {
    const list: LiveFeedItem[] = [];

    // 1. Activity
    activityLogs.forEach(act => {
      const isFailed = act.result === ActionResult.Failed;
      list.push({
        id: `act-${act.id}`,
        source: 'activity',
        sourceLabel: 'Thao tác',
        timestamp: act.createdAt,
        title: formatActionTitle(act.action),
        subtitle: `${act.actorName || act.createdBy || (act.actorType === ActorType.System ? 'Hệ thống' : 'Kỹ thuật viên')} • ${act.deviceName || act.pondName || act.deviceHubName || 'Thiết bị'}`,
        status: isFailed ? 'error' : 'success',
        statusLabel: isFailed ? 'Thất bại' : 'Thành công',
        targetUrl: '/activity-logs'
      });
    });

    // 2. Telemetry
    telemetryLogs.forEach(tel => {
      const isWarning = tel.hasWarning === true;
      const isInvalid = tel.isValid === false;
      const status = isInvalid ? 'error' : (isWarning ? 'warning' : 'success');
      const statusLabel = isInvalid ? 'Lỗi' : (isWarning ? 'Cảnh báo' : 'Hợp lệ');

      list.push({
        id: `tel-${tel.timestamp}-${tel.deviceHubId || tel.deviceId || Math.random()}`,
        source: 'telemetry',
        sourceLabel: 'Telemetry',
        timestamp: tel.timestamp || tel.receivedAt,
        title: tel.code ? `Nhịp truyền mã ${tel.code}` : 'Gói tin telemetry',
        subtitle: `${tel.deviceHubName || tel.hubIotDeviceId || tel.deviceId || 'Tủ điều khiển'}${tel.delayMilliseconds ? ` • ${tel.delayMilliseconds}ms` : ''}`,
        status,
        statusLabel,
        targetUrl: '/logs'
      });
    });

    // 3. Sensor
    sensorLogs.forEach(sen => {
      const isViolation = sen.values?.IsViolation === true;
      const metrics: string[] = [];
      if (sen.values?.ph != null) metrics.push(`pH: ${sen.values.ph.toFixed(1)}`);
      if (sen.values?.do != null) metrics.push(`Oxy: ${sen.values.do.toFixed(2)} mg/L`);
      if (sen.values?.temp != null) metrics.push(`Nhiệt độ: ${sen.values.temp.toFixed(1)}°C`);

      list.push({
        id: `sen-${sen.timestamp}-${sen.sensorDeviceId}`,
        source: 'sensor',
        sourceLabel: 'Cảm biến',
        timestamp: sen.timestamp,
        title: metrics.length > 0 ? metrics.join(' • ') : 'Dữ liệu môi trường',
        subtitle: `Cảm biến: ${sen.sensorDeviceId?.slice(0, 8) || 'Nút cảm biến'}${sen.batteryLevel != null ? ` • Pin ${sen.batteryLevel}%` : ''}`,
        status: isViolation ? 'warning' : 'success',
        statusLabel: isViolation ? 'Vượt ngưỡng' : 'Bình thường',
        targetUrl: '/sensor-history'
      });
    });

    list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return list;
  }, [activityLogs, telemetryLogs, sensorLogs, formatActionTitle]);

  // Lọc feed
  const filteredLiveEvents = useMemo(() => {
    if (feedFilter === 'alert') {
      return allLiveEvents.filter(e => e.status === 'warning' || e.status === 'error');
    }
    if (feedFilter === 'activity') {
      return allLiveEvents.filter(e => e.source === 'activity');
    }
    if (feedFilter === 'sensor') {
      return allLiveEvents.filter(e => e.source === 'sensor');
    }
    if (feedFilter === 'telemetry') {
      return allLiveEvents.filter(e => e.source === 'telemetry');
    }
    return allLiveEvents;
  }, [allLiveEvents, feedFilter]);

  // Thống kê KPI
  const kpiStats = useMemo(() => {
    const totalBigData = totalTelemetryCount + totalSensorCount + totalActivityCount;
    const userCount = userActivities.length;
    const systemCount = activityLogs.length - userCount;

    const failedActivity = activityLogs.filter(l => l.result === ActionResult.Failed).length;
    const warningTelemetry = telemetryLogs.filter(l => l.hasWarning === true || l.isValid === false).length;
    const violationSensor = sensorLogs.filter(l => l.values?.IsViolation === true).length;
    const totalErrors = failedActivity + warningTelemetry + violationSensor;

    const totalSampleCount = activityLogs.length + telemetryLogs.length + sensorLogs.length;
    const errorRateNum = totalSampleCount > 0 ? (totalErrors / totalSampleCount) * 100 : 0;
    const errorRate = errorRateNum.toFixed(1);
    const successRate = (100 - errorRateNum).toFixed(1);

    const totalDev = devices.length;
    const onlineDev = devices.filter(d => d.isOnline).length;
    const offlineDev = totalDev - onlineDev;
    const onlineRate = totalDev > 0 ? Math.round((onlineDev / totalDev) * 100) : 0;

    return {
      totalBigData,
      telemetryCount: totalTelemetryCount,
      sensorCount: totalSensorCount,
      activityCount: totalActivityCount,
      userActionsCount: userCount,
      systemActionsCount: systemCount,
      totalErrors,
      failedActivity,
      warningCount: warningTelemetry + violationSensor,
      errorRate,
      successRate,
      totalDevices: totalDev,
      onlineDevices: onlineDev,
      offlineDevices: offlineDev,
      onlineRate
    };
  }, [
    totalTelemetryCount,
    totalSensorCount,
    totalActivityCount,
    activityLogs,
    telemetryLogs,
    sensorLogs,
    userActivities.length,
    devices
  ]);

  // GSAP Animations
  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      '.reveal-header',
      { y: -15, opacity: 0, filter: 'blur(6px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' }
    );
    tl.fromTo(
      '.reveal-kpi',
      { y: 20, opacity: 0, filter: 'blur(6px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, stagger: 0.06, ease: 'power3.out' },
      '-=0.4'
    );
    tl.fromTo(
      '.reveal-main',
      { y: 25, opacity: 0, filter: 'blur(6px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' },
      '-=0.3'
    );
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-4 sm:gap-5 relative z-10 pb-8 selection:bg-brand-blue/20">

      {/* 1. Filter HUD (Mebieco Soft Structuralism Standard) */}
      <div className="reveal-header bg-surface-panel rounded-2xl md:rounded-[2rem] p-3 px-4 lg:p-4 lg:px-6 shadow-volume-panel ring-1 ring-black/[0.04] shrink-0 z-30 relative flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 flex-1">
          <span className="text-[10px] md:text-xs font-bold uppercase tracking-[0.1em] text-text-muted mr-1 flex items-center gap-1.5 shrink-0">
            <Funnel size={14} weight="bold" /> Lọc
          </span>

          <div className="w-auto min-w-[180px] max-w-[240px] shrink-0">
            <Dropdown
              label="Zone:"
              options={[{ value: '', label: 'Tất cả' }, ...zones.map(z => ({ value: z.id, label: z.name }))]}
              value={selectedZone}
              onChange={(val) => setSelectedZone(val)}
              placeholder="Tất cả"
            />
          </div>

          {/* Lọc Thời Gian */}
          <div className="flex items-center bg-surface-base rounded-xl p-0.5 ring-1 ring-black/[0.05] shadow-input-inner gap-0.5 text-xs font-semibold">
            <button
              onClick={() => setTimeRange('24h')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === '24h'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              24 giờ
            </button>
            <button
              onClick={() => setTimeRange('7d')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === '7d'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              7 ngày
            </button>
            <button
              onClick={() => setTimeRange('all')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === 'all'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Tất cả
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Trạng thái hệ thống */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-base rounded-xl ring-1 ring-black/5 shadow-inner">
            <div
              className={`w-2 h-2 rounded-full ${
                Number(kpiStats.errorRate) === 0
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                  : Number(kpiStats.errorRate) < 5
                  ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]'
                  : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
              } animate-pulse`}
            />
            <span className="text-xs font-semibold text-text-main">
              {Number(kpiStats.errorRate) === 0 ? 'Hệ thống ổn định' : `Lỗi ${kpiStats.errorRate}%`}
            </span>
          </div>

          {/* Nút Làm Mới */}
          <button
            onClick={() => fetchAnalyticsData(true)}
            disabled={isLoading || isRefreshing}
            className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-sm hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer group"
            title="Làm mới"
          >
            <ArrowsClockwise
              size={16}
              weight="bold"
              className={`group-hover:rotate-180 transition-transform duration-500 ${isRefreshing ? 'animate-spin text-brand-blue' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* 2. Bento Grid 4 Khối Chỉ Số */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 shrink-0">

        {/* KPI 1: Tổng Bản Ghi */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-5 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-blue"></span>
              TỔNG BẢN GHI
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-brand-blue ring-1 ring-blue-200/60 flex items-center justify-center">
              <Database size={16} weight="bold" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-text-main">
              {isLoading ? '--' : kpiStats.totalBigData.toLocaleString('vi-VN')}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-text-muted py-1 px-2.5 bg-surface-base rounded-xl ring-1 ring-black/[0.03] mb-3">
            <span className="text-sky-700">Telemetry: {isLoading ? '--' : kpiStats.telemetryCount.toLocaleString('vi-VN')}</span>
            <span className="text-black/15">•</span>
            <span className="text-amber-700">Cảm biến: {isLoading ? '--' : kpiStats.sensorCount.toLocaleString('vi-VN')}</span>
            <span className="text-black/15">•</span>
            <span className="text-purple-700">Thao tác: {isLoading ? '--' : kpiStats.activityCount.toLocaleString('vi-VN')}</span>
          </div>

          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-xs text-text-muted">
            <span className="flex items-center gap-1">
              <Clock size={12} weight="bold" className="text-slate-400" />
              Mới nhất:
            </span>
            <span className="font-semibold text-brand-blue">
              {allLiveEvents.length > 0 ? formatTimeAgo(allLiveEvents[0].timestamp) : 'Chưa có'}
            </span>
          </div>
        </div>

        {/* KPI 2: Thao Tác Điều Khiển */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-5 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
              THAO TÁC ĐIỀU KHIỂN
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 ring-1 ring-purple-200/60 flex items-center justify-center">
              <Users size={16} weight="bold" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-purple-700">
              {isLoading ? '--' : kpiStats.userActionsCount.toLocaleString('vi-VN')}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-text-muted py-1 px-2.5 bg-surface-base rounded-xl ring-1 ring-black/[0.03] mb-3">
            <span className="text-purple-700">Kỹ thuật viên: {isLoading ? '--' : kpiStats.userActionsCount}</span>
            <span className="text-black/15">•</span>
            <span className="text-slate-600">Tự động: {isLoading ? '--' : kpiStats.systemActionsCount}</span>
          </div>

          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-xs text-text-muted truncate">
            <span className="flex items-center gap-1 shrink-0">
              <UserCheck size={12} weight="bold" className="text-purple-500" />
              Gần nhất:
            </span>
            <span className="font-semibold text-text-main truncate ml-1 max-w-[140px]" title={latestUserAction?.actorName || latestUserAction?.createdBy || 'Chưa có'}>
              {latestUserAction?.actorName || latestUserAction?.createdBy || 'Chưa có'}
            </span>
          </div>
        </div>

        {/* KPI 3: Tỷ Lệ Lỗi & Cảnh Báo */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-5 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${Number(kpiStats.errorRate) === 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
              TỶ LỆ LỖI & CẢNH BÁO
            </span>
            <div className={`w-8 h-8 rounded-xl ${Number(kpiStats.errorRate) === 0 ? 'bg-emerald-50 text-emerald-600 ring-emerald-200/60' : 'bg-rose-50 text-rose-600 ring-rose-200/60'} ring-1 flex items-center justify-center`}>
              {Number(kpiStats.errorRate) === 0 ? <CheckCircle size={16} weight="bold" /> : <WarningCircle size={16} weight="bold" />}
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-2.5">
            <span className={`text-3xl font-bold font-mono tracking-tight ${Number(kpiStats.errorRate) === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {isLoading ? '--' : `${kpiStats.errorRate}%`}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-text-muted py-1 px-2.5 bg-surface-base rounded-xl ring-1 ring-black/[0.03] mb-3">
            <span className="text-rose-600">{isLoading ? '--' : kpiStats.failedActivity} lỗi</span>
            <span className="text-black/15">•</span>
            <span className="text-amber-700">{isLoading ? '--' : kpiStats.warningCount} cảnh báo</span>
          </div>

          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-xs text-text-muted">
            <span className="text-text-muted">Trạng thái:</span>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
              Number(kpiStats.errorRate) === 0
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            }`}>
              {Number(kpiStats.errorRate) === 0 ? 'Ổn định' : 'Cần kiểm tra'}
            </span>
          </div>
        </div>

        {/* KPI 4: Thiết Bị Trực Tuyến */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-5 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
              THIẾT BỊ TRỰC TUYẾN
            </span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-200/60 flex items-center justify-center">
              <WifiHigh size={16} weight="bold" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-text-main">
              {isLoading ? '--' : `${kpiStats.onlineDevices} / ${kpiStats.totalDevices}`}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-medium text-text-muted py-1 px-2.5 bg-surface-base rounded-xl ring-1 ring-black/[0.03] mb-3 truncate">
            <span>Quạt: {categoryStats.paddleWheel.online}</span>
            <span>•</span>
            <span>Sục: {categoryStats.airBlower.online}</span>
            <span>•</span>
            <span>Ăn: {categoryStats.feeder.online}</span>
            <span>•</span>
            <span>Nhá: {categoryStats.shrimpTray.online}</span>
            <span>•</span>
            <span>CB: {categoryStats.sensor.online}</span>
          </div>

          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-xs text-text-muted">
            <span className="text-text-muted">Tỷ lệ trực tuyến:</span>
            <span className="text-teal-700 font-bold font-mono bg-teal-50 px-2 py-0.5 rounded-md ring-1 ring-teal-200">
              {isLoading ? '--' : `${kpiStats.onlineRate}%`}
            </span>
          </div>
        </div>

      </div>

      {/* 3. Khu Vực Hoạt Động Chính 2 Cột (7 : 5) */}
      <div className="reveal-main grid grid-cols-1 xl:grid-cols-12 gap-5 flex-1 min-h-0">

        {/* CỘT TRÁI (7/12): SƠ ĐỒ KẾT NỐI MẠNG & MA TRẬN CHỦNG LOẠI */}
        <div className="xl:col-span-7 flex flex-col bg-surface-panel rounded-[2rem] p-5 shadow-volume-panel ring-1 ring-black/[0.04] min-h-[440px]">

          {/* Header Sơ Đồ & Segmented Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.04] shrink-0">
            <h2 className="text-base font-bold text-text-main tracking-tight">
              {diagramMode === 'topology' ? 'Sơ đồ kết nối mạng' : 'Cơ cấu chủng loại thiết bị'}
            </h2>

            <div className="flex items-center bg-surface-base rounded-xl p-1 ring-1 ring-black/[0.05] shadow-input-inner gap-1 text-xs font-semibold self-start sm:self-auto">
              <button
                onClick={() => setDiagramMode('topology')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  diagramMode === 'topology'
                    ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                <ShareNetwork size={14} weight="bold" />
                <span>Sơ đồ kết nối</span>
              </button>
              <button
                onClick={() => setDiagramMode('matrix')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  diagramMode === 'matrix'
                    ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                <ChartPie size={14} weight="bold" />
                <span>Cơ cấu chủng loại</span>
              </button>
            </div>
          </div>

          {/* CHẾ ĐỘ 1: SƠ ĐỒ KẾT NỐI MẠNG */}
          {diagramMode === 'topology' && (
            <div className="flex-1 flex flex-col gap-3.5 mt-4 overflow-y-auto pr-1 no-scrollbar min-h-[300px]">

              {/* Trạm Gateway Chính */}
              <div className="bg-surface-base rounded-2xl p-3 px-4 flex items-center justify-between ring-1 ring-black/[0.04] shadow-inner shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center ring-1 ring-blue-200/50">
                    <HardDrives size={16} weight="bold" />
                  </div>
                  <span className="text-xs font-bold text-text-main">Gateway trung tâm</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md ring-1 ring-emerald-200">
                    Đang hoạt động
                  </span>
                </div>
              </div>

              {/* Danh Sách Các Khu Vực & Tủ Điều Khiển */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
                {zoneTopologyClusters.map((cluster, cIdx) => (
                  <div key={cIdx} className="bg-surface-base rounded-2xl p-3.5 ring-1 ring-black/[0.04] shadow-xs flex flex-col justify-between group hover:ring-brand-blue/30 transition-all">

                    {/* Tiêu đề Zone */}
                    <div className="flex items-center justify-between mb-2.5 border-b border-black/[0.04] pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-brand-blue"></span>
                        <span className="text-xs font-bold text-text-main">{cluster.zoneName}</span>
                      </div>
                      <span className="text-[10px] font-semibold text-text-muted bg-white px-2 py-0.5 rounded-full ring-1 ring-black/5">
                        {cluster.devices.length} thiết bị
                      </span>
                    </div>

                    {/* Tủ Điều Khiển */}
                    <div className="flex items-center gap-2.5 p-2 bg-white rounded-xl ring-1 ring-black/[0.04] shadow-xs mb-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-brand-blue flex items-center justify-center shrink-0">
                        <Broadcast size={14} weight="bold" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-text-main truncate block">{cluster.hubName}</span>
                      </div>
                    </div>

                    {/* Lưới Thiết Bị Con */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {cluster.devices.slice(0, 4).map((dev, dIdx) => {
                        const cat = classifyDevice(dev);
                        const isOnline = dev.isOnline;
                        return (
                          <div
                            key={dIdx}
                            className={`p-2 rounded-xl ring-1 transition-all flex items-center justify-between gap-2 ${
                              isOnline
                                ? 'bg-white ring-black/[0.04] shadow-xs'
                                : 'bg-slate-100/70 ring-black/[0.02] opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                cat === 'paddleWheel' ? 'bg-blue-50 text-blue-600' :
                                cat === 'airBlower' ? 'bg-teal-50 text-teal-600' :
                                cat === 'feeder' ? 'bg-emerald-50 text-emerald-600' :
                                cat === 'shrimpTray' ? 'bg-purple-50 text-purple-600' :
                                'bg-amber-50 text-amber-600'
                              }`}>
                                {cat === 'paddleWheel' && <Wind size={12} weight="bold" />}
                                {cat === 'airBlower' && <Drop size={12} weight="bold" />}
                                {cat === 'feeder' && <Gauge size={12} weight="bold" />}
                                {cat === 'shrimpTray' && <Camera size={12} weight="bold" />}
                                {cat === 'sensor' && <Circuitry size={12} weight="bold" />}
                                {cat === 'other' && <Pulse size={12} weight="bold" />}
                              </div>
                              <span className="text-[11px] font-semibold text-text-main truncate block leading-tight">
                                {dev.name || dev.deviceCode || 'Thiết bị'}
                              </span>
                            </div>
                            <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]' : 'bg-slate-300'}`}></span>
                          </div>
                        );
                      })}
                    </div>

                  </div>
                ))}
              </div>

            </div>
          )}

          {/* CHẾ ĐỘ 2: MA TRẬN & BIỂU ĐỒ DONUT CHỦNG LOẠI */}
          {diagramMode === 'matrix' && (
            <div className="flex-1 flex flex-col md:flex-row items-center gap-6 mt-4 overflow-y-auto pr-1 no-scrollbar min-h-[300px]">

              {/* Biểu Đồ Donut SVG */}
              <div className="w-full md:w-5/12 flex flex-col items-center justify-center p-4 bg-surface-base rounded-2xl ring-1 ring-black/[0.04] shadow-inner shrink-0">
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#E2E8F0"
                      strokeWidth="12"
                      fill="transparent"
                      className="opacity-40"
                    />
                    {(() => {
                      const total = Math.max(devices.length, 1);
                      let accumulatedPercent = 0;
                      const circum = 2 * Math.PI * 38;

                      return Object.values(categoryStats).map((cat, idx) => {
                        const pct = (cat.total / total);
                        const dashLength = pct * circum;
                        const dashOffset = -accumulatedPercent * circum;
                        accumulatedPercent += pct;

                        return (
                          <circle
                            key={idx}
                            cx="50"
                            cy="50"
                            r="38"
                            stroke={cat.color}
                            strokeWidth="12"
                            fill="transparent"
                            strokeDasharray={`${dashLength} ${circum}`}
                            strokeDashoffset={dashOffset}
                            className="transition-all duration-700 ease-spring hover:stroke-width-[14]"
                          />
                        );
                      });
                    })()}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-bold font-mono tracking-tight text-text-main">{devices.length}</span>
                    <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Thiết bị</span>
                  </div>
                </div>
              </div>

              {/* Bảng Tiến Trình */}
              <div className="w-full md:w-7/12 flex flex-col gap-2">
                {Object.entries(categoryStats).map(([key, cat]) => {
                  const IconComp = cat.icon;
                  const percentOfTotal = devices.length > 0 ? Math.round((cat.total / devices.length) * 100) : 0;
                  const percentOnline = cat.total > 0 ? Math.round((cat.online / cat.total) * 100) : 0;

                  return (
                    <div key={key} className="p-2.5 bg-surface-base rounded-xl ring-1 ring-black/[0.04] shadow-xs flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: cat.color }}
                          >
                            <IconComp size={12} weight="bold" />
                          </div>
                          <span className="text-xs font-bold text-text-main">{cat.label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-mono text-text-main">{cat.online} / {cat.total}</span>
                          <span className="text-[10px] font-semibold text-text-muted bg-white px-1.5 py-0.5 rounded ring-1 ring-black/5">
                            {percentOfTotal}%
                          </span>
                        </div>
                      </div>

                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-spring"
                          style={{
                            width: `${percentOnline}%`,
                            backgroundColor: cat.color
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          )}

        </div>

        {/* CỘT PHẢI (5/12): NHẬT KÝ MỚI GHI NHẬN */}
        <div className="xl:col-span-5 flex flex-col bg-surface-panel rounded-[2rem] p-5 shadow-volume-panel ring-1 ring-black/[0.04] min-h-[440px]">

          {/* Header Bảng Nhật Ký */}
          <div className="flex flex-col gap-3 pb-3 border-b border-black/[0.04] shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text-main tracking-tight">
                Nhật ký gần đây
              </h2>
              <span className="text-xs font-bold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full ring-1 ring-blue-200">
                {filteredLiveEvents.length} bản ghi
              </span>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 text-xs font-semibold">
              <button
                onClick={() => setFeedFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer ${
                  feedFilter === 'all'
                    ? 'bg-brand-blue text-white shadow-xs font-bold'
                    : 'bg-surface-base text-text-muted hover:text-text-main ring-1 ring-black/[0.04]'
                }`}
              >
                Tất cả
              </button>
              <button
                onClick={() => setFeedFilter('alert')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  feedFilter === 'alert'
                    ? 'bg-rose-600 text-white shadow-xs font-bold'
                    : 'bg-surface-base text-text-muted hover:text-rose-600 ring-1 ring-black/[0.04]'
                }`}
              >
                <WarningCircle size={12} weight="bold" />
                Lỗi / Cảnh báo
              </button>
              <button
                onClick={() => setFeedFilter('activity')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer ${
                  feedFilter === 'activity'
                    ? 'bg-purple-600 text-white shadow-xs font-bold'
                    : 'bg-surface-base text-text-muted hover:text-purple-600 ring-1 ring-black/[0.04]'
                }`}
              >
                Thao tác
              </button>
              <button
                onClick={() => setFeedFilter('sensor')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer ${
                  feedFilter === 'sensor'
                    ? 'bg-amber-600 text-white shadow-xs font-bold'
                    : 'bg-surface-base text-text-muted hover:text-amber-600 ring-1 ring-black/[0.04]'
                }`}
              >
                Cảm biến
              </button>
              <button
                onClick={() => setFeedFilter('telemetry')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer ${
                  feedFilter === 'telemetry'
                    ? 'bg-sky-600 text-white shadow-xs font-bold'
                    : 'bg-surface-base text-text-muted hover:text-sky-600 ring-1 ring-black/[0.04]'
                }`}
              >
                Telemetry
              </button>
            </div>
          </div>

          {/* Danh Sách Sự Kiện */}
          <div className="flex-1 overflow-y-auto pr-1 mt-3 space-y-2 no-scrollbar max-h-[360px]">
            {filteredLiveEvents.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-6 bg-surface-base rounded-2xl ring-1 ring-black/[0.03]">
                <Clock size={28} weight="light" className="text-slate-300 mb-2" />
                <span className="text-xs font-bold text-text-main">Không có bản ghi phù hợp</span>
                <span className="text-[11px] text-text-muted mt-0.5 max-w-[220px]">
                  Chưa ghi nhận sự kiện trong khoảng thời gian đã chọn.
                </span>
              </div>
            ) : (
              filteredLiveEvents.map((item) => {
                const isError = item.status === 'error';
                const isWarning = item.status === 'warning';

                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(item.targetUrl)}
                    className="p-3 bg-surface-base rounded-2xl ring-1 ring-black/[0.04] shadow-xs hover:bg-white hover:shadow-sm hover:ring-brand-blue/30 transition-all cursor-pointer group flex items-start gap-2.5"
                  >
                    {/* Icon Nguồn */}
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.source === 'activity' ? 'bg-purple-100 text-purple-700' :
                      item.source === 'sensor' ? 'bg-amber-100 text-amber-700' :
                      'bg-sky-100 text-sky-700'
                    }`}>
                      {item.source === 'activity' && <Pulse size={15} weight="bold" />}
                      {item.source === 'sensor' && <ThermometerSimple size={15} weight="bold" />}
                      {item.source === 'telemetry' && <Broadcast size={15} weight="bold" />}
                    </div>

                    {/* Nội Dung */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-bold text-text-main truncate group-hover:text-brand-blue transition-colors">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-text-muted shrink-0 font-medium">
                          {formatTimeAgo(item.timestamp)}
                        </span>
                      </div>

                      <p className="text-[11px] text-text-muted truncate mb-1">
                        {item.subtitle}
                      </p>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                            isError ? 'bg-rose-100 text-rose-700' :
                            isWarning ? 'bg-amber-100 text-amber-800' :
                            'bg-emerald-100 text-emerald-700'
                          }`}>
                            {item.statusLabel}
                          </span>
                          <span className="text-[9.5px] text-slate-400 font-medium">
                            {item.sourceLabel}
                          </span>
                        </div>

                        <span className="text-[10px] font-semibold text-brand-blue opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                          Chi tiết <ArrowSquareOut size={11} weight="bold" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Điều Hướng */}
          <div className="mt-auto pt-3 border-t border-black/[0.04] flex items-center justify-between text-xs font-medium text-text-muted">
            <button
              onClick={() => navigate('/activity-logs')}
              className="hover:text-brand-blue flex items-center gap-1 transition-colors cursor-pointer"
            >
              Xem tất cả nhật ký <ArrowRight size={12} weight="bold" />
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}

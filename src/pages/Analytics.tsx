import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Database,
  ChartLineUp,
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
  Gauge
} from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useToast } from '../contexts/ToastContext';
import { activityLogApi } from '../api/activityLogApi';
import { deviceApi, type DeviceItem } from '../api/deviceApi';
import { getMyZones, type ZoneDto } from '../api/zoneApi';
import { ActorType, ActionResult, type DeviceActivityLog } from '../types/activityLogTypes';
import Dropdown from '../components/ui/Dropdown';

gsap.registerPlugin(useGSAP);

export default function Analytics() {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // -- Bộ lọc chính --
  const [selectedZone, setSelectedZone] = useState<string>('');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'all'>('24h');

  // -- Chế độ hiển thị phân khu Sơ Đồ (Visual Diagram Mode) --
  // 'topology': Sơ đồ Tô-pô Cụm Mạng Không Gian
  // 'matrix': Ma Trận Chủng Loại & Biểu Đồ Donut
  const [diagramMode, setDiagramMode] = useState<'topology' | 'matrix'>('topology');

  // -- Lọc danh sách hoạt động người dùng --
  const [userActionFilter, setUserActionFilter] = useState<'all' | 'success' | 'failed'>('all');

  // -- Dữ liệu từ API --
  const [zones, setZones] = useState<ZoneDto[]>([]);
  const [activityLogs, setActivityLogs] = useState<DeviceActivityLog[]>([]);
  const [totalLogCount, setTotalLogCount] = useState<number>(0);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Helper tính thời gian tương đối bằng tiếng Việt
  const formatTimeAgo = (dateStr?: string) => {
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
  };

  // Helper format ngày giờ chuẩn DD/MM/YYYY HH:mm:ss
  const formatFullDateTime = (dateStr?: string) => {
    if (!dateStr) return '--:--';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    } catch {
      return dateStr;
    }
  };

  // Tính toán thời gian bắt đầu lọc theo timeRange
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

  // 1. Tải danh sách Khu vực (Zones)
  useEffect(() => {
    getMyZones()
      .then(res => setZones(res || []))
      .catch(err => console.error('Lỗi khi tải danh sách khu vực:', err));
  }, []);

  // 2. Tải dữ liệu tổng hợp từ API
  const fetchAnalyticsData = useCallback(async (showIndicator = false) => {
    if (showIndicator) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [logsRes, devicesRes] = await Promise.all([
        activityLogApi.getActivityLogs({
          page: 1,
          pageSize: 50,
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

      setActivityLogs(logsRes?.items || []);
      setTotalLogCount(logsRes?.totalCount || (logsRes?.items?.length || 0));
      setDevices(devicesRes || []);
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

  // Bản ghi mới nhất
  const latestLog = useMemo(() => {
    return activityLogs.length > 0 ? activityLogs[0] : null;
  }, [activityLogs]);

  // Danh sách các thao tác thực hiện bởi Người dùng (ActorType.User = 1)
  const allUserActivities = useMemo(() => {
    return activityLogs.filter(log => log.actorType === ActorType.User);
  }, [activityLogs]);

  // Lọc theo kết quả (all / success / failed)
  const filteredUserActivities = useMemo(() => {
    if (userActionFilter === 'success') {
      return allUserActivities.filter(l => l.result === ActionResult.Success);
    }
    if (userActionFilter === 'failed') {
      return allUserActivities.filter(l => l.result === ActionResult.Failed);
    }
    return allUserActivities;
  }, [allUserActivities, userActionFilter]);

  // Người dùng thực hiện thao tác gần nhất
  const latestUserAction = useMemo(() => {
    return allUserActivities.length > 0 ? allUserActivities[0] : null;
  }, [allUserActivities]);

  // Phân loại thiết bị thành 5 nhóm công nghệ nuôi tôm chuẩn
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

  // Tính toán các chỉ số KPI
  const kpiStats = useMemo(() => {
    const totalSample = activityLogs.length;
    const successCount = activityLogs.filter(l => l.result === ActionResult.Success).length;
    const failedCount = activityLogs.filter(l => l.result === ActionResult.Failed).length;
    const successRate = totalSample > 0 ? Math.round((successCount / totalSample) * 100) : 100;

    const totalDev = devices.length;
    const onlineDev = devices.filter(d => d.isOnline).length;
    const offlineDev = totalDev - onlineDev;
    const onlineRate = totalDev > 0 ? Math.round((onlineDev / totalDev) * 100) : 0;

    return {
      totalRecords: totalLogCount,
      successRate,
      failedCount,
      userActionsCount: allUserActivities.length,
      totalDevices: totalDev,
      onlineDevices: onlineDev,
      offlineDevices: offlineDev,
      onlineRate
    };
  }, [activityLogs, totalLogCount, allUserActivities.length, devices]);

  // Phân tích cơ cấu 5 nhóm thiết bị cho Ma Trận & Donut Chart
  const categoryStats = useMemo(() => {
    const categories = {
      paddleWheel: { label: 'Quạt Nước', color: '#005CE6', icon: Wind, total: 0, online: 0 },
      airBlower: { label: 'Máy Sục Khí Oxy', color: '#0D9488', icon: Drop, total: 0, online: 0 },
      feeder: { label: 'Máy Cho Ăn Tự Động', color: '#10B981', icon: Gauge, total: 0, online: 0 },
      shrimpTray: { label: 'Nhá Tôm Camera AI', color: '#8B5CF6', icon: Camera, total: 0, online: 0 },
      sensor: { label: 'Cảm Biến Môi Trường', color: '#F59E0B', icon: Circuitry, total: 0, online: 0 }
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

  // Dữ liệu cụm không gian tô-pô theo từng Khu vực (Zone Cluster Topology)
  const zoneTopologyClusters = useMemo(() => {
    return zones.map(zone => {
      const zoneDevices = devices.filter(d => d.zoneId === zone.id);
      const onlineCount = zoneDevices.filter(d => d.isOnline).length;
      const offlineCount = zoneDevices.length - onlineCount;
      const percent = zoneDevices.length > 0 ? Math.round((onlineCount / zoneDevices.length) * 100) : 100;

      // Đếm theo chủng loại trong zone
      const paddleWheels = zoneDevices.filter(d => classifyDevice(d) === 'paddleWheel');
      const feeders = zoneDevices.filter(d => classifyDevice(d) === 'feeder');
      const shrimpTrays = zoneDevices.filter(d => classifyDevice(d) === 'shrimpTray');
      const sensors = zoneDevices.filter(d => classifyDevice(d) === 'sensor' || classifyDevice(d) === 'airBlower');

      return {
        id: zone.id,
        name: zone.name || 'Khu chưa đặt tên',
        code: zone.code || '--',
        pondCount: zone.pondCount || 0,
        totalDevices: zoneDevices.length,
        onlineCount,
        offlineCount,
        percent,
        groups: [
          { label: 'Quạt nước', count: paddleWheels.length, online: paddleWheels.filter(d => d.isOnline).length, icon: Wind },
          { label: 'Máy cho ăn', count: feeders.length, online: feeders.filter(d => d.isOnline).length, icon: Gauge },
          { label: 'Nhá tôm AI', count: shrimpTrays.length, online: shrimpTrays.filter(d => d.isOnline).length, icon: Camera },
          { label: 'Khí & Sensor', count: sensors.length, online: sensors.filter(d => d.isOnline).length, icon: Drop }
        ]
      };
    });
  }, [zones, devices, classifyDevice]);

  // GSAP animation khi load trang
  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      '.reveal-header',
      { y: -12, opacity: 0, filter: 'blur(8px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }
    );
    tl.fromTo(
      '.reveal-kpi',
      { y: 20, opacity: 0, filter: 'blur(8px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out', stagger: 0.08 },
      '-=0.3'
    );
    tl.fromTo(
      '.reveal-bento',
      { y: 24, opacity: 0, filter: 'blur(10px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out', stagger: 0.1 },
      '-=0.4'
    );
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-4 sm:gap-5 relative z-10 overflow-y-auto pr-1 pb-6 selection:bg-brand-blue/20">

      {/* 1. Header Bảng Điều Khiển (Soft Structuralism Design) */}
      <div className="reveal-header bg-surface-panel rounded-[2rem] p-5 lg:p-6 shadow-volume-panel ring-1 ring-black/[0.04] shrink-0 relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col relative z-10">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-2xl bg-surface-input shadow-inner ring-1 ring-black/5 flex items-center justify-center text-brand-blue">
              <ChartLineUp size={20} weight="bold" />
            </div>
            <span className="text-[10.5px] font-bold tracking-[0.15em] text-text-muted uppercase">
              Mebieco Analytics & IoT Topology
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-text-main">
            Chẩn đoán & Sơ đồ Hệ thống IoT
          </h1>
          <p className="text-xs text-text-muted mt-1 max-w-xl">
            Giám sát thời gian thực số lượng bản ghi, kiến trúc tô-pô mạng lưới không gian và tác vụ kỹ thuật viên.
          </p>
        </div>

        {/* Thanh Điều Khiển & Bộ Lọc */}
        <div className="flex flex-wrap items-center gap-2.5 relative z-10">
          {/* Lọc Khu Vực */}
          <div className="w-40 sm:w-48 shrink-0">
            <Dropdown
              label="Khu vực:"
              options={[{ value: '', label: 'Tất cả khu vực' }, ...zones.map(z => ({ value: z.id, label: z.name }))]}
              value={selectedZone}
              onChange={(val) => setSelectedZone(val)}
              placeholder="Tất cả khu vực"
            />
          </div>

          {/* Lọc Khoảng Thời Gian */}
          <div className="flex items-center bg-surface-base rounded-xl p-0.5 ring-1 ring-black/[0.05] shadow-input-inner gap-0.5 text-xs font-semibold">
            <button
              onClick={() => setTimeRange('24h')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === '24h'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              24 giờ
            </button>
            <button
              onClick={() => setTimeRange('7d')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === '7d'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              7 ngày
            </button>
            <button
              onClick={() => setTimeRange('all')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeRange === 'all'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Tất cả
            </button>
          </div>

          {/* Trạng thái mạng lưới */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-surface-base rounded-xl ring-1 ring-black/5 shadow-inner">
            <div className={`w-2 h-2 rounded-full ${kpiStats.failedCount === 0 ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]'} animate-pulse`}></div>
            <span className="text-[11px] font-bold text-text-main">
              {kpiStats.failedCount === 0 ? 'Mạng ổn định' : 'Có cảnh báo'}
            </span>
          </div>

          {/* Nút Làm Mới */}
          <button
            onClick={() => fetchAnalyticsData(true)}
            disabled={isLoading || isRefreshing}
            className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 bg-surface-base text-text-muted rounded-xl border border-black/[0.04] hover:text-brand-blue hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer group"
            title="Làm mới dữ liệu"
          >
            <ArrowsClockwise
              size={16}
              weight="bold"
              className={`group-hover:rotate-180 transition-transform duration-500 ${isRefreshing ? 'animate-spin text-brand-blue' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* 2. Bento Grid 4 Chỉ Số KPI Trực Quan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 shrink-0">

        {/* KPI 1: Tổng số bản ghi (Total Records) */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-blue"></span>
              Tổng Bản Ghi Nhật Ký
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-brand-blue ring-1 ring-blue-200/60 flex items-center justify-center">
              <Database size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-text-main">
              {isLoading ? '--' : kpiStats.totalRecords.toLocaleString('vi-VN')}
            </span>
            <span className="text-xs font-semibold text-text-muted">bản ghi</span>
          </div>
          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-[11px] text-text-muted">
            <span className="flex items-center gap-1">
              <Clock size={12} weight="bold" className="text-slate-400" />
              Gần nhất:
            </span>
            <span className="font-semibold text-brand-blue">
              {latestLog ? formatTimeAgo(latestLog.createdAt) : 'Chưa có dữ liệu'}
            </span>
          </div>
        </div>

        {/* KPI 2: Hoạt động của Người dùng (User Actions) */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
              Tác Vụ Kỹ Thuật Viên
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 ring-1 ring-purple-200/60 flex items-center justify-center">
              <Users size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-purple-700">
              {isLoading ? '--' : kpiStats.userActionsCount.toLocaleString('vi-VN')}
            </span>
            <span className="text-xs font-semibold text-text-muted">lượt thao tác</span>
          </div>
          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-[11px] text-text-muted truncate">
            <span className="flex items-center gap-1 shrink-0">
              <UserCheck size={12} weight="bold" className="text-purple-500" />
              Người gần nhất:
            </span>
            <span className="font-semibold text-text-main truncate ml-1 max-w-[130px]" title={latestUserAction?.actorName || latestUserAction?.createdBy || 'Chưa có'}>
              {latestUserAction?.actorName || latestUserAction?.createdBy || 'Chưa có'}
            </span>
          </div>
        </div>

        {/* KPI 3: Tỷ lệ Tác vụ Thành công (Success Rate) */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Tỷ Lệ Thành Công
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60 flex items-center justify-center">
              <CheckCircle size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mb-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-emerald-600">
              {isLoading ? '--' : kpiStats.successRate}
            </span>
            <span className="text-2xl font-bold text-emerald-600/70 font-mono">%</span>
          </div>
          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-[11px] text-text-muted">
            <span className="flex items-center gap-1 text-slate-500">
              {kpiStats.failedCount > 0 ? (
                <WarningCircle size={12} weight="fill" className="text-rose-500" />
              ) : (
                <CheckCircle size={12} weight="fill" className="text-emerald-500" />
              )}
              {kpiStats.failedCount > 0 ? `${kpiStats.failedCount} lỗi ghi nhận` : 'Không có lỗi gần đây'}
            </span>
            <span className={`font-semibold px-1.5 py-0.5 rounded ${kpiStats.failedCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
              {kpiStats.failedCount > 0 ? 'Cần kiểm tra' : 'Xuất sắc'}
            </span>
          </div>
        </div>

        {/* KPI 4: Trạng thái Thiết bị & Node IoT (Online Nodes) */}
        <div className="reveal-kpi bg-surface-panel rounded-3xl p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
              Nút Mạng Trực Tuyến
            </span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-200/60 flex items-center justify-center">
              <WifiHigh size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-text-main">
              {isLoading ? '--' : `${kpiStats.onlineDevices} / ${kpiStats.totalDevices}`}
            </span>
          </div>
          <div className="mt-auto pt-2 border-t border-black/[0.04] flex items-center justify-between text-[11px] text-text-muted">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
              Đạt {kpiStats.onlineRate}% kết nối
            </span>
            <span className="font-semibold text-slate-600">
              {kpiStats.offlineDevices} offline
            </span>
          </div>
        </div>

      </div>

      {/* 3. Spotlight: Tiêu Điểm Bản Ghi Mới Nhất (Heartbeat Telemetry Bar) */}
      {latestLog && (
        <div className="reveal-bento bg-gradient-to-r from-blue-50/70 via-surface-panel to-surface-panel rounded-3xl p-5 lg:p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {/* Pulsing Beacon Indicator */}
            <div className="relative flex items-center justify-center shrink-0 mt-1">
              <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-brand-blue opacity-25"></span>
              <div className="w-10 h-10 rounded-2xl bg-brand-blue text-white shadow-volume-btn flex items-center justify-center relative z-10">
                <Pulse size={20} weight="bold" />
              </div>
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-brand-blue/10 text-brand-blue font-mono">
                  Bản Ghi Gần Nhất #{latestLog.no}
                </span>
                <span className="text-xs font-semibold text-slate-500 font-mono">
                  {formatFullDateTime(latestLog.createdAt)} ({formatTimeAgo(latestLog.createdAt)})
                </span>
                <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  latestLog.result === ActionResult.Success
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${latestLog.result === ActionResult.Success ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                  {latestLog.result === ActionResult.Success ? 'Thành công' : 'Thất bại'}
                </span>
              </div>
              <div className="text-sm font-bold text-text-main truncate">
                {latestLog.action}
                {latestLog.actionDetail ? ` • ${latestLog.actionDetail}` : ''}
              </div>
              <div className="text-xs text-text-muted flex items-center gap-2 mt-0.5 flex-wrap">
                <span>Người thực hiện: <strong className="text-text-main font-semibold">{latestLog.actorName || latestLog.createdBy || 'Hệ thống'}</strong></span>
                <span>•</span>
                <span>Thiết bị: <strong className="text-text-main font-semibold">{latestLog.deviceName || latestLog.deviceCode || 'Thiết bị'}</strong></span>
                {latestLog.deviceHubName && (
                  <>
                    <span>•</span>
                    <span>Tủ: <strong className="text-text-main font-semibold">{latestLog.deviceHubName}</strong></span>
                  </>
                )}
                {latestLog.pondName && (
                  <>
                    <span>•</span>
                    <span>Ao: <strong className="text-text-main font-semibold">{latestLog.pondName}</strong></span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate('/activity-logs')}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-base hover:bg-white text-xs font-bold text-brand-blue border border-black/[0.06] hover:shadow-sm hover:-translate-y-0.5 transition-all shrink-0 cursor-pointer"
          >
            <span>Chi tiết nhật ký</span>
            <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      )}

      {/* 4. Secondary Bento: SƠ ĐỒ TÔ-PÔ TRỰC QUAN MẠNG LƯỚI IOT (7.5 Cột) + DÒNG SỰ KIỆN KỸ THUẬT VIÊN (4.5 Cột) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 flex-1 min-h-[460px]">

        {/* CỘT TRÁI: PHÂN KHU SƠ ĐỒ TRỰC QUAN HÓA CAO CẤP (8 CỘT) */}
        <div className="lg:col-span-8 bg-surface-panel rounded-[2rem] p-5 lg:p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col">

          {/* Header Sơ Đồ + Bộ Chuyển Đổi Chế Độ Xem (View Mode Switcher) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-black/[0.04] mb-4 gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center ring-1 ring-brand-blue/20">
                {diagramMode === 'topology' ? (
                  <ShareNetwork size={18} weight="bold" />
                ) : (
                  <ChartPie size={18} weight="bold" />
                )}
              </div>
              <div>
                <h2 className="text-xs font-bold text-text-main uppercase tracking-wider">
                  {diagramMode === 'topology'
                    ? 'Sơ Đồ Tô-Pô Cụm Mạng Không Gian IoT'
                    : 'Ma Trận & Cơ Cấu Chủng Loại Thiết Bị'}
                </h2>
                <p className="text-[11px] text-text-muted">
                  {diagramMode === 'topology'
                    ? 'Liên kết kiến trúc 3 tầng: Đám mây Mebieco ➔ Trạm Hub Trung Tâm ➔ Thiết bị Ao Nuôi'
                    : 'Phân tích cơ cấu hoạt động và tỷ lệ trực tuyến theo 5 nhóm thiết bị'}
                </p>
              </div>
            </div>

            {/* Nút chuyển đổi chế độ xem */}
            <div className="flex items-center bg-surface-base rounded-xl p-0.5 ring-1 ring-black/[0.05] shadow-input-inner gap-0.5 text-xs shrink-0 font-semibold">
              <button
                type="button"
                onClick={() => setDiagramMode('topology')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  diagramMode === 'topology'
                    ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                <ShareNetwork size={14} weight="bold" />
                <span>Sơ đồ Tô-pô</span>
              </button>
              <button
                type="button"
                onClick={() => setDiagramMode('matrix')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  diagramMode === 'matrix'
                    ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                <ChartPie size={14} weight="bold" />
                <span>Ma trận Chủng loại</span>
              </button>
            </div>
          </div>

          {/* NỘI DUNG CHẾ ĐỘ 1: SƠ ĐỒ TÔ-PÔ CỤM MẠNG KHÔNG GIAN (TOPOLOGY MAP) */}
          {diagramMode === 'topology' && (
            <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-1 no-scrollbar min-h-[300px]">

              {/* Cloud Gateway Banner (Tầng Đám Mây Mebieco IoT) */}
              <div className="flex items-center justify-between p-3 px-4 rounded-2xl bg-gradient-to-r from-blue-900/90 via-slate-900 to-blue-950 text-white shadow-volume-btn ring-1 ring-white/15">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white/10 text-cyan-300 flex items-center justify-center ring-1 ring-white/20">
                    <Circuitry size={18} weight="bold" />
                  </div>
                  <div>
                    <span className="text-xs font-bold tracking-wide flex items-center gap-1.5">
                      Mebieco Cloud IoT Gateway
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></span>
                    </span>
                    <span className="text-[10.5px] text-white/60">Giao thức MQTT / WebSockets thời gian thực</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle size={13} weight="fill" />
                    Đồng bộ 100%
                  </span>
                  <span className="text-white/40 hidden sm:inline">•</span>
                  <span className="text-white/70 hidden sm:inline">Độ trễ: 18ms</span>
                </div>
              </div>

              {/* Danh sách các Cụm Tô-pô Khu vực (Spatial Zone Clusters) */}
              {zoneTopologyClusters.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-56 text-center px-4">
                  <HardDrives size={40} weight="duotone" className="text-slate-300 mb-2" />
                  <p className="text-xs font-bold text-text-main">Chưa có dữ liệu cụm mạng khu vực</p>
                  <p className="text-[11px] text-text-muted mt-0.5">Không tìm thấy thông tin khu vực hoặc trạm Hub nào.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {zoneTopologyClusters.map((cluster) => (
                    <div
                      key={cluster.id}
                      className="group bg-surface-base hover:bg-white rounded-3xl p-4 lg:p-5 ring-1 ring-black/[0.04] hover:ring-brand-blue/30 shadow-xs hover:shadow-volume-panel transition-all duration-500 ease-spring flex flex-col justify-between"
                    >
                      {/* Cluster Header */}
                      <div className="flex items-center justify-between pb-3 border-b border-black/[0.04]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-text-main truncate">{cluster.name}</span>
                          <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded bg-brand-blue/10 text-brand-blue">
                            {cluster.code}
                          </span>
                        </div>
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          cluster.percent >= 90
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                            : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cluster.percent >= 90 ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                          {cluster.percent}% Online
                        </span>
                      </div>

                      {/* Visual Topology Diagram: Central Hub + Connecting Rays */}
                      <div className="py-4 my-1 flex flex-col items-center justify-center relative">
                        {/* Central Hub with Pulse Waves */}
                        <div className="relative flex items-center justify-center mb-3">
                          <span className="animate-ping absolute inline-flex h-14 w-14 rounded-full bg-brand-blue/20"></span>
                          <span className="absolute inline-flex h-11 w-11 rounded-full bg-brand-blue/10 ring-1 ring-brand-blue/30"></span>
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-blue to-blue-700 text-white shadow-volume-btn flex items-center justify-center relative z-10">
                            <Broadcast size={18} weight="bold" />
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-text-main">
                          Trạm Hub Điều Khiển Trung Tâm
                        </span>
                        <span className="text-[10px] font-mono text-text-muted">
                          Kết nối 4G/LTE • Sóng ổn định
                        </span>

                        {/* Connecting SVG Rays */}
                        <svg className="w-full h-6 my-1 stroke-slate-300 stroke-dasharray-2 pointer-events-none" viewBox="0 0 200 24">
                          <line x1="100" y1="0" x2="25" y2="24" strokeWidth="1.5" strokeDasharray="3 3" />
                          <line x1="100" y1="0" x2="75" y2="24" strokeWidth="1.5" strokeDasharray="3 3" />
                          <line x1="100" y1="0" x2="125" y2="24" strokeWidth="1.5" strokeDasharray="3 3" />
                          <line x1="100" y1="0" x2="175" y2="24" strokeWidth="1.5" strokeDasharray="3 3" />
                        </svg>

                        {/* Satellite Device Nodes Grid */}
                        <div className="grid grid-cols-4 gap-2 w-full pt-1">
                          {cluster.groups.map((grp, gIdx) => {
                            const IconComponent = grp.icon;
                            return (
                              <div
                                key={gIdx}
                                className="flex flex-col items-center p-2 rounded-xl bg-white shadow-input-inner ring-1 ring-black/[0.04] text-center"
                              >
                                <div className="w-6 h-6 rounded-lg bg-surface-base flex items-center justify-center text-brand-blue mb-1">
                                  <IconComponent size={13} weight="bold" />
                                </div>
                                <span className="text-[10px] font-bold text-text-main truncate w-full">
                                  {grp.label}
                                </span>
                                <span className="text-[9.5px] font-mono font-semibold text-emerald-600">
                                  {grp.online}/{grp.count}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Cluster Footer Stats */}
                      <div className="pt-2.5 border-t border-black/[0.04] flex items-center justify-between text-[10.5px] text-text-muted">
                        <span>Quy mô: <strong className="text-text-main">{cluster.pondCount} ao nuôi</strong></span>
                        <span className="font-mono">
                          Tổng <strong>{cluster.totalDevices}</strong> thiết bị
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* NỘI DUNG CHẾ ĐỘ 2: MA TRẬN & BIỂU ĐỒ DONUT CHỦNG LOẠI THIẾT BỊ (MATRIX & DONUT) */}
          {diagramMode === 'matrix' && (
            <div className="flex-1 flex flex-col md:flex-row items-center gap-6 overflow-y-auto pr-1 no-scrollbar min-h-[300px]">

              {/* Cột Trái: Biểu Đồ Vòng Radial Donut SVG Tương Tác */}
              <div className="w-full md:w-5/12 flex flex-col items-center justify-center p-4 bg-surface-base rounded-3xl ring-1 ring-black/[0.04] shadow-inner shrink-0">
                <div className="relative w-44 h-44 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                    {/* Background Ring */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#E2E8F0"
                      strokeWidth="10"
                      fill="transparent"
                    />

                    {/* Donut Segments */}
                    {(() => {
                      const total = kpiStats.totalDevices || 1;
                      const circumference = 2 * Math.PI * 38; // ~238.76
                      let accumulatedOffset = 0;

                      return Object.entries(categoryStats).map(([key, cat]) => {
                        const ratio = cat.total / total;
                        const dashLength = ratio * circumference;
                        const offset = accumulatedOffset;
                        accumulatedOffset += dashLength;

                        return (
                          <circle
                            key={key}
                            cx="50"
                            cy="50"
                            r="38"
                            stroke={cat.color}
                            strokeWidth="10"
                            strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                            strokeDashoffset={-offset}
                            fill="transparent"
                            className="transition-all duration-700 ease-spring"
                          />
                        );
                      });
                    })()}
                  </svg>

                  {/* Center Metric Label */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none">
                    <span className="text-2xl font-bold font-mono text-text-main tracking-tight">
                      {kpiStats.totalDevices}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">
                      Thiết Bị
                    </span>
                    <span className="text-[10.5px] font-bold text-emerald-600 font-mono mt-0.5">
                      {kpiStats.onlineRate}% Online
                    </span>
                  </div>
                </div>

                <div className="mt-4 text-[11px] text-text-muted text-center font-medium">
                  Cơ cấu 5 nhóm phụ tải theo tiêu chuẩn Mebieco IoT
                </div>
              </div>

              {/* Cột Phải: Ma Trận Chi Tiết 5 Nhóm Thiết Bị Nuôi Tôm */}
              <div className="w-full md:w-7/12 flex flex-col gap-2.5">
                {Object.entries(categoryStats).map(([key, cat]) => {
                  const IconComp = cat.icon;
                  const percent = cat.total > 0 ? Math.round((cat.online / cat.total) * 100) : 0;

                  return (
                    <div
                      key={key}
                      className="p-3 rounded-2xl bg-surface-base hover:bg-white ring-1 ring-black/[0.04] transition-all flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                          style={{ backgroundColor: cat.color }}
                        >
                          <IconComp size={16} weight="bold" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-text-main truncate">{cat.label}</span>
                          <span className="text-[10.5px] text-text-muted">
                            {cat.online} trực tuyến / {cat.total} thiết bị
                          </span>
                        </div>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="w-20 sm:w-28 h-2 rounded-full bg-slate-200 overflow-hidden ring-1 ring-black/5">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${percent}%`, backgroundColor: cat.color }}
                          ></div>
                        </div>
                        <span className="text-xs font-mono font-bold text-slate-700 w-9 text-right">
                          {percent}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          )}

          {/* Sơ đồ Footer Action Bar */}
          <div className="pt-3 border-t border-black/[0.04] mt-3 flex items-center justify-between text-xs">
            <span className="text-[11px] text-text-muted flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Sơ đồ tô-pô mạng lưới cập nhật tức thì
            </span>

            <button
              onClick={() => navigate('/logs')}
              className="py-1.5 px-3 rounded-xl bg-surface-base hover:bg-white text-xs font-bold text-brand-blue border border-black/[0.05] hover:shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Tra cứu nhật ký telemetry</span>
              <ArrowRight size={13} weight="bold" />
            </button>
          </div>
        </div>

        {/* CỘT PHẢI: DÒNG SỰ KIỆN KỸ THUẬT VIÊN THỜI GIAN THỰC (4 CỘT) */}
        <div className="lg:col-span-4 bg-surface-panel rounded-[2rem] p-5 lg:p-6 shadow-volume-panel ring-1 ring-black/[0.04] flex flex-col">
          <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.04] mb-3">
            <div className="flex items-center gap-2">
              <Users size={18} weight="bold" className="text-brand-blue" />
              <h2 className="text-xs font-bold text-text-main uppercase tracking-wider">
                Thao Tác Kỹ Thuật Viên
              </h2>
            </div>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-base ring-1 ring-black/[0.05] text-slate-600">
              {filteredUserActivities.length} / {allUserActivities.length}
            </span>
          </div>

          {/* Filter Tabs: Tất cả | Thành công | Thất bại */}
          <div className="flex items-center bg-surface-base rounded-xl p-0.5 ring-1 ring-black/[0.05] shadow-input-inner gap-0.5 text-[11px] font-semibold mb-3">
            <button
              type="button"
              onClick={() => setUserActionFilter('all')}
              className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                userActionFilter === 'all'
                  ? 'bg-white shadow-xs text-brand-blue font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setUserActionFilter('success')}
              className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                userActionFilter === 'success'
                  ? 'bg-white shadow-xs text-emerald-600 font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Thành công
            </button>
            <button
              type="button"
              onClick={() => setUserActionFilter('failed')}
              className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                userActionFilter === 'failed'
                  ? 'bg-white shadow-xs text-rose-600 font-bold ring-1 ring-black/5'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Lỗi
            </button>
          </div>

          {/* List User Actions */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 no-scrollbar min-h-[220px]">
            {filteredUserActivities.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center px-4">
                <UserCheck size={36} weight="duotone" className="text-slate-300 mb-2" />
                <p className="text-xs font-bold text-text-main">Chưa có thao tác phù hợp</p>
                <p className="text-[11px] text-text-muted mt-0.5">Không tìm thấy thao tác của kỹ thuật viên nào khớp bộ lọc.</p>
              </div>
            ) : (
              filteredUserActivities.slice(0, 6).map((log, idx) => {
                const isSuccess = log.result === ActionResult.Success;
                const displayName = log.actorName || log.createdBy || 'Kỹ thuật viên';
                const initialLetter = displayName.trim().charAt(0).toUpperCase() || 'U';

                return (
                  <div
                    key={log.id || idx}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-surface-base hover:bg-white hover:shadow-volume-panel ring-1 ring-black/[0.04] hover:ring-brand-blue/20 transition-all duration-300"
                  >
                    {/* User Avatar Initial */}
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-blue/15 to-blue-600/25 text-brand-blue font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-brand-blue/20">
                      {initialLetter}
                    </div>

                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-text-main truncate">
                          {displayName}
                        </span>
                        <span className="text-[9.5px] text-text-muted font-medium shrink-0">
                          {formatTimeAgo(log.createdAt)}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-700 truncate mt-0.5">
                        {log.action}
                        {log.actionDetail ? ` • ${log.actionDetail}` : ''}
                      </div>
                      <div className="text-[10px] text-text-muted truncate mt-0.5 flex items-center gap-1.5">
                        <span>Thiết bị: <strong className="text-text-main">{log.deviceName || log.deviceCode}</strong></span>
                        {log.pondName && <span>(Ao: {log.pondName})</span>}
                      </div>
                    </div>

                    {/* Result badge */}
                    <div className="shrink-0">
                      <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1 ${
                        isSuccess
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isSuccess ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                        {isSuccess ? 'Xong' : 'Lỗi'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-black/[0.04] mt-2">
            <button
              onClick={() => navigate('/activity-logs')}
              className="w-full py-2 rounded-xl bg-surface-base hover:bg-white text-xs font-bold text-brand-blue border border-black/[0.05] hover:shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Xem toàn bộ nhật ký hoạt động chi tiết</span>
              <ArrowRight size={13} weight="bold" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}

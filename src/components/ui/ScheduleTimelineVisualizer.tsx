import React, { useState, useMemo, useEffect } from 'react';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Calendar,
  Eye
} from '@phosphor-icons/react';
import type { DeviceScheduleHistoryItem } from '../../types/schedule';
import {
  getScheduleStatusInfo,
  formatDurationSeconds,
  translateDeviceAction,
  formatSlotIndex,
  isOvernightSchedule,
  formatWallClockDateTime,
  getEffectiveRunSeconds
} from '../../lib/scheduleHelpers';

interface ScheduleTimelineVisualizerProps {
  items: DeviceScheduleHistoryItem[];
  selectedDate?: string;
  onSelectItem: (item: DeviceScheduleHistoryItem) => void;
}

interface LaidOutRun {
  item: DeviceScheduleHistoryItem;
  layerIndex: number;
  leftPercent: number;
  blockWidth: number;
}

interface LaidOutChannel {
  slotIndex: number;
  actionName: string;
  totalLayers: number;
  runs: LaidOutRun[];
}

export const ScheduleTimelineVisualizer: React.FC<ScheduleTimelineVisualizerProps> = ({
  items,
  selectedDate: initialSelectedDate,
  onSelectItem
}) => {
  // 1. Trích xuất danh sách các ngày có dữ liệu
  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    items.forEach(item => {
      const d = item.occurrenceDate || item.runDate;
      if (d) dates.add(d);
    });
    return Array.from(dates).sort();
  }, [items]);

  // 2. Ngày đang được chọn để xem Timeline
  const [activeDate, setActiveDate] = useState<string>(() => {
    if (initialSelectedDate && availableDates.includes(initialSelectedDate)) {
      return initialSelectedDate;
    }
    return availableDates.length > 0 ? availableDates[availableDates.length - 1] : new Date().toISOString().slice(0, 10);
  });

  useEffect(() => {
    if (initialSelectedDate && availableDates.includes(initialSelectedDate)) {
      setActiveDate(initialSelectedDate);
    } else if (availableDates.length > 0 && !availableDates.includes(activeDate)) {
      setActiveDate(availableDates[availableDates.length - 1]);
    }
  }, [initialSelectedDate, availableDates]);

  // 3. Lọc danh sách items của ngày activeDate
  const dayItems = useMemo(() => {
    return items.filter(item => {
      const d = item.occurrenceDate || item.runDate;
      return d === activeDate;
    });
  }, [items, activeDate]);

  // 4. Chuyển đổi giờ sang phần trăm (0 - 100%)
  const timeToPercentage = (timeStr?: string | null): number => {
    if (!timeStr) return 0;
    const parts = timeStr.split(':').map(Number);
    const hours = parts[0] || 0;
    const minutes = parts[1] || 0;
    const seconds = parts[2] || 0;
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    return Math.min(100, Math.max(0, (totalSeconds / 86400) * 100));
  };

  // 5. Gom nhóm và Xếp lớp Chống Chồng Chéo (Collision-Free Multi-Layer Packing)
  const laidOutChannels = useMemo<LaidOutChannel[]>(() => {
    const map = new Map<number, { slotIndex: number; actionName: string; rawRuns: DeviceScheduleHistoryItem[] }>();

    dayItems.forEach(item => {
      const slot = item.scheduleIotIndex ?? 0;
      if (!map.has(slot)) {
        map.set(slot, {
          slotIndex: slot,
          actionName: translateDeviceAction(item.iotActionCode || item.deviceAction),
          rawRuns: []
        });
      }
      map.get(slot)!.rawRuns.push(item);
    });

    const channels: LaidOutChannel[] = [];

    map.forEach(ch => {
      // Sắp xếp các lần chạy theo giờ bắt đầu
      ch.rawRuns.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

      const layerEnds: number[] = [];
      const laidOutRuns: LaidOutRun[] = [];

      ch.rawRuns.forEach(item => {
        const leftPercent = timeToPercentage(item.startTime);
        const rightPercent = timeToPercentage(item.endTime);
        const rawDurationPercent = Math.max(0, rightPercent - leftPercent);
        const blockWidth = Math.max(5.8, rawDurationPercent);
        const occupiedWidth = blockWidth + 0.8; // khoảng đệm để không chạm vào nhau

        // Tìm layer đầu tiên không bị chồng lấn
        let targetLayer = -1;
        for (let l = 0; l < layerEnds.length; l++) {
          if (layerEnds[l] <= leftPercent) {
            targetLayer = l;
            layerEnds[l] = leftPercent + occupiedWidth;
            break;
          }
        }

        if (targetLayer === -1) {
          targetLayer = layerEnds.length;
          layerEnds.push(leftPercent + occupiedWidth);
        }

        laidOutRuns.push({
          item,
          layerIndex: targetLayer,
          leftPercent,
          blockWidth
        });
      });

      channels.push({
        slotIndex: ch.slotIndex,
        actionName: ch.actionName,
        totalLayers: Math.max(1, layerEnds.length),
        runs: laidOutRuns
      });
    });

    return channels.sort((a, b) => a.slotIndex - b.slotIndex);
  }, [dayItems]);

  // 6. Thống kê nhanh trong ngày
  const dayStats = useMemo(() => {
    let totalSeconds = 0;
    let syncedOrFinished = 0;
    let missed = 0;
    let deleted = 0;

    dayItems.forEach(item => {
      const s = getScheduleStatusInfo(item);
      totalSeconds += getEffectiveRunSeconds(item);

      if (s.statusKey === 'Finished' || s.statusKey === 'Synced') syncedOrFinished++;
      else if (s.statusKey === 'Missed') missed++;
      else if (s.statusKey === 'Deleted') deleted++;
    });

    const completionRate = dayItems.length > 0 ? Math.round((syncedOrFinished / dayItems.length) * 100) : 0;

    return {
      totalRuns: dayItems.length,
      totalDurationText: formatDurationSeconds(totalSeconds),
      syncedOrFinished,
      missed,
      deleted,
      completionRate,
      channelCount: laidOutChannels.length
    };
  }, [dayItems, laidOutChannels]);

  // Vạch mốc giờ 2h một lần trên trục 24h (00:00 -> 24:00)
  const hourMarkers = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

  // Kim giờ thực tế (Live Time Needle)
  const [nowPercent, setNowPercent] = useState<number | null>(null);
  const isViewingToday = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD
    return activeDate === todayStr;
  }, [activeDate]);

  useEffect(() => {
    const updateNow = () => {
      const now = new Date();
      const currentSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      setNowPercent((currentSeconds / 86400) * 100);
    };
    updateNow();
    const timer = setInterval(updateNow, 30000);
    return () => clearInterval(timer);
  }, []);

  // Điều hướng ngày
  const handlePrevDate = () => {
    const idx = availableDates.indexOf(activeDate);
    if (idx > 0) setActiveDate(availableDates[idx - 1]);
  };

  const handleNextDate = () => {
    const idx = availableDates.indexOf(activeDate);
    if (idx >= 0 && idx < availableDates.length - 1) setActiveDate(availableDates[idx + 1]);
  };

  return (
    <div className="flex flex-col bg-surface-base shadow-[inset_0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/5 rounded-2xl p-5 sm:p-6 gap-5">
      
      {/* 1. Header Toolbar: Date Navigator + Day KPI Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/[0.05]">
        
        {/* Date Selector */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center bg-white rounded-xl ring-1 ring-black/[0.06] shadow-2xs p-1">
            <button
              type="button"
              onClick={handlePrevDate}
              disabled={availableDates.indexOf(activeDate) <= 0}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-main hover:bg-black/5 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Ngày trước đó"
            >
              <CaretLeft size={16} weight="bold" />
            </button>

            <div className="flex items-center gap-2 px-3 py-0.5">
              <Calendar size={16} weight="bold" className="text-brand-blue" />
              <span className="text-xs sm:text-sm font-semibold font-mono text-slate-800">
                {activeDate}
              </span>
              {isViewingToday && (
                <span className="text-[10px] font-sans font-medium px-1.5 py-0.2 rounded bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20">
                  Hôm nay
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextDate}
              disabled={availableDates.indexOf(activeDate) >= availableDates.length - 1}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-main hover:bg-black/5 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Ngày tiếp theo"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>

          {/* Quick Date Pill Selection List (nếu có nhiều ngày) */}
          {availableDates.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              {availableDates.slice(-5).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setActiveDate(d)}
                  className={`text-[11px] font-mono px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    activeDate === d
                      ? 'bg-brand-blue text-white font-medium shadow-2xs'
                      : 'bg-white text-slate-500 hover:text-text-main ring-1 ring-black/[0.04]'
                  }`}
                >
                  {d.slice(5)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Day KPI Summary Badges */}
        <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
          <span className="px-3 py-1.5 rounded-xl bg-white ring-1 ring-black/[0.06] text-slate-700 font-medium shadow-2xs">
            Tổng chạy: <span className="text-brand-blue font-semibold">{dayStats.totalDurationText}</span> ({dayStats.totalRuns} lần)
          </span>

          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/70 font-medium shadow-2xs">
            Đồng bộ: <span className="font-semibold">{dayStats.syncedOrFinished}</span> ({dayStats.completionRate}%)
          </span>

          {dayStats.missed > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 ring-1 ring-rose-200/70 font-medium shadow-2xs">
              Lỡ lịch: <span className="font-semibold">{dayStats.missed}</span>
            </span>
          )}

          {dayStats.deleted > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-black/[0.03] text-slate-600 ring-1 ring-black/[0.06] font-normal">
              Đã xóa: <span className="font-semibold">{dayStats.deleted}</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Main 24h Multi-Track Canvas */}
      {laidOutChannels.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-center p-6 bg-white/60 rounded-2xl border border-dashed border-black/10">
          <CalendarBlank size={36} weight="regular" className="text-text-muted/50 mb-2" />
          <p className="text-sm font-semibold text-text-main">Không có lịch trình nào trong ngày {activeDate}</p>
          <p className="text-xs text-text-muted max-w-sm mt-1 font-normal">
            Chọn ngày khác hoặc chuyển sang chế độ Xem Dạng Bảng để tìm kiếm bản ghi.
          </p>
        </div>
      ) : (
        <div className="flex flex-col bg-white rounded-2xl ring-1 ring-black/[0.06] shadow-sm">
          
          {/* A. Top Master 24h Axis Ruler */}
          <div className="flex border-b border-black/[0.06] bg-surface-base/80 select-none rounded-t-2xl">
            {/* Cột tiêu đề Kênh bên trái */}
            <div className="w-36 sm:w-44 shrink-0 px-4 py-3 border-r border-black/[0.06] flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wider font-sans">
              <span>Kênh / Slot</span>
              <span className="text-slate-400 font-mono text-[10px] font-normal">{laidOutChannels.length} kênh</span>
            </div>

            {/* Trục 24 Giờ bên phải */}
            <div className="flex-1 relative h-10 flex items-center px-1">
              {hourMarkers.map(hour => {
                const percent = (hour / 24) * 100;
                const isNight = hour < 6 || hour >= 18;
                return (
                  <div
                    key={hour}
                    className="absolute top-0 bottom-0 flex flex-col items-center justify-between py-1.5 -translate-x-1/2 pointer-events-none"
                    style={{ left: `${percent}%` }}
                  >
                    <span className={`text-[10px] font-mono font-medium ${isNight ? 'text-slate-400' : 'text-slate-600'}`}>
                      {hour.toString().padStart(2, '0')}:00
                    </span>
                    <div className="w-px h-2 bg-black/10" />
                  </div>
                );
              })}

              {/* Kim giờ thực tế (Live Time Needle) */}
              {isViewingToday && nowPercent !== null && (
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-brand-blue z-30 pointer-events-none flex flex-col items-center"
                  style={{ left: `${nowPercent}%` }}
                  title="Thời gian hiện tại"
                >
                  <div className="w-2 h-2 rounded-full bg-brand-blue -mt-1 shadow-sm ring-2 ring-white" />
                  <div className="w-px h-full bg-brand-blue/80" />
                </div>
              )}
            </div>
          </div>

          {/* B. Multi-Track Channels (Các làn Kênh Slot với xếp lớp chống chồng chéo) */}
          <div className="divide-y divide-black/[0.04]">
            {laidOutChannels.map((channel, channelIdx) => {
              // Chiều cao linh hoạt theo số lượng layer để không bị chồng chéo
              const trackHeightPx = Math.max(68, channel.totalLayers * 38 + 20);

              return (
                <div
                  key={channel.slotIndex}
                  className="flex items-stretch group/track hover:bg-slate-50/50 transition-colors relative"
                >
                  {/* Channel Label Column */}
                  <div className="w-36 sm:w-44 shrink-0 px-4 py-3.5 border-r border-black/[0.06] flex flex-col justify-center gap-0.5 bg-surface-base/30">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono font-semibold text-slate-800">
                        Slot {formatSlotIndex(channel.slotIndex)}
                      </span>
                      <span className="text-[10px] font-sans font-medium text-brand-blue bg-brand-blue/10 px-1.5 py-0.2 rounded">
                        {channel.runs.length} lần
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 truncate" title={channel.actionName}>
                      {channel.actionName}
                    </span>
                  </div>

                  {/* 24-Hour Track Lane (Làn dòng thời gian) */}
                  <div
                    className="flex-1 relative p-2"
                    style={{ minHeight: `${trackHeightPx}px` }}
                  >
                    
                    {/* Background Grid Lines & Night Shading */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden flex">
                      {hourMarkers.map(hour => {
                        const isNight = hour < 6 || hour >= 18;
                        return (
                          <div
                            key={hour}
                            className={`absolute top-0 bottom-0 w-px ${isNight ? 'bg-black/[0.04]' : 'bg-black/[0.02]'}`}
                            style={{ left: `${(hour / 24) * 100}%` }}
                          />
                        );
                      })}
                    </div>

                    {/* Kim giờ thực tế xuyên suốt các làn */}
                    {isViewingToday && nowPercent !== null && (
                      <div
                        className="absolute top-0 bottom-0 w-px bg-brand-blue/60 z-10 pointer-events-none"
                        style={{ left: `${nowPercent}%` }}
                      />
                    )}

                    {/* Occurrence Event Blocks on Track with Layer Offset */}
                    {channel.runs.map(({ item, layerIndex, leftPercent, blockWidth }, idx) => {
                      const statusInfo = getScheduleStatusInfo(item);
                      const isOvernight = isOvernightSchedule(item.startTime, item.endTime);
                      const effectiveDuration = getEffectiveRunSeconds(item);

                      // Vị trí trục Y của khối dựa theo layerIndex
                      const topOffsetPx = layerIndex * 38 + 10;

                      // Nếu là lane cuối cùng và layer dưới, cho tooltip trồi lên trên (bottom-full)
                      const isBottomLane = channelIdx === laidOutChannels.length - 1;

                      return (
                        <div
                          key={`${item.scheduleId}-${item.scheduleTimeId}-${idx}`}
                          onClick={() => onSelectItem(item)}
                          className={`absolute z-20 group/pill cursor-pointer select-none transition-all duration-200 hover:scale-105 hover:z-50 active:scale-95`}
                          style={{
                            top: `${topOffsetPx}px`,
                            left: `${Math.min(94, Math.max(0, leftPercent))}%`,
                            minWidth: '68px',
                            width: `${Math.min(100 - leftPercent, blockWidth)}%`,
                            height: '32px'
                          }}
                        >
                          {/* Pill Body */}
                          <div className={`h-full flex items-center justify-between gap-1.5 px-2.5 rounded-xl text-xs shadow-xs border transition-all ${statusInfo.badgeClass} hover:shadow-md hover:bg-white`}>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusInfo.dotColorClass}`} />
                              <span className="font-mono font-semibold text-text-main tabular-nums truncate text-[11px]">
                                {item.startTime?.slice(0, 5)}
                              </span>
                            </div>
                            <span className="text-[10px] font-sans font-bold text-slate-500 shrink-0">
                              {formatDurationSeconds(effectiveDuration)}
                            </span>
                          </div>

                          {/* Floating Tooltip on Hover */}
                          <div
                            className={`absolute ${
                              isBottomLane ? 'bottom-full mb-2.5' : 'top-full mt-2.5'
                            } left-1/2 -translate-x-1/2 hidden group-hover/pill:flex flex-col p-3.5 rounded-2xl bg-slate-900/95 text-white text-xs shadow-2xl ring-1 ring-white/15 z-50 pointer-events-none min-w-[240px] space-y-2 backdrop-blur-md`}
                          >
                            <div className="flex items-center justify-between border-b border-white/10 pb-1.5 text-xs">
                              <span className="font-bold text-sky-400 font-sans">
                                {translateDeviceAction(item.iotActionCode || item.deviceAction)}
                              </span>
                              <span className="font-mono text-slate-300 font-semibold bg-white/10 px-1.5 py-0.5 rounded text-[11px]">
                                Slot {formatSlotIndex(item.scheduleIotIndex)}
                              </span>
                            </div>

                            <div className="text-xs space-y-1.5 text-slate-200">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-400">Giờ chạy:</span>
                                <span className="font-mono font-bold text-white tabular-nums">
                                  {item.startTime} → {item.endTime}
                                  {isOvernight && <span className="text-amber-400 ml-1 font-sans text-[10px]">(+1 ngày)</span>}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-400">Thời lượng:</span>
                                <span className="font-mono font-bold text-white">
                                  {formatDurationSeconds(effectiveDuration)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-400">Trạng thái:</span>
                                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusInfo.badgeClass}`}>
                                  {statusInfo.label}
                                </span>
                              </div>
                              {item.occurrencePublishedAt && (
                                <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[10px] text-slate-400 font-mono">
                                  <span>Xuất bản:</span>
                                  <span>{formatWallClockDateTime(item.occurrencePublishedAt)}</span>
                                </div>
                              )}
                            </div>

                            <div className="pt-1 border-t border-white/10 text-[11px] text-sky-400 flex items-center justify-center gap-1 font-medium font-sans">
                              <Eye size={13} weight="bold" />
                              <span>Bấm để xem chi tiết đầy đủ</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Legend Bar at Bottom */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 px-1">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-text-muted font-medium">Chú thích trạng thái:</span>
          
          <div className="flex items-center gap-1.5 text-emerald-800 bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-semibold">Đồng bộ hoàn tất</span>
          </div>

          <div className="flex items-center gap-1.5 text-sky-800 bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-sky-500" />
            <span className="text-[11px] font-semibold">IoT đã nhận</span>
          </div>

          <div className="flex items-center gap-1.5 text-brand-blue bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-brand-blue live-pulse" />
            <span className="text-[11px] font-semibold">Đang trong khung chạy</span>
          </div>

          <div className="flex items-center gap-1.5 text-amber-800 bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-amber-500" />
            <span className="text-[11px] font-semibold">Chờ đồng bộ</span>
          </div>

          <div className="flex items-center gap-1.5 text-rose-800 bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            <span className="text-[11px] font-semibold">Lỡ lịch / Bỏ lỡ</span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-600 bg-white px-2 py-0.5 rounded-lg ring-1 ring-black/[0.04]">
            <div className="w-2 h-2 rounded-full bg-slate-400" />
            <span className="text-[11px] font-semibold">Đã xóa</span>
          </div>
        </div>

        <span className="text-slate-400 text-[11px] italic">
          Bấm vào khối bất kỳ trên dòng thời gian để xem audit 3 tầng & JSON thô
        </span>
      </div>

    </div>
  );
};

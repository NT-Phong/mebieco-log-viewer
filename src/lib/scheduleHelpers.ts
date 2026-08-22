import type { DeviceScheduleHistoryItem } from '../types/schedule';

export interface ScheduleStatusInfo {
  statusKey: 'Running' | 'Synced' | 'CompletionPending' | 'Finished' | 'Missed' | 'Pending' | 'Deleted' | 'Paused' | 'Unmaterialized';
  label: string;
  badgeClass: string;
  dotColorClass: string;
  detailMessage: string;
}

/**
 * 7-Tier Lifecycle Mapping theo chuẩn Backend:
 * 1. isDeleted (isScheduleDeleted || isScheduleTimeDeleted || isOccurrenceDeleted) -> Đã xóa
 * 2. Không có occurrenceId:
 *    - isActive === false -> Đã tạm dừng
 *    - ngược lại -> Chưa tạo lần chạy (Unmaterialized)
 * 3. Pending -> Chờ đồng bộ IoT
 * 4. Synced -> IoT đã nhận lịch
 * 5. CompletionPending -> Chờ IoT xác nhận
 * 6. Finished -> Đồng bộ hoàn tất
 * 7. Missed -> Lỡ lịch
 */
export function getScheduleStatusInfo(item: DeviceScheduleHistoryItem): ScheduleStatusInfo {
  const isDeleted = item.isScheduleDeleted || item.isScheduleTimeDeleted || item.isOccurrenceDeleted;

  // 1. Đã xóa
  if (isDeleted) {
    const deletedParts: string[] = [];
    if (item.isScheduleDeleted) deletedParts.push('Lịch cấu hình');
    if (item.isScheduleTimeDeleted) deletedParts.push('Khung giờ');
    if (item.isOccurrenceDeleted) deletedParts.push('Lần chạy');

    return {
      statusKey: 'Deleted',
      label: 'Đã xóa',
      badgeClass: 'bg-black/[0.03] text-slate-500 ring-1 ring-black/[0.06] font-medium',
      dotColorClass: 'bg-slate-400',
      detailMessage: `Bị xóa ở: ${deletedParts.join(', ')}`
    };
  }

  const publishStatus = item.occurrencePublishStatus;

  // 2. Không có occurrenceId
  if (!publishStatus || !item.occurrenceId) {
    if (item.isActive === false) {
      return {
        statusKey: 'Paused',
        label: 'Đã tạm dừng',
        badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80 font-medium',
        dotColorClass: 'bg-slate-400',
        detailMessage: 'Lịch trình này đang ở trạng thái tạm dừng kích hoạt.'
      };
    }

    return {
      statusKey: 'Unmaterialized',
      label: 'Chưa tạo lần chạy',
      badgeClass: 'bg-black/[0.02] text-slate-400 ring-1 ring-black/[0.04] font-medium',
      dotColorClass: 'bg-slate-300',
      detailMessage: 'Khung giờ này chưa đến thời điểm sinh lần chạy (Occurrence) thực tế.'
    };
  }

  // 3 -> 7. Lifecycle theo occurrencePublishStatus
  switch (publishStatus) {
    case 'Pending':
      return {
        statusKey: 'Pending',
        label: 'Chờ đồng bộ IoT',
        badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80 font-medium',
        dotColorClass: 'bg-amber-500',
        detailMessage: 'Lần chạy đang xếp hàng chờ gửi bản tin đồng bộ xuống thiết bị IoT.'
      };

    case 'Synced':
      return {
        statusKey: 'Synced',
        label: 'IoT đã nhận lịch',
        badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80 font-medium',
        dotColorClass: 'bg-sky-500',
        detailMessage: 'Thiết bị IoT đã nhận và phản hồi ACK bản tin lịch trình thành công.'
      };

    case 'CompletionPending':
      return {
        statusKey: 'CompletionPending',
        label: 'Chờ IoT xác nhận',
        badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 font-medium',
        dotColorClass: 'bg-indigo-500',
        detailMessage: 'Thiết bị đã kết thúc khung chạy và đang chờ bản tin xác nhận hoàn tất.'
      };

    case 'Finished':
      return {
        statusKey: 'Finished',
        label: 'Đồng bộ hoàn tất',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 font-medium',
        dotColorClass: 'bg-emerald-500',
        detailMessage: 'Lần chạy đã thực thi và hoàn tất đồng bộ thành công.'
      };

    case 'Missed':
      return {
        statusKey: 'Missed',
        label: 'Lỡ lịch',
        badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 font-medium',
        dotColorClass: 'bg-rose-500',
        detailMessage: 'Lần chạy bị bỏ lỡ do mất kết nối hoặc quá thời gian đồng bộ/thực thi.'
      };

    default:
      return {
        statusKey: 'Unmaterialized',
        label: publishStatus,
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200 font-medium',
        dotColorClass: 'bg-slate-400',
        detailMessage: 'Trạng thái không xác định.'
      };
  }
}

/**
 * Dịch lệnh điều khiển IoT sang tiếng Việt
 * OnOffDevice -> Bật/Tắt thiết bị
 * TurnOn -> Bật
 * TurnOff -> Tắt
 */
export function translateDeviceAction(action?: string | null): string {
  if (!action) return 'Chưa đặt';
  const clean = action.trim();
  const lower = clean.toLowerCase();

  if (lower === 'onoffdevice') return 'Bật/Tắt thiết bị';
  if (lower === 'turnon' || lower === 'on') return 'Bật thiết bị';
  if (lower === 'turnoff' || lower === 'off') return 'Tắt thiết bị';
  if (lower === 'changefeedamount') return 'Định lượng thức ăn';
  if (lower === 'changespeed') return 'Đổi tốc độ';

  return clean;
}

/**
 * Hiển thị Slot Index dạng 1-based (nguồn zero-based: 0 -> Slot #1)
 */
export function formatSlotIndex(index: number | null | undefined): string {
  if (index === null || index === undefined) return '#--';
  return `#${index + 1}`;
}

/**
 * Kiểm tra xem lịch trình có chạy qua đêm không (endTime < startTime)
 */
export function isOvernightSchedule(startTime?: string | null, endTime?: string | null): boolean {
  if (!startTime || !endTime) return false;
  return endTime.trim() < startTime.trim();
}

export interface WeekdayItem {
  bit: number;
  label: string;
  short: string;
  isActive: boolean;
}

export const WEEKDAYS_MAP = [
  { bit: 1, label: 'Thứ Hai', short: 'T2' },
  { bit: 2, label: 'Thứ Ba', short: 'T3' },
  { bit: 4, label: 'Thứ Tư', short: 'T4' },
  { bit: 8, label: 'Thứ Năm', short: 'T5' },
  { bit: 16, label: 'Thứ Sáu', short: 'T6' },
  { bit: 32, label: 'Thứ Bảy', short: 'T7' },
  { bit: 64, label: 'Chủ Nhật', short: 'CN' }
];

export function parseWeekdaysBitmask(mask: number): {
  days: WeekdayItem[];
  summaryText: string;
} {
  const days = WEEKDAYS_MAP.map(d => ({
    bit: d.bit,
    label: d.label,
    short: d.short,
    isActive: (mask & d.bit) === d.bit
  }));

  let summaryText = '';
  if (mask === 127) {
    summaryText = 'Cả tuần (T2 - CN)';
  } else if (mask === 62) {
    summaryText = 'Thứ 2 đến Thứ 6';
  } else if (mask === 96) {
    summaryText = 'Cuối tuần (T7, CN)';
  } else {
    const activeDays = days.filter(d => d.isActive).map(d => d.short);
    summaryText = activeDays.length > 0 ? activeDays.join(', ') : 'Không lặp';
  }

  return { days, summaryText };
}

export function formatWallClockDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '--:--:--';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;

    const time = date.toLocaleTimeString('vi-VN', { hour12: false });
    const day = date.toLocaleDateString('vi-VN');
    return `${time} ${day}`;
  } catch {
    return isoString;
  }
}

export function formatTimeSpan(timeStr: string | null | undefined): string {
  if (!timeStr) return '--:--';
  return timeStr;
}

/**
 * Tính toán thời lượng chạy thực tế (tính theo giây).
 * Nếu item.runSeconds hoặc item.runTime > 0, trả về giá trị đó.
 * Nếu bằng 0 hoặc thiếu, tự động tính hiệu số giữa startTime và endTime.
 */
export function getEffectiveRunSeconds(item?: {
  runSeconds?: number | null;
  runTime?: number | null;
  startTime?: string | null;
  endTime?: string | null;
} | null): number {
  if (!item) return 0;
  if (item.runSeconds && item.runSeconds > 0) return item.runSeconds;
  if (item.runTime && item.runTime > 0) return item.runTime;

  if (item.startTime && item.endTime) {
    const parseTimeSeconds = (t: string) => {
      const parts = t.split(':').map(Number);
      return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
    };

    const startSec = parseTimeSeconds(item.startTime);
    const endSec = parseTimeSeconds(item.endTime);

    if (endSec >= startSec) {
      return endSec - startSec;
    } else {
      // Chạy qua đêm: từ startTime đến 24:00 cộng từ 00:00 đến endTime
      return (86400 - startSec) + endSec;
    }
  }

  return 0;
}

export function formatDurationSeconds(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

  return parts.join(' ');
}

export function formatDurationMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '0m';

  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;

  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);

  return parts.join(' ');
}

export function getScheduleTypeBadge(type: "Once" | "Daily" | "Weekly"): {
  label: string;
  badgeClass: string;
} {
  switch (type) {
    case 'Weekly':
      return {
        label: 'Hằng tuần',
        badgeClass: 'bg-brand-blue/5 text-brand-blue ring-1 ring-brand-blue/15 font-semibold'
      };
    case 'Daily':
      return {
        label: 'Hằng ngày',
        badgeClass: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/80 font-semibold'
      };
    case 'Once':
      return {
        label: 'Một lần',
        badgeClass: 'bg-surface-base text-slate-600 ring-1 ring-black/5 font-medium'
      };
    default:
      return {
        label: type,
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200 font-medium'
      };
  }
}

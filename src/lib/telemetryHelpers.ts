export function translateTelemetryCode(code: number | null): { label: string, colorClass: string } {
  if (code === null) {
    return {
      label: 'LỖI PAYLOAD (NULL)',
      colorClass: 'bg-rose-50/80 text-rose-600 ring-1 ring-rose-200/60 shadow-2xs font-medium'
    };
  }

  switch (code) {
    case 300:
      return {
        label: 'TRẠNG THÁI ĐỊNH KỲ',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 301:
      return {
        label: 'TRẠNG THÁI CẢM BIẾN',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 101:
      return {
        label: 'LỆNH BẬT/TẮT',
        colorClass: 'bg-amber-50/80 text-amber-600 ring-1 ring-amber-200/60 shadow-2xs font-medium'
      };
    case 102:
      return {
        label: 'TẠO LỊCH TRÌNH',
        colorClass: 'bg-cyan-50/80 text-cyan-600 ring-1 ring-cyan-200/60 shadow-2xs font-medium'
      };
    case 103:
      return {
        label: 'NGUỒN ĐIỆN TRẠI',
        colorClass: 'bg-amber-50/80 text-amber-700 ring-1 ring-amber-200/70 shadow-2xs font-medium'
      };
    case 104:
      return {
        label: 'XÓA LỊCH TRÌNH',
        colorClass: 'bg-rose-50/80 text-rose-600 ring-1 ring-rose-200/60 shadow-2xs font-medium'
      };
    case 105:
      return {
        label: 'LƯU & CHẠY LỊCH',
        colorClass: 'bg-teal-50/80 text-teal-600 ring-1 ring-teal-200/60 shadow-2xs font-medium'
      };
    case 111:
      return {
        label: 'TẠM DỪNG LỊCH',
        colorClass: 'bg-orange-50/80 text-orange-600 ring-1 ring-orange-200/60 shadow-2xs font-medium'
      };
    case 112:
      return {
        label: 'TIẾP TỤC LỊCH',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 114:
      return {
        label: 'PHẢN HỒI LỆNH (AIRBLOWER)',
        colorClass: 'bg-sky-50/80 text-sky-600 ring-1 ring-sky-200/60 shadow-2xs font-medium'
      };
    case 115:
      return {
        label: 'PHẢN HỒI LỆNH (FEEDER)',
        colorClass: 'bg-sky-50/80 text-sky-600 ring-1 ring-sky-200/60 shadow-2xs font-medium'
      };
    case 501:
      return {
        label: 'CẬP NHẬT OTA',
        colorClass: 'bg-indigo-50/80 text-indigo-600 ring-1 ring-indigo-200/60 shadow-2xs font-medium'
      };
    case 502:
      return {
        label: 'KIỂM TRA PHIÊN BẢN',
        colorClass: 'bg-indigo-50/80 text-indigo-600 ring-1 ring-indigo-200/60 shadow-2xs font-medium'
      };
    case 507:
      return {
        label: 'KHỞI ĐỘNG LẠI THIẾT BỊ',
        colorClass: 'bg-amber-50/80 text-amber-700 ring-1 ring-amber-200/70 shadow-2xs font-medium'
      };
    case 510:
      return {
        label: 'DỮ LIỆU NGOẠI TUYẾN (SENSOR)',
        colorClass: 'bg-purple-50/80 text-purple-700 ring-1 ring-purple-200/70 shadow-2xs font-medium'
      };
    case 999:
      return {
        label: 'CODE 999',
        colorClass: 'bg-fuchsia-50/80 text-fuchsia-600 ring-1 ring-fuchsia-200/60 shadow-2xs font-medium'
      };
    default:
      return {
        label: 'KHÔNG XÁC ĐỊNH',
        colorClass: 'bg-slate-50/80 text-slate-500 ring-1 ring-slate-200/60 shadow-2xs font-medium'
      };
  }
}

export interface TelemetryCodeOption {
  value: number | string;
  label: string;
}

export const TELEMETRY_CODE_OPTIONS: TelemetryCodeOption[] = [
  { value: "ALL", label: "Tất cả" },
  { value: 300, label: "300 - Định kỳ (Hub)" },
  { value: 301, label: "301 - Định kỳ (Cảm biến)" },
  { value: 101, label: "101 - Điều khiển Bật/Tắt" },
  { value: 102, label: "102 - Tạo lịch trình" },
  { value: 104, label: "104 - Xóa lịch trình" },
  { value: 105, label: "105 - Lưu & chạy lịch" },
  { value: 111, label: "111 - Tạm dừng lịch" },
  { value: 112, label: "112 - Tiếp tục lịch" },
  { value: 114, label: "114 - Phản hồi lệnh (Feeder)" },
  { value: 115, label: "115 - Phản hồi lệnh (AirBlower)" },
  { value: 501, label: "501 - Cập nhật OTA" },
  { value: 502, label: "502 - Kiểm tra phiên bản" },
  { value: 507, label: "507 - Khởi động lại thiết bị" },
  { value: 510, label: "510 - Dữ liệu ngoại tuyến (Cảm biến)" },
  { value: 999, label: "999 - Code 999" }
];

// Warning cabinets have their own list: some codes mean something else there (e.g. 101 is the bell).
export const WARNING_CODE_OPTIONS: TelemetryCodeOption[] = [
  { value: "ALL", label: "Tất cả" },
  { value: 103, label: "103 - Nguồn điện trại" }
];

/** Code 103: true = mains on, false = mains off, null = the packet does not say. */
export function getMains220(packet: any): boolean | null {
  const data = packet?.Data ?? packet?.data;
  const value = data?.Mains220 ?? data?.mains220;
  return typeof value === 'boolean' ? value : null;
}

export interface SensorOfflineRecord {
  TimeStamp: number; // Unix timestamp in seconds
  ph?: number;
  temp?: number;
  do?: number;
  [key: string]: any;
}

export interface SensorOfflineBatchPayload {
  HostName?: string;
  DeviceId?: string;
  Code?: number;
  TimeStamp?: number;
  IsOfflineData?: boolean;
  BatchSize?: number;
  OfflineRecords?: SensorOfflineRecord[];
  [key: string]: any;
}

export interface TelemetryDeviceItem {
  Index?: number;
  DeviceId?: number | string;
  DeviceName?: string;
  Status?: string | number | boolean;
  Weight?: number;
  Message?: string;
  [key: string]: any;
}

export interface TelemetryVfdData {
  Message?: string;
  Messsage?: string;
  ErrorCode?: number;
  IsConnected?: boolean;
  [key: string]: any;
}

export interface ParsedTelemetryPayload {
  code?: number | null;
  timestamp?: number | string | null;
  childDevices: TelemetryDeviceItem[];
  vfdData: TelemetryVfdData | null;
  raw: any;
}

export function parseTelemetryPayload(raw: any): ParsedTelemetryPayload {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      code: null,
      timestamp: null,
      childDevices: [],
      vfdData: null,
      raw: parsed
    };
  }

  // Support DeviceData (new), Data (legacy), devices, deviceData
  const rawDevices = parsed.DeviceData ?? parsed.Data ?? parsed.devices ?? parsed.deviceData ?? parsed.data ?? [];
  const childDevices: TelemetryDeviceItem[] = Array.isArray(rawDevices) ? rawDevices : [];

  // Support VfdData (new), vfdData, VFD
  const rawVfd = parsed.VfdData ?? parsed.vfdData ?? parsed.VFD ?? null;
  let vfdData: TelemetryVfdData | null = null;
  if (rawVfd && typeof rawVfd === 'object') {
    vfdData = {
      ...rawVfd,
      Message: rawVfd.Message || rawVfd.Messsage || rawVfd.message || undefined,
      ErrorCode: rawVfd.ErrorCode ?? rawVfd.errorCode ?? 0,
      IsConnected: rawVfd.IsConnected !== undefined ? Boolean(rawVfd.IsConnected) : (rawVfd.isConnected !== undefined ? Boolean(rawVfd.isConnected) : true)
    };
  }

  const code = parsed.Code ?? parsed.code ?? null;
  const timestamp = parsed.TimeStamp ?? parsed.timestamp ?? null;

  return {
    code,
    timestamp,
    childDevices,
    vfdData,
    raw: parsed
  };
}

export type DeviceStateCategory = 'running' | 'stopped' | 'fault' | 'unknown';

export function normalizeDeviceStatus(status: any): {
  category: DeviceStateCategory;
  displayStatus: string;
  isOnline: boolean;
} {
  if (status === null || status === undefined) {
    return { category: 'unknown', displayStatus: 'N/A', isOnline: false };
  }

  const str = String(status).trim().toUpperCase();

  if (str === 'ON' || str === '1' || str === 'RUN' || str === 'RUNNING' || status === true) {
    return { category: 'running', displayStatus: 'ON', isOnline: true };
  }

  if (str === 'OFF' || str === '0' || str === 'STOP' || str === 'STOPPED' || status === false) {
    return { category: 'stopped', displayStatus: 'OFF', isOnline: false };
  }

  if (str === 'ERR' || str === 'ERROR' || str === 'FAULT' || str === '3' || str === '-1') {
    return { category: 'fault', displayStatus: str === '3' ? 'ERR' : str, isOnline: false };
  }

  return { category: 'unknown', displayStatus: str, isOnline: false };
}


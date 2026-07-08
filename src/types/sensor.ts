// Các hằng số TimeRange dùng cho biểu đồ (không dùng cho trang Raw Logs nhưng vẫn định nghĩa chuẩn)
export type TimeRangeFilter = 0 | 1 | 2 | 3; // 0: Day, 1: Week, 2: Month, 3: Year

// Request Query
export interface GetSensorHistoryParams {
  SensorDeviceId?: string;
  PondId?: string;
  
  // -- CỤM 1: DÙNG CHO BIỂU ĐỒ (CHART) --
  TimeRangeFilter?: TimeRangeFilter; 
  
  // -- CỤM 2: DÙNG CHO BẢNG DỮ LIỆU THÔ (RAW DATA GRID) --
  StartTime?: string; // Khuyên dùng format ISO 8601 UTC (YYYY-MM-DDTHH:mm:ssZ)
  EndTime?: string;   // Khuyên dùng format ISO 8601 UTC
  Page?: number;      // Mặc định: 1
  PageSize?: number;  // Mặc định: 10
  OrderBy?: 'timestamp asc' | 'timestamp desc'; // Mặc định là desc
}

// Cấu trúc Data trả về bên trong payload 'values'
// Toàn bộ các trường là Tùy chọn (?) vì phụ thuộc vào loại cảm biến.
export interface SensorDynamicValues {
  // 1. Chỉ số Môi trường
  do?: number;
  ph?: number;
  temp?: number;
  
  // 2. Chỉ số Cảnh báo (Rule Engine)
  Valid?: boolean;
  IsViolation?: boolean;
  ViolatedMetrics?: string[];
  
  // 3. Chỉ số Chẩn đoán (Diagnostic)
  rssi?: number;
  ver?: string;
  do_sat?: number;
  do_err?: number;
  do_valid?: boolean;
  free_ram?: number;
  v_probe_mv?: number;
  uptime?: number;
  reset_reason?: string;
  wifi_ssid?: string;
  active_partition?: string;
  ota_status?: string;
  reset_count?: number;
}

// DTO của 1 bản ghi
export interface SensorDataHistoryDto {
  hasData: boolean;    // QUAN TRỌNG: False nghĩa là mất kết nối trong thời điểm này (Gap)
  sensorDeviceId: string;
  timestamp: string;   // ISO 8601 UTC
  values: SensorDynamicValues;
  rssi: number;
  snr: number;
  batteryLevel: number | null;
}

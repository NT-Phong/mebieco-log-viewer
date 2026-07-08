export enum TimeRangeFilter {
  Day = 0,
  Week = 1,
  Month = 2,
  Year = 3,
}

export interface GetSensorHistoryParams {
  SensorDeviceId?: string;
  PondId?: string;
  TimeRangeFilter?: TimeRangeFilter;
  StartTime?: string;
  EndTime?: string;
  Page?: number;
  PageSize?: number;
  OrderBy?: 'timestamp asc' | 'timestamp desc';
}

export interface SensorDynamicValues {
  do?: number;
  ph?: number;
  temp?: number;
  
  Valid?: boolean;
  IsViolation?: boolean;
  ViolatedMetrics?: string[];
  
  rssi?: number;
  ver?: string;
  do_sat?: number;
  do_err?: number;
  do_valid?: boolean;
  free_ram?: number;
  v_probe_mv?: number;
  uptime?: number;
  reset_reason?: string;
  active_partition?: string;
}

export interface SensorDataHistoryDto {
  hasData: boolean;
  sensorDeviceId: string;
  timestamp: string;
  values: SensorDynamicValues;
  rssi: number;
  snr: number;
  batteryLevel: number | null;
}

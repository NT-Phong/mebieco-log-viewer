// src/types/scale.ts

export const ScaleMeasurementState = {
  Disconnected: 0, // Mất tín hiệu ngoại tuyến/quá thời gian
  Empty: 1,        // Trên cân không có gì
  Waiting: 2,      // Có hàng nhưng số nhảy chưa ổn định
  Ready: 3         // Sẵn sàng xác nhận
} as const;

export type ScaleMeasurementState = typeof ScaleMeasurementState[keyof typeof ScaleMeasurementState];

export interface ScaleMeasurementSnapshot {
  // 1. Định danh
  deviceId: string;
  sessionId: string | null;
  cycleId: string | null;
  scaleId: string | null;

  // 2. Dữ liệu đo khối lượng
  gross: number;      // Trọng lượng tổng
  net: number;        // Trọng lượng tịnh
  unit: string;       // Đơn vị (thường là "kg")

  // 3. Các cờ trạng thái vật lý từ cân
  stable: boolean;      // Số cân đã ổn định chưa (quan trọng để cho phép chốt số)
  overload: boolean;    // Đang bị quá tải
  underload: boolean;   // Đang bị dưới tải
  tareEntered: boolean; // Đã nhập trừ bì trên cân
  error: boolean;       // Có lỗi phần cứng từ cân không

  // 4. Thời gian
  deviceTimestampUtc: string;  // Thời gian đo tại thiết bị (chuỗi ISO)
  serverReceivedAtUtc: string; // Thời gian Backend nhận được dữ liệu (chuỗi ISO)

  // 5. Dữ liệu trạng thái logic (Backend tính toán sẵn cho UI hiển thị)
  state: ScaleMeasurementState; // Trạng thái hiển thị (0, 1, 2, 3)
  canConfirm: boolean;          // Nút "Xác nhận mẻ cân" có được phép sáng lên không?
  freshnessSeconds: number;     // Độ trễ tính bằng giây (so với thời gian hiện tại)
}

/**
 * Log Translation & Explanation Helper for Mebieco Logging System
 * Tự động phân giải và dịch mã log kỹ thuật backend (đặc biệt là Security Light Automation)
 * sang ngôn ngữ tiếng Việt trực quan, chuẩn ngữ cảnh vận hành thực tế.
 */

export type LogSeverity = 'success' | 'info' | 'warning' | 'error';

export interface LogExplanation {
  vietnameseTitle: string;
  originalAction: string;
  vietnameseReason: string;
  technicalRationale?: string;
  severity: LogSeverity;
  severityLabel: string;
  badgeClass: string;
  containerClass: string;
  rawReason?: string;
  rawOutcome?: string;
  iconType: 'bulb' | 'check' | 'warning' | 'clock' | 'user' | 'repeat' | 'shield' | 'info' | 'cross' | 'sun';
}

interface ReasonDefinition {
  text: string;
  rationale: string;
  severity: LogSeverity;
  iconType: LogExplanation['iconType'];
}

/**
 * Bảng dịch & ý nghĩa từng mã Reason từ Backend (C# SecurityLightAutomation)
 */
const REASON_MAP: Record<string, ReasonDefinition> = {
  // Nhóm 1: Bỏ qua an toàn (Outcome=Skipped) — 🔵 Thông tin bình thường
  RuntimeStateOn: {
    text: 'Đèn ngoài ao đã đang bật sẵn',
    rationale: 'Tủ IoT gửi telemetry Code 300 báo đèn đang sáng, hệ thống không cần gửi thêm lệnh bật thừa thãi.',
    severity: 'info',
    iconType: 'bulb'
  },
  RuntimeStateOff: {
    text: 'Đèn ngoài ao đã đang tắt sẵn',
    rationale: 'Khi đến giờ tắt đèn (05:00 sáng), kiểm tra thấy đèn đã tắt rồi nên không cần gửi thêm lệnh tắt nữa.',
    severity: 'info',
    iconType: 'bulb'
  },
  RuntimeStateStale: {
    text: 'Tủ IoT quá 60s chưa gửi tin trạng thái (bỏ qua để an toàn)',
    rationale: 'Quá 60 giây không nhận được telemetry Code 300 từ tủ điện, hệ thống tạm dừng gửi lệnh để chống nghẽn tủ hoặc mất an toàn.',
    severity: 'info',
    iconType: 'warning'
  },
  RuntimeStateMissing: {
    text: 'Chưa từng nhận được dữ liệu trạng thái từ tủ điện',
    rationale: 'Chưa có thông tin telemetry Code 300 ban đầu để xác định đèn đang sống hay chết.',
    severity: 'warning',
    iconType: 'warning'
  },
  OutsideNightAutomationWindow: {
    text: 'Ngoài ca đêm (chỉ tự động từ 22:00 đến 05:00)',
    rationale: 'Camera AI thấy người vào ban ngày, hệ thống tự động bỏ qua không bật đèn an ninh.',
    severity: 'info',
    iconType: 'sun'
  },
  ScheduleOwned: {
    text: 'Đèn đang chạy theo Lịch hẹn giờ của người dùng',
    rationale: 'Người dùng đã cài lịch tự động riêng, hệ thống tự động ban đêm/AI nhường quyền, không can thiệp đè lên lịch.',
    severity: 'info',
    iconType: 'clock'
  },
  ManualOverride: {
    text: 'Người dùng vừa chủ động bật/tắt thủ công ngoài tủ',
    rationale: 'Ưu tiên thao tác bấm tay của người vận hành, hệ thống tự động tạm dừng can thiệp.',
    severity: 'info',
    iconType: 'user'
  },
  FallbackAlreadyOwnsCycle: {
    text: 'Đèn này đã được hệ thống ca đêm bật và đang giữ quyền',
    rationale: 'Đèn đã được kích hoạt từ trước trong cùng ca đêm, không gửi lại lệnh bật lặp.',
    severity: 'info',
    iconType: 'repeat'
  },
  LeaseRenewedOrChanged: {
    text: 'Đèn vừa được gia hạn thêm thời gian sáng',
    rationale: 'Camera AI tiếp tục thấy người nên thời hạn sáng của đèn được cộng thêm, chưa đến lúc tắt.',
    severity: 'info',
    iconType: 'clock'
  },
  LeaseNoLongerExists: {
    text: 'Quyền bật đèn đã kết thúc từ trước',
    rationale: 'Phiếu thuê quyền bật đã được giải phóng hoặc đã tắt xong, không cần xử lý thêm.',
    severity: 'info',
    iconType: 'info'
  },
  AutomationDoesNotOwnTurnOff: {
    text: 'Hệ thống không giữ quyền tắt đèn này',
    rationale: 'Đèn do người dùng tự bật bằng tay, hệ thống giải phóng theo dõi chứ không tự ý tắt đèn của người dùng.',
    severity: 'info',
    iconType: 'shield'
  },
  RuntimeStateNotFreshOff: {
    text: 'Đèn không ở trạng thái tắt ổn định gần đây',
    rationale: 'Trước khi bật đèn do phát hiện người, hệ thống yêu cầu đèn phải đang tắt ổn định.',
    severity: 'info',
    iconType: 'info'
  },

  // Nhóm 2: Các lý do Thành công (Outcome=CommandAccepted / LeaseRenewed) — 🟢 Hoạt động tốt
  Code101Accepted: {
    text: 'Tủ điều khiển IoT đã nhận và thực thi lệnh thành công',
    rationale: 'Lệnh Code 101 (Bật hoặc Tắt) đã được tủ điện ngoài ao phản hồi chấp thuận 100%.',
    severity: 'success',
    iconType: 'check'
  },
  AutomationOwnsTurnOff: {
    text: 'Phát hiện người liên tục: Tự động gia hạn thời gian sáng đèn',
    rationale: 'Người vẫn còn đứng trước camera, hệ thống reset bộ đếm giờ để đèn tiếp tục duy trì chiếu sáng.',
    severity: 'success',
    iconType: 'repeat'
  },
  CutoffExpired: {
    text: 'Hết ca đêm (05:00 sáng): Tự động tắt đèn bảo vệ',
    rationale: 'Đến giờ kết thúc ca an ninh, hệ thống tự động quét tắt các bóng đèn đã tự bật trong đêm.',
    severity: 'success',
    iconType: 'sun'
  },

  // Nhóm 3: Các lý do Tạm hoãn / Chờ thử lại (Outcome=RetryDeferred) — 🟡 Cảnh báo nhẹ
  ToggleLockBusy: {
    text: 'Thiết bị đang bận xử lý một lệnh khác, sẽ thử lại sau',
    rationale: 'Có 2 tiến trình cùng tác động vào đèn trong cùng 1 tích tắc, khóa tạm thời chặn lại để tránh xung đột.',
    severity: 'warning',
    iconType: 'clock'
  },
  TurnOnReconciliationPending: {
    text: 'Đã gửi lệnh bật, đang chờ tủ điện xác nhận trạng thái vật lý',
    rationale: 'Lệnh bật đã gửi đi, hệ thống tạm thời chờ nhận bản tin Code 300 để xác thực đèn đã thực sự sáng.',
    severity: 'warning',
    iconType: 'clock'
  },
  FallbackOwnershipClaimFailed: {
    text: 'Tranh chấp quyền điều khiển trên Redis chưa xong',
    rationale: 'Lỗi đọc/ghi tạm thời trên Redis, hệ thống sẽ thử lại ở chu kỳ 10 giây kế tiếp.',
    severity: 'warning',
    iconType: 'warning'
  },
  LeaseRenewalFailed: {
    text: 'Gia hạn thời gian sáng trên Redis chưa thành công',
    rationale: 'Kết nối Redis chập chờn khi gia hạn, hệ thống sẽ tự động retry chu kỳ kế tiếp.',
    severity: 'warning',
    iconType: 'warning'
  },

  // Nhóm 4: Các lý do Thất bại / Lỗi (Outcome=CommandRejected) — 🔴 Cần kiểm tra
  Code101NotAccepted: {
    text: 'Tủ điều khiển IoT từ chối hoặc không phản hồi lệnh',
    rationale: 'Tủ điện nhận được lệnh nhưng không bật/tắt được rơ-le, hoặc tủ trả về mã lỗi phần cứng.',
    severity: 'error',
    iconType: 'cross'
  },
  TurnOnRetryExceeded: {
    text: 'Đã thử bật đèn nhiều lần nhưng tủ điện không phản hồi',
    rationale: 'Hệ thống đã retry hết số lần cho phép nhưng không thể bật được đèn, hủy phiên làm việc.',
    severity: 'error',
    iconType: 'cross'
  }
};

/**
 * Bảng dịch Tiêu đề Hành động (log.action)
 */
const ACTION_MAP: Record<string, string> = {
  'Security Light Automation - Night Fallback ON': 'Tự động bật đèn ca đêm',
  'Security Light Automation - Night Fallback Cutoff OFF': 'Tự động tắt đèn hết ca đêm (05:00)',
  'Security Light Automation - Person Detection': 'Tự động bật đèn: Phát hiện người',
  'Security Light Automation - Expiry': 'Tự động tắt đèn: Hết hạn người đứng',
  'Device - Manual Toggle': 'Bật/Tắt thiết bị thủ công',
  'Manual Toggle': 'Bật/Tắt thiết bị thủ công',
  'Device - Toggle': 'Bật/Tắt thiết bị',
  'Sync Schedule': 'Đồng bộ lịch trình',
  'Pause Schedule': 'Tạm dừng lịch trình',
  'Resume Schedule': 'Tiếp tục lịch trình',
};

const SEVERITY_CONFIG: Record<
  LogSeverity,
  { label: string; badgeClass: string; containerClass: string }
> = {
  success: {
    label: 'Thực thi thành công',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/90',
    containerClass: 'bg-emerald-50/50 border-emerald-200/60 text-emerald-950',
  },
  info: {
    label: 'Bỏ qua an toàn',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/90',
    containerClass: 'bg-sky-50/40 border-sky-200/60 text-sky-950',
  },
  warning: {
    label: 'Chờ thử lại',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/90',
    containerClass: 'bg-amber-50/50 border-amber-200/60 text-amber-950',
  },
  error: {
    label: 'Thất bại',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/90',
    containerClass: 'bg-rose-50/50 border-rose-200/60 text-rose-950',
  },
};

/**
 * Phân giải log và trả về thông tin giải thích chuẩn tiếng Việt
 */
export function parseAndExplainLog(
  action: string,
  actionDetail?: string,
  result?: number,
  errorMessage?: string
): LogExplanation {
  const vietnameseTitle = ACTION_MAP[action] || action;

  // Trích xuất Outcome=... và Reason=... từ actionDetail
  const outcomeMatch = actionDetail?.match(/Outcome=([a-zA-Z0-9_-]+)/i);
  const rawOutcome = outcomeMatch ? outcomeMatch[1] : undefined;

  const reasonMatch = actionDetail?.match(/Reason=([a-zA-Z0-9_-]+)/i);
  const rawReason = reasonMatch ? reasonMatch[1] : undefined;

  // 1. Trường hợp khớp trực tiếp mã Reason đã biết
  if (rawReason && REASON_MAP[rawReason]) {
    const info = REASON_MAP[rawReason];
    const config = SEVERITY_CONFIG[info.severity];
    return {
      vietnameseTitle,
      originalAction: action,
      vietnameseReason: info.text,
      technicalRationale: info.rationale,
      severity: info.severity,
      severityLabel: config.label,
      badgeClass: config.badgeClass,
      containerClass: config.containerClass,
      rawReason,
      rawOutcome,
      iconType: info.iconType,
    };
  }

  // 2. Trường hợp có rawReason nhưng chưa nằm trong REASON_MAP
  if (rawReason) {
    let severity: LogSeverity = 'info';
    let iconType: LogExplanation['iconType'] = 'info';

    if (rawOutcome?.toLowerCase() === 'commandaccepted' || rawOutcome?.toLowerCase() === 'leaserenewed') {
      severity = 'success';
      iconType = 'check';
    } else if (rawOutcome?.toLowerCase() === 'retrydeferred') {
      severity = 'warning';
      iconType = 'clock';
    } else if (rawOutcome?.toLowerCase() === 'commandrejected' || rawOutcome?.toLowerCase() === 'failed') {
      severity = 'error';
      iconType = 'cross';
    } else if (rawOutcome?.toLowerCase() === 'skipped') {
      severity = 'info';
      iconType = 'shield';
    }

    const config = SEVERITY_CONFIG[severity];
    return {
      vietnameseTitle,
      originalAction: action,
      vietnameseReason: `Lý do: ${rawReason}`,
      technicalRationale: actionDetail,
      severity,
      severityLabel: config.label,
      badgeClass: config.badgeClass,
      containerClass: config.containerClass,
      rawReason,
      rawOutcome,
      iconType,
    };
  }

  // 3. Trường hợp log chung (không có Reason=...)
  const isFailed = result === 2 || Boolean(errorMessage);
  const isSuccess = result === 1 && !isFailed;

  let severity: LogSeverity = isFailed ? 'error' : isSuccess ? 'success' : 'info';
  let iconType: LogExplanation['iconType'] = isFailed ? 'cross' : 'check';
  let vietnameseReason = '';

  if (rawOutcome?.toLowerCase() === 'skipped') {
    severity = 'info';
    iconType = 'shield';
    vietnameseReason = 'Bỏ qua an toàn';
  } else if (rawOutcome?.toLowerCase() === 'retrydeferred') {
    severity = 'warning';
    iconType = 'clock';
    vietnameseReason = 'Tạm hoãn thử lại';
  }

  const config = SEVERITY_CONFIG[severity];

  return {
    vietnameseTitle,
    originalAction: action,
    vietnameseReason,
    technicalRationale: errorMessage || actionDetail,
    severity,
    severityLabel: config.label,
    badgeClass: config.badgeClass,
    containerClass: config.containerClass,
    rawReason,
    rawOutcome,
    iconType,
  };
}

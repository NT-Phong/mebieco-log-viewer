export type OccurrenceStatus =
  | "Pending"
  | "Synced"
  | "CompletionPending"
  | "Finished"
  | "Missed";

export interface DeviceScheduleHistoryItem {
  scheduleId: string;
  scheduleTimeId: string;
  occurrenceId: string | null;

  scheduleType: "Once" | "Daily" | "Weekly";
  runDate: string; // YYYY-MM-DD
  repeatEndDate: string | null; // YYYY-MM-DD
  weekdays: number; // bitmask: T2=1, T3=2, T4=4, T5=8, T6=16, T7=32, CN=64
  isActive: boolean;

  runSeconds: number;
  stopMinutes: number;
  iotActionCode: string;
  deviceAction: string;

  startTime: string; // HH:mm:ss
  endTime: string; // HH:mm:ss
  runTime: number;
  pauseTime: number;
  scheduleIotIndex: number;

  occurrenceDate: string | null; // YYYY-MM-DD
  occurrenceStartAt: string | null;
  occurrenceEndAt: string | null;
  occurrencePublishStatus: OccurrenceStatus | null;
  occurrencePublishedAt: string | null;
  occurrenceFinishedSyncedAt: string | null;
  occurrenceLastAttemptAt: string | null;
  occurrenceRetryCount: number | null;

  isScheduleDeleted: boolean;
  scheduleDeletedAt: string | null;
  scheduleDeletedBy: string | null;
  scheduleCreatedAt: string;
  scheduleCreatedBy: string | null;
  scheduleUpdatedAt: string | null;
  scheduleUpdatedBy: string | null;

  isScheduleTimeDeleted: boolean;
  scheduleTimeDeletedAt: string | null;
  scheduleTimeDeletedBy: string | null;
  scheduleTimeCreatedAt: string;
  scheduleTimeUpdatedAt: string | null;

  isOccurrenceDeleted: boolean;
  occurrenceDeletedAt: string | null;
  occurrenceDeletedBy: string | null;
  occurrenceCreatedAt: string | null;
  occurrenceUpdatedAt: string | null;
}

export interface ScheduleHistoryPage {
  items: DeviceScheduleHistoryItem[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface GetScheduleHistoryParams {
  fromDate?: string | null;
  toDate?: string | null;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}

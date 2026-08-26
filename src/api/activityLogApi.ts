import axiosClient from './axiosClient';
import type { DeviceActivityLog, GetActivityLogsParams, PaginatedActivityLogs } from "../types/activityLogTypes";

export const activityLogApi = {
  getActivityLogs: async (params: GetActivityLogsParams): Promise<PaginatedActivityLogs> => {
    const response = await axiosClient.get('/api/v1/device/activity-logs', { 
      params,
      paramsSerializer: { indexes: null }
    });
    return response as unknown as PaginatedActivityLogs;
  },

  getLogTrace: async (ioTTraceId: string): Promise<DeviceActivityLog | null> => {
    const response = await axiosClient.get('/api/v1/device/activity-logs', {
      params: {
        ioTTraceId,
        includeIoTRaw: true,
        page: 1,
        pageSize: 20
      },
      paramsSerializer: { indexes: null }
    });
    const paginated = response as unknown as PaginatedActivityLogs;
    if (paginated && Array.isArray(paginated.items) && paginated.items.length > 0) {
      return paginated.items[0];
    }
    return null;
  }
};

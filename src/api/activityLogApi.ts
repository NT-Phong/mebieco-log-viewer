import axiosClient from './axiosClient';
import type { GetActivityLogsParams, PaginatedActivityLogs } from "../types/activityLogTypes";

export const activityLogApi = {
  getActivityLogs: async (params: GetActivityLogsParams): Promise<PaginatedActivityLogs> => {
    const response = await axiosClient.get('/api/v1/device/activity-logs', { 
      params,
      paramsSerializer: { indexes: null }
    });
    return response as unknown as PaginatedActivityLogs;
  }
};

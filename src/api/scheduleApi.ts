import axiosClient from './axiosClient';
import type { GetScheduleHistoryParams, ScheduleHistoryPage } from '../types/schedule';

export const scheduleApi = {
  getScheduleHistory: async (
    deviceId: string,
    params: GetScheduleHistoryParams
  ): Promise<ScheduleHistoryPage> => {
    const cleanParams: Record<string, any> = {};

    if (params.fromDate) cleanParams.fromDate = params.fromDate;
    if (params.toDate) cleanParams.toDate = params.toDate;
    if (params.includeDeleted !== undefined) cleanParams.includeDeleted = params.includeDeleted;
    if (params.page) cleanParams.page = params.page;
    if (params.pageSize) cleanParams.pageSize = params.pageSize;

    const response = await axiosClient.get(`/api/v1/device/${deviceId}/schedule/history`, {
      params: cleanParams,
      paramsSerializer: { indexes: null }
    });

    return response as unknown as ScheduleHistoryPage;
  }
};

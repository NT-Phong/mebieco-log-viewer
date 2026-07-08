import axiosClient from './axiosClient';
import type { GetSensorHistoryParams } from '../types/sensor';

export const sensorApi = {
    getSensorRawData: async (params: GetSensorHistoryParams) => {
        // Luồng 2: Xem Bảng Dữ Liệu Thô (Raw Data Grid)
        // BẮT BUỘC KHÔNG truyền TimeRangeFilter.
        const requestParams = { ...params };
        delete requestParams.TimeRangeFilter; // Đảm bảo không truyền cờ vẽ biểu đồ
        
        const data = await axiosClient.get('/api/v1/sensordevice/history', { 
            params: requestParams,
            paramsSerializer: { indexes: null }
        }) as any;
        
        return data; 
    },

    getSensors: async (params?: { deviceHubId?: string, zoneId?: string, searchText?: string }) => {
        const requestParams = {
            page: 1,
            pageSize: 100,
            ...params
        };
        const data = await axiosClient.get('/api/v1/sensordevice', { params: requestParams }) as any;
        if (data && data.items) return data.items as any[];
        return data as any[];
    },

    getSensorDetail: async (id: string) => {
        const data = await axiosClient.get(`/api/v1/sensordevice/${id}`) as any;
        return data;
    }
};

import axiosClient from './axiosClient';

export interface TelemetryParams {
    deviceHubId?: string;
    deviceId?: string;
    zoneId?: string;
    pondId?: string;
    page?: number;
    pageSize?: number;
    orderBy?: string;
    startTime?: string;
    endTime?: string;
    codes?: number[];
    isValid?: boolean | null;
}

export const telemetryApi = {
    getDeviceHubs: async (zoneId?: string, searchText?: string) => {
        const params = {
            page: 1,
            pageSize: 20,
            isInstalled: true,
            ...(zoneId && zoneId !== "" && { zoneId }),
            ...(searchText && searchText.trim() !== "" && { searchText: searchText.trim() })
        };
        const data = await axiosClient.get('/api/v1/devicehub', { params }) as any;
        if (data && data.items) return data.items as any[];
        return data as any[]; 
    },
    getHistory: async (params: TelemetryParams) => {
        const data = await axiosClient.get('/api/v1/device-hubs/telemetry-history', { 
            params,
            paramsSerializer: { indexes: null }
        }) as any;
        return data; // unwrapped
    }
};

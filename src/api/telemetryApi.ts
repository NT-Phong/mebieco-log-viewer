import axiosClient from './axiosClient';

export interface TelemetryParams {
    deviceHubId: string;
    page?: number;
    pageSize?: number;
    orderBy?: string;
    startTime?: string;
    endTime?: string;
}

export const telemetryApi = {
    getDeviceHubs: async (zoneId?: string) => {
        const params = {
            page: 1,
            pageSize: 100,
            isInstalled: true,
            ...(zoneId && zoneId !== "" && { zoneId })
        };
        const data = await axiosClient.get('/api/v1/devicehub', { params }) as any;
        if (data && data.items) return data.items as any[];
        return data as any[]; 
    },
    getHistory: async (params: TelemetryParams) => {
        const data = await axiosClient.get('/api/v1/device-hubs/telemetry-history', { params }) as any;
        return data; // unwrapped
    }
};

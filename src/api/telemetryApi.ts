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
        if (!zoneId || zoneId.trim() === "") {
            return [];
        }

        const params: Record<string, any> = {
            page: 1,
            pageSize: 20,
            isInstalled: true,
            zoneId: zoneId.trim()
        };
        if (searchText && searchText.trim() !== "") {
            params.searchText = searchText.trim();
        }

        try {
            const data = await axiosClient.get('/api/v1/devicehub', { params }) as any;
            if (data && Array.isArray(data.items)) return data.items as any[];
            if (Array.isArray(data)) return data as any[];
            return [];
        } catch (error) {
            console.warn("Failed to fetch hubs for zone:", zoneId, error);
            return [];
        }
    },
    getHistory: async (params: TelemetryParams) => {
        const data = await axiosClient.get('/api/v1/device-hubs/telemetry-history', { 
            params,
            paramsSerializer: { indexes: null }
        }) as any;
        return data; // unwrapped
    }
};

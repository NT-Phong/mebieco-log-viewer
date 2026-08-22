import axiosClient from './axiosClient';

export interface DeviceItem {
  id: string;
  name: string;
  deviceId?: string;
  deviceCode?: string;
  deviceType?: number;
  deviceHubId?: string;
  deviceHubName?: string;
  zoneId?: string;
  isOnline?: boolean;
}

export interface GetDevicesParams {
  deviceHubId?: string;
  zoneId?: string;
  pondId?: string;
  searchText?: string;
  page?: number;
  pageSize?: number;
}

export const deviceApi = {
  getDevices: async (params?: GetDevicesParams): Promise<DeviceItem[]> => {
    const cleanParams: Record<string, any> = {
      page: params?.page || 1,
      pageSize: params?.pageSize || 200
    };

    if (params?.deviceHubId) {
      cleanParams.deviceHubId = params.deviceHubId;
      cleanParams.hubId = params.deviceHubId;
    }
    if (params?.zoneId) cleanParams.zoneId = params.zoneId;
    if (params?.pondId) cleanParams.pondId = params.pondId;
    if (params?.searchText && params.searchText.trim() !== '') cleanParams.searchText = params.searchText.trim();

    let allItems: DeviceItem[] = [];

    try {
      // 1. Try standard /api/v1/device endpoint
      const response = await axiosClient.get('/api/v1/device', {
        params: cleanParams,
        paramsSerializer: { indexes: null }
      }) as any;

      if (response && response.items && Array.isArray(response.items)) {
        allItems = response.items;
      } else if (Array.isArray(response)) {
        allItems = response;
      }
    } catch (err: any) {
      console.warn('GET /api/v1/device error, trying /api/v1/sensordevice fallback:', err?.message || err);
    }

    if (allItems.length === 0) {
      try {
        // 2. Fallback to /api/v1/sensordevice
        const sensorResponse = await axiosClient.get('/api/v1/sensordevice', {
          params: cleanParams,
          paramsSerializer: { indexes: null }
        }) as any;

        if (sensorResponse && sensorResponse.items && Array.isArray(sensorResponse.items)) {
          allItems = sensorResponse.items;
        } else if (Array.isArray(sensorResponse)) {
          allItems = sensorResponse;
        }
      } catch (errFallback) {
        console.error('Failed to load devices from all endpoints:', errFallback);
      }
    }

    // Strict in-memory filtering: If deviceHubId was requested, strictly keep only devices of that hub
    if (params?.deviceHubId && allItems.length > 0) {
      const targetHubId = params.deviceHubId.toLowerCase().trim();
      const filtered = allItems.filter((item: any) => {
        const itemHubId = (item.deviceHubId || item.hubId || item.DeviceHubId || item.deviceHub?.id || '').toString().toLowerCase().trim();
        return itemHubId === targetHubId;
      });

      if (filtered.length > 0) {
        return filtered;
      }
    }

    return allItems;
  }
};

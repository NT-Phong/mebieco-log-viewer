import axiosClient from './axiosClient';
import { getPondsByZone } from './zoneApi';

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

export interface WarningHistoryParams {
    zoneId: string;
    codes: number[];
    page: number;
    pageSize: number;
    orderBy: string;
    endTime?: string;
    includeTotalCount?: boolean;
}

export interface WarningHistoryItem {
    deviceId: string;
    deviceHubName: string;
    hubIotDeviceId: string;
    code: number | null;
    isValid: boolean;
    timestamp: string;
    receivedAt: string;
    delayMilliseconds: number;
    data: any;
}

export interface WarningHistoryPage {
    items: WarningHistoryItem[];
    totalCount: number | null;
    totalPages: number | null;
    hasNextPage: boolean;
}

export interface DeviceHubWithPond {
    id: string;
    name: string;
    deviceId?: string;
    pondId?: string;
    pondName?: string;
    zoneId?: string;
    zoneName?: string;
    isOnline?: boolean;
    [key: string]: any;
}

export interface DeviceHubsWithPondsResult {
    hubs: DeviceHubWithPond[];
    pondNameById: Record<string, string>;
    hubPondById: Record<string, string>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): boolean {
    return Boolean(value && UUID_REGEX.test(value.trim()));
}

export const telemetryApi = {
    getDeviceHubs: async (zoneId?: string, searchText?: string) => {
        if (!zoneId || zoneId.trim() === "") {
            return [];
        }

        const params: Record<string, any> = {
            page: 1,
            pageSize: 100,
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
    getDeviceHubsWithPonds: async (zoneId?: string, searchText?: string): Promise<DeviceHubsWithPondsResult> => {
        if (!zoneId || zoneId.trim() === "") {
            return { hubs: [], pondNameById: {}, hubPondById: {} };
        }

        const [rawHubs, ponds] = await Promise.all([
            telemetryApi.getDeviceHubs(zoneId, searchText),
            getPondsByZone(zoneId)
        ]);

        const pondNameById: Record<string, string> = {};
        for (const pond of ponds) {
            if (pond?.id && pond?.name && !isUuid(pond.name)) {
                pondNameById[pond.id] = pond.name.trim();
            }
        }

        const hubPondById: Record<string, string> = {};
        const hubs: DeviceHubWithPond[] = (rawHubs || []).map((h: any) => {
            const pondId: string | undefined = h.pondId || h.PondId || h.pond?.id || undefined;
            const rawPondName = h.pondName || h.PondName || h.pond?.name || h.pondTitle || (pondId ? pondNameById[pondId] : undefined);
            const resolvedPondName =
                typeof rawPondName === 'string' && rawPondName.trim() !== '' && !isUuid(rawPondName)
                    ? rawPondName.trim()
                    : undefined;

            if (h.id && resolvedPondName) {
                hubPondById[h.id] = resolvedPondName;
            }
            if (pondId && resolvedPondName && !pondNameById[pondId]) {
                pondNameById[pondId] = resolvedPondName;
            }

            return {
                ...h,
                pondId,
                pondName: resolvedPondName
            };
        });

        return { hubs, pondNameById, hubPondById };
    },
    getHistory: async (params: TelemetryParams) => {
        const data = await axiosClient.get('/api/v1/device-hubs/telemetry-history', { 
            params,
            paramsSerializer: { indexes: null }
        }) as any;
        return data; // unwrapped
    },
    // Only packets of the warning cabinets in the zone; they are not part of getHistory
    getWarningHistory: async (params: WarningHistoryParams): Promise<WarningHistoryPage> => {
        return await axiosClient.get('/api/v1/device-hubs/telemetry-history', {
            params: { ...params, targetType: 'WarningDeviceHub' },
            paramsSerializer: { indexes: null }
        });
    }
};

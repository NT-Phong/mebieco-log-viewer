import axiosClient from './axiosClient';

export interface ZoneDto {
  id: string;
  code: string;
  name: string;
  description?: string;
  pondCount: number;
}

export interface PondDto {
  id: string;
  code?: string;
  name: string;
  pondNumber?: number;
  zoneId?: string;
  pondCategoryName?: string;
}

export const getMyZones = async () => {
  const data = await axiosClient.get<any, any>('/api/v1/zone');
  
  // Backend returns PaginatedList or similar, where items is the array
  // We handle both array directly or data.items just in case
  if (Array.isArray(data)) {
      return data as ZoneDto[];
  }
  
  return (data?.items || []) as ZoneDto[];
};

export const getPondsByZone = async (zoneId?: string): Promise<PondDto[]> => {
  if (!zoneId || zoneId.trim() === '') {
    return [];
  }

  try {
    const data = await axiosClient.get<any, any>(`/api/v1/zone/${zoneId.trim()}/ponds`, {
      params: { page: 1, pageSize: 200 }
    });

    if (Array.isArray(data)) {
      return data as PondDto[];
    }
    if (data && Array.isArray(data.items)) {
      return data.items as PondDto[];
    }
    return [];
  } catch (error) {
    console.warn('Failed to fetch ponds for zone:', zoneId, error);
    return [];
  }
};

import axiosClient from './axiosClient';

export interface ZoneDto {
  id: string;
  code: string;
  name: string;
  description?: string;
  pondCount: number;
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

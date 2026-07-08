import { useState, useEffect, useCallback } from 'react';
import { telemetryApi } from '../api/telemetryApi';
import type { SensorDataHistoryDto } from '../types/sensorTypes';

interface SystemStatusHookResult {
  statusData: SensorDataHistoryDto | null;
  isLoading: boolean;
  isError: boolean;
  forceRefresh: () => void;
  syncTime: () => Promise<boolean>;
  rebootDevice: () => Promise<boolean>;
}

export const useSystemStatus = (hubId?: string): SystemStatusHookResult => {
  const [statusData, setStatusData] = useState<SensorDataHistoryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const fetchStatus = useCallback(async (isSilent = true) => {
    if (!hubId) {
      setStatusData(null);
      setIsLoading(false);
      return;
    }

    if (!isSilent) setIsLoading(true);
    setIsError(false);

    try {
      const response = await telemetryApi.getHistory({
        deviceHubId: hubId,
        page: 1,
        pageSize: 1,
        orderBy: 'timestamp desc'
      });

      if (response && response.items && response.items.length > 0) {
        setStatusData(response.items[0]);
      } else {
        setStatusData(null); // No data yet
      }
    } catch (error) {
      console.error('Failed to fetch system status', error);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  }, [hubId]);

  // Initial fetch and 5s polling
  useEffect(() => {
    fetchStatus(false);

    if (hubId) {
      const interval = setInterval(() => fetchStatus(true), 5000);
      return () => clearInterval(interval);
    }
  }, [hubId, fetchStatus]);

  const forceRefresh = useCallback(() => {
    fetchStatus(false);
  }, [fetchStatus]);

  // Mock actions until API is provided
  const syncTime = async () => {
    console.log(`Mock: Syncing time for hub ${hubId}`);
    return new Promise<boolean>(resolve => setTimeout(() => resolve(true), 800));
  };

  const rebootDevice = async () => {
    console.log(`Mock: Rebooting hub ${hubId}`);
    return new Promise<boolean>(resolve => setTimeout(() => resolve(true), 1500));
  };

  return {
    statusData,
    isLoading,
    isError,
    forceRefresh,
    syncTime,
    rebootDevice
  };
};

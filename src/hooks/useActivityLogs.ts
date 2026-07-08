import { useState, useEffect, useRef } from 'react';
import { activityLogApi } from '../api/activityLogApi';
import type { DeviceActivityLog, GetActivityLogsParams } from '../types/activityLogTypes';
import { useToast } from '../contexts/ToastContext';

export function useActivityLogs(initialPage: number = 1) {
  const [data, setData] = useState<DeviceActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: initialPage, total: 0, totalPages: 1, hasNextPage: false });
  const [filters, setFilters] = useState<Omit<GetActivityLogsParams, 'page' | 'pageSize' | 'includeTotalCount'>>({});
  
  const { showToast } = useToast();
  const isFirstRender = useRef(true);

  const fetchLogs = async (isFilterChanged: boolean, pageOverride?: number) => {
    setIsLoading(true);
    // When filter changes, we might want to reset to page 1, EXCEPT on first render when we want to keep the URL page.
    const currentPage = isFilterChanged ? (isFirstRender.current ? initialPage : 1) : (pageOverride !== undefined ? pageOverride : pagination.page);
    
    try {
      const params: GetActivityLogsParams = {
        ...filters,
        page: currentPage,
        pageSize: 50,
        includeTotalCount: isFilterChanged
      };
      
      const resultData = await activityLogApi.getActivityLogs(params);
      
      setData(resultData.items);
      
      if (isFilterChanged) {
        setPagination({
          page: currentPage,
          total: resultData.totalCount || 0,
          totalPages: resultData.totalPages || 1,
          hasNextPage: resultData.hasNextPage
        });
      } else {
        setPagination(prev => ({ 
          ...prev, 
          page: currentPage,
          hasNextPage: resultData.hasNextPage
        }));
      }
    } catch (error) {
      console.error("Failed to fetch activity logs", error);
      showToast("Không thể tải nhật ký hoạt động. Vui lòng thử lại.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isFirstRender.current) {
      fetchLogs(true);
      isFirstRender.current = false;
      return;
    }
    fetchLogs(true);
  }, [filters]);

  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }));
    fetchLogs(false, newPage);
  };
  
  return { data, pagination, isLoading, handlePageChange, setFilters };
}

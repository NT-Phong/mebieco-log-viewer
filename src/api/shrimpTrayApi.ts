import axiosClient from './axiosClient';
import type {
  GetShrimpTrayAiImagesParams,
  ShrimpTrayAiImagesData,
  AiInferenceDetail
} from '../types/shrimpTray';

export const shrimpTrayApi = {
  /**
   * Lấy danh sách ảnh AI đã xử lý từ lần chạy lịch trình của thiết bị Nhá Tôm
   * Endpoint: GET /api/v1/device/{shrimpTrayId}/shrimp-tray/ai-images
   */
  getAiImages: async (
    shrimpTrayId: string,
    params: GetShrimpTrayAiImagesParams = {}
  ): Promise<ShrimpTrayAiImagesData> => {
    const cleanParams: Record<string, any> = {};

    if (params.page !== undefined && params.page !== null) cleanParams.page = params.page;
    if (params.pageSize !== undefined && params.pageSize !== null) cleanParams.pageSize = params.pageSize;

    // BE quy định: Nếu dùng filter ngày thì phải truyền đủ cả hai (fromDate và toDate)
    if (params.fromDate && params.toDate) {
      cleanParams.fromDate = params.fromDate;
      cleanParams.toDate = params.toDate;
    }

    if (params.scheduleTimeId) cleanParams.scheduleTimeId = params.scheduleTimeId;
    if (params.occurrenceDate) cleanParams.occurrenceDate = params.occurrenceDate;

    const response = await axiosClient.get(
      `/api/v1/device/${shrimpTrayId}/shrimp-tray/ai-images`,
      {
        params: cleanParams,
        paramsSerializer: { indexes: null }
      }
    ) as any;

    // axiosClient unwraps response.data if apiResponse.data is present
    const data = response?.data !== undefined && response?.items === undefined ? response.data : response;

    return {
      items: Array.isArray(data?.items) ? data.items : [],
      pageNumber: data?.pageNumber ?? (cleanParams.page || 1),
      pageSize: data?.pageSize ?? (cleanParams.pageSize || 20),
      totalCount: data?.totalCount ?? (Array.isArray(data?.items) ? data.items.length : 0),
      totalPages: data?.totalPages ?? 1,
      hasPreviousPage: Boolean(data?.hasPreviousPage),
      hasNextPage: Boolean(data?.hasNextPage),
      processedImageUrls: Array.isArray(data?.processedImageUrls) ? data.processedImageUrls : []
    };
  },

  /**
   * Lấy chi tiết một Inference Request (ảnh gốc, ảnh xử lý, annotationJson)
   * Endpoint: GET /api/v1/inference/{requestId}
   */
  getInferenceDetail: async (requestId: string): Promise<AiInferenceDetail | null> => {
    try {
      const response = await axiosClient.get(`/api/v1/inference/${requestId}`) as any;
      if (response && typeof response === 'object') {
        return response as AiInferenceDetail;
      }
      return null;
    } catch (err) {
      console.warn(`Lỗi khi lấy chi tiết inference ${requestId}:`, err);
      return null;
    }
  }
};

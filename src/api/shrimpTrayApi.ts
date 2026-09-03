import axiosClient from './axiosClient';
import type {
  GetShrimpTrayAiImagesParams,
  AiInferenceDetail
} from '../types/shrimpTray';

export const shrimpTrayApi = {
  /**
   * Lấy danh sách ảnh AI đã xử lý từ lần chạy lịch trình của thiết bị Nhá Tôm
   * Endpoint: GET /api/v1/device/{shrimpTrayId}/shrimp-tray/ai-images
   */
  getAiImages: async (
    shrimpTrayId: string,
    params: GetShrimpTrayAiImagesParams
  ): Promise<string[]> => {
    const cleanParams: Record<string, any> = {
      scheduleTimeId: params.scheduleTimeId,
      occurrenceDate: params.occurrenceDate
    };

    const response = await axiosClient.get(
      `/api/v1/device/${shrimpTrayId}/shrimp-tray/ai-images`,
      {
        params: cleanParams,
        paramsSerializer: { indexes: null }
      }
    ) as any;

    // Backend có thể trả về object { processedImageUrls: string[] } hoặc mảng trực tiếp
    if (response && Array.isArray(response.processedImageUrls)) {
      return response.processedImageUrls;
    }
    if (Array.isArray(response)) {
      return response;
    }
    if (response && response.data && Array.isArray(response.data.processedImageUrls)) {
      return response.data.processedImageUrls;
    }

    return [];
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

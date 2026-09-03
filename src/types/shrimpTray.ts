// src/types/shrimpTray.ts

export interface GetShrimpTrayAiImagesParams {
  scheduleTimeId: string;
  occurrenceDate: string; // Định dạng YYYY-MM-DD
}

export interface ShrimpTrayAiImagesResponse {
  processedImageUrls: string[];
}

export interface AiInferenceDetail {
  id: string;
  status: 'Pending' | 'Success' | 'Failed' | string;
  imageRawUrl?: string;       // URL ảnh gốc (/before/)
  imageProcessedUrl?: string; // URL ảnh đã xử lý AI (/after/)
  annotationJson?: string;    // Dữ liệu detection của AI
  createdAt?: string;
}

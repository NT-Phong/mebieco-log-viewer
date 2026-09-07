// src/types/shrimpTray.ts

export interface ShrimpTrayAiImageItem {
  documentId: string;
  captureIndex: number;
  capturedAt: string;
  processedImageUrl: string;
}

export interface ShrimpTrayAiOccurrenceItem {
  scheduleTimeId: string;
  occurrenceId: string;
  occurrenceDate: string; // Định dạng YYYY-MM-DD
  startTime: string;      // HH:mm:ss
  endTime: string;        // HH:mm:ss
  occurrencePublishStatus?: string; // 'Synced' | 'Finished' | 'Pending' | string
  hasCapturedMedia?: boolean;
  hasSuccessfulModule2Image?: boolean;
  images: ShrimpTrayAiImageItem[];
}

export interface GetShrimpTrayAiImagesParams {
  page?: number;
  pageSize?: number;
  fromDate?: string;      // Định dạng YYYY-MM-DD
  toDate?: string;        // Định dạng YYYY-MM-DD
  scheduleTimeId?: string;
  occurrenceDate?: string; // Định dạng YYYY-MM-DD
}

export interface ShrimpTrayAiImagesData {
  items: ShrimpTrayAiOccurrenceItem[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  processedImageUrls?: string[];
}

// Backward-compatibility alias
export type ShrimpTrayAiImagesResponse = ShrimpTrayAiImagesData;

export interface AiInferenceDetail {
  id: string;
  status: 'Pending' | 'Success' | 'Failed' | string;
  imageRawUrl?: string;       // URL ảnh gốc (/before/)
  imageProcessedUrl?: string; // URL ảnh đã xử lý AI (/after/)
  annotationJson?: string;    // Dữ liệu detection của AI
  createdAt?: string;
}

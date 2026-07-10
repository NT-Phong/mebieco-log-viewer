import axiosClient from './axiosClient';

export interface DeviceControlInvokeRequest {
  targetIds: string[];
  targetType: number;
  methodName: string;
  payload: any;
}

export const deviceControlApi = {
  invokeMethod: async (data: DeviceControlInvokeRequest) => {
    return await axiosClient.post('/api/v1/device-control/invoke', data);
  }
};

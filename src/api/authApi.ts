import axiosClient from './axiosClient';
import type { 
  LoginRequest, 
  LoginPasswordResult, 
  CompleteInitialPasswordRequest, 
  CompleteInitialPasswordResult 
} from '../types/auth';

export const authApi = {
  login: async (payload: LoginRequest): Promise<LoginPasswordResult> => {
    const data = await axiosClient.post('/api/v1/auth/login', {
      phoneNumber: payload.phoneNumber.replace(/\s+/g, ''),
      password: payload.password,
      loginSource: payload.loginSource || 'web',
      rememberMe: payload.rememberMe ?? false
    });
    return data as unknown as LoginPasswordResult;
  },

  completeInitialPassword: async (
    payload: CompleteInitialPasswordRequest
  ): Promise<CompleteInitialPasswordResult> => {
    const data = await axiosClient.post('/api/v1/auth/complete-initial-password', {
      passwordSetupToken: payload.passwordSetupToken,
      newPassword: payload.newPassword,
      confirmNewPassword: payload.confirmNewPassword
    });
    return data as unknown as CompleteInitialPasswordResult;
  },

  refreshToken: async (refreshToken: string) => {
    const data = await axiosClient.post('/api/v1/auth/refresh-token', {
      refreshToken
    });
    return data as any;
  },

  logout: async () => {
    const refreshToken = localStorage.getItem('mebieco_refresh');
    if (refreshToken) {
      try {
        await axiosClient.post('/api/v1/auth/logout', {
          refreshToken,
          logoutAllDevices: false
        });
      } catch (err) {
        // Silently catch network or revocation errors on logout
        console.warn('Backend logout revocation warning:', err);
      }
    }
    localStorage.removeItem('mebieco_jwt');
    localStorage.removeItem('mebieco_refresh');
    localStorage.removeItem('mebieco_user_role');
    window.location.href = '/login';
  }
};

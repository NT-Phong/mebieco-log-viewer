import axiosClient from './axiosClient';

export const authApi = {
    requestOtp: async (phoneNumber: string) => {
        const data = await axiosClient.post('/api/v1/auth/send-otp', { 
            phoneNumber, 
            loginSource: "web" 
        });
        return data as any; 
    },
    loginWithOtp: async (phoneNumber: string, otpCode: string) => {
        const data = await axiosClient.post('/api/v1/auth/verify-otp', { 
            phoneNumber, 
            otpCode 
        });
        return data as any; 
    },
    refreshToken: async (refreshToken: string) => {
        // Assume endpoint is /api/v1/auth/refresh-token. Change this if the real endpoint differs.
        const data = await axiosClient.post('/api/v1/auth/refresh-token', { 
            refreshToken 
        });
        return data as any;
    },
    logout: () => {
        localStorage.removeItem('mebieco_jwt');
        window.location.hash = '#/login';
    }
};

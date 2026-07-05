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
    logout: () => {
        localStorage.removeItem('mebieco_jwt');
        window.location.hash = '#/login';
    }
};

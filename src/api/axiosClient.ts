import axios from 'axios';
import { getApiBaseUrl } from '../config/getApiBaseUrl';

const axiosClient = axios.create({
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request Interceptor: Attach JWT token to Authorization header and set dynamic baseURL
axiosClient.interceptors.request.use(
    (config) => {
        config.baseURL = getApiBaseUrl();
        const token = localStorage.getItem('mebieco_jwt');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response Interceptor: Handle 401 Unauthorized globally and unwrap ApiResponse
axiosClient.interceptors.response.use(
    (response) => {
        const apiResponse = response.data;
        if (apiResponse && apiResponse.isSuccess === false) {
            return Promise.reject(new Error(apiResponse.message || "API Error"));
        }
        return apiResponse?.data !== undefined ? apiResponse.data : response.data;
    },
    (error) => {
        if (error.response) {
            const apiResponse = error.response.data;
            
            if (error.response.status === 401) {
                // Token is invalid or expired
                console.warn('Unauthorized! Redirecting to login...');
                localStorage.removeItem('mebieco_jwt');
                // If we are not already on the login page, redirect
                if (window.location.pathname !== '/login') {
                    window.location.pathname = '/login';
                }
            }

            // Nếu backend có trả về message chi tiết trong gói ApiResponse
            if (apiResponse && apiResponse.message) {
                error.message = apiResponse.message;
            } else if (apiResponse && apiResponse.errors) {
                // Nếu backend trả về mảng lỗi Validation
                error.message = JSON.stringify(apiResponse.errors);
            }
        }
        return Promise.reject(error);
    }
);

export default axiosClient;

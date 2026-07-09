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

let isRefreshing = false;
let failedQueue: { resolve: (value?: unknown) => void; reject: (reason?: any) => void }[] = [];

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

// Response Interceptor: Handle 401 Unauthorized globally, auto-refresh tokens, and unwrap ApiResponse
axiosClient.interceptors.response.use(
    (response) => {
        const apiResponse = response.data;
        if (apiResponse && apiResponse.isSuccess === false) {
            return Promise.reject(new Error(apiResponse.message || "API Error"));
        }
        return apiResponse?.data !== undefined ? apiResponse.data : response.data;
    },
    (error) => {
        const originalRequest = error.config;
        if (error.response) {
            const apiResponse = error.response.data;
            
            if (error.response.status === 401) {
                // Ignore if it's the refresh token endpoint itself to prevent infinite loops
                if (originalRequest && !originalRequest._retry && originalRequest.url !== '/api/v1/auth/refresh-token') {
                    
                    if (isRefreshing) {
                        return new Promise(function(resolve, reject) {
                            failedQueue.push({ resolve, reject });
                        }).then(token => {
                            originalRequest.headers.Authorization = 'Bearer ' + token;
                            return axiosClient(originalRequest);
                        }).catch(err => {
                            return Promise.reject(err);
                        });
                    }

                    originalRequest._retry = true;
                    isRefreshing = true;
                    const refreshToken = localStorage.getItem('mebieco_refresh');

                    return new Promise(function(resolve, reject) {
                        if (!refreshToken) {
                            processQueue(new Error('No refresh token'), null);
                            localStorage.removeItem('mebieco_jwt');
                            localStorage.removeItem('mebieco_refresh');
                            if (window.location.pathname !== '/login') {
                                window.location.pathname = '/login';
                            }
                            return reject(error);
                        }

                        const currentJwt = localStorage.getItem('mebieco_jwt');
                        
                        axios.post(`${getApiBaseUrl()}/api/v1/auth/refresh-token`, 
                            { 
                                refreshToken: refreshToken,
                                accessToken: currentJwt // Include in body as some backends require it here
                            },
                            {
                                headers: {
                                    // Include in header as [Authorize] might be present on refresh endpoint
                                    ...(currentJwt ? { Authorization: `Bearer ${currentJwt}` } : {})
                                }
                            }
                        )
                            .then(({ data }) => {
                                const actualData = data?.data !== undefined ? data.data : data;
                                const newJwt = actualData?.accessToken || actualData?.token;
                                const newRefresh = actualData?.refreshToken;

                                if (newJwt) {
                                    localStorage.setItem('mebieco_jwt', newJwt);
                                    if (newRefresh) {
                                        localStorage.setItem('mebieco_refresh', newRefresh);
                                    }
                                    originalRequest.headers.Authorization = 'Bearer ' + newJwt;
                                    processQueue(null, newJwt);
                                    resolve(axiosClient(originalRequest));
                                } else {
                                    throw new Error('Invalid refresh token response');
                                }
                            })
                            .catch((err) => {
                                processQueue(err, null);
                                localStorage.removeItem('mebieco_jwt');
                                localStorage.removeItem('mebieco_refresh');
                                if (window.location.pathname !== '/login') {
                                    window.location.pathname = '/login';
                                }
                                reject(error);
                            })
                            .finally(() => {
                                isRefreshing = false;
                            });
                    });
                } else {
                    // If it's a retry that failed again, or the refresh call itself failed
                    localStorage.removeItem('mebieco_jwt');
                    localStorage.removeItem('mebieco_refresh');
                    if (window.location.pathname !== '/login') {
                        window.location.pathname = '/login';
                    }
                }
            }

            // Map backend error messages
            if (apiResponse && apiResponse.message) {
                error.message = apiResponse.message;
            } else if (apiResponse && apiResponse.errors) {
                error.message = JSON.stringify(apiResponse.errors);
            }
        }
        return Promise.reject(error);
    }
);

export default axiosClient;

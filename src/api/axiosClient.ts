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
                const requestUrl = originalRequest?.url || '';
                const isAuthEndpoint = 
                    requestUrl.includes('/auth/login') ||
                    requestUrl.includes('/auth/complete-initial-password') ||
                    requestUrl.includes('/auth/refresh-token') ||
                    requestUrl.includes('/auth/forgot-password');

                // HTTP 401 from login or public auth endpoints is a business error (e.g. wrong password),
                // it MUST NOT trigger refresh token or redirection.
                if (isAuthEndpoint) {
                    if (apiResponse) {
                        if (apiResponse.message) error.message = apiResponse.message;
                        (error as any).errorCode = apiResponse.errorCode;
                        (error as any).validationErrors = apiResponse.validationErrors;
                    }
                    return Promise.reject(error);
                }

                if (originalRequest && !originalRequest._retry) {
                    if (isRefreshing) {
                        return new Promise(function (resolve, reject) {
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

                    return new Promise(function (resolve, reject) {
                        if (!refreshToken) {
                            processQueue(new Error('No refresh token'), null);
                            localStorage.removeItem('mebieco_jwt');
                            localStorage.removeItem('mebieco_refresh');
                            if (window.location.pathname !== '/login') {
                                window.location.href = '/login';
                            }
                            return reject(error);
                        }

                        axios.post(`${getApiBaseUrl()}/api/v1/auth/refresh-token`, {
                            refreshToken: refreshToken
                        })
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
                                    window.location.href = '/login';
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
                        window.location.href = '/login';
                    }
                }
            }

            // Map backend error messages
            if (apiResponse && apiResponse.message) {
                error.message = apiResponse.message;
            } else if (apiResponse && apiResponse.errors) {
                error.message = JSON.stringify(apiResponse.errors);
            }
            if (apiResponse && apiResponse.errorCode) {
                (error as any).errorCode = apiResponse.errorCode;
            }
            if (apiResponse && apiResponse.validationErrors) {
                (error as any).validationErrors = apiResponse.validationErrors;
            }
        }
        return Promise.reject(error);
    }
);

export default axiosClient;

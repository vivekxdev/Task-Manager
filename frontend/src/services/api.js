import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json'
  },
  withCredentials: true
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthenticationSubmission = /\/auth\/(login|register)$/.test(url);
    if (error.response?.status === 401 && !isAuthenticationSubmission) {
      window.dispatchEvent(new Event('taskflow:auth-expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
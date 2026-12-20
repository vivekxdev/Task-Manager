import axios from 'axios';

export const normalizeApiBaseUrl = (rawUrl) => {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim().replace(/\/+$/, '') : '';
  if (!trimmed || trimmed === '/') {
    return '/api';
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    const collapsed = trimmed.replace(/(\/api){2,}$/, '/api');
    return collapsed.endsWith('/api') ? collapsed : `${collapsed}/api`;
  }
  try {
    const parsed = new URL(trimmed);
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (!cleanPath) {
      parsed.pathname = '/api';
    } else if (cleanPath.endsWith('/api')) {
      parsed.pathname = cleanPath.replace(/(\/api){2,}$/, '/api');
    } else {
      parsed.pathname = `${cleanPath}/api`;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
  }
};

const api = axios.create({
  baseURL: normalizeApiBaseUrl(import.meta.env.VITE_API_URL),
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
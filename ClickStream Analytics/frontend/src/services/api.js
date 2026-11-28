import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  paramsSerializer: {
    indexes: null,
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cs_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = error.config?.url || '';
    const isAuthEndpoint = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('cs_token');
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const healthApi = {
  check: () => api.get('/health').then((r) => r.data),
};

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const dashboardApi = {
  overview: (params) => api.get('/dashboard/overview', { params }).then((r) => r.data),
  events: (params) => api.get('/dashboard/events', { params }).then((r) => r.data),
  revenue: (params) => api.get('/dashboard/revenue', { params }).then((r) => r.data),
};

export const datasetsApi = {
  upload: (formData) => api.post('/datasets/upload', formData).then((r) => r.data),
  list: (params) => api.get('/datasets', { params }).then((r) => r.data),
  detail: (datasetId) => api.get(`/datasets/${datasetId}`).then((r) => r.data),
  remove: (datasetId) => api.delete(`/datasets/${datasetId}`, { params: { confirm: true } }).then((r) => r.data),
};

export const funnelApi = {
  overview: (params) => api.get('/funnel/overview', { params }).then((r) => r.data),
  sequential: (params) => api.get('/funnel/sequential', { params }).then((r) => r.data),
  dropoffs: (params) => api.get('/funnel/dropoffs', { params }).then((r) => r.data),
};

export const journeysApi = {
  byUser: (userId, params) => api.get(`/journeys/${encodeURIComponent(userId)}`, { params }).then((r) => r.data),
  topPaths: (params) => api.get('/journeys/top-paths', { params }).then((r) => r.data),
  transitions: (params) => api.get('/journeys/transitions', { params }).then((r) => r.data),
};

export const attributionApi = {
  firstTouch: (params) => api.get('/attribution/first-touch', { params }).then((r) => r.data),
  lastTouch: (params) => api.get('/attribution/last-touch', { params }).then((r) => r.data),
  assisted: (params) => api.get('/attribution/assisted', { params }).then((r) => r.data),
  multiTouch: (params) => api.get('/attribution/multi-touch', { params }).then((r) => r.data),
};

export const segmentationApi = {
  run: (payload) => api.post('/segmentation/run', payload).then((r) => r.data),
  overview: () => api.get('/segmentation/overview').then((r) => r.data),
  customers: (params) => api.get('/segmentation/customers', { params }).then((r) => r.data),
};

export const recommendationsApi = {
  list: () => api.get('/recommendations').then((r) => r.data),
};

export default api;

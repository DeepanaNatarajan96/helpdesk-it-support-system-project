import axios from 'axios';

// Backend base URL comes from frontend/.env (VITE_API_URL). Trailing slash removed for safety.
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const TOKEN_KEY = 'helpdesk_token';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000, // Render free instances can take a while to wake up
});

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says our token is expired/invalid, log out everywhere.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginCall = error.config?.url?.startsWith('/auth/login');
    if (error.response?.status === 401 && !isLoginCall && tokenStorage.get()) {
      tokenStorage.clear();
      window.dispatchEvent(new CustomEvent('helpdesk:logout', { detail: error.response.data?.error }));
    }
    return Promise.reject(error);
  }
);

/** Turn any axios error into a friendly message. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (error?.request && !error.response) return 'Cannot reach the server. Is the backend running?';
  return fallback;
}

/** Field-level validation errors from the backend ({ field: message }). */
export function getFieldErrors(error) {
  return error?.response?.data?.details || {};
}

// ---- Endpoint helpers (each matches a Flask route) ----
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  updateMe: (data) => api.put('/auth/me', data),
};

export const ticketsApi = {
  list: (params) => api.get('/tickets', { params }),
  get: (id) => api.get(`/tickets/${id}`),
  create: (data) => api.post('/tickets', data),
  update: (id, data) => api.put(`/tickets/${id}`, data),
  addComment: (id, message) => api.post(`/tickets/${id}/comments`, { message }),
};

export const usersApi = {
  list: (params) => api.get('/users', { params }),
  agents: () => api.get('/users/agents'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
};

export default api;

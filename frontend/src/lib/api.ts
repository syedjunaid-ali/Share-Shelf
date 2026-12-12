import axios from 'axios';

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'shareshelf_jwt';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function resolveImageUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return API_BASE ? `${API_BASE}${url}` : url;
}

export const apiClient = axios.create({
  baseURL: API_BASE ? `${API_BASE}/api` : '/api',
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const axiosErr = err as {
    response?: { status?: number; data?: { message?: unknown; error?: unknown } };
    message?: unknown;
  };
  const data = axiosErr?.response?.data;
  const msgField = typeof data?.message === 'string' && data.message.trim() ? data.message : null;
  const errField =
    typeof data?.error === 'string' && data.error.trim()
      ? data.error
      : typeof (data?.error as { message?: unknown } | undefined)?.message === 'string'
        ? String((data?.error as { message?: unknown }).message)
        : null;

  if (axiosErr?.response?.status === 404 && !API_BASE) {
    return 'Backend API endpoint was not found. Ensure Netlify Functions and /api/* redirects in netlify.toml are deployed.';
  }
  if ((err as { code?: string })?.code === 'ECONNABORTED') {
    return 'Server is taking too long to respond. Please ensure the Netlify Function and MongoDB Atlas connection are configured, then try again.';
  }

  if (msgField) return msgField;
  if (errField) return errField;
  if (typeof axiosErr?.message === 'string' && axiosErr.message.trim() && axiosErr.message !== '[object Object]') {
    return axiosErr.message;
  }
  return fallback;
}

apiClient.interceptors.response.use(
  (res) => {
    const ct = String(res.headers?.['content-type'] || '');
    if (ct.includes('text/html') || (typeof res.data === 'string' && res.data.trimStart().startsWith('<!'))) {
      return Promise.reject(
        new Error('Backend API returned HTML instead of JSON. Ensure Netlify Functions and /api/* redirects are deployed.')
      );
    }
    return res;
  },
  (err) => Promise.reject(new Error(extractErrorMessage(err, 'Request failed.')))
);

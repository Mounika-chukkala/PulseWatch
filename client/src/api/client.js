import axios from 'axios';

export const TOKEN_KEY = 'pulsewatch_token';
export const REFRESH_KEY = 'pulsewatch_refresh';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
});

function sessionUrl(url) {
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/register') ||
    url.includes('/api/auth/refresh') ||
    url.includes('/api/auth/logout')
  );
}

export function saveSession(token, refreshToken) {
  localStorage.setItem(TOKEN_KEY, token);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

let refreshRequest = null;

function refreshSession() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return Promise.reject(new Error('No refresh token'));
  if (!refreshRequest) {
    refreshRequest = axios
      .post('/api/auth/refresh', { refreshToken })
      .then((response) => {
        saveSession(response.data.data.token, response.data.data.refreshToken);
        return response.data.data.token;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const url = error.config?.url || '';
    const expired = error.response?.status === 401 && !sessionUrl(url) && !error.config?._retry;

    if (expired) {
      try {
        const token = await refreshSession();
        error.config._retry = true;
        error.config.headers.Authorization = `Bearer ${token}`;
        return api(error.config);
      } catch {
        clearSession();
        window.dispatchEvent(new Event('pulsewatch:unauthorized'));
      }
    }

    return Promise.reject(error);
  },
);

export function errorMessage(error) {
  const body = error?.response?.data?.error;
  if (!body) {
    return 'The server could not be reached. Check that the API is running.';
  }
  if (Array.isArray(body.details) && body.details.length > 0) {
    return body.details.map((detail) => detail.message).join(' ');
  }
  return body.message || 'Something went wrong.';
}

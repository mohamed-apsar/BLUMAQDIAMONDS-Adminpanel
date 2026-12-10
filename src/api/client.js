import axios from 'axios';

const messages = {
  401: 'Sign in is required.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  429: 'Too many requests. Try again shortly.',
};

export function createAdminApi(baseURL = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api') {
  const api = axios.create({ baseURL, allowAbsoluteUrls: false, withCredentials: true, timeout: 15000 });
  let csrfToken = null;
  let csrfFlight = null;
  let refreshFlight = null;
  const sessionExpired = () => {
    csrfToken = null;
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('admin:session-expired'));
  };
  const authPath = (url = '') => url.includes('/admin/auth/');
  const getCsrf = async (forRefresh = false) => {
    if (csrfToken) return csrfToken;
    if (!csrfFlight) {
      csrfFlight = (async () => {
        const path = forRefresh ? '/admin/auth/csrf/refresh' : '/admin/auth/csrf/session';
        try {
          const response = await api.get(path);
          csrfToken = response.data?.data?.csrfToken;
        } catch (error) {
          if (forRefresh) throw error;
          const response = await api.get('/admin/auth/csrf/refresh');
          csrfToken = response.data?.data?.csrfToken;
        } finally { csrfFlight = null; }
        return csrfToken;
      })();
    }
    return csrfFlight;
  };
  api.interceptors.request.use(async (config) => {
    const method = (config.method || 'get').toLowerCase();
    if (!['get', 'head', 'options'].includes(method) && !authPath(config.url)) {
      config.headers['X-CSRF-Token'] = await getCsrf();
    }
    return config;
  });
  api.interceptors.response.use((response) => {
    if (response.data?.success === false) throw Object.assign(new Error('The request could not be completed.'), { status: response.status });
    return response;
  }, async (error) => {
    const config = error.config;
    const method = (config?.method || 'get').toLowerCase();
    if (error.response?.status === 401 && config && !config._authRetry && !authPath(config.url) && ['get', 'head', 'options'].includes(method)) {
      config._authRetry = true;
      try {
        if (!refreshFlight) {
          refreshFlight = (async () => {
            const rotate = async () => {
              csrfToken = null;
              const token = await getCsrf(true);
              const refreshed = await api.post('/admin/auth/refresh', {}, { headers: { 'X-CSRF-Token': token } });
              csrfToken = null;
              return refreshed;
            };
            if (typeof window !== 'undefined') {
              if (!navigator.locks?.request) throw new Error('This browser cannot coordinate a shared Admin session refresh.');
              return navigator.locks.request('blumaq-admin-session-refresh', rotate);
            }
            return rotate();
          })().finally(() => { refreshFlight = null; });
        }
        await refreshFlight;
        return api.request(config);
      } catch {
        sessionExpired();
      }
    } else if (error.response?.status === 401 && config && !authPath(config.url)) {
      sessionExpired();
    }
    if (axios.isCancel(error)) throw error;
    const status = error.response?.status ?? null;
    const message = messages[status] ?? (status === null ? 'Unable to reach the server.' :
      status >= 500 ? 'The server could not complete the request.' : 'The request could not be completed.');
    throw Object.assign(new Error(message), { status, code: error.response?.data?.error?.code });
  });
  api.auth = {
    async login(credentials) {
      const csrf = await api.get('/admin/auth/csrf');
      const result = await api.post('/admin/auth/login', credentials, { headers: { 'X-CSRF-Token': csrf.data?.data?.csrfToken } });
      csrfToken = null;
      return result.data.data.staff;
    },
    async me() { const response = await api.get('/admin/auth/me'); return response.data.data; },
    async logout() {
      const token = await getCsrf(true);
      try { await api.post('/admin/auth/logout', {}, { headers: { 'X-CSRF-Token': token } }); }
      finally { csrfToken = null; }
    },
    clearCsrf() { csrfToken = null; },
  };
  return api;
}

export default createAdminApi();

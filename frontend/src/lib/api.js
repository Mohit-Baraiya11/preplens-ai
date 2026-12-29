const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const TOKEN_KEY = 'preplens_access_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || `Request failed (${response.status})`;
    const err = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    err.status = response.status;
    throw err;
  }
  return data;
}

export const api = {
  getConfigStatus: () => request('/api/meta/config-status'),
  getRoles: () => request('/api/meta/roles'),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  createDemoInterview: (formData) =>
    request('/api/interviews/demo', { method: 'POST', body: formData }),
  createFullInterview: (formData) =>
    request('/api/interviews/setup', { method: 'POST', body: formData }),
  listInterviews: () => request('/api/interviews'),
  getInterview: (id) => request(`/api/interviews/${id}`),
  sendChatTurn: (id, message) =>
    request(`/api/interviews/${id}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  completeInterview: (id, payload) =>
    request(`/api/interviews/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteInterview: (id) => request(`/api/interviews/${id}`, { method: 'DELETE' }),
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'shipcheck-token';

// Keep token in memory for fast access; mirror it to localStorage for page refreshes
let memoryToken = (() => {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
})();

export function getAuthToken() {
  return memoryToken;
}

export function setAuthToken(token) {
  memoryToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (data && Array.isArray(data.details) && data.details.length > 0) {
      const fieldMessages = data.details
        .map((d) => `${d.field}: ${d.message}`)
        .join(', ');
      const err = new Error(fieldMessages);
      err.status = response.status;
      throw err;
    }

    const err = new Error(
      (data && data.error) || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  // Auth
  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request('/auth/me'),

  // Projects & scans
  getProjects: () => request('/projects'),
  getProject: (id) => request(`/projects/${id}`),
  createProject: (payload) =>
    request('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getProjectScans: (projectId) => request(`/projects/${projectId}/scans`),
  runScan: (projectId, dockerfile) =>
    request(`/projects/${projectId}/scans`, {
      method: 'POST',
      body: JSON.stringify({ dockerfile }),
    }),
  getScan: (scanId) => request(`/scans/${scanId}`),
};
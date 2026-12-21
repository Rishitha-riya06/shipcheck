// Base URL comes from Vite env var if set, otherwise falls back to local backend
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Small wrapper around fetch that parses JSON and throws readable error messages.
 */
async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  // Try to parse JSON body even on error responses
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    // Format Zod field errors nicely if backend sent details[]
    if (data && Array.isArray(data.details) && data.details.length > 0) {
      const fieldMessages = data.details
        .map((d) => `${d.field}: ${d.message}`)
        .join(', ');
      throw new Error(fieldMessages);
    }

    throw new Error(
      (data && data.error) || `Request failed with status ${response.status}`
    );
  }

  return data;
}

export const api = {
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
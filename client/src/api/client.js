import { upload } from '@vercel/blob/client';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (res.status === 204) return null;

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = body?.error?.details;
    throw err;
  }
  return body.data;
}

export const api = {
  health: () => fetch(`${API_URL}/api/health`).then((r) => (r.ok ? r.json() : Promise.reject(r))),

  listSettings: (limit = 20) => request(`/api/settings?limit=${limit}`),
  getSettings: (id) => request(`/api/settings/${id}`),
  saveSettings: (payload) => request('/api/settings', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSettings: (id) => request(`/api/settings/${id}`, { method: 'DELETE' }),

  // Used when the API runs on Vercel: the file goes from the browser straight
  // to Vercel Blob (no 4.5 MB function limit), then the API checks and records it.
  async uploadModelToBlob(file, onProgress) {
    const blob = await upload(`models/${file.name}`, file, {
      access: 'public',
      handleUploadUrl: `${API_URL}/api/models/blob-token`,
      multipart: file.size > 10 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => onProgress?.(percentage / 100),
    });
    return request('/api/models/register', {
      method: 'POST',
      body: JSON.stringify({ url: blob.url, originalName: file.name }),
    });
  },

  // XHR instead of fetch because fetch still can't report upload progress
  uploadModel(file, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('model', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}/api/models`);
      xhr.responseType = 'json';
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve(xhr.response.data);
        reject(new Error(xhr.response?.error?.message || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Upload failed, is the API running?'));
      xhr.send(form);
    });
  },
};

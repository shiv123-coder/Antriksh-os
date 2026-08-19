import { apiFetch } from '../lib/api';

export async function uploadToStorage(file, userId, type, token) {
  const formData = new FormData();
  formData.append('file', file);

  const data = await apiFetch('/api/upload', {
    method: 'POST',
    token: token, // Assuming apiFetch can handle FormData correctly, but fetch natively expects body to be FormData when not JSON
    body: formData,
    isFormData: true // We need to ensure apiFetch doesn't JSON.stringify this
  });

  return data.url;
}

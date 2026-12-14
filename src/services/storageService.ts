import { apiRequest } from './apiClient';

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

type UploadResult = { path: string; url: string };

/** Uploads a menu image to the API's development media store (admin JWT required). */
export async function uploadMenuImage(_path: string, body: ArrayBuffer | Uint8Array, contentType: string): Promise<string> {
  if (!allowedImageTypes.has(contentType)) throw new Error('Menu images must be JPEG, PNG or WebP.');
  const data = body instanceof Uint8Array
    ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer
    : body;
  const result = await apiRequest<UploadResult>('/admin/menu-images', {
    method: 'POST',
    headers: { 'X-Content-Type': contentType },
    body: data,
  });
  return result.url;
}

export async function deleteMenuImage(path: string): Promise<void> {
  const filename = path.startsWith('http') ? new URL(path).pathname.split('/').pop() : path.split('/').pop();
  if (!filename) return;
  await apiRequest(`/admin/menu-images/${encodeURIComponent(filename)}`, { method: 'DELETE' });
}

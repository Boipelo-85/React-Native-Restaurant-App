import { api, unwrap } from '@/api';

export async function uploadMenuImage(filename: string, body: ArrayBuffer | Uint8Array, contentType: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) throw new Error('Menu images must be JPEG, PNG or WebP.');
  const data = body instanceof Uint8Array ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer : body;
  if (data.byteLength > 5 * 1024 * 1024) throw new Error('Menu images must be 5 MB or smaller.');
  return unwrap(await api.admin.uploadMenuImage(filename, data, contentType));
}

export async function deleteMenuImage(path: string): Promise<void> { unwrap(await api.admin.deleteMenuImage(path)); }

export async function uploadRestaurantLogo(filename: string, body: ArrayBuffer | Uint8Array, contentType: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) throw new Error('Logo images must be JPEG, PNG or WebP.');
  const data = body instanceof Uint8Array ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer : body;
  if (data.byteLength > 5 * 1024 * 1024) throw new Error('Logo images must be 5 MB or smaller.');
  return unwrap(await api.admin.uploadRestaurantLogo(filename, data, contentType));
}

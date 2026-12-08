import { supabaseClient } from './supabaseClient';

function client() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  return supabaseClient;
}

/** Upload an image to the menu-images bucket. Database storage policies restrict writes to admins. */
export async function uploadMenuImage(path: string, body: ArrayBuffer | Uint8Array, contentType: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
    throw new Error('Menu images must be JPEG, PNG, or WebP.');
  }
  const safePath = path.split('/').map(part => part.replace(/[^a-zA-Z0-9._-]/g, '-')).join('/');
  const { error } = await client().storage.from('menu-images').upload(safePath, body, { contentType, upsert: false });
  if (error) throw error;
  return client().storage.from('menu-images').getPublicUrl(safePath).data.publicUrl;
}

export async function deleteMenuImage(path: string): Promise<void> {
  const { error } = await client().storage.from('menu-images').remove([path]);
  if (error) throw error;
}

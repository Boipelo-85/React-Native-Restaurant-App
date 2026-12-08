import type { Food } from '@/types/food';
import { supabaseClient } from './supabaseClient';

function client() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  return supabaseClient;
}

export async function listMenuItems(): Promise<Food[]> {
  const { data, error } = await client().from('menu_items').select('id,name,description,price,category_id,image_url,is_available').order('name');
  if (error) throw error;
  return (data ?? []).map(item => ({ id: item.id, name: item.name, description: item.description, price: Number(item.price), categoryId: item.category_id ?? '', imageUrl: item.image_url ?? undefined, available: item.is_available }));
}

export async function saveMenuItem(item: Omit<Food, 'id'> & { id?: string }): Promise<void> {
  const row = { name: item.name, description: item.description ?? '', price: item.price, category_id: item.categoryId || null, image_url: item.imageUrl ?? null, is_available: item.available };
  const query = item.id ? client().from('menu_items').update(row).eq('id', item.id) : client().from('menu_items').insert(row);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteMenuItem(id: string): Promise<void> {
  const { error } = await client().from('menu_items').delete().eq('id', id);
  if (error) throw error;
}

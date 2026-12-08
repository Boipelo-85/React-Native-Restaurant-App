import type { Category } from '@/types/category';
import { supabaseClient } from './supabaseClient';

function client() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  return supabaseClient;
}

export type AdminCategory = Category & { active: boolean; sortOrder: number };

export async function listCategories(): Promise<AdminCategory[]> {
  const { data, error } = await client()
    .from('categories')
    .select('id,name,description,is_active,sort_order')
    .order('sort_order')
    .order('name');
  if (error) throw error;
  return (data ?? []).map(category => ({
    id: category.id,
    name: category.name,
    description: category.description ?? '',
    active: category.is_active,
    sortOrder: category.sort_order,
  }));
}

export async function saveCategory(category: { id?: string; name: string; description?: string; active?: boolean }): Promise<void> {
  const row = { name: category.name.trim(), description: category.description?.trim() ?? '', is_active: category.active ?? true };
  const query = category.id
    ? client().from('categories').update(row).eq('id', category.id)
    : client().from('categories').insert(row);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await client().from('categories').delete().eq('id', id);
  if (error) throw error;
}

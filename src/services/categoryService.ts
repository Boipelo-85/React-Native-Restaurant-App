import type { Category } from '@/types/category';
import { apiRequest, jsonBody } from './apiClient';

export type AdminCategory = Category & { active: boolean; sortOrder: number };

type CategoryRow = {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  sort_order: number;
};

function toCategory(row: CategoryRow): AdminCategory {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    active: row.is_active,
    sortOrder: row.sort_order,
  };
}

export async function listCategories(): Promise<AdminCategory[]> {
  const rows = await apiRequest<CategoryRow[]>('/categories');
  return rows.map(toCategory);
}

export async function saveCategory(category: {
  id?: string;
  name: string;
  description?: string;
  active?: boolean;
}): Promise<void> {
  const row = {
    name: category.name.trim(),
    description: category.description?.trim() ?? '',
    is_active: category.active ?? true,
  };
  await apiRequest<CategoryRow>(category.id ? `/admin/categories/${category.id}` : '/admin/categories', {
    method: category.id ? 'PUT' : 'POST',
    body: jsonBody(row),
  });
}

export async function deleteCategory(id: string): Promise<void> {
  await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
}

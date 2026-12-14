import type { Food } from '@/types/food';
import { apiRequest, jsonBody } from './apiClient';

type MenuRow = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  category_id?: string | null;
  image_url?: string | null;
  is_available: boolean;
};

function toFood(item: MenuRow): Food {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? '',
    price: Number(item.price),
    categoryId: item.category_id ?? '',
    imageUrl: item.image_url ?? undefined,
    available: item.is_available,
  };
}

export async function listMenuItems(): Promise<Food[]> {
  const items = await apiRequest<MenuRow[]>('/menu-items?includeUnavailable=true');
  return items.map(toFood);
}

export async function saveMenuItem(item: Omit<Food, 'id'> & { id?: string }): Promise<void> {
  const row = {
    name: item.name,
    description: item.description ?? '',
    price: item.price,
    category_id: item.categoryId || null,
    image_url: item.imageUrl ?? null,
    is_available: item.available,
  };
  await apiRequest<MenuRow>(item.id ? `/admin/menu-items/${item.id}` : '/admin/menu-items', {
    method: item.id ? 'PUT' : 'POST',
    body: jsonBody(row),
  });
}

export async function deleteMenuItem(id: string): Promise<void> {
  await apiRequest(`/admin/menu-items/${id}`, { method: 'DELETE' });
}

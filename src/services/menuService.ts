import { api, unwrap } from '@/api';
import type { Food } from '@/types/food';

export const listMenuItems = async (): Promise<Food[]> => unwrap(await api.admin.getMenu());
export async function saveMenuItem(item: Omit<Food, 'id'> & { id?: string }): Promise<void> {
  unwrap(await api.admin.saveMenuItem(item));
}
export async function deleteMenuItem(id: string): Promise<void> {
  unwrap(await api.admin.deleteMenuItem(id));
}

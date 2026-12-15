import { api, unwrap } from '@/api';
import type { AdminCategory } from '@/api';

export type { AdminCategory };
export const listCategories = async () => unwrap(await api.admin.getCategories());
export async function saveCategory(category: { id?: string; name: string; description?: string; active?: boolean; sortOrder?: number }): Promise<void> {
  unwrap(await api.admin.saveCategory(category));
}
export async function deleteCategory(id: string): Promise<void> {
  unwrap(await api.admin.deleteCategory(id));
}

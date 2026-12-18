import { api, unwrap } from '@/api';
import type { Food } from '@/types/food';
import type { FoodOption, FoodOptionGroup } from '@/types/menu-options';

export const listMenuItems = async (): Promise<Food[]> => unwrap(await api.admin.getMenu());
export async function saveMenuItem(item: Omit<Food, 'id'> & { id?: string }): Promise<void> {
  unwrap(await api.admin.saveMenuItem(item));
}
export async function deleteMenuItem(id: string): Promise<void> {
  unwrap(await api.admin.deleteMenuItem(id));
}

export const listFoodOptions = async (foodId: string): Promise<FoodOptionGroup[]> => unwrap(await api.admin.getFoodOptions(foodId));
export async function saveOptionGroup(group: Partial<FoodOptionGroup> & { food_item_id: string; name: string }): Promise<void> {
  unwrap(await api.admin.saveOptionGroup(group));
}
export async function deleteOptionGroup(id: string): Promise<void> {
  unwrap(await api.admin.deleteOptionGroup(id));
}
export async function saveFoodOption(option: Partial<FoodOption> & { group_id: string; name: string }): Promise<void> {
  unwrap(await api.admin.saveFoodOption(option));
}
export async function deleteFoodOption(id: string): Promise<void> {
  unwrap(await api.admin.deleteFoodOption(id));
}

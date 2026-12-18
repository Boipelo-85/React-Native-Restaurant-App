import { api, unwrap } from '@/api';
import type { Category } from '@/types/category';
import type { Food } from '@/types/food';
import type { FoodOption, FoodOptionGroup } from '@/types/menu-options';
import type { OpeningHours } from '@/types/restaurant';

export type RestaurantInfo = { id: string; name: string; description: string; phone: string; email: string; address: string; currency: string; is_open: boolean; opening_hours: OpeningHours; delivery_fee: number };
export type CustomerOrder = {
  id: string; order_number: number; status: string; payment_status: string; total: number | string; subtotal: number | string; delivery_fee: number | string;
  currency: string; created_at: string; fulfillment_type: string; delivery_address: Record<string, string>; customer_name: string; surname_snapshot: string; customer_phone: string;
  order_items: Array<{ id: string; item_name: string; quantity: number; unit_price: number | string; line_total: number | string; options_snapshot: Array<{ name: string; price: number | string }> }>;
};

export const getRestaurantInfo = async () => unwrap(await api.user.getRestaurant()) as RestaurantInfo | null;
export const getCategories = async (): Promise<Category[]> => unwrap(await api.user.getCategories());
export const getMenuItems = async (categoryId?: string): Promise<Food[]> => unwrap(await api.user.getMenu(categoryId));
export const getFoodOptions = async (foodId: string): Promise<FoodOptionGroup[]> => unwrap(await api.user.getFoodOptions(foodId));
export const getAllFoodOptions = async (): Promise<FoodOptionGroup[]> => unwrap(await api.user.getAllFoodOptions());

export async function placeCustomerOrder(input: { items: Array<{ food_item_id: string; quantity: number; options: string[]; special_instructions?: string }>; idempotencyKey: string; fulfillmentType: 'pickup' | 'delivery'; deliveryAddress: Record<string, string>; notes: string }) {
  return unwrap(await api.user.placeOrder(input));
}

export const getMyOrders = async (_userId?: string): Promise<CustomerOrder[]> => unwrap(await api.user.getOrders());
export async function getMyOrder(id: string): Promise<CustomerOrder | null> { return unwrap(await api.user.getOrder(id)); }
export async function cancelMyOrder(id: string): Promise<void> { unwrap(await api.user.cancelOrder(id)); }
export const initializeCustomerPayment = async (orderId: string, paymentMethodId?: string, idempotencyKey?: string) => unwrap(await api.user.initializePayment(orderId, paymentMethodId, idempotencyKey));
export const verifyCustomerPayment = async (reference: string) => unwrap(await api.user.verifyPayment(reference));

import type { Category } from '@/types/category';
import type { Food } from '@/types/food';
import type { FoodOptionGroup, FoodOption } from '@/types/menu-options';
import { supabaseRequest } from './supabaseClient';

export type RestaurantInfo = {
  id: string;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
  is_open: boolean;
  opening_hours: Record<string, string>;
  delivery_fee: number;
};

type FoodRow = {
  id: string; name: string; description: string | null; price: string | number;
  category_id: string | null; image_url: string | null; is_available: boolean; sort_order: number;
};

export async function getRestaurantInfo(): Promise<RestaurantInfo | null> {
  const rows = await supabaseRequest<RestaurantInfo[]>('/rest/v1/restaurant_info?select=id,name,description,phone,email,address,currency,is_open,opening_hours,delivery_fee&limit=1', {}, { auth: false });
  return rows[0] ?? null;
}

export async function getCategories(): Promise<Category[]> {
  return supabaseRequest<Category[]>('/rest/v1/categories?select=id,name,description&is_active=eq.true&order=sort_order.asc,name.asc', {}, { auth: false });
}

export async function getMenuItems(categoryId?: string): Promise<Food[]> {
  const search = new URLSearchParams({ select: 'id,name,description,price,category_id,image_url,is_available,sort_order', is_available: 'eq.true', order: 'sort_order.asc,name.asc' });
  if (categoryId) search.set('category_id', `eq.${categoryId}`);
  const rows = await supabaseRequest<FoodRow[]>(`/rest/v1/food_items?${search}`, {}, { auth: false });
  return rows.map((row) => ({ id: row.id, name: row.name, description: row.description ?? '', price: Number(row.price), categoryId: row.category_id ?? '', imageUrl: row.image_url ?? undefined, available: row.is_available }));
}

export async function getFoodOptions(foodId: string): Promise<FoodOptionGroup[]> {
  const groups = await supabaseRequest<Array<Omit<FoodOptionGroup, 'options'>>>(
    `/rest/v1/food_option_groups?select=id,food_item_id,name,min_select,max_select,required,sort_order&food_item_id=eq.${encodeURIComponent(foodId)}&order=sort_order.asc`,
    {}, { auth: false },
  );
  if (!groups.length) return [];
  const ids = groups.map((group) => group.id).join(',');
  const options = await supabaseRequest<Array<Omit<FoodOption, 'price'> & { price: number | string }>>(
    `/rest/v1/food_options?select=id,group_id,name,price,is_available,sort_order&group_id=in.(${ids})&is_available=eq.true&order=sort_order.asc`,
    {}, { auth: false },
  );
  return groups.map((group) => ({ ...group, options: options.filter((option) => option.group_id === group.id).map((option) => ({ ...option, price: Number(option.price) })) }));
}

export async function placeCustomerOrder(input: {
  items: Array<{ food_item_id: string; quantity: number; options: string[]; special_instructions?: string }>;
  idempotencyKey: string;
  fulfillmentType: 'pickup' | 'delivery';
  deliveryAddress: Record<string, string>;
  notes: string;
}) {
  return supabaseRequest<{ order_id: string; order_number: number; subtotal: number; delivery_fee: number; total: number; currency: string; duplicate: boolean }>('/rest/v1/rpc/place_order', {
    method: 'POST', body: JSON.stringify({
      p_items: input.items,
      p_idempotency_key: input.idempotencyKey,
      p_fulfillment_type: input.fulfillmentType,
      p_delivery_address: input.deliveryAddress,
      p_notes: input.notes,
    }),
  });
}

export type CustomerOrder = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  total: number | string;
  subtotal: number | string;
  delivery_fee: number | string;
  currency: string;
  created_at: string;
  fulfillment_type: string;
  delivery_address: Record<string, string>;
  customer_name: string;
  surname_snapshot: string;
  customer_phone: string;
  order_items: Array<{ id: string; item_name: string; quantity: number; unit_price: number | string; line_total: number | string; options_snapshot: Array<{ name: string; price: number | string }> }>;
};

export async function getMyOrders(userId: string): Promise<CustomerOrder[]> {
  const select = 'id,order_number,status,payment_status,total,subtotal,delivery_fee,currency,created_at,fulfillment_type,delivery_address,customer_name,surname_snapshot,customer_phone,order_items(id,item_name,quantity,unit_price,line_total,options_snapshot)';
  return supabaseRequest<CustomerOrder[]>(`/rest/v1/orders?select=${select}&customer_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`);
}

export async function initializeCustomerPayment(orderId: string): Promise<{ authorization_url: string; reference: string }> {
  return supabaseRequest('/functions/v1/paystack-initialize', { method: 'POST', body: JSON.stringify({ order_id: orderId }) });
}

export async function verifyCustomerPayment(reference: string): Promise<{ status: string; reference: string }> {
  return supabaseRequest('/functions/v1/paystack-verify', { method: 'POST', body: JSON.stringify({ reference }) });
}

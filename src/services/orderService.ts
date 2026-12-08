import { formatCurrency } from '@/utils/formatCurrency';
import type { OrderStatus } from '@/types/order';
import { supabaseClient } from './supabaseClient';

function client() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  return supabaseClient;
}

export async function listOrders() {
  const { data, error } = await client().from('orders')
    .select('id,order_number,customer_id,status,customer_name,customer_email,customer_phone,fulfillment_type,delivery_address,subtotal,total,currency,notes,created_at,profiles!orders_customer_id_fkey(display_name,email),order_items(id,item_name,unit_price,quantity,special_instructions),order_status_history(id,previous_status,new_status,changed_at)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const { error } = await client().from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

export type DashboardData = {
  revenueToday: string;
  ordersToday: number;
  averageOrderValue: string;
  pendingOrders: number;
  dailyRevenue: { day: string; total: number }[];
  popularItems: { name: string; sold: number }[];
  recentOrders: { id: string; customer: string; itemCount: number; total: string; status: string }[];
};

export async function getDashboardData(): Promise<DashboardData> {
  const database = client();
  const [statisticsResult, revenueResult, popularResult, ordersResult] = await Promise.all([
    database.rpc('admin_order_statistics'),
    database.rpc('admin_revenue_by_day'),
    database.rpc('admin_popular_items'),
    database.from('orders')
      .select('id,order_number,status,total,currency,created_at,profiles!orders_customer_id_fkey(display_name,email),order_items(quantity)')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  if (statisticsResult.error) throw statisticsResult.error;
  if (revenueResult.error) throw revenueResult.error;
  if (popularResult.error) throw popularResult.error;
  if (ordersResult.error) throw ordersResult.error;

  const statistics = statisticsResult.data?.[0];
  const recentOrders = (ordersResult.data ?? []).map(order => {
    const profile = Array.isArray(order.profiles) ? order.profiles[0] : order.profiles;
    return {
      id: `#${order.order_number}`,
      customer: profile?.display_name || profile?.email || 'Customer',
      itemCount: (order.order_items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0),
      total: formatCurrency(Number(order.total)),
      status: order.status,
    };
  });

  return {
    revenueToday: formatCurrency(Number(statistics?.revenue ?? 0)),
    ordersToday: Number(statistics?.order_count ?? 0),
    averageOrderValue: formatCurrency(Number(statistics?.average_order_value ?? 0)),
    pendingOrders: Number(statistics?.pending_orders ?? 0),
    dailyRevenue: (revenueResult.data ?? []).map((row: { revenue_day: string; revenue: number | string }) => ({ day: String(row.revenue_day).slice(0, 10), total: Number(row.revenue) })),
    popularItems: (popularResult.data ?? []).map((row: { item_name: string; quantity_sold: number | string }) => ({ name: row.item_name, sold: Number(row.quantity_sold) })),
    recentOrders,
  };
}

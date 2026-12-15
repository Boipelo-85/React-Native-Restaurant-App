import { api, unwrap } from '@/api';
import { formatCurrency } from '@/utils/formatCurrency';
import type { OrderStatus } from '@/types/order';

export type OrderLineInput = { food_item_id: string; quantity: number; options?: string[]; special_instructions?: string };
export async function placeOrder(input: { items: OrderLineInput[]; idempotencyKey: string; fulfillmentType?: 'pickup' | 'delivery'; deliveryAddress?: Record<string, string>; notes?: string }) {
  return unwrap(await api.user.placeOrder({ items: input.items.map(item => ({ food_item_id: item.food_item_id, quantity: item.quantity, options: item.options ?? [], special_instructions: item.special_instructions })), idempotencyKey: input.idempotencyKey, fulfillmentType: input.fulfillmentType ?? 'pickup', deliveryAddress: input.deliveryAddress ?? {}, notes: input.notes ?? '' }));
}

export async function listOrders(options: Parameters<typeof api.admin.listOrders>[0] = {}) { return unwrap(await api.admin.listOrders({ pageSize: 100, ...options })).items; }
export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> { unwrap(await api.admin.updateOrderStatus(id, status)); }

export type DashboardData = {
  revenueToday: string; ordersToday: number; averageOrderValue: string; pendingOrders: number;
  dailyRevenue: { day: string; total: number }[]; popularItems: { name: string; sold: number }[];
  recentOrders: { id: string; customer: string; itemCount: number; total: string; status: string }[];
};

export async function getDashboardData(): Promise<DashboardData> {
  const [analytics, recent] = await Promise.all([
    unwrap(await api.admin.getAnalytics(7)), unwrap(await api.admin.listOrders({ page: 1, pageSize: 8 })),
  ]);
  const dayParts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const day = (type: string) => dayParts.find(part => part.type === type)?.value ?? '';
  const today = `${day('year')}-${day('month')}-${day('day')}`;
  const todayRevenue = Number(analytics.sales.find(row => row.sales_day === today)?.revenue ?? 0);
  const todayCount = Number(analytics.orders.find(row => row.order_day === today)?.orders_count ?? 0);
  return {
    revenueToday: formatCurrency(todayRevenue), ordersToday: todayCount,
    averageOrderValue: formatCurrency(todayCount ? todayRevenue / todayCount : 0),
    pendingOrders: Number(analytics.statuses.find(row => row.order_status === 'pending')?.orders_count ?? 0),
    dailyRevenue: analytics.sales.map(row => ({ day: row.sales_day, total: Number(row.revenue) })),
    popularItems: analytics.popular.map(row => ({ name: row.item_name, sold: Number(row.quantity_sold) })),
    recentOrders: recent.items.map(order => ({ id: `#${order.order_number}`, customer: `${order.customer_name} ${order.surname_snapshot}`.trim() || order.customer_email || 'Customer', itemCount: order.order_items.reduce((sum, item) => sum + Number(item.quantity), 0), total: formatCurrency(Number(order.total)), status: order.status })),
  };
}

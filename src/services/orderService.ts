import { formatCurrency } from '@/utils/formatCurrency';
import type { OrderStatus } from '@/types/order';
import { apiRequest, jsonBody } from './apiClient';

export type OrderLineInput = {
  menu_item_id: string;
  quantity: number;
  option_ids?: string[];
  special_instructions?: string;
};

export async function placeOrder(input: {
  items: OrderLineInput[];
  idempotencyKey: string;
  fulfillmentType?: 'pickup' | 'delivery' | 'dine_in';
  deliveryAddress?: Record<string, string>;
  notes?: string;
}) {
  return apiRequest<{
    order_id: string;
    subtotal: number;
    delivery_fee: number;
    total: number;
    currency: string;
    order_status: OrderStatus;
    payment_status: string;
    created: boolean;
  }>('/orders', {
    method: 'POST',
    headers: { 'Idempotency-Key': input.idempotencyKey },
    body: jsonBody({
      items: input.items,
      fulfillment_type: input.fulfillmentType ?? 'pickup',
      delivery_address: input.deliveryAddress ?? {},
      notes: input.notes ?? '',
    }),
  });
}

export async function listOrders() {
  return apiRequest<any[]>('/admin/orders');
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  await apiRequest(`/admin/orders/${id}`, { method: 'PATCH', body: jsonBody({ status }) });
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

type DashboardResponse = {
  statistics: {
    revenue: number;
    order_count: number;
    average_order_value: number;
    pending_orders: number;
  };
  dailyRevenue: { day: string; total: number }[];
  popularItems: { name: string; sold: number }[];
  recentOrders: Array<{
    order_number: number;
    total: number | string;
    profiles?: { display_name?: string; email?: string } | null;
    order_items?: Array<{ quantity: number }>;
    status: string;
  }>;
};

export async function getDashboardData(): Promise<DashboardData> {
  const data = await apiRequest<DashboardResponse>('/admin/analytics');
  return {
    revenueToday: formatCurrency(Number(data.statistics.revenue)),
    ordersToday: Number(data.statistics.order_count),
    averageOrderValue: formatCurrency(Number(data.statistics.average_order_value)),
    pendingOrders: Number(data.statistics.pending_orders),
    dailyRevenue: data.dailyRevenue,
    popularItems: data.popularItems,
    recentOrders: data.recentOrders.map(order => ({
      id: `#${order.order_number}`,
      customer: order.profiles?.display_name || order.profiles?.email || 'Customer',
      itemCount: (order.order_items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0),
      total: formatCurrency(Number(order.total)),
      status: order.status,
    })),
  };
}

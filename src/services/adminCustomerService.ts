import { api, unwrap } from '@/api';
import type { Profile } from '@/api';

export type AdminCustomer = Profile & { order_count: number };
export type AdminCustomerPage = { items: AdminCustomer[]; page: number; pageSize: number; hasMore: boolean };

export async function listAdminCustomers(page = 1): Promise<AdminCustomerPage> {
  return unwrap(await api.admin.listCustomers(page));
}

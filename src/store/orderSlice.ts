import type { Order } from '@/types/order';

export type OrderState = { orders: Order[]; isLoading: boolean };
export const initialOrderState: OrderState = { orders: [], isLoading: false };

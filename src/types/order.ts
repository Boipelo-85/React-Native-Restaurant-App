import type { CartItem } from './cart';

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export interface Order { id: string; userId: string; items: CartItem[]; total: number; status: OrderStatus; createdAt: string; }

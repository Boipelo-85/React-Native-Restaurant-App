import type { CartItem } from '@/types/cart';

export type CartState = { items: CartItem[] };
export const initialCartState: CartState = { items: [] };

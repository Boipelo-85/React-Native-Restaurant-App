import type { CartItem } from '@/types/cart';

export function calculateSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.food.price * item.quantity, 0);
}

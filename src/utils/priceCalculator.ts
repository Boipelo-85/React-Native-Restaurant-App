import type { CartItem } from '@/types/cart';

export function calculateSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + (item.food.price + item.options.reduce((optionSum, option) => optionSum + option.price, 0)) * item.quantity, 0);
}

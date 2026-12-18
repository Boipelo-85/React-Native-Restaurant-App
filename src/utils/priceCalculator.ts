import type { CartItem } from '@/types/cart';
import type { Food } from '@/types/food';
import type { FoodOptionGroup } from '@/types/menu-options';

export function calculateSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + (item.food.price + item.options.reduce((optionSum, option) => optionSum + option.price, 0)) * item.quantity, 0);
}

export type MenuPrice = { amount: number; from: boolean };

// Lowest price a customer can pay for this item: base price plus the cheapest
// allowed selection in every required group. `from` is true when the item has
// at least one required group, so the UI can show "From R...".
export function lowestMenuPrice(food: Food, itemGroups: FoodOptionGroup[]): MenuPrice {
  const required = itemGroups.filter((group) => group.required);
  if (!required.length) return { amount: food.price, from: false };
  let extra = 0;
  for (const group of required) {
    const needed = Math.min(group.max_select, Math.max(1, group.min_select));
    const prices = group.options
      .filter((option) => option.is_available)
      .map((option) => option.price)
      .sort((a, b) => a - b);
    extra += prices.slice(0, needed).reduce((sum, price) => sum + price, 0);
  }
  return { amount: food.price + extra, from: true };
}

import type { Food } from './food';
import type { FoodOption } from './menu-options';

export interface CartItem {
  food: Food;
  quantity: number;
  options: FoodOption[];
  specialInstructions?: string;
  cartLineId: string;
}

import type { Food } from './food';

export interface CartItem {
  food: Food;
  quantity: number;
}

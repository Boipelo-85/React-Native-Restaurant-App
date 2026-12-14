export type FoodOption = {
  id: string;
  group_id: string;
  name: string;
  price: number;
  is_available: boolean;
  sort_order: number;
};

export type FoodOptionGroup = {
  id: string;
  food_item_id: string;
  name: string;
  min_select: number;
  max_select: number;
  required: boolean;
  sort_order: number;
  options: FoodOption[];
};

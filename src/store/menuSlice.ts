import type { Food } from '@/types/food';

export type MenuState = { items: Food[]; isLoading: boolean };
export const initialMenuState: MenuState = { items: [], isLoading: false };

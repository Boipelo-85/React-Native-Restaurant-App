import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { CartItem } from '@/types/cart';
import type { Food } from '@/types/food';
import type { FoodOption } from '@/types/menu-options';

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  idempotencyKey: string;
  addItem: (food: Food, options: FoodOption[], quantity: number, instructions?: string) => void;
  setQuantity: (cartLineId: string, quantity: number) => void;
  removeItem: (cartLineId: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const newKey = () => `cart-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
const unitPrice = (item: CartItem) => item.food.price + item.options.reduce((sum, option) => sum + option.price, 0);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [idempotencyKey, setIdempotencyKey] = useState(newKey);

  function addItem(food: Food, options: FoodOption[], quantity: number, instructions = '') {
    const selected = [...options].sort((a, b) => a.id.localeCompare(b.id));
    const lineId = `${food.id}:${selected.map((option) => option.id).join(',')}:${instructions.trim()}`;
    setItems((current) => {
      const match = current.find((item) => item.cartLineId === lineId);
      if (!match) return [...current, { food, options: selected, quantity, specialInstructions: instructions.trim(), cartLineId: lineId }];
      return current.map((item) => item.cartLineId === lineId ? { ...item, quantity: item.quantity + quantity } : item);
    });
    setIdempotencyKey(newKey());
  }

  function setQuantity(cartLineId: string, quantity: number) {
    setItems((current) => current.flatMap((item) => item.cartLineId !== cartLineId ? [item] : quantity > 0 ? [{ ...item, quantity }] : []));
    setIdempotencyKey(newKey());
  }

  function removeItem(cartLineId: string) {
    setItems((current) => current.filter((item) => item.cartLineId !== cartLineId));
    setIdempotencyKey(newKey());
  }

  function clearCart() {
    setItems([]);
    setIdempotencyKey(newKey());
  }

  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0),
    idempotencyKey,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
  }), [items, idempotencyKey]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside CartProvider.');
  return cart;
}

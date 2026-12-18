import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { CartItem } from '@/types/cart';
import type { Food } from '@/types/food';
import type { FoodOption } from '@/types/menu-options';
import { readPersistedCart, writePersistedCart } from '@/utils/cartPersistence';

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  idempotencyKey: string;
  isHydrated: boolean;
  persistenceError: string;
  persistBeforeExternalAuth: () => Promise<void>;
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
  const [isHydrated, setIsHydrated] = useState(false);
  const [persistenceError, setPersistenceError] = useState('');
  const changedBeforeHydration = useRef(false);
  const persistenceQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void readPersistedCart().then((saved) => {
      if (!active || !saved) return;
      if (changedBeforeHydration.current) {
        setItems((current) => {
          const merged = new Map(saved.items.map((item) => [item.cartLineId, item]));
          for (const item of current) {
            const previous = merged.get(item.cartLineId);
            merged.set(item.cartLineId, previous
              ? { ...previous, quantity: previous.quantity + item.quantity }
              : item);
          }
          return [...merged.values()];
        });
        setIdempotencyKey(newKey());
      } else {
        setItems(saved.items);
        setIdempotencyKey(saved.idempotencyKey || newKey());
      }
    }).catch(() => {
      if (active) {
        setPersistenceError('Your saved bag could not be restored. You can continue shopping, but the previous bag may be unavailable.');
      }
    }).finally(() => {
      if (active) setIsHydrated(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (persistenceError && !changedBeforeHydration.current) return;
    const save = persistenceQueue.current.catch(() => undefined).then(() =>
      writePersistedCart({ items, idempotencyKey }),
    );
    persistenceQueue.current = save;
    void save.then(() => {
      setPersistenceError('');
    }).catch(() => {
      setPersistenceError('Your bag could not be saved on this device. Keep the app open until checkout is complete.');
    });
  }, [idempotencyKey, isHydrated, items, persistenceError]);

  const persistBeforeExternalAuth = useCallback(async () => {
    if (!isHydrated) throw new Error('Your bag is still being restored. Please wait and try again.');
    const save = persistenceQueue.current.catch(() => undefined).then(() =>
      writePersistedCart({ items, idempotencyKey }),
    );
    persistenceQueue.current = save;
    await save;
    setPersistenceError('');
  }, [idempotencyKey, isHydrated, items]);

  const addItem = useCallback((food: Food, options: FoodOption[], quantity: number, instructions = '') => {
    changedBeforeHydration.current = true;
    const selected = [...options].sort((a, b) => a.id.localeCompare(b.id));
    const lineId = `${food.id}:${selected.map((option) => option.id).join(',')}:${instructions.trim()}`;
    setItems((current) => {
      const match = current.find((item) => item.cartLineId === lineId);
      if (!match) return [...current, { food, options: selected, quantity, specialInstructions: instructions.trim(), cartLineId: lineId }];
      return current.map((item) => item.cartLineId === lineId ? { ...item, quantity: item.quantity + quantity } : item);
    });
    setIdempotencyKey(newKey());
  }, []);

  const setQuantity = useCallback((cartLineId: string, quantity: number) => {
    changedBeforeHydration.current = true;
    setItems((current) => current.flatMap((item) => item.cartLineId !== cartLineId ? [item] : quantity > 0 ? [{ ...item, quantity }] : []));
    setIdempotencyKey(newKey());
  }, []);

  const removeItem = useCallback((cartLineId: string) => {
    changedBeforeHydration.current = true;
    setItems((current) => current.filter((item) => item.cartLineId !== cartLineId));
    setIdempotencyKey(newKey());
  }, []);

  const clearCart = useCallback(() => {
    changedBeforeHydration.current = true;
    setItems([]);
    setIdempotencyKey(newKey());
  }, []);

  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0),
    idempotencyKey,
    isHydrated,
    persistenceError,
    persistBeforeExternalAuth,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
  }), [addItem, clearCart, idempotencyKey, isHydrated, items, persistenceError, persistBeforeExternalAuth, removeItem, setQuantity]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside CartProvider.');
  return cart;
}

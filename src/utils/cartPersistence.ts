import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { CartItem } from '../types/cart';

const CART_STORAGE_KEY = 'restaurant.cart';
const CART_CHUNK_SIZE = 350;

export type PersistedCart = { items: CartItem[]; idempotencyKey: string };

function webStorage(): Storage {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new Error('Local cart storage is unavailable.');
  }
  return globalThis.localStorage;
}

function parseCart(value: string | null): PersistedCart | null {
  if (!value) return null;
  const parsed: unknown = JSON.parse(value);
  if (
    typeof parsed !== 'object'
    || parsed === null
    || !('items' in parsed)
    || !Array.isArray(parsed.items)
    || !('idempotencyKey' in parsed)
    || typeof parsed.idempotencyKey !== 'string'
  ) {
    throw new Error('Saved cart data is invalid.');
  }
  return parsed as PersistedCart;
}

export async function readPersistedCart(): Promise<PersistedCart | null> {
  if (Platform.OS === 'web') {
    return parseCart(webStorage().getItem(CART_STORAGE_KEY));
  }

  const countValue = await SecureStore.getItemAsync(`${CART_STORAGE_KEY}.count`);
  if (!countValue) return null;
  const count = Number(countValue);
  if (!Number.isInteger(count) || count < 0 || count > 1000) {
    throw new Error('Saved cart data is invalid.');
  }
  const chunks = await Promise.all(
    Array.from({ length: count }, (_, index) =>
      SecureStore.getItemAsync(`${CART_STORAGE_KEY}.${index}`),
    ),
  );
  if (chunks.some((chunk) => chunk === null)) {
    throw new Error('Saved cart data is incomplete.');
  }
  return parseCart(chunks.join(''));
}

export async function writePersistedCart(cart: PersistedCart): Promise<void> {
  const serialized = JSON.stringify(cart);
  if (Platform.OS === 'web') {
    webStorage().setItem(CART_STORAGE_KEY, serialized);
    return;
  }

  const codePoints = Array.from(serialized);
  const chunks: string[] = [];
  for (let index = 0; index < codePoints.length; index += CART_CHUNK_SIZE) {
    chunks.push(codePoints.slice(index, index + CART_CHUNK_SIZE).join(''));
  }
  const oldCount = Number(await SecureStore.getItemAsync(`${CART_STORAGE_KEY}.count`) ?? 0);
  await Promise.all(chunks.map((chunk, index) =>
    SecureStore.setItemAsync(`${CART_STORAGE_KEY}.${index}`, chunk),
  ));
  await SecureStore.setItemAsync(`${CART_STORAGE_KEY}.count`, String(chunks.length));
  await Promise.all(
    Array.from({ length: Math.max(0, oldCount - chunks.length) }, (_, index) =>
      SecureStore.deleteItemAsync(`${CART_STORAGE_KEY}.${chunks.length + index}`),
    ),
  );
}

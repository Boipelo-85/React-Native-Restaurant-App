import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AuthIntent } from './authRouting';

const GOOGLE_AUTH_INTENT_KEY = 'restaurant.google-auth-intent';

function webStorage(): Storage {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new Error('Local sign-in state storage is unavailable.');
  }
  return globalThis.localStorage;
}

export async function saveGoogleAuthIntent(intent: AuthIntent): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage().setItem(GOOGLE_AUTH_INTENT_KEY, intent);
  } else {
    await SecureStore.setItemAsync(GOOGLE_AUTH_INTENT_KEY, intent);
  }
}

export async function readGoogleAuthIntent(): Promise<AuthIntent | null> {
  const intent = Platform.OS === 'web'
    ? webStorage().getItem(GOOGLE_AUTH_INTENT_KEY)
    : await SecureStore.getItemAsync(GOOGLE_AUTH_INTENT_KEY);
  return intent === 'checkout' || intent === 'home' ? intent : null;
}

export async function clearGoogleAuthIntent(): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage().removeItem(GOOGLE_AUTH_INTENT_KEY);
  } else {
    await SecureStore.deleteItemAsync(GOOGLE_AUTH_INTENT_KEY);
  }
}

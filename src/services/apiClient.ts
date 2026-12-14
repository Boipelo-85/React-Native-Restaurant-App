import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const ACCESS_TOKEN_KEY = 'restaurant.access-token';
const REFRESH_TOKEN_KEY = 'restaurant.refresh-token';

export const isApiConfigured = Boolean(apiUrl);

type Tokens = { accessToken: string; refreshToken: string };
type ApiOptions = { auth?: boolean; retryUnauthorized?: boolean };

function webStorage() {
  return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
}

async function getStored(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return webStorage()?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function setStored(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage()?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function removeStored(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage()?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveSession(tokens: Tokens): Promise<void> {
  await Promise.all([
    setStored(ACCESS_TOKEN_KEY, tokens.accessToken),
    setStored(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
}

export async function clearSession(): Promise<void> {
  await Promise.all([removeStored(ACCESS_TOKEN_KEY), removeStored(REFRESH_TOKEN_KEY)]);
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function endpoint(path: string): string {
  if (!apiUrl) throw new Error('Restaurant API is not configured. Set EXPO_PUBLIC_API_URL in .env.local.');
  return `${apiUrl}/api${path.startsWith('/') ? path : `/${path}`}`;
}

async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof result?.error === 'string' ? result.error : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return result as T;
}

async function refreshAccessToken(): Promise<string | null> {
  const currentRefreshToken = await getStored(REFRESH_TOKEN_KEY);
  if (!currentRefreshToken) return null;
  try {
    const response = await fetch(endpoint('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: jsonBody({ refreshToken: currentRefreshToken }),
    });
    const session = await readResponse<Tokens & { user: unknown }>(response);
    await saveSession(session);
    return session.accessToken;
  } catch {
    await clearSession();
    return null;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: ApiOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  const isJson = typeof init.body === 'string';
  if (isJson && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (options.auth !== false) {
    const token = await getStored(ACCESS_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  let response = await fetch(endpoint(path), { ...init, headers });
  if (response.status === 401 && options.auth !== false && options.retryUnauthorized !== false) {
    refreshInFlight ??= refreshAccessToken().finally(() => { refreshInFlight = null; });
    const next = await refreshInFlight;
    if (next) {
      const retryHeaders = new Headers(init.headers);
      if (isJson && !retryHeaders.has('Content-Type')) retryHeaders.set('Content-Type', 'application/json');
      retryHeaders.set('Authorization', `Bearer ${next}`);
      response = await fetch(endpoint(path), { ...init, headers: retryHeaders });
    }
  }
  return readResponse<T>(response);
}

export async function apiRequestRaw<T>(path: string, init: RequestInit): Promise<T> {
  return apiRequest<T>(path, init);
}

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SESSION_KEY = 'restaurant.supabase-session';

export const isSupabaseConfigured = Boolean(supabaseUrl && anonKey);

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  token_type?: string;
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> };
};

function browserStorage(): Storage | null {
  return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
}

async function readSession(): Promise<AuthSession | null> {
  try {
    const raw = Platform.OS === 'web'
      ? browserStorage()?.getItem(SESSION_KEY)
      : await SecureStore.getItemAsync(SESSION_KEY);
    return raw ? JSON.parse(raw) as AuthSession : null;
  } catch {
    return null;
  }
}

async function writeSession(session: AuthSession): Promise<void> {
  const value = JSON.stringify(session);
  if (Platform.OS === 'web') browserStorage()?.setItem(SESSION_KEY, value);
  else await SecureStore.setItemAsync(SESSION_KEY, value);
}

export async function clearSupabaseSession(): Promise<void> {
  if (Platform.OS === 'web') browserStorage()?.removeItem(SESSION_KEY);
  else await SecureStore.deleteItemAsync(SESSION_KEY);
}

export class SupabaseRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'SupabaseRequestError';
    this.status = status;
    this.code = code;
  }
}

function baseUrl(): string {
  if (!supabaseUrl || !anonKey) {
    throw new Error('Connect Supabase by setting EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  }
  return supabaseUrl;
}

async function rawRequest<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  if (!anonKey) throw new Error('Supabase anon key is not configured.');
  const headers = new Headers(init.headers);
  headers.set('apikey', anonKey);
  headers.set('Authorization', `Bearer ${accessToken ?? anonKey}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers });
  const text = await response.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    const message = body?.msg ?? body?.message ?? body?.error_description ?? body?.error ?? `Request failed (${response.status}).`;
    throw new SupabaseRequestError(String(message), response.status, body?.code);
  }
  return body as T;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshSession(): Promise<string | null> {
  const session = await readSession();
  if (!session?.refresh_token) return null;
  try {
    const next = await rawRequest<AuthSession>('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    await writeSession(next);
    return next.access_token;
  } catch {
    await clearSupabaseSession();
    return null;
  }
}

export async function supabaseRequest<T>(path: string, init: RequestInit = {}, options: { auth?: boolean; retryAuth?: boolean } = {}): Promise<T> {
  const session = options.auth === false ? null : await readSession();
  try {
    return await rawRequest<T>(path, init, session?.access_token);
  } catch (error) {
    const shouldRefresh = options.auth !== false && options.retryAuth !== false && error instanceof SupabaseRequestError && error.status === 401;
    if (!shouldRefresh) throw error;
    refreshInFlight ??= refreshSession().finally(() => { refreshInFlight = null; });
    const nextToken = await refreshInFlight;
    if (!nextToken) throw error;
    return rawRequest<T>(path, init, nextToken);
  }
}

export async function signUpWithPassword(input: { email: string; password: string; metadata: Record<string, string> }): Promise<AuthSession | { confirmationRequired: true }> {
  const result = await rawRequest<AuthSession | { user: AuthSession['user']; access_token?: string; refresh_token?: string }>('/auth/v1/signup', {
    method: 'POST',
    body: JSON.stringify({ email: input.email.trim().toLowerCase(), password: input.password, data: input.metadata }),
  }, undefined);
  if (!('access_token' in result) || !result.access_token || !('refresh_token' in result) || !result.refresh_token) {
    return { confirmationRequired: true };
  }
  const session = result as AuthSession;
  await writeSession(session);
  return session;
}

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
  const session = await rawRequest<AuthSession>('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  await writeSession(session);
  return session;
}

export async function signOut(): Promise<void> {
  const session = await readSession();
  try {
    if (session?.access_token) await rawRequest('/auth/v1/logout', { method: 'POST' }, session.access_token);
  } finally {
    await clearSupabaseSession();
  }
}

export async function currentSession(): Promise<AuthSession | null> {
  const session = await readSession();
  if (!session) return null;
  try {
    const user = await supabaseRequest<AuthSession['user']>('/auth/v1/user');
    return { ...session, user };
  } catch {
    await clearSupabaseSession();
    return null;
  }
}

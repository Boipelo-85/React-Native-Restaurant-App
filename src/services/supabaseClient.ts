import 'react-native-url-polyfill/auto';
import { createClient, type Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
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

const sessionStorage = {
  getItem: async (key: string) => {
    try {
      return Platform.OS === 'web' ? browserStorage()?.getItem(key) ?? null : await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === 'web') browserStorage()?.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === 'web') browserStorage()?.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  },
};

const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, anonKey!, {
      auth: {
        storage: sessionStorage,
        storageKey: SESSION_KEY,
        flowType: 'pkce',
        autoRefreshToken: false,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

const authSessionListeners = new Set<(session: AuthSession | null) => void>();

function notifyAuthSessionListeners(session: AuthSession | null): void {
  for (const listener of authSessionListeners) listener(session);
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

function requireClient() {
  if (!supabase) throw new Error('Connect Supabase by setting EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  return supabase;
}

function normalizeSession(session: Session): AuthSession {
  return session as AuthSession;
}

export function subscribeToAuthChanges(listener: (session: AuthSession | null) => void): () => void {
  const { data: { subscription } } = requireClient().auth.onAuthStateChange((_event, session) => {
    listener(session ? normalizeSession(session) : null);
  });
  authSessionListeners.add(listener);
  return () => {
    authSessionListeners.delete(listener);
    subscription.unsubscribe();
  };
}

export async function clearSupabaseSession(): Promise<void> {
  await sessionStorage.removeItem(SESSION_KEY);
  notifyAuthSessionListeners(null);
}

async function rawRequest<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  if (!supabaseUrl || !anonKey) throw new Error('Supabase is not configured.');
  const headers = new Headers(init.headers);
  headers.set('apikey', anonKey);
  headers.set('Authorization', `Bearer ${accessToken ?? anonKey}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${supabaseUrl}${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers });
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

async function readSession(): Promise<AuthSession | null> {
  try {
    const raw = await sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) as AuthSession : null;
  } catch {
    return null;
  }
}

async function refreshSession(): Promise<string | null> {
  const session = await readSession();
  if (!session?.refresh_token) return null;
  try {
    const next = await rawRequest<AuthSession>('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    await sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    notifyAuthSessionListeners(next);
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
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: input.metadata,
      emailRedirectTo: Linking.createURL('auth/callback'),
    },
  });
  if (error) throw error;
  if (!data.session) return { confirmationRequired: true };
  return normalizeSession(data.session);
}

export async function resendSignupConfirmation(email: string): Promise<void> {
  const { error } = await requireClient().auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
  if (error) throw error;
}

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
  const { data, error } = await requireClient().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
  if (!data.session) throw new Error('Email or password is incorrect.');
  return normalizeSession(data.session);
}

let lastExchange: { code: string; promise: Promise<AuthSession> } | null = null;

export async function exchangeAuthCode(code: string): Promise<AuthSession> {
  if (lastExchange?.code === code) return lastExchange.promise;
  const promise = (async () => {
    const { data, error } = await requireClient().auth.exchangeCodeForSession(code);
    if (error) throw error;
    if (!data.session) throw new Error('Sign-in did not return a session. Please try again.');
    return normalizeSession(data.session);
  })();
  lastExchange = { code, promise };
  try {
    return await promise;
  } catch (error) {
    if (lastExchange?.code === code) lastExchange = null;
    throw error;
  }
}

export async function completeAuthRedirect(url: string): Promise<AuthSession | null> {
  const parsed = new URL(url);
  const error = parsed.searchParams.get('error_description') ?? parsed.searchParams.get('error');
  if (error) throw new Error(error.replace(/\+/g, ' '));
  const code = parsed.searchParams.get('code');
  if (!code) return null;
  return exchangeAuthCode(code);
}

export async function signInWithGoogle(redirectTo = Linking.createURL('auth/callback')): Promise<AuthSession | null> {
  const { data, error } = await requireClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Google sign-in could not be started.');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') return null;
  if (result.type !== 'success') throw new Error('Google sign-in could not be completed. Please try again.');
  const session = await completeAuthRedirect(result.url);
  if (!session) throw new Error('Google did not return a sign-in code. Please try again.');
  return session;
}

export async function requestPasswordReset(email: string, redirectTo = Linking.createURL('auth/callback', { queryParams: { flow: 'recovery' } })): Promise<void> {
  const { error } = await requireClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  try {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    }
  } finally {
    await clearSupabaseSession();
  }
}

export async function currentSession(): Promise<AuthSession | null> {
  const session = await readSession();
  if (!session) return null;
  try {
    const user = await supabaseRequest<AuthSession['user']>('/auth/v1/user');
    const refreshedSession = await readSession();
    return { ...(refreshedSession ?? session), user };
  } catch {
    await clearSupabaseSession();
    return null;
  }
}

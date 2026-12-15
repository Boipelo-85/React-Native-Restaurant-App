import { api } from '@/api';
import { clearSupabaseSession, isSupabaseConfigured, signOut } from './supabaseClient';

export type AdminSignInResult = { ok: true } | { ok: false; message: string };

export async function signInAdmin(email: string, password: string): Promise<AdminSignInResult> {
  const response = await api.admin.signIn(email.trim(), password);
  return response.error ? { ok: false, message: response.error.message } : { ok: true };
}

export async function verifyAdminAccess(): Promise<boolean> {
  const response = await api.admin.verifyAccess();
  return response.error === null;
}

export async function signOutAdmin(): Promise<void> {
  await signOut().catch(() => undefined);
  await clearSupabaseSession();
}

export { isSupabaseConfigured };

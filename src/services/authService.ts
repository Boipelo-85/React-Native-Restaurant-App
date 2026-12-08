import { AppState, Platform } from 'react-native';

import { isSupabaseConfigured, supabaseClient } from './supabaseClient';

if (Platform.OS !== 'web' && supabaseClient) {
  const client = supabaseClient;
  AppState.addEventListener('change', state => {
    if (state === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
}

export type AdminSignInResult = { ok: true } | { ok: false; message: string };

export async function signInAdmin(email: string, password: string): Promise<AdminSignInResult> {
  if (!isSupabaseConfigured || !supabaseClient) {
    return { ok: false, message: 'Supabase is not configured. Add the project URL and publishable key to .env.local.' };
  }

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) return { ok: false, message: 'Email or password is incorrect.' };

    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();

    if (profileError || profile?.role !== 'admin') {
      await supabaseClient.auth.signOut();
      return { ok: false, message: 'This account does not have administrator access.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Could not reach the authentication service. Check your connection and try again.' };
  }
}

export async function verifyAdminAccess(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabaseClient) return false;
  try {
    const { data: { user }, error } = await supabaseClient.auth.getUser();
    if (error || !user) return false;
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    return !profileError && profile?.role === 'admin';
  } catch {
    return false;
  }
}

export async function signOutAdmin(): Promise<void> {
  if (supabaseClient) await supabaseClient.auth.signOut();
}

export { isSupabaseConfigured };


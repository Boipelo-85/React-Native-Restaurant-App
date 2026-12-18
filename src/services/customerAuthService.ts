import * as Linking from 'expo-linking';
import { api, unwrap } from '@/api';
import type { User } from '@/types/user';
import {
  completeAuthRedirect,
  currentSession,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithGoogle as signInWithGoogleSession,
} from './supabaseClient';
import { clearGoogleAuthIntent, saveGoogleAuthIntent } from '@/utils/googleAuthIntent';
import type { AuthIntent } from '@/utils/authRouting';

export type CustomerProfile = { id: string; email: string; name: string; surname: string; contact_number: string; address: string; role: 'customer' | 'admin' };
export type CustomerSavedCard = { id: string; brand: string; last4: string; expiry_month: number; expiry_year: number; is_default: boolean; created_at: string };

let googleSignInInProgress = false;

export function isGoogleSignInInProgress(): boolean {
  return googleSignInInProgress;
}

export async function signInCustomer(email: string, password: string): Promise<CustomerProfile> {
  unwrap(await api.user.signIn(email, password));
  return unwrap(await api.user.getProfile());
}

export function makeGoogleRedirectUri(): string {
  return Linking.createURL('auth/callback', { scheme: 'reactnativerestaurantapp' });
}

export async function signInCustomerWithGoogle(
  redirectTo: string,
  intent: AuthIntent,
): Promise<
  | { status: 'success'; profile: CustomerProfile }
  | { status: 'cancelled' }
  | { status: 'dismissed' }
> {
  await saveGoogleAuthIntent(intent);
  googleSignInInProgress = true;
  try {
    const outcome = await signInWithGoogleSession(redirectTo);
    if (outcome.status !== 'success') {
      await clearGoogleAuthIntent();
      return outcome;
    }
    return { status: 'success', profile: unwrap(await api.user.getProfile()) };
  } catch (error) {
    await clearGoogleAuthIntent();
    throw error;
  } finally {
    googleSignInInProgress = false;
  }
}

export async function completeCustomerAuthRedirect(url: string): Promise<CustomerProfile | null> {
  const session = await completeAuthRedirect(url);
  if (!session) return null;
  return unwrap(await api.user.getProfile());
}

export function customerProfileIsComplete(profile: Pick<CustomerProfile, 'name' | 'surname' | 'contact_number' | 'address'>): boolean {
  return Boolean(profile.name.trim() && profile.surname.trim() && profile.contact_number.trim() && profile.address.trim());
}

export async function registerCustomer(input: { name: string; surname: string; contact_number: string; address: string; email: string; password: string }): Promise<{ profile?: CustomerProfile; confirmationRequired: boolean }> {
  const session = unwrap(await api.user.signUp(input));
  if ('confirmationRequired' in session) return { confirmationRequired: true };
  return { profile: unwrap(await api.user.getProfile()), confirmationRequired: false };
}

export async function getSignedInCustomer(): Promise<{ user: User; profile: CustomerProfile } | null> {
  if (!await currentSession()) return null;
  const profile = unwrap(await api.user.getProfile());
  return { user: { id: profile.id, email: profile.email, displayName: `${profile.name} ${profile.surname}`.trim(), role: profile.role }, profile };
}

export async function updateCustomerProfile(input: Pick<CustomerProfile, 'name' | 'surname' | 'contact_number' | 'address'>): Promise<void> {
  unwrap(await api.user.updateProfile(input));
}

export async function updateCustomerEmail(email: string): Promise<void> {
  unwrap(await api.user.updateCredentials({ email: email.trim().toLowerCase() }));
}

export async function resendCustomerConfirmation(email: string): Promise<void> {
  await resendSignupConfirmation(email);
}

export async function sendCustomerPasswordReset(email: string): Promise<void> {
  await requestPasswordReset(email);
}

export async function updateCustomerPassword(password: string): Promise<void> {
  unwrap(await api.user.updateCredentials({ password }));
}

export async function listCustomerCards(): Promise<CustomerSavedCard[]> {
  return unwrap(await api.user.listCards()) as CustomerSavedCard[];
}

export async function setCustomerDefaultCard(id: string): Promise<void> {
  unwrap(await api.user.setDefaultCard(id));
}

export async function removeCustomerCard(id: string): Promise<void> {
  unwrap(await api.user.deleteCard(id));
}

export async function saveCustomerCard(reference: string, setDefault = false): Promise<void> {
  unwrap(await api.user.addCard(reference, setDefault));
}

export async function signOut(): Promise<void> {
  unwrap(await api.user.signOut());
}

export async function deleteCustomerAccount(): Promise<void> {
  unwrap(await api.user.deleteAccount());
}

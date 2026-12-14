import type { User } from '@/types/user';
import { currentSession, signInWithPassword, signOut, signUpWithPassword, supabaseRequest } from './supabaseClient';

export type CustomerProfile = {
  id: string;
  email: string;
  name: string;
  surname: string;
  contact_number: string;
  address: string;
  role: 'customer' | 'admin';
};

export async function signInCustomer(email: string, password: string): Promise<CustomerProfile> {
  const session = await signInWithPassword(email, password);
  return loadProfile(session.user.id);
}

export async function registerCustomer(input: { name: string; surname: string; contact_number: string; address: string; email: string; password: string }): Promise<{ profile?: CustomerProfile; confirmationRequired: boolean }> {
  const session = await signUpWithPassword({ email: input.email, password: input.password, metadata: { name: input.name, surname: input.surname, contact_number: input.contact_number, address: input.address } });
  if ('confirmationRequired' in session) return { confirmationRequired: true };
  return { profile: await loadProfile(session.user.id), confirmationRequired: false };
}

async function loadProfile(userId: string): Promise<CustomerProfile> {
  const profiles = await supabaseRequest<CustomerProfile[]>(`/rest/v1/profiles?select=id,email,name,surname,contact_number,address,role&id=eq.${encodeURIComponent(userId)}&limit=1`);
  const profile = profiles[0];
  if (!profile) throw new Error('Your account profile was not found. Please contact the restaurant.');
  return profile;
}

export async function getSignedInCustomer(): Promise<{ user: User; profile: CustomerProfile } | null> {
  const session = await currentSession();
  if (!session) return null;
  const profile = await loadProfile(session.user.id);
  return { user: { id: session.user.id, email: session.user.email ?? profile.email, displayName: `${profile.name} ${profile.surname}`.trim(), role: profile.role }, profile };
}

export async function updateCustomerProfile(input: Pick<CustomerProfile, 'name' | 'surname' | 'contact_number' | 'address'>): Promise<void> {
  const session = await currentSession();
  if (!session) throw new Error('Please sign in.');
  await supabaseRequest(`/rest/v1/profiles?id=eq.${encodeURIComponent(session.user.id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(input) });
}

export { signOut };

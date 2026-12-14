import { apiRequest, clearSession, isApiConfigured, jsonBody, saveSession } from './apiClient';

export type ApiUser = {
  id: string;
  email: string;
  name: string;
  surname: string;
  display_name: string;
  contact_number: string;
  address: string;
  role: 'customer' | 'admin';
};

type LoginResponse = {
  user: ApiUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export type AdminSignInResult = { ok: true } | { ok: false; message: string };

export async function signInAdmin(email: string, password: string): Promise<AdminSignInResult> {
  if (!isApiConfigured) return { ok: false, message: 'Restaurant API is not configured. Set EXPO_PUBLIC_API_URL in .env.local.' };
  try {
    const session = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: jsonBody({ email: email.trim(), password }),
    }, { auth: false });
    await saveSession(session);
    if (session.user.role !== 'admin') {
      await signOutAdmin();
      return { ok: false, message: 'This account does not have administrator access.' };
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not reach the restaurant API.';
    return { ok: false, message };
  }
}

export async function registerCustomer(input: {
  name: string;
  surname: string;
  contact_number: string;
  address: string;
  email: string;
  password: string;
}): Promise<ApiUser> {
  const session = await apiRequest<LoginResponse>('/auth/register', {
    method: 'POST',
    body: jsonBody(input),
  }, { auth: false });
  await saveSession(session);
  return session.user;
}

export async function verifyAdminAccess(): Promise<boolean> {
  if (!isApiConfigured) return false;
  try {
    const result = await apiRequest<{ user: ApiUser }>('/auth/me');
    return result.user.role === 'admin';
  } catch {
    return false;
  }
}

export async function signOutAdmin(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // Clear local credentials even if the API is unavailable.
  } finally {
    await clearSession();
  }
}

export { isApiConfigured };

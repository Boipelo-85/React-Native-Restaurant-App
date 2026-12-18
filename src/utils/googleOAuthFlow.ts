import type { AuthSession } from '../services/supabaseClient';

type GoogleOAuthRequest = {
  provider: 'google';
  options: { redirectTo: string; skipBrowserRedirect: true };
};

type GoogleOAuthDependencies = {
  signInWithOAuth: (request: GoogleOAuthRequest) => Promise<{
    data: { url: string | null };
    error: Error | null;
  }>;
  openAuthSessionAsync: (url: string, redirectTo: string) => Promise<{
    type: string;
    url?: string;
  }>;
  exchangeRedirect: (url: string) => Promise<AuthSession | null>;
};

export type GoogleOAuthOutcome =
  | { status: 'success'; session: AuthSession }
  | { status: 'cancelled' }
  | { status: 'dismissed' };

export async function runGoogleOAuth(
  dependencies: GoogleOAuthDependencies,
  redirectTo: string,
): Promise<GoogleOAuthOutcome> {
  const { data, error } = await dependencies.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Google sign-in could not be started.');

  const result = await dependencies.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'cancel') return { status: 'cancelled' };
  if (result.type === 'dismiss') return { status: 'dismissed' };
  if (result.type !== 'success' || !result.url) {
    throw new Error('Google sign-in did not return a redirect.');
  }

  const session = await dependencies.exchangeRedirect(result.url);
  if (!session) throw new Error('Google sign-in did not return a session.');
  return { status: 'success', session };
}

export function googleSignInErrorMessage(reason: unknown): string {
  const message = reason instanceof Error ? reason.message.toLowerCase() : '';
  if (message.includes('bag')) {
    return 'Your bag could not be saved for sign-in. Please wait for it to load and try again.';
  }
  if (/fetch|network|offline|timed? ?out|connection/.test(message)) {
    return 'We could not connect to Google sign-in. Check your connection and try again.';
  }
  if (/access_denied|user_cancelled|user canceled/.test(message)) {
    return 'Google sign-in was not completed. You can try again when you are ready.';
  }
  if (/redirect_uri_mismatch|invalid_client|provider is not enabled/.test(message)) {
    return 'Google sign-in is not configured correctly. Please try again later.';
  }
  return 'Google sign-in could not be completed. Please try again.';
}

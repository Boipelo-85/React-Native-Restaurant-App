import assert from 'node:assert/strict';
import test from 'node:test';
import { runGoogleOAuth, googleSignInErrorMessage } from '../src/utils/googleOAuthFlow.ts';

const session = { access_token: 'access', refresh_token: 'refresh', user: { id: 'user-1' } };

function dependencies(overrides = {}) {
  const calls = { request: [], browser: [], exchange: [] };
  return {
    calls,
    ports: {
      async signInWithOAuth(request) {
        calls.request.push(request);
        return { data: { url: 'https://supabase.example/auth' }, error: null };
      },
      async openAuthSessionAsync(url, redirectTo) {
        calls.browser.push({ url, redirectTo });
        return { type: 'success', url: `${redirectTo}?code=pkce-code` };
      },
      async exchangeRedirect(url) {
        calls.exchange.push(url);
        return session;
      },
      ...overrides,
    },
  };
}

test('starts Google OAuth using the PKCE app redirect and exchanges its callback code', async () => {
  const { calls, ports } = dependencies();
  const outcome = await runGoogleOAuth(ports, 'reactnativerestaurantapp://auth/callback');

  assert.deepEqual(outcome, { status: 'success', session });
  assert.deepEqual(calls.request, [{
    provider: 'google',
    options: { redirectTo: 'reactnativerestaurantapp://auth/callback', skipBrowserRedirect: true },
  }]);
  assert.equal(calls.exchange[0], 'reactnativerestaurantapp://auth/callback?code=pkce-code');
});

test('distinguishes browser cancellation and dismissal without attempting an exchange', async () => {
  for (const [browserType, status] of [['cancel', 'cancelled'], ['dismiss', 'dismissed']]) {
    const { calls, ports } = dependencies({
      async openAuthSessionAsync() { return { type: browserType }; },
    });
    assert.deepEqual(await runGoogleOAuth(ports, 'app://auth/callback'), { status });
    assert.equal(calls.exchange.length, 0);
  }
});

test('rejects provider errors and successful redirects that return no session', async () => {
  const providerError = dependencies({
    async signInWithOAuth() {
      return { data: { url: null }, error: new Error('provider is not enabled') };
    },
  });
  await assert.rejects(runGoogleOAuth(providerError.ports, 'app://auth/callback'), /provider is not enabled/);

  const noSession = dependencies({
    async exchangeRedirect() { return null; },
  });
  await assert.rejects(runGoogleOAuth(noSession.ports, 'app://auth/callback'), /did not return a session/);
});

test('maps OAuth configuration and network errors to friendly copy', () => {
  assert.match(googleSignInErrorMessage(new Error('redirect_uri_mismatch')), /not configured correctly/i);
  assert.match(googleSignInErrorMessage(new Error('fetch failed')), /connection/i);
  assert.match(googleSignInErrorMessage(new Error('unexpected')), /Please try again/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { decideAuthDestination } from '../src/utils/authRouting.ts';
import { authReducer, initialAuthState } from '../src/store/authSlice.ts';

const resolved = (role) => ({ status: 'resolved', role });

test('guest browsing remains in the customer area; a guest admin URL goes to login', () => {
  const browsing = decideAuthDestination({
    authenticated: false,
    roleResolution: { status: 'loading' },
    currentArea: 'customer',
  });
  const adminRoute = decideAuthDestination({
    authenticated: false,
    roleResolution: { status: 'loading' },
    currentArea: 'admin',
  });

  assert.equal(browsing.destination, null);
  assert.deepEqual(adminRoute.destination, { pathname: '/login' });
});

test('customer login defaults to home', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: resolved('customer'),
    currentArea: 'auth',
  });

  assert.deepEqual(decision.destination, { pathname: '/' });
});

test('a complete Google customer with a saved checkout intent goes to checkout', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: resolved('customer'),
    currentArea: 'auth',
    intent: 'checkout',
    incompleteGoogleProfile: false,
  });

  assert.deepEqual(decision.destination, { pathname: '/checkout' });
});

test('incomplete Google customer profile goes to profile completion with intent preserved', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: resolved('customer'),
    currentArea: 'auth',
    intent: 'checkout',
    incompleteGoogleProfile: true,
  });

  assert.deepEqual(decision.destination, {
    pathname: '/complete-profile',
    params: { next: 'checkout' },
  });
});

test('admin login goes to analytics regardless of a customer checkout intent', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: resolved('admin'),
    currentArea: 'auth',
    intent: 'checkout',
    incompleteGoogleProfile: true,
  });

  assert.deepEqual(decision.destination, { pathname: '/admin/dashboard' });
});

test('role lookup failure falls back to customer routing and signals a retryable error', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: { status: 'failed' },
    currentArea: 'auth',
    intent: 'checkout',
  });

  assert.deepEqual(decision.destination, { pathname: '/checkout' });
  assert.equal(decision.roleLookupError, true);
  assert.equal(decision.accessDenied, false);
});

test('a demoted admin on an admin route is redirected to customer home', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: resolved('customer'),
    currentArea: 'admin',
  });

  assert.deepEqual(decision.destination, { pathname: '/' });
  assert.equal(decision.accessDenied, true);
});

test('authenticated users wait while the authoritative role is loading', () => {
  const decision = decideAuthDestination({
    authenticated: true,
    roleResolution: { status: 'loading' },
    currentArea: 'admin',
  });

  assert.equal(decision.destination, null);
  assert.equal(decision.waitForRole, true);
});

test('sign out clears the cached user and trusted role', () => {
  const signedIn = authReducer(initialAuthState, { type: 'session-started', userId: 'user-1' });
  const admin = authReducer(signedIn, { type: 'role-resolved', userId: 'user-1', role: 'admin' });
  const signedOut = authReducer(admin, { type: 'signed-out' });

  assert.deepEqual(signedOut, initialAuthState);
});

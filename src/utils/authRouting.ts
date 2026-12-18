export type AuthRole = 'customer' | 'admin';
export type AuthIntent = 'home' | 'checkout';
export type AuthArea = 'auth' | 'customer' | 'admin';

export type RoleResolution =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'resolved'; role: AuthRole };

export type AuthDestination =
  | { pathname: '/' }
  | { pathname: '/checkout' }
  | { pathname: '/login' }
  | { pathname: '/admin/dashboard' }
  | { pathname: '/complete-profile'; params: { next: AuthIntent } };

export type AuthRouteDecision = {
  destination: AuthDestination | null;
  waitForRole: boolean;
  roleLookupError: boolean;
  accessDenied: boolean;
};

export type AuthRouteInput = {
  authenticated: boolean;
  roleResolution: RoleResolution;
  currentArea: AuthArea;
  intent?: AuthIntent;
  incompleteGoogleProfile?: boolean;
};

export function decideAuthDestination(input: AuthRouteInput): AuthRouteDecision {
  if (!input.authenticated) {
    return {
      destination: input.currentArea === 'admin' ? { pathname: '/login' } : null,
      waitForRole: false,
      roleLookupError: false,
      accessDenied: false,
    };
  }

  if (input.roleResolution.status === 'loading') {
    return {
      destination: null,
      waitForRole: true,
      roleLookupError: false,
      accessDenied: false,
    };
  }

  const roleLookupError = input.roleResolution.status === 'failed';
  const role = input.roleResolution.status === 'failed'
    ? 'customer'
    : input.roleResolution.role;
  const intent = input.intent ?? 'home';

  if (role === 'admin') {
    return {
      destination: input.currentArea === 'admin' ? null : { pathname: '/admin/dashboard' },
      waitForRole: false,
      roleLookupError: false,
      accessDenied: false,
    };
  }

  if (input.currentArea === 'admin') {
    return {
      destination: { pathname: '/' },
      waitForRole: false,
      roleLookupError,
      accessDenied: true,
    };
  }

  if (input.currentArea !== 'auth') {
    return {
      destination: null,
      waitForRole: false,
      roleLookupError,
      accessDenied: false,
    };
  }

  const destination: AuthDestination = input.incompleteGoogleProfile
    ? { pathname: '/complete-profile', params: { next: intent } }
    : intent === 'checkout'
      ? { pathname: '/checkout' }
      : { pathname: '/' };

  return {
    destination,
    waitForRole: false,
    roleLookupError,
    accessDenied: false,
  };
}

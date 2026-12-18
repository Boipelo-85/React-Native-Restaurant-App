import { type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { api, unwrap } from '@/api';
import { authReducer, initialAuthState, type AuthRole } from '@/store/authSlice';
import {
  clearSupabaseSession,
  currentSession,
  isSupabaseConfigured,
  signOut as signOutSession,
  subscribeToAuthChanges,
  type AuthSession,
} from '@/services/supabaseClient';

type AuthContextValue = {
  session: AuthSession | null;
  user: AuthSession['user'] | null;
  role: AuthRole | null;
  isAdmin: boolean;
  isLoading: boolean;
  roleLookupError: string | null;
  sessionExpired: boolean;
  retryRoleLookup: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const AUTH_CHECK_TIMEOUT_MS = 8_000;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Authentication check timed out.')), AUTH_CHECK_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authState, dispatch] = useReducer(authReducer, initialAuthState);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [roleLookupError, setRoleLookupError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const requestId = useRef(0);
  const sessionRef = useRef<AuthSession | null>(null);
  const explicitSignOut = useRef(false);

  const synchronizeSession = useCallback(async (nextSession: AuthSession | null) => {
    const request = ++requestId.current;
    sessionRef.current = nextSession;
    setSession(nextSession);
    setRoleLookupError(null);
    if (nextSession) setSessionExpired(false);

    if (!nextSession) {
      dispatch({ type: 'signed-out' });
      setIsLoading(false);
      return;
    }

    dispatch({ type: 'session-started', userId: nextSession.user.id });
    setIsLoading(true);
    try {
      const profile = await withTimeout(api.user.getProfile()).then(unwrap);
      if (profile.id !== nextSession.user.id || !['customer', 'admin'].includes(profile.role)) {
        throw new Error('The account profile could not be verified.');
      }
      if (request === requestId.current) {
        dispatch({
          type: 'role-resolved',
          userId: nextSession.user.id,
          role: profile.role,
        });
      }
    } catch {
      if (request === requestId.current) {
        dispatch({ type: 'role-failed', userId: nextSession.user.id });
        setRoleLookupError("We couldn't verify your account role. Access is limited to customer features. Retry to check again.");
      }
    } finally {
      if (request === requestId.current) setIsLoading(false);
    }
  }, []);

  const retryRoleLookup = useCallback(async () => {
    try {
      const activeSession = await withTimeout(currentSession());
      if (!activeSession && sessionRef.current) setSessionExpired(true);
      await synchronizeSession(activeSession);
    } catch {
      const activeSession = sessionRef.current;
      if (activeSession) {
        dispatch({ type: 'role-failed', userId: activeSession.user.id });
        setRoleLookupError("We couldn't verify your account role. Access is limited to customer features. Retry to check again.");
      }
      setIsLoading(false);
    }
  }, [synchronizeSession]);

  const signOut = useCallback(async () => {
    explicitSignOut.current = true;
    try {
      await signOutSession();
    } finally {
      try {
        await clearSupabaseSession();
      } finally {
        setSessionExpired(false);
        await synchronizeSession(null);
        explicitSignOut.current = false;
      }
    }
  }, [synchronizeSession]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let active = true;
    const unsubscribe = subscribeToAuthChanges((nextSession) => {
      if (!active) return;
      if (!nextSession && sessionRef.current && !explicitSignOut.current) {
        setSessionExpired(true);
      }
      void synchronizeSession(nextSession);
    });

    void withTimeout(currentSession()).then((restoredSession) => {
      if (active) void synchronizeSession(restoredSession);
    }).catch(() => {
      if (!active) return;
      if (sessionRef.current) setSessionExpired(true);
      void synchronizeSession(null);
    });

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (active && state === 'active') {
        void withTimeout(currentSession()).then((restoredSession) => {
          if (!active) return;
          if (!restoredSession && sessionRef.current) setSessionExpired(true);
          void synchronizeSession(restoredSession);
        }).catch(() => {
          if (!active) return;
          if (sessionRef.current) setSessionExpired(true);
          void synchronizeSession(null);
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
      appStateSubscription.remove();
    };
  }, [synchronizeSession]);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    user: session?.user ?? null,
    role: authState.role,
    isAdmin: authState.role === 'admin',
    isLoading,
    roleLookupError,
    sessionExpired,
    retryRoleLookup,
    signOut,
  }), [authState.role, isLoading, retryRoleLookup, roleLookupError, session, sessionExpired, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider.');
  return value;
}

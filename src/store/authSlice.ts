export type AuthState = { userId: string | null; isAuthenticated: boolean };
export const initialAuthState: AuthState = { userId: null, isAuthenticated: false };

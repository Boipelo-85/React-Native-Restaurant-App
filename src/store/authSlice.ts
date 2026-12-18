export type AuthRole = 'customer' | 'admin';
export type AuthState = {
  userId: string | null;
  role: AuthRole | null;
  isAuthenticated: boolean;
};

export type AuthAction =
  | { type: 'session-started'; userId: string }
  | { type: 'role-resolved'; userId: string; role: AuthRole }
  | { type: 'role-failed'; userId: string }
  | { type: 'signed-out' };

export const initialAuthState: AuthState = {
  userId: null,
  role: null,
  isAuthenticated: false,
};

export function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'session-started':
      return {
        userId: action.userId,
        role: null,
        isAuthenticated: true,
      };
    case 'role-resolved':
      return state.userId === action.userId
        ? { ...state, role: action.role }
        : state;
    case 'role-failed':
      return state.userId === action.userId
        ? { ...state, role: 'customer' }
        : state;
    case 'signed-out':
      return initialAuthState;
  }
}

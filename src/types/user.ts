export type UserRole = 'customer' | 'admin';

export interface User {
  id: string;
  email: string;
  displayName?: string;
  role: UserRole;
}

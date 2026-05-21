export interface AuthenticatedUser {
  id: number;
  email: string;
  phone: string;
  roles: string[];
  permissions: string[];
}

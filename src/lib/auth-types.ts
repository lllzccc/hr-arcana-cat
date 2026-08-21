export type UserRole = "admin" | "user";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  lastLoginAt: string | null;
};

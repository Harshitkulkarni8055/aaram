import type { Request } from "express";

export type UserRole = "nurse" | "admin";

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  token?: { jti: string; exp: number };
}
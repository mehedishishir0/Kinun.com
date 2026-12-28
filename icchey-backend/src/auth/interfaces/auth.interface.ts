import type { Role } from "@prisma/client";

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface SafeUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  isVerified: boolean;
  createdAt: Date;
}

export interface AuthResponse {
  user: SafeUser;
  accessToken: string;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

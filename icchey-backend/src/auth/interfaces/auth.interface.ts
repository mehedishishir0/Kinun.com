import type { Role, StoreStatus } from "@prisma/client";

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
  avatarUrl?: string | null;
  orderAlerts?: boolean;
  smsAlerts?: boolean;
  promoEmails?: boolean;
  isVerified: boolean;
  createdAt: Date;
  storeStatus?: StoreStatus | null;
  storeName?: string | null;
  rejectionReason?: string | null;
}

export interface AuthResponse {
  user: SafeUser;
  accessToken: string;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

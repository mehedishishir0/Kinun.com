"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiRequest } from "@/lib/api";

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "SELLER" | "ADMIN" | "SUPPORT";
  isVerified: boolean;
  createdAt: string;
}

interface AdminAuthContextValue {
  user: AdminUser | null;
  isLoading: boolean;
  accessError: string | null;
  setUser: (user: AdminUser | null) => void;
  clearAccessError: () => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const ADMIN_DENIED_MESSAGE =
  "Access denied. This portal is restricted to administrators.";

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);

  const verifyAdminSession = useCallback(async () => {
    try {
      const profile = await apiRequest<AdminUser>("/auth/admin/me", {
        method: "GET",
      });
      if (profile.role !== "ADMIN") {
        setUser(null);
        setAccessError(ADMIN_DENIED_MESSAGE);
        return;
      }
      setUser(profile);
      setAccessError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setUser(null);
        setAccessError(ADMIN_DENIED_MESSAGE);
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        try {
          await apiRequest("/auth/refresh", { method: "POST" });
          const profile = await apiRequest<AdminUser>("/auth/admin/me", {
            method: "GET",
          });
          if (profile.role === "ADMIN") {
            setUser(profile);
            setAccessError(null);
            return;
          }
          setUser(null);
          setAccessError(ADMIN_DENIED_MESSAGE);
          return;
        } catch (refreshError) {
          setUser(null);
          if (refreshError instanceof ApiError && refreshError.status === 403) {
            setAccessError(ADMIN_DENIED_MESSAGE);
          } else {
            setAccessError(null);
          }
          return;
        }
      }

      setUser(null);
      setAccessError(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await verifyAdminSession();
      if (active) setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [verifyAdminSession]);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Clear local state even if network call fails
    }
    setUser(null);
    setAccessError(null);
  }, []);

  const clearAccessError = useCallback(() => {
    setAccessError(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        isLoading,
        accessError,
        setUser,
        clearAccessError,
        refreshUser: verifyAdminSession,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used inside <AdminAuthProvider>.");
  }
  return context;
}

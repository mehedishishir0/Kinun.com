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

export interface SellerUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "SELLER" | "ADMIN" | "SUPPORT";
  isVerified: boolean;
  createdAt: string;
}

interface SellerAuthContextValue {
  user: SellerUser | null;
  isLoading: boolean;
  accessError: string | null;
  setUser: (user: SellerUser | null) => void;
  clearAccessError: () => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const SELLER_DENIED_MESSAGE =
  "Access denied. This portal is restricted to seller accounts.";

const SellerAuthContext = createContext<SellerAuthContextValue | null>(null);

export function SellerAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SellerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);

  const verifySellerSession = useCallback(async () => {
    try {
      const profile = await apiRequest<SellerUser>("/auth/seller/me", {
        method: "GET",
      });
      if (profile.role !== "SELLER") {
        setUser(null);
        setAccessError(SELLER_DENIED_MESSAGE);
        return;
      }
      setUser(profile);
      setAccessError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setUser(null);
        setAccessError(SELLER_DENIED_MESSAGE);
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        try {
          await apiRequest("/auth/refresh", { method: "POST" });
          const profile = await apiRequest<SellerUser>("/auth/seller/me", {
            method: "GET",
          });
          if (profile.role === "SELLER") {
            setUser(profile);
            setAccessError(null);
            return;
          }
          setUser(null);
          setAccessError(SELLER_DENIED_MESSAGE);
          return;
        } catch (refreshError) {
          setUser(null);
          if (refreshError instanceof ApiError && refreshError.status === 403) {
            setAccessError(SELLER_DENIED_MESSAGE);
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
      await verifySellerSession();
      if (active) setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [verifySellerSession]);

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
    <SellerAuthContext.Provider
      value={{
        user,
        isLoading,
        accessError,
        setUser,
        clearAccessError,
        refreshUser: verifySellerSession,
        logout,
      }}
    >
      {children}
    </SellerAuthContext.Provider>
  );
}

export function useSellerAuth() {
  const context = useContext(SellerAuthContext);
  if (!context) {
    throw new Error("useSellerAuth must be used inside <SellerAuthProvider>.");
  }
  return context;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

const AUTH_SCOPE = "seller";

const NO_REFRESH_PATHS = [
  "/auth/seller/login",
  "/auth/seller/register",
  "/auth/verify-email",
  "/auth/resend-verification",
  "/auth/forgot-password",
  "/auth/verify-otp",
  "/auth/reset-password",
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
];

interface ApiErrorPayload {
  message?: string | string[];
  code?: string;
  email?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly email?: string;

  constructor(status: number, message: string, code?: string, email?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.email = email;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "x-auth-scope": AUTH_SCOPE },
      credentials: "include",
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  hasRetried = false
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("x-auth-scope", AUTH_SCOPE);

  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "Unable to reach the server. Please make sure the backend is running."
    );
  }

  const shouldAttemptRefresh =
    response.status === 401 &&
    !hasRetried &&
    !NO_REFRESH_PATHS.some((prefix) => path.startsWith(prefix));

  if (shouldAttemptRefresh) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, options, true);
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? ((await response.json()) as unknown)
    : null;

  if (!response.ok) {
    const payload = (data ?? {}) as ApiErrorPayload;
    const message = Array.isArray(payload.message)
      ? payload.message[0]
      : payload.message || "Something went wrong. Please try again.";
    throw new ApiError(response.status, message, payload.code, payload.email);
  }

  return data as T;
}

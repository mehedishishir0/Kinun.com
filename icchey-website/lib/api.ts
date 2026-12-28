const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

export interface ApiErrorPayload {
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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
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

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? ((await response.json()) as unknown) : null;

  if (!response.ok) {
    const payload = (data ?? {}) as ApiErrorPayload;
    const message = Array.isArray(payload.message)
      ? payload.message[0]
      : payload.message || "Something went wrong. Please try again.";
    throw new ApiError(response.status, message, payload.code, payload.email);
  }

  return data as T;
}

import { env } from "@/config/env.public";

export interface ApiResponse<T = any> {
  statusCode: number;
  // Machine text (English) for logs/debugging — never render it to users.
  message?: string;
  // Spanish, explicitly user-facing — only present when a service set it on
  // purpose (via `userMessage` on the thrown exception body). Safe to render.
  userMessage?: string;
  // Stable machine code (see @boffmedia/shared/error-codes) on errors that
  // surface to a user. Translate it with useApiError(); `userMessage` is the
  // fallback for codes the web does not know.
  code?: string;
  data?: T;
  error?: string;
  success: boolean;
}

// Thrown by the *OrThrow helpers when the envelope reports failure. `message`
// carries the server's machine text for logs; UI code must render its own
// Spanish copy or `userMessage` — see userMessageFrom().
export class ApiError extends Error {
  readonly statusCode: number;
  readonly userMessage?: string;
  readonly code?: string;
  readonly envelope: ApiResponse<unknown>;

  constructor(envelope: ApiResponse<unknown>) {
    super(envelope.message || envelope.error || `HTTP ${envelope.statusCode}`);
    this.name = "ApiError";
    this.statusCode = envelope.statusCode;
    this.userMessage = envelope.userMessage;
    this.code = envelope.code;
    this.envelope = envelope;
  }
}

// The server's error code, when the failure carried one. Prefer useApiError()
// in components — this is for non-React call sites that only need the code.
export function apiErrorCodeFrom(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}

// Spanish-safe error text: the server's explicit user-facing message when one
// was sent, the caller's fallback otherwise. Never returns machine English.
export function userMessageFrom(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.userMessage ? error.userMessage : fallback;
}

interface Options extends RequestInit {
  next?: {
    revalidate: number;
    tags?: string[];
  };
}

export interface RequestOptions {
  revalidate?: number;
  /** Next data-cache tags, so a server action can purge this entry. */
  tags?: string[];
  /** Pass "no-store" to bypass every cache; do not combine with revalidate > 0. */
  cache?: RequestCache;
}

export async function request<T>(
  method: string,
  url: string,
  data?: any,
  requestOptions?: RequestOptions,
): Promise<ApiResponse<T>> {
  const options: Options = {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    next: {
      revalidate: requestOptions?.revalidate ?? 0,
      ...(requestOptions?.tags?.length ? { tags: requestOptions.tags } : {}),
    },
  };
  if (requestOptions?.cache) {
    options.cache = requestOptions.cache;
    // Next warns when cache:'no-store' meets a revalidate window.
    if (requestOptions.cache === "no-store") options.next = undefined;
  }

  if (method !== "GET" && data) {
    options.body = JSON.stringify(data);
  }

  let res: Response;
  try {
    res = await fetch(url, options);
  } catch (error) {
    console.error(`Error in request: ${(error as Error).message}`);
    throw error;
  }

  if (!res.ok) {
    return await parseErrorEnvelope<T>(res);
  }

  return parseOkEnvelope<T>(res);
}

// Reads a successful Response into an ApiResponse. A 204 (or any ok response
// with an empty body) has nothing to parse: `res.json()` threw "Unexpected end of
// JSON input" on it, so a DELETE that worked surfaced as an error. An empty body
// is a success with no data.
export async function parseOkEnvelope<T>(res: Response): Promise<ApiResponse<T>> {
  const bodyText = await res.text();
  if (!bodyText) return { statusCode: res.status, success: true };
  return JSON.parse(bodyText) as ApiResponse<T>;
}

// Builds an ApiResponse error envelope from a non-ok Response: parses the
// server's error body if possible (NestJS GlobalExceptionFilter shape),
// otherwise synthesizes one from the status code.
export async function parseErrorEnvelope<T>(res: Response): Promise<ApiResponse<T>> {
  const bodyText = await res.text().catch(() => "");

  try {
    const parsed = JSON.parse(bodyText);
    if (parsed && typeof parsed === "object") {
      // statusCode first so the body's own value wins when present — some
      // error bodies (e.g. MinecraftMiddleware's) don't include one.
      return { statusCode: res.status, ...parsed, success: false } as ApiResponse<T>;
    }
  } catch {
    // body wasn't JSON, fall through to synthesized envelope
  }

  return {
    statusCode: res.status,
    message: res.statusText,
    error: bodyText || res.statusText,
    success: false,
  } as ApiResponse<T>;
}

export async function GET<T>(url: string, options?: RequestOptions): Promise<ApiResponse<T>> {
  return request<T>("GET", url, undefined, options);
}

export async function POST<T>(url: string, data: any, options?: RequestOptions): Promise<ApiResponse<T>> {
  return request<T>("POST", url, data, options);
}

export async function multipartPOST<T>(
  url: string,
  fields: Record<string, any> = {},
  files: Record<string, File | Blob> = {}
): Promise<ApiResponse<T>> {
  return multipartRequest<T>("POST", url, fields, files);
}

export async function multipartPATCH<T>(
  url: string,
  fields: Record<string, any> = {},
  files: Record<string, File | Blob> = {}
): Promise<ApiResponse<T>> {
  return multipartRequest<T>("PATCH", url, fields, files);
}

async function multipartRequest<T>(
  method: "POST" | "PATCH",
  url: string,
  fields: Record<string, any> = {},
  files: Record<string, File | Blob> = {}
): Promise<ApiResponse<T>> {
  const formData = new FormData();

  // Append text fields
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      formData.append(key, value);
    }
  });

  // Append file fields
  Object.entries(files).forEach(([key, file]) => {
    if (file) {
      formData.append(key, file);
    }
  });

  // Use API base URL if not absolute
  const fullUrl = url.startsWith('http') ? url : `${getApiUrl()}${url}`;
  return await multipartPOSTRequest<T>(fullUrl, formData, method);
}

// Internal helper for multipart requests
async function multipartPOSTRequest<T>(
  url: string,
  formData: FormData,
  method: "POST" | "PATCH" = "POST"
): Promise<ApiResponse<T>> {
  // Attach the session token when present — harmless on unguarded endpoints,
  // required for guarded ones (e.g. /upload).
  const token = await sessionToken();
  try {
    const res = await fetch(url, {
      method,
      body: formData,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      next: { revalidate: 0 },
    });
    const contentType = res.headers.get('content-type');
    if (!res.ok) {
      return await parseErrorEnvelope<T>(res);
    }
    if (contentType && contentType.includes('application/json')) {
      const result: ApiResponse<T> = await res.json();
      return result;
    } else {
      const text = await res.text();
      return {
        statusCode: res.status,
        message: res.statusText,
        data: text as any,
        success: true,
      } as ApiResponse<T>;
    }
  } catch (error) {
    console.error(`Error in multipartPOST: ${(error as Error).message}`);
    throw error;
  }
}

export async function PUT<T>(url: string, data: any, options?: RequestOptions): Promise<ApiResponse<T>> {
  return request<T>("PUT", url, data, options);
}

export async function PATCH<T>(url: string, data: any, options?: RequestOptions): Promise<ApiResponse<T>> {
  return request<T>("PATCH", url, data, options);
}

export async function DELETE<T>(url: string, options?: RequestOptions): Promise<ApiResponse<T>> {
  return request<T>("DELETE", url, undefined, options);
}

// ─── Authenticated requests (sends Authorization: Bearer <token>) ──────────────

export async function authedRequest<T>(method: string, url: string, token: string, data?: any, headers?: Record<string, string>): Promise<ApiResponse<T>> {
  const options: Options = {
    method,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
      ...headers,
    },
    next: { revalidate: 0 },
  };

  if (method !== "GET" && data) {
    options.body = JSON.stringify(data);
  }

  try {
    const res = await fetch(url, options);
    if (!res.ok) {
      return await parseErrorEnvelope<T>(res);
    }
    return await parseOkEnvelope<T>(res);
  } catch (error) {
    console.error(`Error in authedRequest: ${(error as Error).message}`);
    throw error;
  }
}

// ─── Session token ───────────────────────────────────────────────────────────
// Pulls the API JWT from the NextAuth session so guarded-endpoint call sites
// don't have to thread a token. next-auth/react is imported dynamically so this
// module stays safe to import from server-side code (authOptions imports
// boffPOST). Must only be resolved from client contexts.

export async function sessionToken(): Promise<string> {
  try {
    const { getSession } = await import("next-auth/react");
    const session = await getSession();
    return (session?.user as { accessToken?: string } | undefined)?.accessToken ?? "";
  } catch {
    return "";
  }
}

export const getApiUrl = (): string => {
  return env.NEXT_PUBLIC_API;
};

export const getServer = (): string => {
  return env.NEXT_PUBLIC_MC_WORLD;
};

// Throwing variant helper. The base helpers have a dual failure mode (network
// errors throw, HTTP errors resolve { success: false }); this unifies both into
// a thrown ApiError so callers — TanStack queryFn/mutationFn especially — can
// never mistake a failed envelope for an empty success.
export async function orThrow<T>(pending: Promise<ApiResponse<T>>): Promise<T> {
  const res = await pending;
  if (!res.success) throw new ApiError(res);
  return res.data as T;
}

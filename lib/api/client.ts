import { useAuthStore } from '../store/auth';
import { API_BASE_URL } from './config';

/** Default per-request timeout budget in milliseconds (Hermes-safe). */
export const DEFAULT_TIMEOUT_MS = 10_000;

/** Typed error thrown for non-2xx responses. */
export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** Distinct error thrown when a request exceeds its configured timeoutMs. */
export class ApiTimeoutError extends Error {
  timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = 'ApiTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  /** Plain object is JSON-encoded; string/FormData passed through. */
  body?: unknown;
  /** Skip the Authorization header even if a token is present. */
  skipAuth?: boolean;
  /** Override per-request timeout in ms. Defaults to DEFAULT_TIMEOUT_MS. */
  timeoutMs?: number;
}

const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '10.0.2.2']);

export function isAbortError(err: unknown): boolean {
  if (err == null || typeof err !== 'object') return false;
  return (err as { name?: unknown }).name === 'AbortError';
}

function createAbortError(reason?: unknown): Error {
  if (isAbortError(reason) && reason instanceof Error) return reason;
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

/**
 * Resolve `path` against `API_BASE_URL` and enforce same-origin + HTTPS
 * validation before any request is sent or Authorization header is attached.
 */
export function buildUrl(path: string, baseUrl: string = API_BASE_URL): string {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error(`Invalid API_BASE_URL configuration: ${baseUrl}`);
  }

  const trimmed = path.trim();
  if (!trimmed) {
    throw new Error('API request path must not be empty');
  }

  let resolved: URL;
  try {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
      resolved = new URL(trimmed, base);
    } else {
      const normalizedBase = baseUrl.replace(/\/$/, '');
      const rel = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
      resolved = new URL(`${normalizedBase}${rel}`);
    }
  } catch {
    throw new Error(`Invalid API URL: ${path}`);
  }

  const isAllowedHttp =
    resolved.protocol === 'http:' &&
    base.protocol === 'http:' &&
    LOCAL_DEV_HOSTS.has(base.hostname.toLowerCase());

  if (resolved.protocol !== 'https:' && !isAllowedHttp) {
    throw new Error(`Blocked insecure API URL protocol: ${resolved.protocol}`);
  }

  if (resolved.origin !== base.origin || resolved.protocol !== base.protocol) {
    throw new Error(`Blocked off-origin API URL: ${resolved.origin}`);
  }

  return resolved.toString();
}

/**
 * Thin fetch wrapper: validates same-origin/HTTPS URLs, enforces a Hermes-safe
 * AbortController timeout, composes caller AbortSignal, injects
 * `Authorization: Bearer <token>` only on validated same-origin URLs, and
 * throws a typed ApiError on non-2xx responses.
 */
export async function apiFetch<T = unknown>(
  path: string,
  opts: ApiFetchOptions = {},
): Promise<T> {
  // Validate origin and protocol BEFORE reading auth state or calling fetch.
  const validatedUrl = buildUrl(path);

  const { body, skipAuth, headers, timeoutMs, signal: externalSignal, ...rest } = opts;

  if (externalSignal?.aborted) {
    throw createAbortError(externalSignal.reason);
  }

  const finalHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(headers as Record<string, string> | undefined),
  };

  let finalBody: BodyInit | undefined;
  if (body !== undefined) {
    if (typeof body === 'string' || body instanceof FormData) {
      finalBody = body as BodyInit;
    } else {
      finalHeaders['Content-Type'] = 'application/json';
      finalBody = JSON.stringify(body);
    }
  }

  // Only attach Bearer token after URL validation succeeded.
  if (!skipAuth) {
    const token = useAuthStore.getState().token;
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const effectiveTimeout = timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (effectiveTimeout > 0 && Number.isFinite(effectiveTimeout)) {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, effectiveTimeout);
  }

  let res: Response;
  let raw: string;
  try {
    res = await fetch(validatedUrl, {
      ...rest,
      signal: controller.signal,
      headers: finalHeaders,
      body: finalBody,
    });
    raw = await res.text();
  } catch (err) {
    if (timedOut) {
      throw new ApiTimeoutError(effectiveTimeout);
    }
    if (externalSignal?.aborted) {
      throw createAbortError(err);
    }
    throw err;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }
  }

  if (!res.ok) {
    const message =
      (parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : undefined) ?? `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message, parsed);
  }

  return parsed as T;
}

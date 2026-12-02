export const API_BASE = '/api/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isUncertain(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

// Quote monetary tokens before JSON.parse can round them.
export function preserveDecimals(json: string): string {
  return json.replace(
    /("(?:balance|amount)"\s*:\s*)(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    '$1"$2"',
  );
}

function errorBody(value: unknown): { code: string; message: string } | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  return typeof record.code === 'string' && typeof record.message === 'string'
    ? { code: record.code, message: record.message }
    : null;
}

export interface RequestOptions {
  method?: 'GET' | 'POST';
  rawBody?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  if (options.rawBody !== undefined) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);
  const timer = options.timeoutMs
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, options.timeoutMs)
    : undefined;

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.rawBody,
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error) {
    if (timedOut) throw new ApiError(0, 'TIMEOUT', 'The API timed out.');
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK', 'Could not reach the API.');
  } finally {
    if (timer) clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }

  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(preserveDecimals(text));
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const parsed = errorBody(data);
    throw new ApiError(response.status, parsed?.code ?? null, parsed?.message ?? `HTTP ${response.status}`);
  }
  return data as T;
}

export function pageQuery(limit: number, offset: number): string {
  return `?limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}`;
}

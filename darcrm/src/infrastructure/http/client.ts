export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * A free-tier backend (Render) sleeps after ~15 min idle and takes 30–60 s to wake up. Wait long enough for that,
 * but stay under the 60 s the page itself may run on Vercel (see maxDuration in app/layout.tsx).
 */
const REQUEST_TIMEOUT_MS = 50_000;
/** A dropped connection (not a timeout) on a read is retried once after this pause. */
const RETRY_DELAY_MS = 1_500;

type Query = Readonly<Record<string, string | number | boolean | undefined | null>>;

/**
 * Short-lived cache of signed-in reads, so moving around the CRM does not wait on the (possibly far, possibly asleep)
 * backend for data it fetched a moment ago. Keyed by token + URL, so one person never sees another's answer.
 * Any write made through this server empties it; a change made by someone else shows up within READ_CACHE_TTL_MS.
 * Promises are stored, so identical reads made at the same time (layout + page) share one request.
 */
const READ_CACHE_TTL_MS = 20_000;
const READ_CACHE_MAX_ENTRIES = 500;
const readCache = new Map<string, { expires: number; value: Promise<unknown> }>();

function cachedRead<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = readCache.get(key);
  if (hit && hit.expires > now) return hit.value.then((value) => structuredClone(value) as T);
  if (readCache.size >= READ_CACHE_MAX_ENTRIES) {
    for (const [entryKey, entry] of readCache) if (entry.expires <= now) readCache.delete(entryKey);
    // Still full: drop the oldest (Map keeps insertion order).
    while (readCache.size >= READ_CACHE_MAX_ENTRIES) readCache.delete(readCache.keys().next().value!);
  }
  const value = load();
  readCache.set(key, { expires: now + READ_CACHE_TTL_MS, value });
  // A failed read is never remembered.
  value.catch(() => {
    if (readCache.get(key)?.value === value) readCache.delete(key);
  });
  return value.then((result) => structuredClone(result));
}

/** Forget every cached read: called on each write, whose effects may show up in any list. */
export function clearReadCache(): void {
  readCache.clear();
}

export interface HttpClient {
  get<T>(path: string, query?: Query): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body?: unknown): Promise<T>;
  delete<T = void>(path: string): Promise<T>;
}

interface ClientOptions {
  readonly baseUrl: string;
  readonly getToken: () => Promise<string | null>;
}

const isPublicPath = (path: string) => /^\/?public\//.test(path);
/** Routes serving both audiences ("agents"): a visitor-facing page must still render when the session token is stale. */
const isSharedPath = (path: string) => /^\/?agents(\/|$)/.test(path);

/** Thin fetch wrapper used by the HTTP adapters. Runs on the server only, so the token never reaches the browser. */
export function createHttpClient({ baseUrl, getToken }: ClientOptions): HttpClient {
  async function request<T>(method: string, path: string, options: { query?: Query; body?: unknown } = {}, anonymous = false): Promise<T> {
    const url = new URL(path, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }

    // Public routes never need the caller's identity: sending a stale token there would turn the whole site into
    // a 401 for anyone with an expired session cookie (or after the server's JWT_SECRET / database changed).
    const token = anonymous || isPublicPath(path) ? null : await getToken();
    // Only the method and path are logged: never the query, the body or the token.
    const where = `${method} ${url.pathname}`;
    const send = () =>
      fetch(url, {
        method,
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Accept: "application/json",
          ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    let response: Response;
    try {
      try {
        response = await send();
      } catch (cause) {
        // Reads are safe to repeat; a timeout already waited long enough, so only quick failures are retried.
        const timedOut = cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError");
        if (method !== "GET" || timedOut) throw cause;
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        response = await send();
      }
    } catch (cause) {
      // DNS error, refused connection, timeout (a sleeping free-tier server can take ~50 s to wake up)…
      console.error(`[API] ${where} injoignable (${url.origin}) :`, cause);
      throw new ApiError(503, "Le serveur ne répond pas pour le moment. Réessayez dans quelques secondes.");
    }

    if (response.status === 401 && token && method === "GET" && isSharedPath(path)) return request<T>(method, path, options, true);
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string; fields?: Record<string, string> } | null;
      if (response.status >= 500 || !payload) console.error(`[API] ${where} → ${response.status}`, payload ?? "(réponse non JSON)");
      throw new ApiError(response.status, payload?.message ?? `Erreur ${response.status}`, payload?.fields);
    }
    if (response.status === 204) return undefined as T;
    try {
      return (await response.json()) as T;
    } catch {
      // A proxy or a "waking up" page answered instead of the API: usually a wrong API_BASE_URL.
      console.error(`[API] ${where} → ${response.status} mais la réponse n'est pas du JSON. Vérifiez API_BASE_URL (${url.origin}).`);
      throw new ApiError(502, "Réponse inattendue du serveur. Réessayez dans un instant.");
    }
  }

  /** Writes empty the read cache before and after, so the page re-rendered after a mutation reads fresh data. */
  function write<T>(method: string, path: string, body?: unknown): Promise<T> {
    clearReadCache();
    return request<T>(method, path, { body }).finally(clearReadCache);
  }

  async function get<T>(path: string, query?: Query): Promise<T> {
    // Public reads stay uncached here (visitors' pages are not the slow part); only signed-in reads are cached.
    const token = isPublicPath(path) ? null : await getToken();
    if (!token) return request<T>("GET", path, { query });
    const search = Object.entries(query ?? {})
      .filter(([, value]) => value !== undefined && value !== null && value !== "")
      .map(([key, value]) => `${key}=${String(value)}`)
      .sort()
      .join("&");
    return cachedRead(`${token}\n${path}?${search}`, () => request<T>("GET", path, { query }));
  }

  return {
    get,
    post: (path, body) => write("POST", path, body),
    put: (path, body) => write("PUT", path, body),
    patch: (path, body) => write("PATCH", path, body),
    delete: (path) => write("DELETE", path),
  };
}

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

function buildApiUrl(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

// Shared in-flight GET promises (dedupe). Keyed by method:url:body.
// We intentionally do NOT abort the underlying fetch when one caller unmounts,
// because other callers may be awaiting the same promise.
const inFlightRequests = new Map();

// Cache generation counter. Increments on clearApiCache() so that entries
// from a previous session are treated as cache-misses, preventing
// cross-user data leakage even when TTL has not expired.
let currentCacheGeneration = 0;

// Short TTL cache for GET responses only. Keyed by method:url:body.
const responseCache = new Map();
const DEFAULT_GET_TTL_MS = 30_000;

function makeCacheKey(method, url, body) {
  const bodyKey = body === undefined ? "" : JSON.stringify(body);
  return `${method}:${url}:${bodyKey}`;
}

function cacheGenerationEntry(generation) {
  return { generation };
}

function shouldBypassCache(path) {
  // Session identity must always be fresh. Job records and their evidence are changed
  // by other users (technician, manager, customer), so they are never served stale.
  return path.startsWith("/api/auth/me") || path.startsWith("/api/bookings");
}

function isMutationMethod(method) {
  return method !== "GET" && method !== "HEAD";
}

/**
 * Invalidate the GET cache and bump the cache generation.
 * Entries created before the bump are treated as cache-misses on the
 * next read, preventing cross-session data leakage.
 */
export function clearApiCache() {
  currentCacheGeneration += 1;
  // Requests already in flight started before this change; do not share them.
  inFlightRequests.clear();
  // Old-generation entries will be filtered out on the next cache read.
}

/**
 * Invalidate cached entries matching the given predicate.
 * Does not bump the cache generation.
 */
export function invalidateApiCache(predicate) {
  if (typeof predicate !== "function") {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (predicate(key)) responseCache.delete(key);
  }
}

export async function api(path, { method = "GET", body, headers = {}, signal } = {}) {
  const isFormData = body instanceof FormData;
  const normalizedMethod = String(method || "GET").toUpperCase();
  const url = buildApiUrl(path);
  const cacheKey = makeCacheKey(normalizedMethod, url, isFormData ? "[formdata]" : body);
  const canUseCache = normalizedMethod === "GET" && !isFormData && !shouldBypassCache(path);
  const ttl = DEFAULT_GET_TTL_MS;

  if (canUseCache) {
    const cached = responseCache.get(cacheKey);
    // Generation guard: entries from a previous session (different cacheGeneration)
    // are treated as cache-misses, preventing cross-user data leakage.
    if (cached && cached.expiry > Date.now() && cached.generation === currentCacheGeneration) {
      return cached.value;
    }
    if (cached) responseCache.delete(cacheKey);
  }

  // Reuse an identical in-flight GET request (shared promise, no shared abort).
  if (canUseCache && inFlightRequests.has(cacheKey)) {
    const sharedPromise = inFlightRequests.get(cacheKey);
    if (signal) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      return new Promise((resolve, reject) => {
        const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
        signal.addEventListener("abort", onAbort, { once: true });
        sharedPromise.then(
          (v) => {
            signal.removeEventListener("abort", onAbort);
            resolve(v);
          },
          (e) => {
            signal.removeEventListener("abort", onAbort);
            reject(e);
          }
        );
      });
    }
    return sharedPromise;
  }

  const startedInGeneration = currentCacheGeneration;

  const execute = async () => {
    const res = await fetch(url, {
      method: normalizedMethod,
      credentials: "include",
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detailText =
        Array.isArray(data.details) && data.details.length
          ? data.details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join("; ")
          : "";
      const message = detailText
        ? `${data.message || "Validation failed"}: ${detailText}`
        : data.message || `Request failed (HTTP ${res.status})`;
      const err = new Error(message);
      err.status = res.status;
      err.details = data.details || [];
      throw err;
    }

    // Successful mutation means cached GETs may be stale (bookings/invoices/payments/status).
    if (isMutationMethod(normalizedMethod)) {
      clearApiCache();
    } else if (canUseCache && data && typeof data === "object") {
      responseCache.set(cacheKey, { value: data, expiry: Date.now() + ttl, generation: startedInGeneration });
    }

    return data;
  };

  let promise = execute();
  if (canUseCache) {
    // Store and compare the same promise object, so the entry is removed once settled.
    const tracked = promise.finally(() => {
      if (inFlightRequests.get(cacheKey) === tracked) inFlightRequests.delete(cacheKey);
    });
    inFlightRequests.set(cacheKey, tracked);
    promise = tracked;
  }

  if (signal) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      promise.then(
        (v) => {
          signal.removeEventListener("abort", onAbort);
          resolve(v);
        },
        (e) => {
          signal.removeEventListener("abort", onAbort);
          reject(e);
        }
      );
    });
  }

  return promise;
}

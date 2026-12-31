export interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
  staleTimeMs: number;
  gcTimeMs: number;
}

export interface AdminQueryOptions {
  staleTimeMs?: number;
  gcTimeMs?: number;
  force?: boolean;
}

const DEFAULT_STALE_TIME_MS = 45_000;
const DEFAULT_GC_TIME_MS = 10 * 60_000;

const queryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();
const listeners = new Map<string, Set<() => void>>();

function notifyKey(key: string): void {
  const subs = listeners.get(key);
  if (!subs) return;
  for (const cb of subs) cb();
}

export function subscribeAdminQuery(key: string, cb: () => void): () => void {
  let subs = listeners.get(key);
  if (!subs) {
    subs = new Set();
    listeners.set(key, subs);
  }
  subs.add(cb);
  return () => {
    subs?.delete(cb);
    if (subs && subs.size === 0) {
      listeners.delete(key);
    }
  };
}

export function getCachedAdminQuery<T>(key: string): CacheEntry<T> | null {
  const entry = queryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > entry.gcTimeMs) {
    queryCache.delete(key);
    return null;
  }
  return entry;
}

export function isAdminQueryStale(entry: CacheEntry<unknown>): boolean {
  return Date.now() - entry.fetchedAt > entry.staleTimeMs;
}

export function setAdminQueryData<T>(
  key: string,
  data: T,
  options: AdminQueryOptions = {},
): void {
  queryCache.set(key, {
    data,
    fetchedAt: Date.now(),
    staleTimeMs: options.staleTimeMs ?? DEFAULT_STALE_TIME_MS,
    gcTimeMs: options.gcTimeMs ?? DEFAULT_GC_TIME_MS,
  });
  notifyKey(key);
}

/**
 * Fetches and caches an Admin query with automatic in-flight deduplication.
 * Never caches failed/unauthorized responses.
 */
export async function fetchAdminQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: AdminQueryOptions = {},
): Promise<T> {
  const staleTimeMs = options.staleTimeMs ?? DEFAULT_STALE_TIME_MS;
  const gcTimeMs = options.gcTimeMs ?? DEFAULT_GC_TIME_MS;

  if (!options.force) {
    const cached = getCachedAdminQuery<T>(key);
    if (cached && !isAdminQueryStale(cached)) {
      return cached.data;
    }
  }

  const existing = inflightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((data) => {
      queryCache.set(key, {
        data,
        fetchedAt: Date.now(),
        staleTimeMs,
        gcTimeMs,
      });
      notifyKey(key);
      return data;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}

export function invalidateAdminQueries(prefix?: string): void {
  for (const key of Array.from(queryCache.keys())) {
    if (!prefix || key.startsWith(prefix)) {
      queryCache.delete(key);
      notifyKey(key);
    }
  }
}

export function clearAdminQueryCache(): void {
  const keys = Array.from(queryCache.keys());
  queryCache.clear();
  inflightRequests.clear();
  for (const key of keys) {
    notifyKey(key);
  }
}

export function getAdminQueryCacheStats(): { entries: number; inflight: number } {
  return { entries: queryCache.size, inflight: inflightRequests.size };
}

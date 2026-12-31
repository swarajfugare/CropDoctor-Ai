"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AdminQueryOptions,
  fetchAdminQuery,
  getCachedAdminQuery,
  isAdminQueryStale,
  subscribeAdminQuery,
} from "./adminQueryCache";

export interface UseAdminQueryResult<T> {
  data: T | null;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  refetch: (force?: boolean) => Promise<void>;
}

export function useAdminQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: AdminQueryOptions = {},
): UseAdminQueryResult<T> {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const staleTimeMs = options.staleTimeMs ?? 45_000;
  const gcTimeMs = options.gcTimeMs ?? 10 * 60_000;

  const initial = key ? getCachedAdminQuery<T>(key) : null;
  const [data, setData] = useState<T | null>(initial?.data ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(key && !initial));
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const runFetch = useCallback(
    async (force = false) => {
      if (!key) return;
      const cached = getCachedAdminQuery<T>(key);
      if (cached) {
        setData(cached.data);
        setIsLoading(false);
        if (!force && !isAdminQueryStale(cached)) {
          return;
        }
      } else {
        setIsLoading(true);
      }

      setIsFetching(true);
      setError(null);
      try {
        const result = await fetchAdminQuery(key, () => fetcherRef.current(), {
          staleTimeMs,
          gcTimeMs,
          force,
        });
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data.");
      } finally {
        setIsLoading(false);
        setIsFetching(false);
      }
    },
    [key, staleTimeMs, gcTimeMs],
  );

  useEffect(() => {
    if (!key) return;
    void runFetch(false);
    return subscribeAdminQuery(key, () => {
      const updated = getCachedAdminQuery<T>(key);
      if (updated) {
        setData(updated.data);
        setIsLoading(false);
      }
    });
  }, [key, runFetch]);

  return { data, isLoading, isFetching, error, refetch: runFetch };
}

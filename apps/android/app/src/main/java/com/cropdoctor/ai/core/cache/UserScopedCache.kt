package com.cropdoctor.ai.core.cache

import com.cropdoctor.ai.core.network.ApiResult
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

data class CachedEntry<T>(
    val userId: String,
    val value: T,
    val fetchedAtMs: Long,
    val ttlMs: Long,
) {
    fun isFresh(nowMs: Long = System.currentTimeMillis()): Boolean =
        (nowMs - fetchedAtMs) <= ttlMs
}

/**
 * Thread-safe, user-isolated in-memory cache with TTL freshness, in-flight request
 * deduplication, and network-failure stale fallback.
 *
 * Security: Every entry is scoped to `userId`. Switching accounts or logging out
 * clears all cached records so one farmer can never view another farmer's data.
 */
class UserScopedCache(
    private val clockMs: () -> Long = { System.currentTimeMillis() },
) {
    private val mutex = Mutex()
    private val entries = HashMap<String, CachedEntry<Any>>()
    private val inflight = HashMap<String, CompletableDeferred<ApiResult<Any>>>()

    private fun scopedKey(userId: String, key: String): String = "$userId::$key"

    @Suppress("UNCHECKED_CAST")
    suspend fun <T : Any> getEntry(userId: String, key: String): CachedEntry<T>? = mutex.withLock {
        val raw = entries[scopedKey(userId, key)] ?: return@withLock null
        if (raw.userId != userId) return@withLock null
        raw as CachedEntry<T>
    }

    suspend fun <T : Any> put(userId: String, key: String, value: T, ttlMs: Long) {
        mutex.withLock {
            entries[scopedKey(userId, key)] = CachedEntry(
                userId = userId,
                value = value,
                fetchedAtMs = clockMs(),
                ttlMs = ttlMs,
            )
        }
    }

    suspend fun invalidate(userId: String, keyPrefix: String) {
        val prefix = "$userId::$keyPrefix"
        mutex.withLock {
            val iter = entries.keys.iterator()
            while (iter.hasNext()) {
                if (iter.next().startsWith(prefix)) {
                    iter.remove()
                }
            }
        }
    }

    suspend fun clearUser(userId: String) {
        val prefix = "$userId::"
        mutex.withLock {
            val iter = entries.keys.iterator()
            while (iter.hasNext()) {
                if (iter.next().startsWith(prefix)) {
                    iter.remove()
                }
            }
        }
    }

    suspend fun clearAll() {
        mutex.withLock {
            entries.clear()
        }
    }

    @Suppress("UNCHECKED_CAST")
    suspend fun <T : Any> getOrFetch(
        userId: String,
        key: String,
        ttlMs: Long,
        forceRefresh: Boolean = false,
        allowStaleOnError: Boolean = true,
        fetcher: suspend () -> ApiResult<T>,
    ): ApiResult<T> {
        val fullKey = scopedKey(userId, key)
        var existingDeferred: CompletableDeferred<ApiResult<Any>>? = null
        var createdDeferred: CompletableDeferred<ApiResult<Any>>? = null
        var staleFallback: CachedEntry<T>? = null

        mutex.withLock {
            val cached = entries[fullKey] as? CachedEntry<T>
            if (cached != null && cached.userId == userId) {
                if (!forceRefresh && cached.isFresh(clockMs())) {
                    return ApiResult.Success(cached.value)
                }
                staleFallback = cached
            }
            val running = inflight[fullKey]
            if (running != null) {
                existingDeferred = running
            } else {
                val created = CompletableDeferred<ApiResult<Any>>()
                inflight[fullKey] = created
                createdDeferred = created
            }
        }

        if (existingDeferred != null) {
            return existingDeferred!!.await() as ApiResult<T>
        }

        val deferred = createdDeferred!!
        val result: ApiResult<T> = try {
            when (val fetched = fetcher()) {
                is ApiResult.Success -> {
                    mutex.withLock {
                        entries[fullKey] = CachedEntry(
                            userId = userId,
                            value = fetched.data,
                            fetchedAtMs = clockMs(),
                            ttlMs = ttlMs,
                        )
                    }
                    fetched
                }
                is ApiResult.Error -> {
                    if (!fetched.isUnauthorized && allowStaleOnError && staleFallback != null) {
                        ApiResult.Success(staleFallback!!.value)
                    } else {
                        fetched
                    }
                }
            }
        } finally {
            mutex.withLock {
                inflight.remove(fullKey)
            }
        }
        deferred.complete(result as ApiResult<Any>)
        return result
    }
}

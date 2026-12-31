package com.cropdoctor.ai

import com.cropdoctor.ai.core.cache.UserScopedCache
import com.cropdoctor.ai.core.network.ApiResult
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UserScopedCacheTest {

    @Test
    fun `cache hit within ttl avoids duplicate network calls and isolates users`() = runBlocking {
        var now = 1_000L
        val cache = UserScopedCache(clockMs = { now })
        var callsA = 0
        var callsB = 0

        val resA1 = cache.getOrFetch("farmer-A", "profile", ttlMs = 5_000L) {
            callsA++
            ApiResult.Success("Profile-A")
        }
        val resA2 = cache.getOrFetch("farmer-A", "profile", ttlMs = 5_000L) {
            callsA++
            ApiResult.Success("Profile-A-New")
        }
        val resB1 = cache.getOrFetch("farmer-B", "profile", ttlMs = 5_000L) {
            callsB++
            ApiResult.Success("Profile-B")
        }

        assertEquals("Profile-A", (resA1 as ApiResult.Success).data)
        assertEquals("Profile-A", (resA2 as ApiResult.Success).data)
        assertEquals("Profile-B", (resB1 as ApiResult.Success).data)
        assertEquals(1, callsA)
        assertEquals(1, callsB)

        // Expire TTL -> refetches
        now += 6_000L
        val resA3 = cache.getOrFetch("farmer-A", "profile", ttlMs = 5_000L) {
            callsA++
            ApiResult.Success("Profile-A-Refreshed")
        }
        assertEquals("Profile-A-Refreshed", (resA3 as ApiResult.Success).data)
        assertEquals(2, callsA)

        // Clear on logout
        cache.clearAll()
        assertNull(cache.getEntry<String>("farmer-A", "profile"))
        assertNull(cache.getEntry<String>("farmer-B", "profile"))
    }

    @Test
    fun `concurrent requests deduplicate and network failure falls back to stale cache`() = runBlocking {
        var now = 1_000L
        val cache = UserScopedCache(clockMs = { now })
        var fetches = 0

        val concurrent = (1..3).map {
            async {
                cache.getOrFetch("farmer-A", "profile", ttlMs = 1_000L) {
                    fetches++
                    delay(20)
                    ApiResult.Success("Initial")
                }
            }
        }.awaitAll()

        assertEquals(1, fetches)
        assertTrue(concurrent.all { (it as ApiResult.Success).data == "Initial" })

        // Expire cache, simulate offline failure -> returns stale cached data
        now += 2_000L
        val fallback = cache.getOrFetch<String>("farmer-A", "profile", ttlMs = 1_000L, allowStaleOnError = true) {
            ApiResult.Error("No internet", isUnauthorized = false)
        }
        assertEquals("Initial", (fallback as ApiResult.Success).data)

        // Unauthorized error must NOT fall back to stale cache
        val unauth = cache.getOrFetch<String>("farmer-A", "profile", ttlMs = 1_000L, allowStaleOnError = true) {
            ApiResult.Error("Unauthorized", statusCode = 401, isUnauthorized = true)
        }
        assertTrue(unauth is ApiResult.Error && unauth.isUnauthorized)
    }
}

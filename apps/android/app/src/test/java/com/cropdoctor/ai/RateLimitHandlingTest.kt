package com.cropdoctor.ai

import com.cropdoctor.ai.core.cache.UserScopedCache
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import kotlinx.coroutines.runBlocking
import okhttp3.Headers
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response

class RateLimitHandlingTest {

    @Test
    fun `http 429 parses Retry-After and does not mark session unauthorized`() {
        val raw = okhttp3.Response.Builder()
            .code(429)
            .message("Too Many Requests")
            .protocol(okhttp3.Protocol.HTTP_1_1)
            .request(okhttp3.Request.Builder().url("https://farmer.refixer.in/api/v1/profile").build())
            .headers(Headers.headersOf("Retry-After", "15"))
            .build()

        val retrofitResp = Response.error<String>(
            """{"error":{"code":"RATE_LIMITED","message":"Rate limit exceeded. Retry in 15s."}}"""
                .toResponseBody("application/json".toMediaType()),
            raw,
        )
        val parsed = ErrorParser.fromThrowable(HttpException(retrofitResp))

        assertEquals(429, parsed.statusCode)
        assertFalse(parsed.isUnauthorized)
        assertEquals(15, parsed.retryAfterSeconds)
        assertEquals("Rate limit exceeded. Retry in 15s.", parsed.message)
    }

    @Test
    fun `429 response preserves cached farmer profile instead of clearing data`() = runBlocking {
        var now = 1_000L
        val cache = UserScopedCache(clockMs = { now })

        cache.getOrFetch("farmer-1", "profile", ttlMs = 5_000L) {
            ApiResult.Success("Suresh Patil")
        }

        // Advance past TTL and simulate 429 throttling -> cached data is preserved
        now += 10_000L
        val throttled = cache.getOrFetch<String>("farmer-1", "profile", ttlMs = 5_000L, allowStaleOnError = true) {
            ApiResult.Error(
                message = "Too many requests",
                statusCode = 429,
                isUnauthorized = false,
                retryAfterSeconds = 10,
            )
        }

        assertEquals("Suresh Patil", (throttled as ApiResult.Success).data)
    }
}

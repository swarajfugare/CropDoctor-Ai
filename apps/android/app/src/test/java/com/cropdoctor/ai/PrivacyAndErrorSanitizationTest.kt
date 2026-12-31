package com.cropdoctor.ai

import com.cropdoctor.ai.core.network.ErrorParser
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import java.net.SocketTimeoutException

class PrivacyAndErrorSanitizationTest {

    @Test
    fun `http 500 and timeout errors hide raw technical exceptions from farmers`() {
        val raw500 = okhttp3.Response.Builder()
            .code(500)
            .message("Internal Server Error")
            .protocol(okhttp3.Protocol.HTTP_1_1)
            .request(okhttp3.Request.Builder().url("https://farmer.refixer.in/api/v1/farms").build())
            .build()
        val res500 = ErrorParser.fromThrowable(
            HttpException(Response.error<String>("Internal stack trace".toResponseBody("text/plain".toMediaType()), raw500)),
        )
        assertFalse(res500.message.contains("500"))
        assertFalse(res500.message.contains("stack", ignoreCase = true))

        val timeoutRes = ErrorParser.fromThrowable(SocketTimeoutException("connect timed out at 10.0.0.1"))
        assertTrue(timeoutRes.isNetworkError)
        assertFalse(timeoutRes.message.contains("SocketTimeoutException"))
        assertFalse(timeoutRes.message.contains("10.0.0.1"))

        val unknownRes = ErrorParser.fromThrowable(IllegalStateException("NullPointerException at Repo.kt:42"))
        assertFalse(unknownRes.message.contains("NullPointerException"))
        assertFalse(unknownRes.message.contains("Repo.kt"))
    }
}

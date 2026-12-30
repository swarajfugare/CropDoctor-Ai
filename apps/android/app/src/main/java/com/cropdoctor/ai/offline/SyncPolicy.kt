package com.cropdoctor.ai.offline

import retrofit2.HttpException
import java.io.IOException

enum class SyncFailureClass {
    RETRYABLE,
    CONFLICT,
    AUTH_EXPIRED,
    PERMANENT_VALIDATION,
}

enum class CoalescedAction {
    ENQUEUE,
    KEEP_CREATE,
    CANCEL_BOTH,
    REPLACE_UPDATE,
    REPLACE_DELETE,
    NO_OP,
}

/**
 * Pure, testable policy rules for offline sync failure classification and
 * deterministic queue operation coalescing.
 */
object SyncPolicy {
    const val MAX_RETRIES = 8

    fun classifyFailure(httpCode: Int?, isNetworkError: Boolean): SyncFailureClass = when {
        isNetworkError -> SyncFailureClass.RETRYABLE
        httpCode == null -> SyncFailureClass.RETRYABLE
        httpCode == 401 -> SyncFailureClass.AUTH_EXPIRED
        httpCode == 409 -> SyncFailureClass.CONFLICT
        httpCode == 408 || httpCode == 429 || httpCode >= 500 -> SyncFailureClass.RETRYABLE
        httpCode in 400..499 -> SyncFailureClass.PERMANENT_VALIDATION
        else -> SyncFailureClass.RETRYABLE
    }

    fun classifyThrowable(t: Throwable): SyncFailureClass = when (t) {
        is HttpException -> classifyFailure(httpCode = t.code(), isNetworkError = false)
        is IOException -> SyncFailureClass.RETRYABLE
        else -> SyncFailureClass.RETRYABLE
    }

    fun coalesceOperation(existingOp: String?, incomingOp: String): CoalescedAction {
        val existing = existingOp?.uppercase()
        val incoming = incomingOp.uppercase()
        if (existing == null) return CoalescedAction.ENQUEUE
        return when (existing to incoming) {
            "CREATE" to "UPDATE" -> CoalescedAction.KEEP_CREATE
            "CREATE" to "DELETE" -> CoalescedAction.CANCEL_BOTH
            "UPDATE" to "UPDATE" -> CoalescedAction.REPLACE_UPDATE
            "UPDATE" to "DELETE" -> CoalescedAction.REPLACE_DELETE
            "DELETE" to "DELETE" -> CoalescedAction.NO_OP
            else -> CoalescedAction.ENQUEUE
        }
    }

    fun isNotFound(t: Throwable): Boolean = t is HttpException && t.code() == 404
}

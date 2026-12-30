package com.cropdoctor.ai.offline

import org.junit.Assert.assertEquals
import org.junit.Test

class SyncPolicyTest {

    @Test
    fun classifiesRetryableFailures() {
        assertEquals(SyncFailureClass.RETRYABLE, SyncPolicy.classifyFailure(null, isNetworkError = true))
        assertEquals(SyncFailureClass.RETRYABLE, SyncPolicy.classifyFailure(408, isNetworkError = false))
        assertEquals(SyncFailureClass.RETRYABLE, SyncPolicy.classifyFailure(429, isNetworkError = false))
        assertEquals(SyncFailureClass.RETRYABLE, SyncPolicy.classifyFailure(500, isNetworkError = false))
        assertEquals(SyncFailureClass.RETRYABLE, SyncPolicy.classifyFailure(503, isNetworkError = false))
    }

    @Test
    fun classifiesAuthConflictAndPermanentValidationFailures() {
        assertEquals(SyncFailureClass.AUTH_EXPIRED, SyncPolicy.classifyFailure(401, isNetworkError = false))
        assertEquals(SyncFailureClass.CONFLICT, SyncPolicy.classifyFailure(409, isNetworkError = false))
        assertEquals(SyncFailureClass.PERMANENT_VALIDATION, SyncPolicy.classifyFailure(400, isNetworkError = false))
        assertEquals(SyncFailureClass.PERMANENT_VALIDATION, SyncPolicy.classifyFailure(403, isNetworkError = false))
        assertEquals(SyncFailureClass.PERMANENT_VALIDATION, SyncPolicy.classifyFailure(422, isNetworkError = false))
    }

    @Test
    fun coalescesQueueOperationsDeterministically() {
        assertEquals(CoalescedAction.ENQUEUE, SyncPolicy.coalesceOperation(null, "CREATE"))
        assertEquals(CoalescedAction.KEEP_CREATE, SyncPolicy.coalesceOperation("CREATE", "UPDATE"))
        assertEquals(CoalescedAction.CANCEL_BOTH, SyncPolicy.coalesceOperation("CREATE", "DELETE"))
        assertEquals(CoalescedAction.REPLACE_UPDATE, SyncPolicy.coalesceOperation("UPDATE", "UPDATE"))
        assertEquals(CoalescedAction.REPLACE_DELETE, SyncPolicy.coalesceOperation("UPDATE", "DELETE"))
        assertEquals(CoalescedAction.NO_OP, SyncPolicy.coalesceOperation("DELETE", "DELETE"))
        assertEquals(CoalescedAction.CANCEL_BOTH, SyncPolicy.coalesceOperation("create", "delete"))
    }
}

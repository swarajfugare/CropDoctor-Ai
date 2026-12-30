package com.cropdoctor.ai

import com.cropdoctor.ai.notifications.NotificationPermissionHelper
import com.cropdoctor.ai.notifications.NotificationPermissionState
import org.junit.Assert.assertEquals
import org.junit.Test

class NotificationPermissionTest {
    @Test
    fun belowAndroid13IsAlwaysGranted() {
        assertEquals(
            NotificationPermissionState.GRANTED,
            NotificationPermissionHelper.resolveState(sdkInt = 31, isGranted = false, wasRequestedBefore = false),
        )
    }

    @Test
    fun android13PlusTransitionsProperly() {
        assertEquals(
            NotificationPermissionState.NOT_REQUESTED,
            NotificationPermissionHelper.resolveState(sdkInt = 33, isGranted = false, wasRequestedBefore = false),
        )
        assertEquals(
            NotificationPermissionState.DENIED,
            NotificationPermissionHelper.resolveState(sdkInt = 33, isGranted = false, wasRequestedBefore = true),
        )
        assertEquals(
            NotificationPermissionState.GRANTED,
            NotificationPermissionHelper.resolveState(sdkInt = 33, isGranted = true, wasRequestedBefore = true),
        )
    }
}

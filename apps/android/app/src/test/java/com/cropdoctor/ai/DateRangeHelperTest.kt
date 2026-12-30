package com.cropdoctor.ai

import com.cropdoctor.ai.reports.DateRangeHelper
import com.cropdoctor.ai.reports.ReportDatePreset
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DateRangeHelperTest {
    @Test
    fun rejectsEndDateBeforeStartDate() {
        assertFalse(DateRangeHelper.isValidRange("2026-12-30", "2026-12-01"))
        assertTrue(DateRangeHelper.isValidRange("2026-12-01", "2026-12-30"))
        assertTrue(DateRangeHelper.isValidRange("2026-12-15", "2026-12-15"))
        assertTrue(DateRangeHelper.isValidRange(null, null))
        assertFalse(DateRangeHelper.isValidRange("invalid-date", "2026-12-15"))
    }

    @Test
    fun presetsProduceValidRanges() {
        val r7 = DateRangeHelper.forPreset(ReportDatePreset.LAST_7_DAYS)
        assertNotNull(r7.dateFrom)
        assertNotNull(r7.dateTo)
        assertTrue(DateRangeHelper.isValidRange(r7.dateFrom, r7.dateTo))

        val r30 = DateRangeHelper.forPreset(ReportDatePreset.LAST_30_DAYS)
        assertTrue(DateRangeHelper.isValidRange(r30.dateFrom, r30.dateTo))

        val r90 = DateRangeHelper.forPreset(ReportDatePreset.LAST_90_DAYS)
        assertTrue(DateRangeHelper.isValidRange(r90.dateFrom, r90.dateTo))

        val all = DateRangeHelper.forPreset(ReportDatePreset.ALL_TIME)
        assertNull(all.dateFrom)
        assertNull(all.dateTo)
    }
}

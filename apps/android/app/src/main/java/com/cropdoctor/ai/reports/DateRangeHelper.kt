package com.cropdoctor.ai.reports

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

enum class ReportDatePreset {
    LAST_7_DAYS,
    LAST_30_DAYS,
    LAST_90_DAYS,
    ALL_TIME,
    CUSTOM,
}

data class DateRange(val dateFrom: String?, val dateTo: String?)

object DateRangeHelper {
    private val isoFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        isLenient = false
    }

    fun isValidRange(dateFrom: String?, dateTo: String?): Boolean {
        if (dateFrom.isNullOrBlank() || dateTo.isNullOrBlank()) return true
        return try {
            val start = isoFormat.parse(dateFrom.trim()) ?: return false
            val end = isoFormat.parse(dateTo.trim()) ?: return false
            !end.before(start)
        } catch (_: Exception) {
            false
        }
    }

    fun forPreset(preset: ReportDatePreset): DateRange {
        val cal = Calendar.getInstance()
        val today = isoFormat.format(cal.time)
        return when (preset) {
            ReportDatePreset.LAST_7_DAYS -> {
                cal.add(Calendar.DAY_OF_YEAR, -6)
                DateRange(isoFormat.format(cal.time), today)
            }
            ReportDatePreset.LAST_30_DAYS -> {
                cal.add(Calendar.DAY_OF_YEAR, -29)
                DateRange(isoFormat.format(cal.time), today)
            }
            ReportDatePreset.LAST_90_DAYS -> {
                cal.add(Calendar.DAY_OF_YEAR, -89)
                DateRange(isoFormat.format(cal.time), today)
            }
            ReportDatePreset.ALL_TIME, ReportDatePreset.CUSTOM -> DateRange(null, null)
        }
    }
}

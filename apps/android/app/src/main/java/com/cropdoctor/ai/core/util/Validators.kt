package com.cropdoctor.ai.core.util

object Validators {
    private val EMAIL_REGEX = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")
    private val DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun isValidEmail(value: String): Boolean = EMAIL_REGEX.matches(value.trim())

    fun isValidPassword(value: String): Boolean = value.length >= 6

    fun isValidNonNegativeDecimal(value: String): Boolean {
        val trimmed = value.trim()
        if (trimmed.isEmpty()) return true
        val parsed = trimmed.toDoubleOrNull() ?: return false
        return parsed >= 0.0 && parsed.isFinite()
    }

    fun isValidOptionalDate(value: String): Boolean {
        val trimmed = value.trim()
        if (trimmed.isEmpty()) return true
        return DATE_REGEX.matches(trimmed)
    }

    fun isValidRequiredDate(value: String): Boolean = DATE_REGEX.matches(value.trim())
}

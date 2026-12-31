package com.cropdoctor.ai.core.util

object Validators {
    private val EMAIL_REGEX = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")
    private val DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun isValidEmail(value: String): Boolean = EMAIL_REGEX.matches(value.trim())

    fun isValidPassword(value: String): Boolean = value.length >= 6

    fun isValidNonNegativeDecimal(value: String): Boolean {
        val trimmed = value.trim().replace(',', '.')
        if (trimmed.isEmpty()) return true
        val parsed = trimmed.toDoubleOrNull() ?: return false
        return parsed >= 0.0 && parsed.isFinite()
    }

    fun parseDecimalOrNull(value: String): Double? {
        val trimmed = value.trim().replace(',', '.')
        if (trimmed.isEmpty()) return null
        return trimmed.toDoubleOrNull()?.takeIf { it >= 0.0 && it.isFinite() }
    }

    fun sanitizeDecimalInput(raw: String): String {
        val normalized = raw.replace(',', '.')
        val sb = StringBuilder(normalized.length)
        var hasDot = false
        for (ch in normalized) {
            if (ch.isDigit()) {
                sb.append(ch)
            } else if (ch == '.' && !hasDot) {
                if (sb.isEmpty()) sb.append('0')
                sb.append('.')
                hasDot = true
            }
        }
        return sb.toString()
    }

    fun isValidOptionalDate(value: String): Boolean {
        val trimmed = value.trim()
        if (trimmed.isEmpty()) return true
        return DATE_REGEX.matches(trimmed)
    }

    fun isValidRequiredDate(value: String): Boolean = DATE_REGEX.matches(value.trim())
}

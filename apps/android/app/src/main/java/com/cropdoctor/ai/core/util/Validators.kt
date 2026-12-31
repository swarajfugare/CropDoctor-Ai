package com.cropdoctor.ai.core.util

object Validators {
    private val EMAIL_REGEX = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")
    private val DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun normalizeEmail(value: String): String = value.trim().lowercase()

    fun isValidEmail(value: String): Boolean = EMAIL_REGEX.matches(normalizeEmail(value))

    fun isValidPassword(value: String): Boolean = value.isNotBlank() && value.length in 6..128

    fun isValidOtp(raw: String): Boolean {
        val trimmed = raw.trim()
        return trimmed.length == 6 && trimmed.all { it.isDigit() }
    }

    fun normalizeMobileNumber(raw: String): String? {
        val cleaned = raw.trim().replace(Regex("[\\s\\-().]"), "")
        if (cleaned.isEmpty()) return null
        val digitsOnly = cleaned.removePrefix("+")
        if (!digitsOnly.all { it.isDigit() }) return null

        // India default (+91): 10 digits starting with 6-9, with optional 0 / 91 / +91 prefix
        val tenDigit = when {
            cleaned.startsWith("+91") && digitsOnly.length == 12 -> digitsOnly.substring(2)
            !cleaned.startsWith("+") && digitsOnly.length == 12 && digitsOnly.startsWith("91") -> digitsOnly.substring(2)
            !cleaned.startsWith("+") && digitsOnly.length == 11 && digitsOnly.startsWith("0") -> digitsOnly.substring(1)
            !cleaned.startsWith("+") && digitsOnly.length == 10 -> digitsOnly
            else -> null
        }
        if (tenDigit != null) {
            return if (tenDigit.firstOrNull() in '6'..'9') "+91$tenDigit" else null
        }

        // Other international E.164 numbers explicitly prefixed with '+'
        if (cleaned.startsWith("+") && digitsOnly.length in 10..15) {
            return "+$digitsOnly"
        }
        return null
    }

    fun isValidMobileNumber(raw: String): Boolean = normalizeMobileNumber(raw) != null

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

package com.cropdoctor.ai

import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.domain.model.AppLanguage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ValidatorsTest {
    @Test
    fun emailValidation() {
        assertTrue(Validators.isValidEmail("farmer@example.com"))
        assertFalse(Validators.isValidEmail("not-an-email"))
        assertFalse(Validators.isValidEmail(""))
    }

    @Test
    fun passwordValidation() {
        assertTrue(Validators.isValidPassword("Secret123"))
        assertFalse(Validators.isValidPassword("123"))
    }

    @Test
    fun decimalAndDateValidation() {
        assertTrue(Validators.isValidNonNegativeDecimal(""))
        assertTrue(Validators.isValidNonNegativeDecimal("3.75"))
        assertFalse(Validators.isValidNonNegativeDecimal("-2.5"))
        assertFalse(Validators.isValidNonNegativeDecimal("abc"))

        assertTrue(Validators.isValidOptionalDate(""))
        assertTrue(Validators.isValidOptionalDate("2026-12-30"))
        assertFalse(Validators.isValidOptionalDate("30-12-2026"))
    }

    @Test
    fun appLanguageFallback() {
        assertEquals(AppLanguage.HINDI, AppLanguage.fromCode("hi"))
        assertEquals(AppLanguage.MARATHI, AppLanguage.fromCode("mr"))
        assertEquals(AppLanguage.ENGLISH, AppLanguage.fromCode("fr"))
    }
}

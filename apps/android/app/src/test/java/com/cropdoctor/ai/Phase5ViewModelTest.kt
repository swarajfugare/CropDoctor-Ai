package com.cropdoctor.ai.reports

import com.cropdoctor.ai.core.util.Validators
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class Phase5ViewModelTest {

    @Test
    fun diaryAndExpenseInputValidationWorks() {
        assertTrue(Validators.isValidRequiredDate("2026-12-30"))
        assertFalse(Validators.isValidRequiredDate(""))
        assertFalse(Validators.isValidRequiredDate("30-12-2026"))
        assertFalse(Validators.isValidRequiredDate("invalid"))

        assertTrue(Validators.isValidNonNegativeDecimal("125.50"))
        assertFalse(Validators.isValidNonNegativeDecimal("-1.0"))
        assertFalse(Validators.isValidNonNegativeDecimal("abc"))
    }
}

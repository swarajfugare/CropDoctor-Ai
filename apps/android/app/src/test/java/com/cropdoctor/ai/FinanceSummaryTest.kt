package com.cropdoctor.ai

import com.cropdoctor.ai.domain.model.CropProfitabilityItem
import com.cropdoctor.ai.domain.model.FinanceSummary
import org.junit.Assert.assertEquals
import org.junit.Test

class FinanceSummaryTest {
    @Test
    fun `finance summary preserves net balance and crop profitability`() {
        val summary = FinanceSummary(
            totalIncome = 4500.0,
            totalExpenses = 2000.0,
            netBalance = 2500.0,
            currency = "INR",
            cropProfitability = listOf(
                CropProfitabilityItem(
                    cropName = "Tomato",
                    income = 4500.0,
                    expenses = 2000.0,
                    netProfit = 2500.0,
                ),
            ),
        )
        assertEquals(2500.0, summary.netBalance, 0.001)
        assertEquals("Tomato", summary.cropProfitability.first().cropName)
    }
}

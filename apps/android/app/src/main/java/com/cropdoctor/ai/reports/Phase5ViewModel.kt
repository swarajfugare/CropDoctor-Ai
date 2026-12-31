package com.cropdoctor.ai.reports

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.repository.Phase5Repository
import com.cropdoctor.ai.domain.model.AdvisoryItem
import com.cropdoctor.ai.domain.model.AnnouncementItem
import com.cropdoctor.ai.domain.model.CalendarEventItem
import com.cropdoctor.ai.domain.model.CropHealthTimeline
import com.cropdoctor.ai.domain.model.DiaryEntryItem
import com.cropdoctor.ai.domain.model.ExpenseItem
import com.cropdoctor.ai.domain.model.FinanceSummary
import com.cropdoctor.ai.domain.model.FollowUpItem
import com.cropdoctor.ai.domain.model.IntelligenceOverview
import com.cropdoctor.ai.domain.model.ReportsOverview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class Phase5UiState(
    val isLoading: Boolean = false,
    val overview: ReportsOverview? = null,
    val intelligence: IntelligenceOverview? = null,
    val financeSummary: FinanceSummary? = null,
    val calendarEvents: List<CalendarEventItem> = emptyList(),
    val timeline: CropHealthTimeline? = null,
    val advisories: List<AdvisoryItem> = emptyList(),
    val announcements: List<AnnouncementItem> = emptyList(),
    val followUps: List<FollowUpItem> = emptyList(),
    val diaryEntries: List<DiaryEntryItem> = emptyList(),
    val expenses: List<ExpenseItem> = emptyList(),
    val errorMessage: String? = null,
    val infoMessage: String? = null,
)

class Phase5ViewModel(
    private val repo: Phase5Repository,
    private val onUnauthorized: () -> Unit,
) : ViewModel() {

    private val _uiState = MutableStateFlow(Phase5UiState())
    val uiState: StateFlow<Phase5UiState> = _uiState.asStateFlow()

    private var activeLanguage: String = "en"
    private var activeDateFrom: String? = null
    private var activeDateTo: String? = null

    fun loadAll(language: String = activeLanguage, dateFrom: String? = activeDateFrom, dateTo: String? = activeDateTo) {
        activeLanguage = language
        activeDateFrom = dateFrom
        activeDateTo = dateTo
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            val ov = repo.getOverview(dateFrom, dateTo)
            val intel = repo.getIntelligence()
            val fin = repo.getFinanceSummary(dateFrom, dateTo)
            val cal = repo.getCalendarEvents(dateFrom, dateTo)
            val adv = repo.listAdvisories(language)
            val ann = repo.listPublicAnnouncements(language)
            val fu = repo.listFollowUps()
            val dr = repo.listDiary()
            val ex = repo.listExpenses()

            val firstErr = listOf(ov, adv, fu, dr, ex).filterIsInstance<ApiResult.Error>().firstOrNull()
            if (firstErr?.isUnauthorized == true) {
                onUnauthorized()
                return@launch
            }
            _uiState.update {
                it.copy(
                    isLoading = false,
                    overview = (ov as? ApiResult.Success)?.data ?: it.overview,
                    intelligence = (intel as? ApiResult.Success)?.data ?: it.intelligence,
                    financeSummary = (fin as? ApiResult.Success)?.data ?: it.financeSummary,
                    calendarEvents = (cal as? ApiResult.Success)?.data ?: it.calendarEvents,
                    advisories = (adv as? ApiResult.Success)?.data ?: it.advisories,
                    announcements = (ann as? ApiResult.Success)?.data ?: it.announcements,
                    followUps = (fu as? ApiResult.Success)?.data ?: it.followUps,
                    diaryEntries = (dr as? ApiResult.Success)?.data ?: it.diaryEntries,
                    expenses = (ex as? ApiResult.Success)?.data ?: it.expenses,
                    errorMessage = firstErr?.message,
                )
            }
        }
    }

    fun loadCropTimeline(cropId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            when (val res = repo.getCropTimeline(cropId)) {
                is ApiResult.Success -> _uiState.update { it.copy(isLoading = false, timeline = res.data) }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isLoading = false, errorMessage = res.message) }
                }
            }
        }
    }

    fun addDiary(farmId: String, activity: String, date: String, notes: String?, onDone: () -> Unit) {
        if (activity.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Activity is required.") }
            return
        }
        if (!Validators.isValidRequiredDate(date)) {
            _uiState.update { it.copy(errorMessage = "Date must use YYYY-MM-DD format.") }
            return
        }
        viewModelScope.launch {
            when (val res = repo.createDiary(farmId, activity.trim(), date.trim(), notes?.trim()?.ifBlank { null })) {
                is ApiResult.Success -> {
                    _uiState.update { it.copy(infoMessage = "Diary entry saved.") }
                    loadAll()
                    onDone()
                }
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun deleteDiary(id: String) {
        viewModelScope.launch {
            when (val res = repo.deleteDiary(id)) {
                is ApiResult.Success -> loadAll()
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun addExpense(farmId: String, category: String, amount: Double, date: String, notes: String?, onDone: () -> Unit) {
        if (category.trim().isEmpty() || amount <= 0.0) {
            _uiState.update { it.copy(errorMessage = "Valid category and positive amount are required.") }
            return
        }
        if (!Validators.isValidRequiredDate(date)) {
            _uiState.update { it.copy(errorMessage = "Date must use YYYY-MM-DD format.") }
            return
        }
        viewModelScope.launch {
            when (val res = repo.createExpense(farmId, category.trim(), amount, date.trim(), notes?.trim()?.ifBlank { null })) {
                is ApiResult.Success -> {
                    _uiState.update { it.copy(infoMessage = "Expense recorded.") }
                    loadAll()
                    onDone()
                }
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun deleteExpense(id: String) {
        viewModelScope.launch {
            when (val res = repo.deleteExpense(id)) {
                is ApiResult.Success -> loadAll()
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun markFollowUpResolved(id: String) {
        viewModelScope.launch {
            when (val res = repo.updateFollowUpStatus(id, "resolved")) {
                is ApiResult.Success -> loadAll()
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    private fun handleError(err: ApiResult.Error) {
        if (err.isUnauthorized) onUnauthorized()
        else _uiState.update { it.copy(errorMessage = err.message) }
    }
}

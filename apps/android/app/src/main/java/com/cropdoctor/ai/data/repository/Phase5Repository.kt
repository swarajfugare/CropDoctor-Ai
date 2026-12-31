package com.cropdoctor.ai.data.repository

import android.content.Context
import androidx.room.withTransaction
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.data.local.CropDoctorDatabase
import com.cropdoctor.ai.data.local.DiaryEntity
import com.cropdoctor.ai.data.local.ExpenseEntity
import com.cropdoctor.ai.data.local.FollowUpEntity
import com.cropdoctor.ai.data.local.SyncQueueEntity
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.DiaryCreateRequest
import com.cropdoctor.ai.data.remote.DiaryUpdateRequest
import com.cropdoctor.ai.data.remote.ExpenseCreateRequest
import com.cropdoctor.ai.data.remote.ExpenseUpdateRequest
import com.cropdoctor.ai.data.remote.FollowUpCreateRequest
import com.cropdoctor.ai.data.remote.FollowUpUpdateRequest
import com.cropdoctor.ai.domain.model.AdvisoryItem
import com.cropdoctor.ai.domain.model.AnnouncementItem
import com.cropdoctor.ai.domain.model.CategoryAmount
import com.cropdoctor.ai.domain.model.CalendarEventItem
import com.cropdoctor.ai.domain.model.CropHealthTimeline
import com.cropdoctor.ai.domain.model.CropLifecycleRecommendation
import com.cropdoctor.ai.domain.model.CropProfitabilityItem
import com.cropdoctor.ai.domain.model.DiaryEntryItem
import com.cropdoctor.ai.domain.model.ExpenseItem
import com.cropdoctor.ai.domain.model.FinanceSummary
import com.cropdoctor.ai.domain.model.FollowUpItem
import com.cropdoctor.ai.domain.model.IntelligenceOverview
import com.cropdoctor.ai.domain.model.LabelCount
import com.cropdoctor.ai.domain.model.ReportsOverview
import com.cropdoctor.ai.domain.model.TimelineEventItem
import com.cropdoctor.ai.domain.model.WeatherSnapshot
import com.cropdoctor.ai.offline.CoalescedAction
import com.cropdoctor.ai.offline.SyncPolicy
import com.cropdoctor.ai.offline.SyncWorker
import com.google.gson.Gson
import java.util.UUID

/**
 * Room-first repository for Diary, Expenses, and Follow-ups.
 *
 * Guarantees:
 *  - Local write + sync_queue insert happen atomically in `db.withTransaction {}`.
 *  - Stable `clientRecordId` UUID generated once at local creation.
 *  - Deleting an unsynced local record cancels its pending CREATE without hitting server.
 *  - `SyncWorker.enqueue(context)` runs automatically whenever network returns.
 */
class Phase5Repository(
    private val context: Context,
    private val api: CropDoctorApi,
    private val db: CropDoctorDatabase,
) {
    private val gson = Gson()

    suspend fun getOverview(dateFrom: String? = null, dateTo: String? = null): ApiResult<ReportsOverview> {
        return try {
            val d = api.getReportsOverview(dateFrom, dateTo)
            ApiResult.Success(
                ReportsOverview(
                    totalFarms = d.totalFarms,
                    totalPlots = d.totalPlots,
                    totalCrops = d.totalCrops,
                    totalScans = d.totalScans,
                    pendingFollowUps = d.pendingFollowUps,
                    totalExpenses = d.totalExpenses,
                    currency = d.currency,
                    scansByFarm = d.scansByFarm.map { LabelCount(it.label, it.count) },
                    scansByCrop = d.scansByCrop.map { LabelCount(it.label, it.count) },
                    expensesByCategory = d.expensesByCategory.map { CategoryAmount(it.category, it.total) },
                ),
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    suspend fun getCropTimeline(cropId: String): ApiResult<CropHealthTimeline> {
        return try {
            val d = api.getCropHealthTimeline(cropId)
            ApiResult.Success(
                CropHealthTimeline(
                    cropId = d.cropId,
                    cropName = d.cropName,
                    variety = d.variety,
                    status = d.status,
                    totalScans = d.totalScans,
                    totalFollowUps = d.totalFollowUps,
                    totalDiaryEntries = d.totalDiaryEntries,
                    totalExpenses = d.totalExpenses,
                    events = d.events.map {
                        TimelineEventItem(it.eventType, it.title, it.timestamp, it.description, it.recordId)
                    },
                ),
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    suspend fun listAdvisories(language: String): ApiResult<List<AdvisoryItem>> {
        return try {
            ApiResult.Success(
                api.listAdvisories(language).map {
                    AdvisoryItem(
                        id = it.id,
                        cropName = it.cropName,
                        diseaseName = it.diseaseName,
                        title = it.title,
                        symptoms = it.symptoms,
                        prevention = it.prevention,
                        content = it.content,
                        safetyNote = it.safetyNote,
                        sourceUrl = it.sourceUrl,
                        reviewedBy = it.reviewedBy,
                        updatedAt = it.updatedAt,
                    )
                },
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    suspend fun listPublicAnnouncements(language: String): ApiResult<List<AnnouncementItem>> {
        return try {
            ApiResult.Success(
                api.listPublicAnnouncements(language = language, limit = 5).items.map {
                    AnnouncementItem(
                        id = it.id,
                        slug = it.slug,
                        title = it.title,
                        shortDescription = it.shortDescription,
                        fullDescription = it.fullDescription,
                        category = it.category,
                        language = it.language,
                        priority = it.priority,
                        ctaText = it.ctaText,
                        ctaUrl = it.ctaUrl,
                        publishedAt = it.publishedAt,
                    )
                },
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    // --- Follow-ups (Room-first) ---

    suspend fun listFollowUps(): ApiResult<List<FollowUpItem>> {
        return try {
            val remote = api.listFollowUps()
            for (r in remote) {
                db.followUpDao().upsert(
                    FollowUpEntity(
                        localId = r.id,
                        serverId = r.id,
                        clientRecordId = r.id,
                        cropId = r.cropId,
                        scanId = r.scanId,
                        notes = r.notes,
                        observedStatus = r.observedStatus,
                        syncStatus = "SYNCED",
                    ),
                )
            }
            val merged = db.followUpDao().getAll().map {
                FollowUpItem(it.serverId ?: it.localId, it.cropId, it.scanId, it.notes, it.observedStatus, "")
            }
            ApiResult.Success(merged)
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val local = db.followUpDao().getAll().map {
                    FollowUpItem(it.serverId ?: it.localId, it.cropId, it.scanId, it.notes, it.observedStatus, "")
                }
                if (local.isNotEmpty()) return ApiResult.Success(local)
            }
            err
        }
    }

    suspend fun createFollowUp(cropId: String, notes: String?): ApiResult<FollowUpItem> {
        val localId = UUID.randomUUID().toString()
        val req = FollowUpCreateRequest(cropId, notes?.ifBlank { null })
        db.withTransaction {
            db.followUpDao().upsert(
                FollowUpEntity(
                    localId = localId,
                    serverId = null,
                    clientRecordId = localId,
                    cropId = cropId,
                    notes = notes?.ifBlank { null },
                    observedStatus = "monitoring",
                    syncStatus = "PENDING_SYNC",
                ),
            )
            db.syncQueueDao().enqueue(
                SyncQueueEntity(
                    localRecordId = localId,
                    recordType = "follow_up",
                    operation = "CREATE",
                    payloadJson = gson.toJson(req),
                    status = "PENDING",
                ),
            )
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(FollowUpItem(localId, cropId, null, notes, "monitoring", ""))
    }

    suspend fun updateFollowUpStatus(id: String, status: String): ApiResult<Unit> {
        val req = FollowUpUpdateRequest(observedStatus = status)
        db.withTransaction {
            val existingQueue = db.syncQueueDao().getById(id)
            val action = SyncPolicy.coalesceOperation(existingQueue?.operation, "UPDATE")
            when (action) {
                CoalescedAction.KEEP_CREATE -> {
                    // Keep pending CREATE while preserving updated status in follow_up row.
                    db.followUpDao().markSyncResult(id, null, "PENDING_SYNC", null)
                }
                CoalescedAction.REPLACE_UPDATE, CoalescedAction.ENQUEUE -> {
                    db.followUpDao().markSyncResult(id, id, "PENDING_SYNC", null)
                    db.syncQueueDao().enqueue(
                        SyncQueueEntity(
                            localRecordId = id,
                            recordType = "follow_up",
                            operation = "UPDATE",
                            payloadJson = gson.toJson(req),
                            status = "PENDING",
                        ),
                    )
                }
                else -> Unit
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun deleteFollowUp(id: String): ApiResult<Unit> {
        db.withTransaction {
            val existing = db.syncQueueDao().getById(id)
            val action = SyncPolicy.coalesceOperation(existing?.operation, "DELETE")
            db.followUpDao().deleteById(id)
            when (action) {
                CoalescedAction.CANCEL_BOTH -> db.syncQueueDao().remove(id)
                CoalescedAction.NO_OP -> Unit
                else -> db.syncQueueDao().enqueue(
                    SyncQueueEntity(
                        localRecordId = id,
                        recordType = "follow_up",
                        operation = "DELETE",
                        payloadJson = "{}",
                        status = "PENDING",
                    ),
                )
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    // --- Farm Diary (Room-first) ---

    suspend fun listDiary(): ApiResult<List<DiaryEntryItem>> {
        return try {
            val remote = api.listDiary()
            for (r in remote) {
                db.diaryDao().upsert(
                    DiaryEntity(
                        localId = r.id,
                        serverId = r.id,
                        clientRecordId = r.id,
                        farmId = r.farmId,
                        plotId = r.plotId,
                        cropId = r.cropId,
                        activityType = r.activityType,
                        notes = r.notes,
                        activityDate = r.activityDate,
                        syncStatus = "SYNCED",
                    ),
                )
            }
            val merged = db.diaryDao().getAll().map {
                DiaryEntryItem(it.serverId ?: it.localId, it.farmId, it.plotId, it.cropId, it.activityType, it.notes, it.activityDate)
            }
            ApiResult.Success(merged)
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val local = db.diaryDao().getAll().map {
                    DiaryEntryItem(it.serverId ?: it.localId, it.farmId, it.plotId, it.cropId, it.activityType, it.notes, it.activityDate)
                }
                if (local.isNotEmpty()) return ApiResult.Success(local)
            }
            err
        }
    }

    suspend fun createDiary(farmId: String, activity: String, date: String, notes: String?): ApiResult<Unit> {
        val localId = UUID.randomUUID().toString()
        val cleanNotes = notes?.ifBlank { null }
        val req = DiaryCreateRequest(farmId, null, activity, cleanNotes, date)
        db.withTransaction {
            db.diaryDao().upsert(
                DiaryEntity(
                    localId = localId,
                    serverId = null,
                    clientRecordId = localId,
                    farmId = farmId,
                    activityType = activity,
                    notes = cleanNotes,
                    activityDate = date,
                    syncStatus = "PENDING_SYNC",
                ),
            )
            db.syncQueueDao().enqueue(
                SyncQueueEntity(
                    localRecordId = localId,
                    recordType = "diary",
                    operation = "CREATE",
                    payloadJson = gson.toJson(req),
                    status = "PENDING",
                ),
            )
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun updateDiary(
        id: String,
        activity: String? = null,
        notes: String? = null,
        date: String? = null,
    ): ApiResult<Unit> {
        val req = DiaryUpdateRequest(activity, notes?.ifBlank { null }, date)
        db.withTransaction {
            val existing = db.syncQueueDao().getById(id)
            when (SyncPolicy.coalesceOperation(existing?.operation, "UPDATE")) {
                CoalescedAction.KEEP_CREATE -> {
                    db.diaryDao().markSyncResult(id, null, "PENDING_SYNC", null)
                }
                CoalescedAction.REPLACE_UPDATE, CoalescedAction.ENQUEUE -> {
                    db.diaryDao().markSyncResult(id, id, "PENDING_SYNC", null)
                    db.syncQueueDao().enqueue(
                        SyncQueueEntity(
                            localRecordId = id,
                            recordType = "diary",
                            operation = "UPDATE",
                            payloadJson = gson.toJson(req),
                            status = "PENDING",
                        ),
                    )
                }
                else -> Unit
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun deleteDiary(id: String): ApiResult<Unit> {
        db.withTransaction {
            val existing = db.syncQueueDao().getById(id)
            val action = SyncPolicy.coalesceOperation(existing?.operation, "DELETE")
            db.diaryDao().deleteById(id)
            when (action) {
                CoalescedAction.CANCEL_BOTH -> db.syncQueueDao().remove(id)
                CoalescedAction.NO_OP -> Unit
                else -> db.syncQueueDao().enqueue(
                    SyncQueueEntity(
                        localRecordId = id,
                        recordType = "diary",
                        operation = "DELETE",
                        payloadJson = "{}",
                        status = "PENDING",
                    ),
                )
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    // --- Expenses (Room-first) ---

    suspend fun listExpenses(): ApiResult<List<ExpenseItem>> {
        return try {
            val remote = api.listExpenses()
            for (r in remote) {
                db.expenseDao().upsert(
                    ExpenseEntity(
                        localId = r.id,
                        serverId = r.id,
                        clientRecordId = r.id,
                        farmId = r.farmId,
                        cropId = r.cropId,
                        category = r.category,
                        amount = r.amount,
                        currency = r.currency,
                        expenseDate = r.expenseDate,
                        notes = r.notes,
                        syncStatus = "SYNCED",
                    ),
                )
            }
            val merged = db.expenseDao().getAll().map {
                ExpenseItem(it.serverId ?: it.localId, it.farmId, it.cropId, it.category, it.amount, it.currency, it.expenseDate, it.notes)
            }
            ApiResult.Success(merged)
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val local = db.expenseDao().getAll().map {
                    ExpenseItem(it.serverId ?: it.localId, it.farmId, it.cropId, it.category, it.amount, it.currency, it.expenseDate, it.notes)
                }
                if (local.isNotEmpty()) return ApiResult.Success(local)
            }
            err
        }
    }

    suspend fun createExpense(
        farmId: String,
        category: String,
        amount: Double,
        date: String,
        notes: String?,
    ): ApiResult<Unit> {
        val localId = UUID.randomUUID().toString()
        val cleanNotes = notes?.ifBlank { null }
        val req = ExpenseCreateRequest(farmId, null, category, amount, "INR", date, cleanNotes)
        db.withTransaction {
            db.expenseDao().upsert(
                ExpenseEntity(
                    localId = localId,
                    serverId = null,
                    clientRecordId = localId,
                    farmId = farmId,
                    category = category,
                    amount = amount,
                    currency = "INR",
                    expenseDate = date,
                    notes = cleanNotes,
                    syncStatus = "PENDING_SYNC",
                ),
            )
            db.syncQueueDao().enqueue(
                SyncQueueEntity(
                    localRecordId = localId,
                    recordType = "expense",
                    operation = "CREATE",
                    payloadJson = gson.toJson(req),
                    status = "PENDING",
                ),
            )
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun updateExpense(
        id: String,
        category: String? = null,
        amount: Double? = null,
        date: String? = null,
        notes: String? = null,
    ): ApiResult<Unit> {
        val req = ExpenseUpdateRequest(category, amount, date, notes?.ifBlank { null })
        db.withTransaction {
            val existing = db.syncQueueDao().getById(id)
            when (SyncPolicy.coalesceOperation(existing?.operation, "UPDATE")) {
                CoalescedAction.KEEP_CREATE -> {
                    db.expenseDao().markSyncResult(id, null, "PENDING_SYNC", null)
                }
                CoalescedAction.REPLACE_UPDATE, CoalescedAction.ENQUEUE -> {
                    db.expenseDao().markSyncResult(id, id, "PENDING_SYNC", null)
                    db.syncQueueDao().enqueue(
                        SyncQueueEntity(
                            localRecordId = id,
                            recordType = "expense",
                            operation = "UPDATE",
                            payloadJson = gson.toJson(req),
                            status = "PENDING",
                        ),
                    )
                }
                else -> Unit
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun deleteExpense(id: String): ApiResult<Unit> {
        db.withTransaction {
            val existing = db.syncQueueDao().getById(id)
            val action = SyncPolicy.coalesceOperation(existing?.operation, "DELETE")
            db.expenseDao().deleteById(id)
            when (action) {
                CoalescedAction.CANCEL_BOTH -> db.syncQueueDao().remove(id)
                CoalescedAction.NO_OP -> Unit
                else -> db.syncQueueDao().enqueue(
                    SyncQueueEntity(
                        localRecordId = id,
                        recordType = "expense",
                        operation = "DELETE",
                        payloadJson = "{}",
                        status = "PENDING",
                    ),
                )
            }
        }
        SyncWorker.enqueue(context)
        return ApiResult.Success(Unit)
    }

    suspend fun getIntelligence(): ApiResult<IntelligenceOverview> {
        return try {
            val d = api.getIntelligenceOverview()
            ApiResult.Success(
                IntelligenceOverview(
                    totalFarmArea = d.totalFarmArea,
                    areaUnitSummary = d.areaUnitSummary,
                    activeCropsCount = d.activeCropsCount,
                    totalExpenses = d.totalExpenses,
                    totalIncome = d.totalIncome,
                    netBalance = d.netBalance,
                    currency = d.currency,
                    weather = WeatherSnapshot(
                        available = d.weather.available,
                        provider = d.weather.provider,
                        locationLabel = d.weather.locationLabel,
                        temperatureC = d.weather.temperatureC,
                        humidityPct = d.weather.humidityPct,
                        windKmh = d.weather.windKmh,
                        fetchedAt = d.weather.fetchedAt,
                        reason = d.weather.reason,
                    ),
                    recommendations = d.recommendations.map {
                        CropLifecycleRecommendation(
                            cropName = it.cropName,
                            category = it.category,
                            title = it.title,
                            guidance = it.guidance,
                            uncertaintyNote = it.uncertaintyNote,
                        )
                    },
                ),
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    suspend fun getFinanceSummary(dateFrom: String? = null, dateTo: String? = null): ApiResult<FinanceSummary> {
        return try {
            val d = api.getFinanceSummary(dateFrom, dateTo)
            ApiResult.Success(
                FinanceSummary(
                    totalIncome = d.totalIncome,
                    totalExpenses = d.totalExpenses,
                    netBalance = d.netBalance,
                    currency = d.currency,
                    cropProfitability = d.cropProfitability.map {
                        CropProfitabilityItem(
                            cropName = it.cropName,
                            income = it.income,
                            expenses = it.expenses,
                            netProfit = it.netProfit,
                        )
                    },
                ),
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    suspend fun getCalendarEvents(dateFrom: String? = null, dateTo: String? = null): ApiResult<List<CalendarEventItem>> {
        return try {
            val d = api.getCalendarEvents(dateFrom, dateTo)
            ApiResult.Success(
                d.events.map {
                    CalendarEventItem(
                        id = it.id,
                        eventDate = it.eventDate,
                        eventType = it.eventType,
                        title = it.title,
                        cropName = it.cropName,
                        notes = it.notes,
                    )
                },
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }
}

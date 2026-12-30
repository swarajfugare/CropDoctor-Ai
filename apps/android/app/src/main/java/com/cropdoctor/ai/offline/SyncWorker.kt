package com.cropdoctor.ai.offline

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.cropdoctor.ai.CropDoctorApp
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.remote.DiaryCreateRequest
import com.cropdoctor.ai.data.remote.DiaryUpdateRequest
import com.cropdoctor.ai.data.remote.ExpenseCreateRequest
import com.cropdoctor.ai.data.remote.ExpenseUpdateRequest
import com.cropdoctor.ai.data.remote.FollowUpCreateRequest
import com.cropdoctor.ai.data.remote.FollowUpUpdateRequest
import com.google.gson.Gson
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.concurrent.TimeUnit

/**
 * WorkManager background sync engine (Phase 7.2).
 *
 * Handles FIFO replay for:
 *  - diary:       CREATE | DELETE
 *  - expense:     CREATE | DELETE
 *  - follow_up:   CREATE | UPDATE | DELETE
 *  - scan_report: CREATE (preserves image file until server confirms upload)
 *
 * Failure classification via [SyncPolicy]:
 *  - RETRYABLE:            keep PENDING, retry with exponential backoff (up to MAX_RETRIES)
 *  - AUTH_EXPIRED:         keep PENDING, stop run until session restored
 *  - CONFLICT:             mark CONFLICT, preserve local data, do NOT retry blindly
 *  - PERMANENT_VALIDATION: mark FAILED, stop infinite retry loop
 */
class SyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    private val gson = Gson()

    private data class QueuedScanPayload(
        val local_image_path: String = "",
        val farm_id: String = "",
        val plot_id: String = "",
        val crop_id: String = "",
        val farmer_notes: String = "",
        val language: String = "en",
    )

    override suspend fun doWork(): Result {
        val app = applicationContext as? CropDoctorApp ?: return Result.failure()
        val container = app.container
        val session = container.authRepository.restoreSession() ?: return Result.retry()

        val queueDao = container.database.syncQueueDao()
        val pending = queueDao.getPendingItems()
        var shouldRetry = false

        for (item in pending) {
            if (item.retryCount >= SyncPolicy.MAX_RETRIES) {
                queueDao.updateStatus(
                    item.localRecordId,
                    "FAILED",
                    item.retryCount,
                    item.lastError ?: "Max retry limit reached",
                )
                continue
            }

            val op = item.operation.uppercase()
            queueDao.updateStatus(item.localRecordId, "SYNCING", item.retryCount, null)

            try {
                when (item.recordType) {
                    "diary" -> handleDiary(container, item.localRecordId, op, item.payloadJson)
                    "expense" -> handleExpense(container, item.localRecordId, op, item.payloadJson)
                    "follow_up" -> handleFollowUp(container, item.localRecordId, op, item.payloadJson)
                    "scan_report" -> handleScanUpload(container, item.localRecordId, item.payloadJson)
                    else -> {
                        queueDao.updateStatus(item.localRecordId, "FAILED", item.retryCount, "Unsupported recordType")
                        continue
                    }
                }
                queueDao.remove(item.localRecordId)
            } catch (t: Throwable) {
                if (op == "DELETE" && SyncPolicy.isNotFound(t)) {
                    // Idempotent delete: already gone on server.
                    queueDao.remove(item.localRecordId)
                    continue
                }
                when (SyncPolicy.classifyThrowable(t)) {
                    SyncFailureClass.AUTH_EXPIRED -> {
                        queueDao.updateStatus(item.localRecordId, "PENDING", item.retryCount, "Authentication required")
                        return Result.retry()
                    }
                    SyncFailureClass.CONFLICT -> {
                        queueDao.updateStatus(item.localRecordId, "CONFLICT", item.retryCount, t.message?.take(200))
                        markLocalStatus(container, item.recordType, item.localRecordId, "CONFLICT", t.message?.take(200))
                    }
                    SyncFailureClass.PERMANENT_VALIDATION -> {
                        queueDao.updateStatus(item.localRecordId, "FAILED", SyncPolicy.MAX_RETRIES, t.message?.take(200))
                        markLocalStatus(container, item.recordType, item.localRecordId, "SYNC_FAILED", t.message?.take(200))
                    }
                    SyncFailureClass.RETRYABLE -> {
                        queueDao.updateStatus(item.localRecordId, "PENDING", item.retryCount + 1, t.message?.take(200))
                        shouldRetry = true
                    }
                }
            }
        }

        val farmsRes = container.farmRepository.refreshFarms(session.userId)
        if (farmsRes is ApiResult.Error && farmsRes.isNetworkError) shouldRetry = true

        return if (shouldRetry) Result.retry() else Result.success()
    }

    private suspend fun handleDiary(
        container: com.cropdoctor.ai.core.di.AppContainer,
        localId: String,
        op: String,
        payloadJson: String,
    ) {
        when (op) {
            "CREATE" -> {
                val req = gson.fromJson(payloadJson, DiaryCreateRequest::class.java)
                val created = container.cropDoctorApi.createDiary(req)
                container.database.diaryDao().markSyncResult(localId, created.id, "SYNCED", null)
            }
            "UPDATE" -> {
                val req = gson.fromJson(payloadJson, DiaryUpdateRequest::class.java)
                container.cropDoctorApi.updateDiary(localId, req)
                container.database.diaryDao().markSyncResult(localId, localId, "SYNCED", null)
            }
            "DELETE" -> {
                val resp = container.cropDoctorApi.deleteDiary(localId)
                if (!resp.isSuccessful && resp.code() != 404) {
                    throw retrofit2.HttpException(resp)
                }
            }
        }
    }

    private suspend fun handleExpense(
        container: com.cropdoctor.ai.core.di.AppContainer,
        localId: String,
        op: String,
        payloadJson: String,
    ) {
        when (op) {
            "CREATE" -> {
                val req = gson.fromJson(payloadJson, ExpenseCreateRequest::class.java)
                val created = container.cropDoctorApi.createExpense(req)
                container.database.expenseDao().markSyncResult(localId, created.id, "SYNCED", null)
            }
            "UPDATE" -> {
                val req = gson.fromJson(payloadJson, ExpenseUpdateRequest::class.java)
                container.cropDoctorApi.updateExpense(localId, req)
                container.database.expenseDao().markSyncResult(localId, localId, "SYNCED", null)
            }
            "DELETE" -> {
                val resp = container.cropDoctorApi.deleteExpense(localId)
                if (!resp.isSuccessful && resp.code() != 404) {
                    throw retrofit2.HttpException(resp)
                }
            }
        }
    }

    private suspend fun handleFollowUp(
        container: com.cropdoctor.ai.core.di.AppContainer,
        localId: String,
        op: String,
        payloadJson: String,
    ) {
        when (op) {
            "CREATE" -> {
                val req = gson.fromJson(payloadJson, FollowUpCreateRequest::class.java)
                val created = container.cropDoctorApi.createFollowUp(req)
                container.database.followUpDao().markSyncResult(localId, created.id, "SYNCED", null)
            }
            "UPDATE" -> {
                val req = gson.fromJson(payloadJson, FollowUpUpdateRequest::class.java)
                container.cropDoctorApi.updateFollowUp(localId, req)
                container.database.followUpDao().markSyncResult(localId, localId, "SYNCED", null)
            }
            "DELETE" -> {
                val resp = container.cropDoctorApi.deleteFollowUp(localId)
                if (!resp.isSuccessful && resp.code() != 404) {
                    throw retrofit2.HttpException(resp)
                }
            }
        }
    }

    private suspend fun handleScanUpload(
        container: com.cropdoctor.ai.core.di.AppContainer,
        localId: String,
        payloadJson: String,
    ) {
        val payload = gson.fromJson(payloadJson, QueuedScanPayload::class.java)
        val file = File(payload.local_image_path)
        if (!file.isFile || file.length() == 0L) {
            // Permanent validation failure: local image is missing.
            container.database.syncQueueDao().updateStatus(
                localId,
                "FAILED",
                SyncPolicy.MAX_RETRIES,
                "Offline scan image file missing",
            )
            return
        }
        val fileBody = file.asRequestBody("image/jpeg".toMediaTypeOrNull())
        val part = MultipartBody.Part.createFormData("image", file.name, fileBody)
        val text = "text/plain".toMediaTypeOrNull()

        container.cropDoctorApi.analyzeScan(
            image = part,
            farmId = payload.farm_id.toRequestBody(text),
            plotId = payload.plot_id.ifBlank { null }?.toRequestBody(text),
            cropId = payload.crop_id.ifBlank { null }?.toRequestBody(text),
            clientRecordId = localId.toRequestBody(text),
            farmerNotes = payload.farmer_notes.ifBlank { null }?.toRequestBody(text),
            language = payload.language.ifBlank { "en" }.toRequestBody(text),
        )
        // Remove local copy ONLY after server confirms upload succeeded.
        runCatching { file.delete() }
    }

    private suspend fun markLocalStatus(
        container: com.cropdoctor.ai.core.di.AppContainer,
        recordType: String,
        localId: String,
        status: String,
        error: String?,
    ) {
        when (recordType) {
            "diary" -> container.database.diaryDao().markSyncResult(localId, null, status, error)
            "expense" -> container.database.expenseDao().markSyncResult(localId, null, status, error)
            "follow_up" -> container.database.followUpDao().markSyncResult(localId, null, status, error)
        }
    }

    companion object {
        private const val UNIQUE_WORK_NAME = "cropdoctor_background_sync"

        fun enqueue(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val request = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniqueWork(UNIQUE_WORK_NAME, ExistingWorkPolicy.KEEP, request)
        }
    }
}

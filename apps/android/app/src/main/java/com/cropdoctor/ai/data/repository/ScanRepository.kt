package com.cropdoctor.ai.data.repository

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.data.local.CachedScanDao
import com.cropdoctor.ai.data.local.CachedScanEntity
import com.cropdoctor.ai.data.local.SyncQueueDao
import com.cropdoctor.ai.data.local.SyncQueueEntity
import com.cropdoctor.ai.data.remote.ChecklistUpdateRequest
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.ScanChatRequest
import com.cropdoctor.ai.data.remote.ScanFeedbackRequest
import com.cropdoctor.ai.data.remote.ScanReportDto
import com.cropdoctor.ai.data.remote.ScanShareRequest
import com.cropdoctor.ai.domain.model.ChemicalGuidance
import com.cropdoctor.ai.domain.model.DetailedScanReport
import com.cropdoctor.ai.domain.model.DiseaseAdvisory
import com.cropdoctor.ai.domain.model.ImageQuality
import com.cropdoctor.ai.domain.model.NextActionPlan
import com.cropdoctor.ai.domain.model.ScanChatMessage
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.ScanShareInfo
import com.cropdoctor.ai.domain.model.ScanShareResult
import com.cropdoctor.ai.offline.SyncWorker
import com.google.gson.Gson
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

interface ScanRepository {
    suspend fun analyzeScan(
        imageUri: Uri,
        farmId: String,
        plotId: String?,
        cropId: String?,
        farmerNotes: String?,
        language: String,
        isOnline: Boolean,
    ): ApiResult<ScanReport>

    suspend fun queueOfflineScan(
        imageUri: Uri,
        farmId: String,
        plotId: String?,
        cropId: String?,
        farmerNotes: String?,
        language: String,
    ): String

    suspend fun listScans(
        farmId: String? = null,
        plotId: String? = null,
        cropId: String? = null,
        language: String = "en",
    ): ApiResult<List<ScanReport>>

    suspend fun getScan(scanId: String, language: String = "en"): ApiResult<ScanReport>

    suspend fun submitFeedback(scanId: String, feedbackType: String, comment: String?): ApiResult<Unit>

    suspend fun toggleChecklistItem(scanId: String, itemId: String, completed: Boolean): ApiResult<Map<String, Boolean>> =
        ApiResult.Error("Checklist update unsupported")

    suspend fun sendReportChatMessage(scanId: String, message: String, language: String): ApiResult<List<ScanChatMessage>> =
        ApiResult.Error("Chat unsupported")

    suspend fun createShareLink(scanId: String, language: String): ApiResult<ScanShareResult> =
        ApiResult.Error("Share unsupported")

    suspend fun revokeShareLink(scanId: String): ApiResult<Unit> =
        ApiResult.Error("Revoke unsupported")
}

class DefaultScanRepository(
    private val context: Context,
    private val api: CropDoctorApi,
    private val syncQueueDao: SyncQueueDao,
    private val cachedScanDao: CachedScanDao? = null,
    private val userIdProvider: () -> String = { "default" },
) : ScanRepository {
    private val gson = Gson()

    override suspend fun analyzeScan(
        imageUri: Uri,
        farmId: String,
        plotId: String?,
        cropId: String?,
        farmerNotes: String?,
        language: String,
        isOnline: Boolean,
    ): ApiResult<ScanReport> {
        if (!isOnline) {
            queueOfflineScan(imageUri, farmId, plotId, cropId, farmerNotes, language)
            return ApiResult.Error(
                message = "Saved offline — waiting to upload. AI screening requires internet.",
                isNetworkError = true,
            )
        }

        return try {
            val rawMime = context.contentResolver.getType(imageUri) ?: "image/jpeg"
            val rawBytes = context.contentResolver.openInputStream(imageUri)?.use { it.readBytes() }
                ?: return ApiResult.Error("Unable to read selected image.")
            val (bytes, mimeType) = prepareImageForUpload(rawBytes, rawMime)
            val fileBody = bytes.toRequestBody(mimeType.toMediaTypeOrNull())
            val ext = when {
                mimeType.contains("png") -> "png"
                mimeType.contains("webp") -> "webp"
                else -> "jpg"
            }
            val imagePart = MultipartBody.Part.createFormData("image", "leaf.$ext", fileBody)
            val textType = "text/plain".toMediaTypeOrNull()

            val dto = api.analyzeScan(
                image = imagePart,
                farmId = farmId.toRequestBody(textType),
                plotId = plotId?.toRequestBody(textType),
                cropId = cropId?.toRequestBody(textType),
                clientRecordId = UUID.randomUUID().toString().toRequestBody(textType),
                farmerNotes = farmerNotes?.trim()?.ifBlank { null }?.toRequestBody(textType),
                language = language.toRequestBody(textType),
            )
            ApiResult.Success(dto.toDomain())
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                queueOfflineScan(imageUri, farmId, plotId, cropId, farmerNotes, language)
                return ApiResult.Error(
                    message = "Network unavailable. Scan saved offline in pending queue.",
                    isNetworkError = true,
                )
            }
            err
        }
    }

    override suspend fun queueOfflineScan(
        imageUri: Uri,
        farmId: String,
        plotId: String?,
        cropId: String?,
        farmerNotes: String?,
        language: String,
    ): String {
        val localId = UUID.randomUUID().toString()
        val offlineDir = File(context.filesDir, "offline_scans").apply { mkdirs() }
        val localFile = File(offlineDir, "$localId.jpg")
        runCatching {
            context.contentResolver.openInputStream(imageUri)?.use { input ->
                FileOutputStream(localFile).use { output -> input.copyTo(output) }
            }
        }
        val payload = mapOf(
            "local_image_path" to localFile.absolutePath,
            "farm_id" to farmId,
            "plot_id" to (plotId ?: ""),
            "crop_id" to (cropId ?: ""),
            "farmer_notes" to (farmerNotes ?: ""),
            "language" to language,
        )
        syncQueueDao.enqueue(
            SyncQueueEntity(
                localRecordId = localId,
                recordType = "scan_report",
                operation = "CREATE",
                payloadJson = gson.toJson(payload),
                status = "PENDING",
            ),
        )
        SyncWorker.enqueue(context)
        return localId
    }

    private fun prepareImageForUpload(rawBytes: ByteArray, rawMime: String): Pair<ByteArray, String> {
        if (rawBytes.size <= 1_800_000) return rawBytes to rawMime
        val decoded = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size)
            ?: return rawBytes to rawMime
        val maxDim = 1600
        val w = decoded.width
        val h = decoded.height
        val scaled = if (w > maxDim || h > maxDim) {
            val ratio = maxDim.toFloat() / maxOf(w, h).toFloat()
            Bitmap.createScaledBitmap(
                decoded,
                (w * ratio).toInt().coerceAtLeast(1),
                (h * ratio).toInt().coerceAtLeast(1),
                true,
            )
        } else {
            decoded
        }
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
        if (scaled !== decoded) decoded.recycle()
        scaled.recycle()
        return out.toByteArray() to "image/jpeg"
    }

    override suspend fun listScans(
        farmId: String?,
        plotId: String?,
        cropId: String?,
        language: String,
    ): ApiResult<List<ScanReport>> {
        val uid = userIdProvider()
        return try {
            val fresh = api.listScans(farmId, plotId, cropId, language).map { it.toDomain() }
            if (uid != "anonymous" && uid != "default" && cachedScanDao != null) {
                cachedScanDao.upsertAll(
                    fresh.map { r ->
                        CachedScanEntity(
                            id = r.id,
                            ownerId = uid,
                            farmId = r.farmId,
                            payloadJson = gson.toJson(r),
                            createdAt = r.createdAt,
                        )
                    },
                )
            }
            ApiResult.Success(fresh)
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (!err.isUnauthorized && uid != "anonymous" && uid != "default" && cachedScanDao != null) {
                val cached = cachedScanDao.getByOwner(uid).mapNotNull { entity ->
                    runCatching { gson.fromJson(entity.payloadJson, ScanReport::class.java) }.getOrNull()
                }.filter { r ->
                    (farmId == null || r.farmId == farmId) &&
                        (plotId == null || r.plotId == plotId) &&
                        (cropId == null || r.cropId == cropId)
                }
                if (cached.isNotEmpty()) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun getScan(scanId: String, language: String): ApiResult<ScanReport> {
        val uid = userIdProvider()
        return try {
            val fresh = api.getScan(scanId, language).toDomain()
            if (uid != "anonymous" && uid != "default" && cachedScanDao != null) {
                cachedScanDao.upsertAll(
                    listOf(
                        CachedScanEntity(
                            id = fresh.id,
                            ownerId = uid,
                            farmId = fresh.farmId,
                            payloadJson = gson.toJson(fresh),
                            createdAt = fresh.createdAt,
                        ),
                    ),
                )
            }
            ApiResult.Success(fresh)
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (!err.isUnauthorized && uid != "anonymous" && uid != "default" && cachedScanDao != null) {
                val cached = cachedScanDao.getById(scanId, uid)?.let {
                    runCatching { gson.fromJson(it.payloadJson, ScanReport::class.java) }.getOrNull()
                }
                if (cached != null) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun submitFeedback(
        scanId: String,
        feedbackType: String,
        comment: String?,
    ): ApiResult<Unit> {
        return try {
            val resp = api.submitScanFeedback(scanId, ScanFeedbackRequest(feedbackType, comment))
            if (resp.isSuccessful) ApiResult.Success(Unit)
            else ApiResult.Error("Failed to send feedback (${resp.code()}).", resp.code(), resp.code() == 401)
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun toggleChecklistItem(
        scanId: String,
        itemId: String,
        completed: Boolean,
    ): ApiResult<Map<String, Boolean>> = try {
        val resp = api.updateScanChecklist(scanId, ChecklistUpdateRequest(itemId, completed))
        ApiResult.Success(resp.actionChecklist)
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun sendReportChatMessage(
        scanId: String,
        message: String,
        language: String,
    ): ApiResult<List<ScanChatMessage>> = try {
        val resp = api.sendScanChatMessage(scanId, ScanChatRequest(message, language))
        ApiResult.Success(
            resp.messages.map {
                ScanChatMessage(
                    id = it.id,
                    role = it.role,
                    message = it.message,
                    language = it.language,
                    createdAt = it.createdAt,
                )
            },
        )
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun createShareLink(
        scanId: String,
        language: String,
    ): ApiResult<ScanShareResult> = try {
        val resp = api.createScanShareLink(scanId, ScanShareRequest(language))
        ApiResult.Success(
            ScanShareResult(
                scanId = resp.scanId,
                shareUrl = resp.shareUrl,
                expiresAt = resp.expiresAt,
            ),
        )
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun revokeShareLink(scanId: String): ApiResult<Unit> = try {
        val resp = api.revokeScanShareLink(scanId)
        if (resp.isSuccessful) ApiResult.Success(Unit)
        else ApiResult.Error("Failed to revoke share link (${resp.code()}).", resp.code(), resp.code() == 401)
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    private fun ScanReportDto.toDomain(): ScanReport = ScanReport(
        id = id,
        farmId = farmId,
        plotId = plotId,
        cropId = cropId,
        cropName = cropName,
        predictedIssue = predictedIssue,
        confidence = confidence,
        isLowConfidence = isLowConfidence,
        modelReady = modelReady,
        modelVersion = modelVersion,
        reviewStatus = reviewStatus,
        limitations = limitations,
        farmerNotes = farmerNotes,
        signedImageUrl = signedImageUrl,
        quality = quality?.let {
            ImageQuality(
                isAcceptable = it.isAcceptable,
                width = it.width,
                height = it.height,
                blurScore = it.blurScore,
                meanBrightness = it.meanBrightness,
                vegetationRatio = it.vegetationRatio,
                issues = it.issues,
                guidance = it.guidance,
            )
        },
        advisory = advisory?.let {
            DiseaseAdvisory(
                cropName = it.cropName,
                diseaseName = it.diseaseName,
                symptoms = it.symptoms,
                prevention = it.prevention,
                advisory = it.advisory,
                safetyNote = it.safetyNote,
                sourceUrl = it.sourceUrl,
                reviewedBy = it.reviewedBy,
                reviewedAt = it.reviewedAt,
            )
        },
        createdAt = createdAt,
        detailedReport = detailedReport?.let { d ->
            DetailedScanReport(
                language = d.language,
                localizedTitle = d.localizedTitle,
                scientificName = d.scientificName,
                category = d.category,
                severityLevel = d.severityLevel,
                severityReason = d.severityReason,
                affectedPart = d.affectedPart,
                summary = d.summary,
                confidenceExplanation = d.confidenceExplanation,
                requiresExpertConfirmation = d.requiresExpertConfirmation,
                problemOverview = d.problemOverview,
                symptoms = d.symptoms,
                earlySigns = d.earlySigns,
                progressionSigns = d.progressionSigns,
                possibleCauses = d.possibleCauses,
                cropImpact = d.cropImpact,
                immediateActions = d.immediateActions,
                organicTreatments = d.organicTreatments,
                chemicalGuidance = d.chemicalGuidance?.let { c ->
                    ChemicalGuidance(
                        applicable = c.applicable,
                        note = c.note,
                        activeIngredient = c.activeIngredient,
                        purpose = c.purpose,
                        applicationMethod = c.applicationMethod,
                        safetyPrecautions = c.safetyPrecautions,
                        expertConsultationAdvice = c.expertConsultationAdvice,
                    )
                } ?: ChemicalGuidance(),
                nextActionPlan = d.nextActionPlan?.let { n ->
                    NextActionPlan(
                        immediate = n.immediate,
                        next3Days = n.next3Days,
                        next7Days = n.next7Days,
                        followUp = n.followUp,
                    )
                } ?: NextActionPlan(),
                safetyDisclaimer = d.safetyDisclaimer,
            )
        },
        actionChecklist = actionChecklist,
        chatHistory = chatHistory.map { m ->
            ScanChatMessage(
                id = m.id,
                role = m.role,
                message = m.message,
                language = m.language,
                createdAt = m.createdAt,
            )
        },
        shareInfo = shareInfo?.let { ScanShareInfo(it.active, it.expiresAt) } ?: ScanShareInfo(),
    )
}

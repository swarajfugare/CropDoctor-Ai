package com.cropdoctor.ai.scanner

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.content.FileProvider
import com.cropdoctor.ai.R
import com.cropdoctor.ai.domain.model.ScanReport
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object ScanShareImageGenerator {

    private const val WIDTH = 1080
    private const val HEIGHT = 1350

    suspend fun generateShareableImageUri(
        context: Context,
        report: ScanReport,
        shareUrl: String?,
    ): Uri? = withContext(Dispatchers.IO) {
        val cropPhoto = report.signedImageUrl
            ?.takeIf { it.isNotBlank() }
            ?.let { loadRemoteBitmap(it) }
        try {
            renderShareCard(context, report, shareUrl, cropPhoto)
        } finally {
            cropPhoto?.recycle()
        }
    }

    fun buildLocalizedShareText(
        context: Context,
        report: ScanReport,
        shareUrl: String?,
    ): String {
        val detail = report.detailedReport
        val title = detail?.localizedTitle?.takeIf { it.isNotBlank() }
            ?: if (report.isLowConfidence) context.getString(R.string.unable_to_identify)
            else report.predictedIssue.replace("_", " ")
        return buildString {
            append("CropDoctor AI — ")
            append(title)
            report.cropName?.takeIf { it.isNotBlank() }?.let { append(" ($it)") }
            detail?.severityLevel?.takeIf { it.isNotBlank() && it != "unknown" }?.let {
                append("\n${context.getString(R.string.report_severity_label)}: $it")
            }
            detail?.summary?.takeIf { it.isNotBlank() }?.let { append("\n\n$it") }
            val topActions = detail?.immediateActions?.take(2).orEmpty()
            if (topActions.isNotEmpty()) {
                append("\n\n${context.getString(R.string.report_share_recommended_actions)}:\n")
                topActions.forEach { append("• $it\n") }
            }
            val disclaimer = detail?.safetyDisclaimer?.takeIf { it.isNotBlank() } ?: report.limitations
            if (disclaimer.isNotBlank()) {
                append("\n$disclaimer")
            }
            shareUrl?.takeIf { it.isNotBlank() }?.let {
                append("\n\n${context.getString(R.string.report_share_full_link_prefix)}: $it")
            }
        }
    }

    private fun renderShareCard(
        context: Context,
        report: ScanReport,
        shareUrl: String?,
        cropPhoto: Bitmap?,
    ): Uri? = runCatching {
        val bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Soft nature background
        canvas.drawColor(Color.parseColor("#F4F8F4"))

        // Premium gradient header banner
        val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f,
                0f,
                WIDTH.toFloat(),
                210f,
                Color.parseColor("#14532D"),
                Color.parseColor("#166534"),
                Shader.TileMode.CLAMP,
            )
        }
        canvas.drawRect(0f, 0f, WIDTH.toFloat(), 204f, headerPaint)

        // Official logo inside crisp white circle
        val circlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        canvas.drawCircle(104f, 102f, 50f, circlePaint)
        BitmapFactory.decodeResource(context.resources, R.drawable.cropdoctor_brand_symbol)?.let { logoBmp ->
            val dst = RectF(66f, 64f, 142f, 140f)
            canvas.drawBitmap(logoBmp, null, dst, Paint(Paint.FILTER_BITMAP_FLAG))
            logoBmp.recycle()
        }

        val brandPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 42f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        canvas.drawText("CropDoctor AI", 176f, 90f, brandPaint)

        val headingSubPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#D1FAE5")
            textSize = 26f
        }
        drawBoundedText(
            canvas,
            context.getString(R.string.report_share_heading),
            headingSubPaint,
            176f,
            108f,
            WIDTH - 220,
            maxLines = 1,
        )

        val dateCropText = listOfNotNull(
            report.cropName?.takeIf { it.isNotBlank() },
            report.createdAt.take(10),
        ).joinToString("  •  ")
        val datePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#A7F3D0")
            textSize = 24f
        }
        drawBoundedText(canvas, dateCropText, datePaint, 176f, 146f, WIDTH - 220, maxLines = 1)

        // Main white report card
        val cardLeft = 48f
        val cardTop = 232f
        val cardRight = WIDTH - 48f
        val cardBottom = HEIGHT - 134f
        val cardRect = RectF(cardLeft, cardTop, cardRight, cardBottom)
        val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#D6E5D8")
            style = Paint.Style.STROKE
            strokeWidth = 3f
        }
        canvas.drawRoundRect(cardRect, 32f, 32f, cardPaint)
        canvas.drawRoundRect(cardRect, 32f, 32f, borderPaint)

        val contentLeft = 84f
        val contentWidth = WIDTH - 168
        var cursorY = cardTop + 32f

        // Original scanned crop photo (top strip inside card)
        val photoHeight = 250f
        val photoRect = RectF(contentLeft, cursorY, contentLeft + contentWidth, cursorY + photoHeight)
        if (cropPhoto != null) {
            drawCenterCroppedRoundedBitmap(canvas, cropPhoto, photoRect, 24f)
        } else {
            val placeholderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#EAF4EC")
            }
            canvas.drawRoundRect(photoRect, 24f, 24f, placeholderPaint)
            BitmapFactory.decodeResource(context.resources, R.drawable.cropdoctor_brand_symbol)?.let { sym ->
                val cx = photoRect.centerX()
                val cy = photoRect.centerY()
                canvas.drawBitmap(sym, null, RectF(cx - 48f, cy - 48f, cx + 48f, cy + 48f), Paint(Paint.FILTER_BITMAP_FLAG))
                sym.recycle()
            }
        }
        cursorY += photoHeight + 24f

        val detail = report.detailedReport
        val diagnosisTitle = detail?.localizedTitle?.takeIf { it.isNotBlank() }
            ?: if (report.isLowConfidence) context.getString(R.string.unable_to_identify)
            else report.predictedIssue.replace("_", " ")

        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#111827")
            textSize = 40f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        cursorY = drawBoundedText(canvas, diagnosisTitle, titlePaint, contentLeft, cursorY, contentWidth, maxLines = 2) + 12f

        // Severity + Confidence pill row
        val metaParts = buildList {
            detail?.severityLevel?.takeIf { it.isNotBlank() && it != "unknown" }?.let {
                add("${context.getString(R.string.report_severity_label)}: $it")
            }
            report.confidence?.let {
                add("${context.getString(R.string.confidence_label)}: ${(it * 100).toInt()}%")
            }
        }
        if (metaParts.isNotEmpty()) {
            val pillPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#15803D")
                textSize = 27f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            cursorY = drawBoundedText(canvas, metaParts.joinToString("   •   "), pillPaint, contentLeft, cursorY, contentWidth, maxLines = 1) + 10f
        }

        detail?.confidenceExplanation?.takeIf { it.isNotBlank() }?.let { confExp ->
            val confPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#4B6350")
                textSize = 25f
            }
            cursorY = drawBoundedText(canvas, confExp, confPaint, contentLeft, cursorY, contentWidth, maxLines = 2) + 14f
        }

        // Reserve bottom space inside card for disclaimer box
        val disclaimerTop = cardBottom - 146f
        val maxBodyBottom = disclaimerTop - 20f

        // Diagnosis summary
        val summaryText = detail?.summary?.takeIf { it.isNotBlank() } ?: report.limitations
        val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#1F2937")
            textSize = 27f
        }
        if (cursorY < maxBodyBottom - 60f) {
            cursorY = drawBoundedText(canvas, summaryText, bodyPaint, contentLeft, cursorY, contentWidth, maxLines = 3) + 20f
        }

        // Top recommended actions
        val actions = detail?.immediateActions?.take(3).orEmpty()
        if (actions.isNotEmpty() && cursorY < maxBodyBottom - 80f) {
            val subHeadPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#14532D")
                textSize = 29f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            cursorY = drawBoundedText(
                canvas,
                context.getString(R.string.report_share_recommended_actions),
                subHeadPaint,
                contentLeft,
                cursorY,
                contentWidth,
                maxLines = 1,
            ) + 10f

            val actionPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#1F2937")
                textSize = 26f
            }
            for (act in actions) {
                if (cursorY >= maxBodyBottom - 36f) break
                cursorY = drawBoundedText(canvas, "• $act", actionPaint, contentLeft, cursorY, contentWidth, maxLines = 2) + 8f
            }
        }

        // Disclaimer box pinned cleanly at bottom of card
        val warnBoxRect = RectF(contentLeft, disclaimerTop, contentLeft + contentWidth, cardBottom - 24f)
        val warnBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#FFFBEB") }
        val warnBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#FDE68A")
            style = Paint.Style.STROKE
            strokeWidth = 2f
        }
        canvas.drawRoundRect(warnBoxRect, 18f, 18f, warnBgPaint)
        canvas.drawRoundRect(warnBoxRect, 18f, 18f, warnBorderPaint)

        val warnPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#92400E")
            textSize = 23f
        }
        val disclaimer = detail?.safetyDisclaimer?.takeIf { it.isNotBlank() } ?: report.limitations
        drawBoundedText(
            canvas,
            disclaimer,
            warnPaint,
            warnBoxRect.left + 18f,
            warnBoxRect.top + 16f,
            (warnBoxRect.width() - 36f).toInt(),
            maxLines = 3,
        )

        // Footer short-link bar
        val footerRect = RectF(48f, HEIGHT - 108f, WIDTH - 48f, HEIGHT - 34f)
        val footerBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#E6F2E8") }
        canvas.drawRoundRect(footerRect, 20f, 20f, footerBgPaint)

        val footerPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#14532D")
            textSize = 27f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        val linkText = shareUrl?.takeIf { it.isNotBlank() } ?: "https://farmer.refixer.in"
        drawBoundedText(
            canvas,
            "${context.getString(R.string.report_share_full_link_prefix)}: $linkText",
            footerPaint,
            footerRect.left + 24f,
            footerRect.top + 20f,
            (footerRect.width() - 48f).toInt(),
            maxLines = 1,
        )

        val dir = File(context.cacheDir, "shared_reports").apply { mkdirs() }
        val outFile = File(dir, "scan_${report.id}.png")
        FileOutputStream(outFile).use { fos ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 92, fos)
        }
        bitmap.recycle()

        FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            outFile,
        )
    }.getOrNull()

    private fun drawCenterCroppedRoundedBitmap(
        canvas: Canvas,
        src: Bitmap,
        dst: RectF,
        radius: Float,
    ) {
        val path = Path().apply { addRoundRect(dst, radius, radius, Path.Direction.CW) }
        canvas.save()
        canvas.clipPath(path)

        val scale = maxOf(dst.width() / src.width, dst.height() / src.height)
        val scaledW = src.width * scale
        val scaledH = src.height * scale
        val left = dst.centerX() - scaledW / 2f
        val top = dst.centerY() - scaledH / 2f
        canvas.drawBitmap(src, null, RectF(left, top, left + scaledW, top + scaledH), Paint(Paint.FILTER_BITMAP_FLAG))
        canvas.restore()
    }

    private fun drawBoundedText(
        canvas: Canvas,
        text: String,
        paint: TextPaint,
        x: Float,
        y: Float,
        maxWidth: Int,
        maxLines: Int,
    ): Float {
        if (text.isBlank() || maxWidth <= 0) return y
        val layout = StaticLayout.Builder.obtain(text, 0, text.length, paint, maxWidth)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setLineSpacing(4f, 1.08f)
            .setMaxLines(maxLines)
            .setEllipsize(TextUtils.TruncateAt.END)
            .build()
        canvas.save()
        canvas.translate(x, y)
        layout.draw(canvas)
        canvas.restore()
        return y + layout.height
    }

    private fun loadRemoteBitmap(urlString: String): Bitmap? = runCatching {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            connectTimeout = 4000
            readTimeout = 4000
            doInput = true
        }
        conn.connect()
        if (conn.responseCode in 200..299) {
            conn.inputStream.use { BitmapFactory.decodeStream(it) }
        } else {
            null
        }
    }.getOrNull()
}

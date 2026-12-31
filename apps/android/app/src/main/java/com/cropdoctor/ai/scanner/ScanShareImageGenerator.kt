package com.cropdoctor.ai.scanner

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import com.cropdoctor.ai.R
import com.cropdoctor.ai.domain.model.ScanReport
import java.io.File
import java.io.FileOutputStream

object ScanShareImageGenerator {

    fun generateShareableImageUri(
        context: Context,
        report: ScanReport,
        shareUrl: String?,
    ): Uri? = runCatching {
        val width = 1080
        val height = 1350
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Background #F7FAF7
        canvas.drawColor(Color.parseColor("#F7FAF7"))

        // Header banner #14532D
        val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#14532D")
        }
        canvas.drawRect(0f, 0f, width.toFloat(), 210f, headerPaint)

        // Official logo symbol inside white circle
        val circlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        canvas.drawCircle(110f, 105f, 54f, circlePaint)
        val logoBmp = BitmapFactory.decodeResource(context.resources, R.drawable.cropdoctor_brand_symbol)
        if (logoBmp != null) {
            val dst = RectF(70f, 65f, 150f, 145f)
            canvas.drawBitmap(logoBmp, null, dst, Paint(Paint.FILTER_BITMAP_FLAG))
            logoBmp.recycle()
        }

        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 46f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        canvas.drawText("CropDoctor AI", 190f, 98f, titlePaint)

        val datePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#D1FAE5")
            textSize = 30f
        }
        canvas.drawText(
            "${report.cropName ?: ""} • ${report.createdAt.take(10)}".trim(' ', '•'),
            190f,
            148f,
            datePaint,
        )

        // Main white card
        val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#DCE7DE")
            style = Paint.Style.STROKE
            strokeWidth = 3f
        }
        val cardRect = RectF(56f, 250f, width - 56f, height - 160f)
        canvas.drawRoundRect(cardRect, 36f, 36f, cardPaint)
        canvas.drawRoundRect(cardRect, 36f, 36f, borderPaint)

        val detail = report.detailedReport
        val diagnosisTitle = detail?.localizedTitle?.takeIf { it.isNotBlank() }
            ?: if (report.isLowConfidence) context.getString(R.string.unable_to_identify)
            else report.predictedIssue.replace("_", " ")

        var cursorY = 310f
        val contentWidth = width - 192

        val headingPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#111827")
            textSize = 46f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        cursorY = drawMultiline(canvas, diagnosisTitle, headingPaint, 96f, cursorY, contentWidth) + 20f

        val metaLine = buildString {
            detail?.category?.takeIf { it.isNotBlank() }?.let { append("$it  •  ") }
            detail?.severityLevel?.takeIf { it.isNotBlank() }?.let { append("Severity: $it  •  ") }
            report.confidence?.let { append("AI: ${(it * 100).toInt()}%") }
        }.trimEnd(' ', '•')
        if (metaLine.isNotBlank()) {
            val metaPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#16A34A")
                textSize = 30f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            cursorY = drawMultiline(canvas, metaLine, metaPaint, 96f, cursorY, contentWidth) + 28f
        }

        val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#374151")
            textSize = 32f
        }
        val summaryText = detail?.summary?.takeIf { it.isNotBlank() } ?: report.limitations
        cursorY = drawMultiline(canvas, summaryText, bodyPaint, 96f, cursorY, contentWidth) + 32f

        val actions = detail?.immediateActions?.take(3).orEmpty()
        if (actions.isNotEmpty()) {
            val subHeadPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#14532D")
                textSize = 34f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            cursorY = drawMultiline(canvas, context.getString(R.string.report_immediate_actions_title), subHeadPaint, 96f, cursorY, contentWidth) + 14f
            actions.forEach { act ->
                cursorY = drawMultiline(canvas, "• $act", bodyPaint, 96f, cursorY, contentWidth) + 12f
            }
        }

        val warnPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#B45309")
            textSize = 26f
        }
        val disclaimer = detail?.safetyDisclaimer?.takeIf { it.isNotBlank() } ?: report.limitations
        drawMultiline(canvas, disclaimer, warnPaint, 96f, height - 300f, contentWidth)

        // Footer with share link
        val footerPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#4B6350")
            textSize = 26f
        }
        val footerText = shareUrl ?: "https://farmer.refixer.in"
        drawMultiline(canvas, footerText, footerPaint, 56f, height - 110f, width - 112)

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

    private fun drawMultiline(
        canvas: Canvas,
        text: String,
        paint: TextPaint,
        x: Float,
        y: Float,
        maxWidth: Int,
    ): Float {
        val layout = StaticLayout.Builder.obtain(text, 0, text.length, paint, maxWidth)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setLineSpacing(6f, 1.05f)
            .build()
        canvas.save()
        canvas.translate(x, y)
        layout.draw(canvas)
        canvas.restore()
        return y + layout.height
    }
}

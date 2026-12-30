package com.cropdoctor.ai.localization

import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import com.cropdoctor.ai.domain.model.AppLanguage

class LanguageManager(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getSelectedLanguage(): AppLanguage =
        AppLanguage.fromCode(prefs.getString(KEY_LANG, AppLanguage.ENGLISH.code))

    fun hasChosenLanguage(): Boolean = prefs.getBoolean(KEY_CHOSEN, false)

    fun setLanguage(language: AppLanguage, applyNow: Boolean = true) {
        prefs.edit()
            .putString(KEY_LANG, language.code)
            .putBoolean(KEY_CHOSEN, true)
            .apply()
        if (applyNow) {
            applyLocale(language)
        }
    }

    fun applySavedLocale() {
        applyLocale(getSelectedLanguage())
    }

    private fun applyLocale(language: AppLanguage) {
        val locales = LocaleListCompat.forLanguageTags(language.code)
        AppCompatDelegate.setApplicationLocales(locales)
    }

    companion object {
        private const val PREFS_NAME = "cropdoctor_lang_prefs"
        private const val KEY_LANG = "selected_language"
        private const val KEY_CHOSEN = "language_chosen"
    }
}

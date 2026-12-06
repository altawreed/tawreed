package com.altawreed.tawreed

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/**
 * التطبيق عربي افتراضياً: يفرض لغة «ar» واتجاه RTL على موارد أندرويد
 * (شاشة البداية، الحوارات، أسماء النظام) مهما كانت لغة الجهاز.
 */
object AppLocale {

    const val DEFAULT_LANGUAGE = "ar"

    fun wrap(base: Context): Context {
        val locale = Locale(DEFAULT_LANGUAGE)
        Locale.setDefault(locale)
        val config = Configuration(base.resources.configuration)
        config.setLocale(locale)
        config.setLayoutDirection(locale)
        return base.createConfigurationContext(config)
    }
}

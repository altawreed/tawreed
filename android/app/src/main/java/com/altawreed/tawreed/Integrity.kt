package com.altawreed.tawreed

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import java.security.MessageDigest

/**
 * تحقق من شهادة التوقيع عند الإقلاع: لو التطبيق أُعيد توقيعه بمفتاح آخر، يتوقف.
 * ملاحظة: هذا يرفع كلفة التلاعب ولا يمنع الهندسة العكسية.
 */
object Integrity {

    /** SHA-256 لشهادة مفتاح الإصدار الخاص بالمشروع. */
    private const val EXPECTED_CERT_SHA256 =
        "1bf1008b1e6ab70891598331b4b462c378ca6d6574209d43127d586ee038d457"

    fun signingCertSha256(context: Context): String? {
        return try {
            val pm = context.packageManager
            val certs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
                    .signingInfo?.apkContentsSigners
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
                    .signatures
            }
            val cert = certs?.firstOrNull() ?: return null
            MessageDigest.getInstance("SHA-256")
                .digest(cert.toByteArray())
                .joinToString("") { "%02x".format(it) }
        } catch (e: Exception) {
            null
        }
    }

    fun isGenuine(context: Context): Boolean {
        val actual = signingCertSha256(context) ?: return false
        return actual.equals(EXPECTED_CERT_SHA256, ignoreCase = true)
    }
}

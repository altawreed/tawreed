package com.altawreed.tawreed

import android.app.DownloadManager
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.View
import android.webkit.URLUtil
import android.webkit.WebView
import com.getcapacitor.BridgeActivity

/**
 * الهيكل الأندرويدي: واجهة React تعمل داخل WebView، واللغة العربية RTL افتراضياً.
 * Android shell for «توريد»: the React UI runs in Capacitor's WebView.
 */
class MainActivity : BridgeActivity() {

    private var downloadBridge: DownloadBridge? = null

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(AppLocale.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // تحقق من شهادة التوقيع: نسخة أُعيد توقيعها بمفتاح آخر لا تعمل.
        if (!BuildConfig.DEBUG && !Integrity.isGenuine(this)) {
            android.widget.Toast.makeText(this, "نسخة غير موثوقة من التطبيق", android.widget.Toast.LENGTH_LONG).show()
            finish()
            return
        }

        val bridgeToDownloads = DownloadBridge(this)
        downloadBridge = bridgeToDownloads

        bridge?.webView?.apply {
            setBackgroundColor(Color.parseColor("#F0FDFA"))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false

            addJavascriptInterface(bridgeToDownloads, DownloadBridge.JS_NAME)
            setDownloadListener { url, _, contentDisposition, mimeType, _ ->
                handleUrlDownload(url, contentDisposition, mimeType)
            }

            // حقن اعتراض التنزيل أكثر من مرة: الصفحة المحلية تُحمّل بسرعة،
            // والحقن آمن للتكرار (يعمل مرة واحدة لكل صفحة).
            evaluateJavascript(DownloadBridge.INJECT_SCRIPT, null)
            listOf(300L, 1000L, 2500L, 5000L).forEach { delay ->
                postDelayed({ evaluateJavascript(DownloadBridge.INJECT_SCRIPT, null) }, delay)
            }
        }
    }

    /** روابط http/https المباشرة (blob: وdata: يعالجها الجسر في الواجهة). */
    private fun handleUrlDownload(url: String, contentDisposition: String?, mimeType: String?) {
        if (url.startsWith("blob:") || url.startsWith("data:")) return
        val name = URLUtil.guessFileName(url, contentDisposition, mimeType)
        try {
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setTitle(name)
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                } else {
                    setDestinationInExternalFilesDir(this@MainActivity, Environment.DIRECTORY_DOWNLOADS, name)
                }
            }
            val manager = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            manager.enqueue(request)
            downloadBridge?.toast("جارٍ تنزيل «$name»")
        } catch (e: Exception) {
            downloadBridge?.toast("تعذّر تنزيل الملف")
        }
    }
}

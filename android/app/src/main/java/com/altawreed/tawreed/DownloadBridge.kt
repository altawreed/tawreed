package com.altawreed.tawreed

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import java.io.File

/**
 * حفظ الملفات التي تنزّلها الواجهة (تصدير الإكسل وغيره) داخل التطبيق.
 * على أندرويد 10 وأحدث يُكتب الملف في مجلد التنزيلات العام عبر MediaStore،
 * وعلى الإصدارات الأقدم في مجلد التطبيق مع فتح قائمة المشاركة.
 */
class DownloadBridge(private val activity: AppCompatActivity) {

    @JavascriptInterface
    fun saveBase64(fileName: String, mimeType: String, base64Data: String): Boolean {
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            save(bytes, fileName, mimeType)
        } catch (e: Exception) {
            toast("تعذّر حفظ الملف")
            false
        }
    }

    @JavascriptInterface
    fun saveText(fileName: String, mimeType: String, text: String): Boolean {
        return try {
            save(text.toByteArray(Charsets.UTF_8), fileName, mimeType)
        } catch (e: Exception) {
            toast("تعذّر حفظ الملف")
            false
        }
    }

    @JavascriptInterface
    fun notify(message: String) {
        toast(message)
    }

    fun save(bytes: ByteArray, fileName: String, mimeType: String?): Boolean {
        val name = safeName(fileName)
        val mime = mimeType?.takeIf { it.isNotBlank() && it != "application/octet-stream" }
            ?: MimeTypeMap.getSingleton()
                .getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
            ?: "application/octet-stream"

        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveToPublicDownloads(bytes, name, mime)
        } else {
            saveAndShare(bytes, name, mime)
        }
    }

    private fun saveToPublicDownloads(bytes: ByteArray, name: String, mime: String): Boolean {
        val resolver = activity.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, mime)
            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
        resolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
        values.clear()
        values.put(MediaStore.Downloads.IS_PENDING, 0)
        resolver.update(uri, values, null, null)
        toast("تم حفظ «$name» في مجلد التنزيلات")
        return true
    }

    private fun saveAndShare(bytes: ByteArray, name: String, mime: String): Boolean {
        val dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: activity.filesDir
        dir.mkdirs()
        val file = File(dir, name)
        file.writeBytes(bytes)
        share(file, mime, name)
        toast("تم حفظ «$name» — اختر تطبيقاً لإرساله")
        return true
    }

    fun share(file: File, mime: String, name: String) {
        val uri: Uri = try {
            FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        } catch (e: Exception) {
            Uri.fromFile(file)
        }
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mime
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, name)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent.createChooser(intent, "مشاركة «$name»"))
            } catch (e: Exception) {
                toast("لا يوجد تطبيق للمشاركة")
            }
        }
    }

    fun toast(message: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
        }
    }

    private fun safeName(fileName: String): String {
        val cleaned = fileName
            .replace('/', '-')
            .replace('\\', '-')
            .replace(Regex("[\\u0000-\\u001f]"), "")
            .trim()
            .ifBlank { "supply-${System.currentTimeMillis()}" }
        return cleaned.take(120)
    }

    companion object {
        const val JS_NAME = "AndroidDownload"

        /**
         * يعترض نقرات التنزيل في الواجهة (روابط blob: وdata: و<a download>) ويرسلها
         * إلى saveBase64. آمن للتكرار: يعمل مرة واحدة فقط في كل صفحة.
         */
        val INJECT_SCRIPT = """
        (function () {
          if (window.__supplyDlHooked) return;
          window.__supplyDlHooked = true;

          function toBase64(buffer) {
            var bytes = new Uint8Array(buffer);
            var binary = '';
            var chunk = 0x8000;
            for (var i = 0; i < bytes.length; i += chunk) {
              binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return btoa(binary);
          }

          function nameFor(anchor) {
            var n = anchor.getAttribute('download');
            if (n && n.trim()) return n.trim();
            try {
              var p = new URL(anchor.href).pathname.split('/').pop();
              if (p) return decodeURIComponent(p);
            } catch (e) {}
            var d = new Date();
            return 'supply-' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '.xlsx';
          }

          document.addEventListener('click', function (ev) {
            var el = ev.target;
            var anchor = el && el.closest ? el.closest('a[download],a[href^="blob:"],a[href^="data:"]') : null;
            if (!anchor) return;
            var href = anchor.href || '';
            if (!(href.indexOf('blob:') === 0 || href.indexOf('data:') === 0 || anchor.hasAttribute('download'))) return;
            if (!window.AndroidDownload) return;

            ev.preventDefault();
            ev.stopPropagation();

            var name = nameFor(anchor);
            fetch(href)
              .then(function (r) { return r.blob(); })
              .then(function (blob) {
                return blob.arrayBuffer().then(function (buf) {
                  var ok = window.AndroidDownload.saveBase64(name, blob.type || 'application/octet-stream', toBase64(buf));
                  if (!ok) window.AndroidDownload.notify('تعذّر حفظ الملف');
                });
              })
              .catch(function () {
                window.AndroidDownload.notify('تعذّر حفظ الملف');
              });
          }, true);
        })();
        """.trimIndent()
    }
}

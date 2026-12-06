# قواعد R8 لتطبيق «توريد»
# Capacitor + plugins تعمل بالانعكاس، فتُحفظ أسماء الفئات والدوال.

-keepattributes *Annotation*, JavascriptInterface, Signature, InnerClasses, EnclosingMethod

# واجهة الجسر إلى الواجهة (تنزيل الملفات)
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.altawreed.tawreed.** { *; }

# Capacitor
-keep class com.getcapacitor.** { *; }
-keep class com.getcapacitor.annotation.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class com.capacitorjs.** { *; }

# OTA updater plugin
-keep class app.capgo.** { *; }
-keep class com.capgo.** { *; }

# Cordova compatibility layer used by Capacitor
-keep class org.apache.cordova.** { *; }

# AndroidX / WebView
-keep class androidx.webkit.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn androidx.**
-dontwarn com.getcapacitor.**

# على جهاز بمعالج واحد، مرحلة التحسين في R8 تستغرق دقائق؛ نتخطاها ونبقي التقليص والتعتيم.
-dontoptimize

# حذف كل استدعاءات Log من نسخة الإصدار
-assumenosideeffects class android.util.Log {
    public static *** v(...);
    public static *** d(...);
    public static *** i(...);
    public static *** w(...);
    public static *** e(...);
}

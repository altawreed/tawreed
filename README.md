# توريد

نسخة React (Vite) من تطبيق «نظام التوريد» اللي جابه صاحبه كملف واحد
(index.html + style.css + app.js)، بنفس الشكل والكلام والحسابات، لكن:

- الواجهة React بدل بناء الـDOM بالسلاسل النصية.
- Supabase اتشال بالكامل (كان بايظ أصلًا: الـURL والـkey متبدلين ومشروعين مختلفين)
  وبدله Cloudflare Worker + D1.
- أوفلاين-فيرست: IndexedDB هو المصدر، وفيه outbox بيتفضّى لما النت يرجع.
- تصدير Excel / CSV / JSON بيمرق على جسر الأندرويد (`window.AndroidDownload.saveBase64`)
  عشان ينزل في مجلد التنزيلات جوّه التطبيق.

## الشاشات

الرئيسية (لوحة التحكم) · المنتجات · الجهات (مصانع وعملاء) · الفواتير (بنود وخصم ومدفوع)
· المدفوعات · المصروفات · الخزنة والمحفظة.

## التشغيل

```bash
npm install
npm run dev      # تطوير
npm run build    # إنتاج → dist/
npm test         # اختبارات الحسابات
```

## المزامنة

- `src/db.js` — IndexedDB (`tawreed`) وفيها `rec` (الصفوف) و`out` (الـoutbox) و`meta`.
- `src/store.js` — كاش في الذاكرة فوق IndexedDB، الشاشات بتقرأ منه.
- `src/sync.js` — كل تغيير بيتكتب في نفس المعاملة مع صف outbox، والدفع بيحصل
  `POST /api/sync/main`، والسحب `GET /api/sync/main?since=N`، آخر كتابة بتغلب
  (LWW على `updated_at`)، والتعارضات بتتعد وتتحفظ في `meta`.
- `worker/` — Worker فوق D1. شوف `worker/README.md`.

## الموقع

https://tawreed-xjn.pages.dev

## تطبيق أندرويد

التطبيق مغلّف بـ Capacitor: واجهة React كما هي داخل WebView، مع هيكل Kotlin رقيق
في `android/`. معرّف الحزمة `com.altawreed.tawreed`، والاسم على الشاشة «توريد».

```bash
npm install
npm run build                 # الواجهة → dist/
npx cap sync android          # نسخ dist إلى android/app/src/main/assets/public
cd android && ./gradlew assembleRelease
```

### التوقيع

مفتاح الإصدار **لا يُرفع على المستودع** (`keystore.properties` و`*.jks` في
`.gitignore`). محلياً: انسخ `android/keystore.properties.example` إلى
`android/keystore.properties` واكتب فيه مسار الملف وكلمة المرور.

التوقيع النهائي بـ `apksigner` مع v1+v2+v3 (Gradle ينتج v1+v2 فقط):

```bash
apksigner sign --ks supply-release.jks --ks-key-alias supply \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out Tawreed-1.0.0.apk app/build/outputs/apk/release/app-release.apk
apksigner verify --print-certs -v Tawreed-1.0.0.apk
```

`Integrity.kt` يتحقق من بصمة شهادة التوقيع عند الإقلاع؛ أي نسخة مُعاد توقيعها
بمفتاح آخر تتوقف. هذا يرفع كلفة التلاعب ولا يمنع الهندسة العكسية.

في GitHub Actions: الأسرار `KEYSTORE_BASE64` و`KEYSTORE_PASSWORD` و`KEY_ALIAS`
و`KEY_PASSWORD`، وسير العمل يبني ويوقّع عند إنشاء وسم `v*`.

### تحديث الواجهة عن بعد (OTA)

الواجهة المدمجة في الـAPK هي الأساس. `src/ota.js` يقرأ
`ota/manifest.json` من فرع `main`، وينزّل الحزمة، ويتحقق من بصمة SHA-256،
ثم يطبّقها؛ ولو لم تبدأ الحزمة الجديدة يرجع المحرّك للحزمة السابقة.

```bash
npm run build
npm run ota:pack -- 1.0.0-ui.2      # → ota/tawreed-1.0.0-ui.2.zip + ota/manifest.json
```

ارفع ملف الـzip على إصدار GitHub جديد (وسم `ota-<version>`) وضع رابطه في
`ota/manifest.json`، ثم ادفع الملف. لا حاجة لبناء APK جديد لتحديث الواجهة.

### تنزيل الملفات (إكسل/CSV/JSON)

`DownloadBridge.kt` يعترض روابط `blob:` و`data:` و`<a download>` ويكتب الملف في
مجلد التنزيلات عبر MediaStore. من الواجهة:

```js
window.AndroidDownload.saveBase64(name, mime, base64)  // → true بعد الكتابة
window.AndroidDownload.saveText(name, mime, text)      // → true بعد الكتابة
window.AndroidDownload.notify(message)
```
### اختبار المقاسات

سكربتان يقيسان الواجهة على مقاسات شاشات أندرويد مختلفة (يحتاجان Chrome مثبّتاً):

```bash
npm run build
node scripts/layout-probe.mjs   # 320 / 360 / 393 / 411 / 480 / 800 عرضاً + لقطات
node scripts/tab-probe.mjs      # كل تبويب على 320 و480
```

يخرجان بعدد العناصر الخارجة عن العرض وعدد أهداف اللمس الأصغر من 40px، ويحفظان اللقطات.

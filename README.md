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
